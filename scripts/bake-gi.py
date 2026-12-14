"""Offline light transport for Alfa Drift. Requires numpy, scipy, xatlas, embreex, Pillow.
Run from project root. UVs follow original triangle order, so main GLBs stay intact.
"""
import json,gzip,struct,io
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt,gaussian_filter
from PIL import Image
import xatlas
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
root=Path('public/art/metro')
rng=np.random.default_rng(3501)
meshes={}
atlas=xatlas.Atlas()
for asset in ('tokyo','service'):
    b=gzip.decompress((root/(asset+'.glb.gz')).read_bytes())
    size=struct.unpack_from('<I',b,12)[0]
    doc=json.loads(b[20:20+size])
    def attr(i):
        a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
        t={5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']]
        return np.frombuffer(b[28+size+v['byteOffset']:][:v['byteLength']],t).reshape(a['count'],-1)
    for mesh in doc['meshes']:
        name=mesh['name']
        if name.startswith('frame') or name=='stays':continue
        p=mesh['primitives'][0];a=p['attributes']
        v=attr(a['POSITION']);tri=attr(p['indices']).reshape(-1,3)
        color=attr(a['COLOR_0'])[:,:3].astype('f')/255
        energy=attr(a['_SURFACE'])[:,1].astype('f')
        meshes[name]=v,tri,color,energy
        atlas.add_mesh(v,tri.astype('I'),attr(a['NORMAL']))
pack=xatlas.PackOptions();pack.resolution=896;pack.padding=2
atlas.generate(pack_options=pack)
W,H=atlas.width,atlas.height
print('Atlas',W,H,flush=True)
blob=bytearray()
layout={}
coords={}
for i,(name,(v,tri,c,e)) in enumerate(meshes.items()):
    mapping,indices,uv=atlas[i]
    assert np.array_equal(mapping[indices],tri)
    corners=np.rint(uv[indices]*65535).astype('<u2')
    layout[name]=[len(blob),corners.size//2]
    blob.extend(corners.tobytes())
    coords[name]=corners.astype('f')/65535*[W,H]
    print(name,len(tri),len(mapping),flush=True)
print('UV bytes',len(gzip.compress(blob)),flush=True)

# RGB stores diffuse incident radiance, alpha stores accessibility.
pixels=np.zeros((H,W,4),'f')
covered=np.zeros((H,W),bool)
probes={}
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-8)
def cast(scene,pos,dirs):
    return scene.run(np.ascontiguousarray(pos,'f'),np.ascontiguousarray(dirs,'f'),output=1)
def raster(corners):
    # Rasterize at pixel centres. Reject charts that overlap away from shared edges.
    for j in range(0,len(corners),256):
        a,b,c=corners[j:j+256].transpose(1,0,2)
        lo=np.floor(np.minimum(np.minimum(a,b),c)).astype(int)
        hi=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
        dx,dy=(hi-lo).T
        size=dx*dy
        k=np.repeat(np.arange(len(a)),size)
        idx=np.arange(len(k))-np.repeat(np.cumsum(size)-size,size)
        x=lo[k,0]+idx%dx[k];y=lo[k,1]+idx//dx[k]
        e=(b-a)[k];f=(c-a)[k];r=np.stack([x+.5,y+.5],1)-a[k]
        det=e[:,0]*f[:,1]-e[:,1]*f[:,0]
        with np.errstate(divide='ignore',invalid='ignore'):
            u=(r[:,0]*f[:,1]-r[:,1]*f[:,0])/det
            v=(e[:,0]*r[:,1]-e[:,1]*r[:,0])/det
        keep=(u>=0)&(v>=0)&(u+v<=1)
        yield x[keep],y[keep],j+k[keep],u[keep,None],v[keep,None]

for name,(verts,indices,color,power) in meshes.items():
    faces=verts[indices]
    centroid=faces.mean(1)
    normal=unit(np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0]))
    albedo=np.clip(color[indices].mean(1),.04,.83)
    emission=(power[:,None]*color)[indices].mean(1)*1.6
    facade=name in ('shop','office','balcony')
    closed=name in ('tunnel','alarm')
    # Repeat sections on both sides and include the asphalt as a diffuse receiver.
    delta=np.array([16,0,0] if facade else [0,0,16],'f')
    world=np.concatenate([faces,faces+delta,faces-delta]) if facade or name in ('parapet','tunnel') else faces
    road=np.array([[[-45,0,-45],[-45,0,45],[45,0,45]],[[-45,0,-45],[45,0,45],[45,0,-45]]],'f')
    scene=rtcore_scene.EmbreeScene()
    geometry=TriangleMesh(scene,np.concatenate([world,road]))
    # Area light approximations supplement the small emissive GLB triangles.
    if facade:
        lights=[([-5,3,-2.7],[3,12,23]),([5,3,-2.7],[24,3,2]),([0,8,-3],[7,10,16])]
    elif closed:
        lights=[([s*6,7.2,z],[13,22,28]) for s in (-1,1) for z in (-8,0,8)]
    elif name=='service':
        lights=[([0,3.8,z],[6,16,16]) for z in (-6,0,6)]
    else:
        lights=[([s*7,6,0],[17,5,4] if s<0 else [4,15,25]) for s in (-1,1)]
    sky=np.array([.055,.084,.14] if not closed else [.015,.027,.049],'f')
    def direct(points,normals):
        L=np.zeros_like(points)
        for pos,flux in lights:
            v=pos-points
            d2=(v*v).sum(1)
            light=unit(v)
            cosine=(light*normals).sum(1).clip(0,1)
            visible=cast(scene,points,light)['tfar']>=np.sqrt(d2)-.025
            L+=np.outer(visible*cosine/(1+d2),flux)
        return L
    # Cosine-weighted form factors from the mesh BVH. Iterate the diffuse
    # rendering equation for three bounces, keeping emission separate.
    def gather(p,n,count):
        dirs=rng.normal(size=(len(p),count,3)).astype('f')
        dirs=unit(unit(dirs)+n[:,None,:])
        hit=cast(scene,np.repeat(p,count,axis=0),dirs.reshape(-1,3))
        ids=hit['primID']
        skyMask=ids<0
        floor=ids>=len(world)
        ids%=len(faces)
        ids[skyMask]=len(faces);ids[floor]=len(faces)+1
        ao=np.minimum(hit['tfar']/2,1).reshape(len(p),count).mean(1)
        return ids.reshape(len(p),count),ao
    origin=centroid+normal*.012
    D=direct(origin,normal)
    ids,_=gather(origin,normal,64)
    def table(L):return np.vstack([L,sky,[.034,.046,.062]]).astype('f')
    source=emission+albedo*D
    light=table(source)
    for _ in range(3):
        light=table(source+albedo*light[ids].mean(1))
    # Omnidirectional radiance samples, convolved in the browser via SH.
    samples=[]
    for z in (-6,-2,2,6):
        origin=[z,1.3,-10] if facade else [0,1.3,z]
        dirs=unit(rng.normal(size=(8192,3))).astype('f')
        hit=cast(scene,np.tile(origin,(len(dirs),1)),dirs)['primID']
        val=light[hit%len(faces)]
        val[hit<0]=sky;val[hit>=len(world)]=[.034,.046,.062]
        x,y,h=dirs.T
        sh=np.stack([np.full(len(x),.282095),.488603*y,.488603*h,.488603*x,1.092548*x*y,1.092548*y*h,.315392*(3*h*h-1),1.092548*x*h,.546274*(x*x-y*y)])
        samples.append((sh@val*(4*np.pi/len(x))).round(6).tolist())
    probes[name]=samples
    for xx,yy,idx,u,v in raster(coords[name]):
        for j in range(0,len(idx),8192):
            s=slice(j,j+8192);k=idx[s];n=normal[k]
            pos=(faces[k,0]*(1-u[s]-v[s])+faces[k,1]*u[s]+faces[k,2]*v[s]+.009*n).astype('f')
            hits,ao=gather(pos,n,48)
            L=light[hits].mean(1)+.26*direct(pos,n)
            x,y=xx[s],yy[s]
            interior=np.minimum(np.minimum(u[s],v[s]),1-u[s]-v[s]).ravel()>.001
            assert not covered[y[interior],x[interior]].any(),name
            pixels[y,x,:3]=np.sqrt(np.clip(L/1.5,0,1))
            pixels[y,x,3]=ao
            covered[y,x]=True
    print(name,covered.sum(),flush=True)
# Extend border texels through the chart gutters before filtering.
nearest=distance_transform_edt(~covered,return_distances=False,return_indices=True)
pixels=pixels[tuple(nearest)]
pixels=gaussian_filter(pixels,(.68,.68,0))
buf=io.BytesIO()
# Pack accessibility below RGB so both halves can use lossy filtering.
texture=np.concatenate([pixels[:,:,:3],np.repeat(pixels[:,:,3:],3,axis=2)])
Image.fromarray(np.uint8(texture*255+.5)).save(buf,'WEBP',quality=87,method=5)
meta=json.dumps(dict(meshes=layout,probes=probes,uvBytes=len(blob)),separators=(',',':')).encode()
meta+=b' '*(len(meta)%2)
data=struct.pack('<I',len(meta))+meta+blob+buf.getvalue()
(root/'bounce35.bin.gz').write_bytes(gzip.compress(data,6,mtime=0))
print('Baked bytes',len(gzip.compress(data)),flush=True)
