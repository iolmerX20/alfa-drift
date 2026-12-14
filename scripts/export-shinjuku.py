"""Pack the active Blender 4.3 scene for readDistrict, in metres, +Y up, -Z forward.

blender --background --factory-startup --disable-autoexec Shinjuku-R2.blend \
  --python-exit-code 1 --python scripts/export-shinjuku.py -- public/art/metro/shinjuku.glb.gz

On the original v3 world, pass /tmp/shop.glb.gz --probe instead. The probe
checks all five original arrays and the corner order used by bounce35.
"""
import bpy
import gzip
import json
import math
import struct
import sys
from pathlib import Path
from mathutils import Vector
import numpy as np


def packet():
    return dict(POSITION=[], NORMAL=[], COLOR_0=[], _SURFACE=[], TEXCOORD_0=[], indices=[])


def add_face(data, verts, normal, color, surface, uv=None, ao=None):
    base = len(data['POSITION'])
    n = len(verts)
    data['POSITION'].extend(verts)
    data['NORMAL'].extend([normal]*n)
    data['COLOR_0'].extend([color]*n)
    if ao is None:
        data['_SURFACE'].extend([surface]*n)
    else:
        data['_SURFACE'].extend([(surface[0],surface[1],v,surface[3]) for v in ao])
    if uv:
        data['TEXCOORD_0'].extend(uv)
    for k in range(1,n-1):
        data['indices'].extend((base,base+k,base+k+1))


def prototype():
    # The original structural extrusion has nine un-bevelled steel fins.
    # Snap the construction grid after subtracting the distant world origin.
    objects = bpy.data.collections['04 • Shinjuku'].all_objects
    sample = sorted((o for o in objects if o.type=='MESH' and
        abs(o.location.x-688)<8 and abs(o.location.y-.84)<.001 and
        abs(o.dimensions.z-3.61)<.001),key=lambda ob:ob.location.x)
    assert len(sample)==9
    data=packet()
    for o in sample:
        assert o.active_material.name=='steel'
        origin=o.matrix_world.translation
        rot=o.matrix_world.to_3x3()
        for p in o.data.polygons:
            xyz=[]
            for j in p.vertices:
                x,y,z=rot@o.data.vertices[j].co
                xyz.append((round(round(origin.x-688,4)+x,4),round(origin.z+z,4),-round(origin.y+y,4)))
            x,y,z=(rot.inverted().transposed()@p.normal).normalized()
            add_face(data,xyz,(x,z,-y),(27,33,41,255),(2,0,0,0))
    return {'shop':data}


def original_shop():
    raw=gzip.decompress((Path(__file__).resolve().parents[1]/'public/art/metro/tokyo.glb.gz').read_bytes())
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size])
    p=next(x for x in doc['meshes'] if x['name']=='shop')['primitives'][0]
    for key,index in {**p['attributes'],'indices':p['indices']}.items():
        a=doc['accessors'][index]
        view=doc['bufferViews'][a['bufferView']]
        off=28+size+view.get('byteOffset',0)
        yield key,np.frombuffer(raw[off:off+view['byteLength']],{5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']])


def write_glb(path, parts, probe=False):
    blob=bytearray()
    doc={'asset':{'version':'2.0','generator':'Alfa Drift / Blender R2'},
         'buffers':[],'bufferViews':[],'accessors':[],'meshes':[],'nodes':[],
         'scene':0,'scenes':[{'nodes':[]}]}
    def store(values,key,dtype,dim,normalized=False):
        while len(blob)%4:blob.append(0)
        arr=np.asarray(values,dtype=dtype).reshape(-1,dim)
        assert np.isfinite(arr).all()
        at=len(doc['accessors'])
        da={'bufferView':at,'componentType':{'<u2':5123,'<u4':5125,'<f4':5126,'u1':5121}[dtype],
            'type':'SCALAR' if dim==1 else 'VEC'+str(dim),'count':len(arr)}
        if normalized:da['normalized']=True
        if key=='POSITION':da.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=arr.nbytes,
                                       target=34963 if dim==1 else 34962))
        doc['accessors'].append(da)
        blob.extend(arr.tobytes())
        return at
    total=0
    for name,p in sorted(parts.items()):
        n=len(p['POSITION'])
        assert n and len(p['indices'])%3==0 and 0<=min(p['indices'])<=max(p['indices'])<n
        assert all(len(p[k])==n for k in ('COLOR_0','NORMAL','_SURFACE'))
        attrs={k:store(p[k],k,dt,dim,k=='COLOR_0') for k,dt,dim in (
            ('POSITION','<f4',3),('NORMAL','<f4',3),('COLOR_0','u1',4),('_SURFACE','u1',4))}
        if p.get('_GLOW'):
            assert len(p['_GLOW'])==n
            attrs['_GLOW']=store(p['_GLOW'],'_GLOW','u1',4,True)
        if p['TEXCOORD_0']:
            assert len(p['TEXCOORD_0'])==n
            attrs['TEXCOORD_0']=store(p['TEXCOORD_0'],'TEXCOORD_0','<f4',2)
        ix=store(p['indices'],'indices','<u2' if n<65535 else '<u4',1)
        if probe:
            for k,expected in original_shop():
                actual=np.asarray(p[k],dtype=expected.dtype).ravel()
                assert np.array_equal(expected,actual),(k,len(expected),len(actual),np.abs(expected-actual).max())
                print('MATCH',name,k,len(actual))
        j=len(doc['meshes'])
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=ix)]))
        doc['nodes'].append(dict(name=name,mesh=j))
        doc['scenes'][0]['nodes'].append(j)
        total+=len(p['indices'])//3
        print('MODULE',name,n,len(p['indices'])//3)
    while len(blob)%4:blob.append(0)
    doc['buffers'].append({'byteLength':len(blob)})
    raw=json.dumps(doc,separators=(',',':'),ensure_ascii=True).encode()
    raw+=b' '*(-len(raw)%4)
    header=struct.pack('<4sIII4s',b'glTF',2,28+len(raw)+len(blob),len(raw),b'JSON')
    glb=header+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob
    out=gzip.compress(glb,compresslevel=9,mtime=0)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(out)
    print('Packed',len(parts),'modules,',total,'triangles,',len(glb),'bytes,',len(out),'gzip bytes')


def fixture_lighting(points, faces, bvh):
    """Direct light from small emissive faces of this module, in linear RGB.

    Split long strip lights into samples so one end doesn't light the
    opposite end through a wall. Keep only the strongest visible sources
    at each corner. This is a local bake, independent of the v3 GI atlas.
    """
    from mathutils.kdtree import KDTree
    lights=[]
    for vv, normal, mat, _uvs in faces:
        if mat['r2_family']!=7:
            continue
        verts=[points[i] for i in vv]
        center=sum(verts,Vector())/len(vv)
        edge=max((v-u for u,v in zip(verts,verts[1:]+verts[:1])),key=lambda d:d.length_squared)
        area=sum((u-center).cross(v-center).length for u,v in zip(verts,verts[1:]+verts[:1]))*.5
        if area<.004:
            continue
        count=math.ceil(edge.length/.85) if len(vv)==4 else 1
        color=Vector([(c/255.)**2.2 for c in mat['r2_color']])
        power=color*(mat['r2_power']/32.*area/count)
        for i in range(count):
            loc=center+edge*((i+.5)/count-.5)+normal*.006
            lights.append((loc,normal,power))
    tree=KDTree(len(lights))
    for i,(loc,_,_) in enumerate(lights):
        tree.insert(loc,i)
    tree.balance()

    def irradiance(origin,n):
        candidates=[]
        for loc,i,distance in tree.find_range(origin,3.8):
            if distance<.02:
                continue
            ray=(loc-origin)/distance
            _,axis,flux=lights[i]
            w=max(0.,n.dot(ray))*max(0.,-axis.dot(ray))/(.126+distance*distance)
            if w<=0.:
                continue
            strength=flux*w
            if strength.length_squared>.000007:
                candidates.append((strength.length_squared,distance,ray,strength))
        out=Vector()
        for _,d,ray,strength in sorted(candidates,key=lambda x:-x[0])[:8]:
            if bvh.ray_cast(origin,ray,d-.009)[3] is None:
                out+=strength
        return tuple(min(255,round(c*132)) for c in out)+(255,)
    return irradiance if lights else None


def modules():
    """Only tagged source objects are exported. Collection instances preview the layout.
    Store short-range visibility in _SURFACE.z. It is local to this kit, so
    there is no dependency on the triangle order of the v3 light atlas.
    """
    from mathutils.bvhtree import BVHTree
    from collections import defaultdict
    groups=defaultdict(list)
    for o in bpy.data.objects:
        if o.type=='MESH' and 'r2_module' in o:
            groups[o['r2_module']].append(o)
    if not groups:
        raise ValueError('No Shinjuku source objects')
    result={}
    def gl(v):
        return tuple(round(t,5) for t in (v.x,v.z,-v.y))
    for key,objects in sorted(groups.items()):
        data=packet()
        faces=[]
        points=[]
        polygons=[]
        for ob in sorted(objects,key=lambda o:o.name):
            me=ob.data
            ww=ob.matrix_world
            transform=ww.to_3x3().inverted().transposed()
            uv=me.uv_layers.active.data
            base=len(points)
            points.extend(ww@v.co for v in me.vertices)
            for p in me.polygons:
                assert len(p.vertices) in (3,4)
                vv=tuple(base+i for i in p.vertices)
                mat=me.materials[p.material_index]
                assert p.area>1e-8,(key,ob.name,p.index,p.area)
                normal=(transform@p.normal).normalized()
                faces.append((vv,normal,mat,tuple(tuple(round(v,6) for v in uv[i].uv) for i in p.loop_indices)))
                polygons.append(vv)
        bvh=BVHTree.FromPolygons(points,polygons)
        light=fixture_lighting(points,faces,bvh)
        data['_GLOW']=[]
        for vv,normal,m,uvs in faces:
            col=tuple(m['r2_color'])+(255,)
            coat=(int(m['r2_family']),int(m['r2_power']),255,int(m['r2_flags']))
            verts=[points[i] for i in vv]
            shade=[]
            glow=[]
            if not coat[1] and coat[0] not in (8,9,10,11,16):
                center=sum(verts,Vector())/len(verts)
                a=normal.orthogonal().normalized()
                b=normal.cross(a)
                rays=[]
                for k in range(24):
                    ang=k*2.39996323
                    q=(k+.5)/24
                    rays.append(normal*math.sqrt(1-q)+(a*math.cos(ang)+b*math.sin(ang))*math.sqrt(q))
                for v in verts:
                    origin=v.lerp(center,.072)+normal*.0034
                    obstruction=0
                    for direction in rays:
                        dist=bvh.ray_cast(origin,direction,1.7)[3]
                        if dist is not None:obstruction+=1/(1+dist*2.35)
                    shade.append(max(44,round(255-8.6*obstruction)))
                    if light:
                        glow.append(light(origin,normal))
            data['_GLOW'].extend(glow or [(0,0,0,255)]*len(vv))
            add_face(data,[gl(v) for v in verts],gl(normal),col,coat,uvs,shade or None)
        result[key]=data
    return result


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    if '--probe' in args:
        write_glb(Path(args[0]),prototype(),True)
    else:
        write_glb(Path(args[0]),modules())
