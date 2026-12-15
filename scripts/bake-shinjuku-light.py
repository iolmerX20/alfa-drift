"""Bake the 80–280 m Shinjuku light field from the actual R2 triangles.

Run with Python 3, numpy, scipy, embreex and Node 22. Does not read the
private Blender source or change the v3 triangle-indexed light atlas.
"""
import argparse
import gzip
import json
from pathlib import Path
import struct
import subprocess
import numpy as np
from scipy.ndimage import gaussian_filter
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

ROOT = Path(__file__).resolve().parents[1] / 'public'
DATA = ROOT / 'art/metro'
WIDTH, DEPTH = 128, 1024
# Evaluate the shipped layout, including chord shear and the skew of the station.
LAYOUT = """
const fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(name+'.js','utf8')
function span(name,from,to){
 const js=read(name), start=js.indexOf(from),end=js.indexOf(to,start)
 if(start<0||end<=start)throw Error(from)
 return js.slice(start,end)
}
const ctx=vm.createContext({console:{warn:()=>{}}})
vm.runInContext(read('engine'),ctx)
vm.runInContext('const T=THREE, {sin,cos,abs,min,max}=Math,pi=Math.PI,LAP=3200;\\n'+
 span('game','const localDist=', 'let city=group(S)')+
 span('roadside','function cityBank(','function buildPits(')+
 read('shinjuku')+'\\n'+read('shinjuku-light'),ctx)
const make=vm.runInContext(`(n)=>{
 const lots=[]
 shinjukuLots((key,d,m,tile)=>lots.push({key,d,m:m.toArray(),tile}))
 const axis=Array.from({length:n},(_,i)=>X(76+(i+.5)*208/n))
 return {lots,lights:shinjukuSources(),axis}
}`,ctx)
process.stdout.write(JSON.stringify(make(+process.argv[1])))
"""


def read_parts(path):
    blob = gzip.decompress(path.read_bytes())
    size = struct.unpack_from('<I', blob, 12)[0]
    doc = json.loads(blob[20:20+size])

    def attr(idx):
        a = doc['accessors'][idx]
        v = doc['bufferViews'][a['bufferView']]
        dtype = {5121:'u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}[a['componentType']]
        raw = memoryview(blob)[28+size+v['byteOffset']:][:v['byteLength']]
        return np.frombuffer(raw, dtype).reshape(a['count'], -1)

    parts = {}
    for mesh in doc['meshes']:
        p = mesh['primitives'][0]
        a = p['attributes']
        pos = attr(a['POSITION'])
        tri = attr(p['indices']).reshape(-1, 3)
        idx = tri[:,0]
        surface = attr(a['_SURFACE'])[idx]
        tint = (attr(a['COLOR_0'])[idx,:3].astype('f')/255)**2
        glow = attr(a['_GLOW'])[idx,:3].astype('f')/255
        parts[mesh['name']] = (pos, tri, surface, tint, glow)

    return parts


def load_scene(layout, extra_parts=None, scenery=None):
    parts = read_parts(DATA/'shinjuku.glb.gz')
    if extra_parts:
        parts.update(extra_parts)
    faces, radiance = [], []
    for lot in layout['lots']:
        if lot['key'] in ('railFar', 'bankGlass', 'glazing'):
            continue
        pos, tri, surface, tint, glow = parts[lot['key']]
        m = np.array(lot['m'], 'f').reshape(4,4).T
        vertices = pos @ m[:3,:3].T + m[:3,3]
        mask = surface[:,0] != 11
        faces.append(vertices[tri[mask]])
        # Secondary incoming light from emissive panels and lit static surfaces.
        # _GLOW is the per-vertex direct lighting baked in Blender at export.
        lit = tint * (.052 + glow*1.25 + surface[:,1:2]/32.)
        lit[surface[:,0]==8] = [.52,.45,.37]
        lit[surface[:,0]==9] = [.023,.052,.086]
        radiance.append(lit[mask])
    if scenery:
        for triangles, color in scenery:
            faces.append(triangles)
            radiance.append(np.broadcast_to(np.asarray(color, 'f'), (len(triangles), 3)))
    geometry = np.ascontiguousarray(np.concatenate(faces), 'f')
    scene = rtcore_scene.EmbreeScene()
    mesh = TriangleMesh(scene, geometry)
    print(len(geometry), 'opaque triangles,', len(layout['lights']), 'sources', flush=True)
    return scene, mesh, np.concatenate(radiance).astype('f')


def cast(scene, pos, dirs):
    return scene.run(np.ascontiguousarray(pos,'f'), np.ascontiguousarray(dirs,'f'), output=1)


def sky_term(scene, albedo, pos, count):
    # Cosine-weighted directions with a fixed golden-angle sequence. The
    # vertical lobe measures sky access through gaps in the overhead structure.
    i = np.arange(count, dtype='f')
    az = i*2.39996323
    u = (i+.5)/count
    r = np.sqrt(u)
    rays = np.column_stack((r*np.cos(az), np.sqrt(1-u), r*np.sin(az)))
    tint = np.zeros_like(pos)
    sky = np.zeros(len(pos), 'f')
    weights = rays[:,1]**5
    for start in range(0,len(pos),2048):
        batch = pos[start:start+2048]
        hit = cast(scene, np.repeat(batch,count,axis=0), np.tile(rays,(len(batch),1)))
        tri = hit['primID']
        missed = tri<0
        end = start+len(batch)
        sky[start:end] = (missed.reshape(-1,count)*weights).sum(1)/weights.sum()
        bounce = albedo[tri] / (1 + .002*hit['tfar'][:,None].clip(0,100)**2)
        bounce[missed] = 0
        tint[start:end] = bounce.reshape(-1,count,3).mean(1)
    return sky, tint


def area(scene, sources, pos, ground, samples):
    # Integrate each rectangle with visibility evaluated up to its emitter.
    # A smooth roll-off at the light radius avoids hard cutoffs.
    left, right = np.zeros_like(pos), np.zeros_like(pos)
    for light in sources:
        o,u,v = (np.array(light[key], 'f') for key in ('p','u','v'))
        radius = light['reach']
        ii = np.nonzero(((pos-o)**2).sum(1)<radius**2)[0]
        if not len(ii):
            continue
        pts = pos[ii]
        lamp, strip = light['type']=='lamp', light['type']=='strip'
        color = np.asarray(light['color'],'f')*light['power']
        normal = np.cross(u,v)
        normal /= np.linalg.norm(normal)
        n = samples if lamp else samples*2
        accum = np.zeros((len(ii),2),'f')
        for k in range(n):
            target = o+u*(2*(k+.5)/n-1)+v*(2*((k*.618033989+.5/n) % 1)-1)
            diff = target-pts
            dist = np.maximum(.001,np.sqrt((diff*diff).sum(1)))
            l = diff/dist[:,None]
            visible = cast(scene,pts,l)['tfar']>dist-.045
            up = l[:,1].clip(0,1)
            side = l[:,0]
            if lamp:
                # Downward fixture tilted towards the running lanes.
                pattern = np.maximum(0,up*.952+side*light['side']*.306)**2
            elif strip:
                pattern = up**3
            else:
                facing = np.sum(-l*normal, axis=1).clip(0,1)
                pattern = .18+.82*facing
                if light['type']=='board':
                    pattern += .24
                pattern *= np.clip(facing/.35,0,1)
            fade = (1-dist/radius).clip(0,.35)/.35
            strength = pattern*fade*fade*(3-2*fade)*visible/(dist**2+(3 if lamp else 9))
            if ground:
                accum[:,0] += strength*up
            else:
                accum[:,0] += strength*(.15+.72*np.maximum(-side,0)+.33*up)
                accum[:,1] += strength*(.15+.72*np.maximum(side,0)+.33*up)
        left[ii] += np.outer(accum[:,0],color/n)
        right[ii] += np.outer(accum[:,1],color/n)
    return left,right


def plane(n, m, width, y, axis):
    end = 76+(np.arange(m)+.5)*208/m
    across = (np.arange(n)+.5)*width/n-width*.5
    x,z = np.meshgrid(across,-end)
    x += np.asarray(axis)[:,None]
    return np.column_stack((x.ravel(),np.full(x.size,y),z.ravel())).astype('f')


def encode(rgb, sky, shape, blur):
    data = np.column_stack((rgb,sky)).reshape(*shape,4)
    data = gaussian_filter(data,(blur,blur,0))
    print(shape,'RGB',data[:,:,:3].mean((0,1)).round(2),
          'sky',np.percentile(data[:,:,3],[5,50,95]).round(2),flush=True)
    data[:,:,:3] = np.sqrt(data[:,:,:3]/3.)
    return (data.clip(0,1)*255).round().astype('u1')


def bake(path, samples):
    layout = json.loads(subprocess.check_output(['node','-e',LAYOUT,str(DEPTH)],cwd=ROOT))
    scene, mesh, reflectance = load_scene(layout)
    atlas = np.empty((DEPTH*2,WIDTH,4),dtype='u1')
    axis = np.array(layout['axis'])
    pos = plane(WIDTH,DEPTH,22,.026,axis)
    sky,bounce = sky_term(scene,reflectance,pos,samples*6)
    direct,_ = area(scene,layout['lights'],pos,True,samples)
    road = direct + bounce*.79
    atlas[:DEPTH] = encode(road,sky,(DEPTH,WIDTH),.89)
    half = DEPTH//2,WIDTH//2
    for layer,y in enumerate([1.13,3.54,7.23]):
        pos = plane(half[1],half[0],36,y,axis.reshape(-1,2).mean(1))
        sky,bounce = sky_term(scene,reflectance,pos,samples*4)
        l,r = area(scene,layout['lights'],pos,False,samples)
        l += bounce*.74
        r += bounce*.74
        if layer==0:
            atlas[DEPTH:DEPTH+half[0],:half[1]] = encode(l,sky,half,1.08)
            atlas[DEPTH:DEPTH+half[0],half[1]:] = encode(r,sky,half,1.08)
        else:
            start = half[1]*(layer-1)
            atlas[DEPTH+half[0]:,start:start+half[1]] = encode((l+r)*.5,sky,half,1.12)
    # The field is smooth along both axes. Store the integer residual,
    # modulo 256, instead of asking gzip to find two similar RGBA rows.
    # This is lossless and needs no additional texture or image decoder.
    header = struct.pack('<4sHH',b'R3D1',WIDTH,DEPTH*2)
    delta = atlas.copy()
    delta[:,1:] -= atlas[:,:-1]
    delta[1:] = delta[1:] - delta[:-1]
    raw = header+delta.tobytes()
    data = gzip.compress(raw,compresslevel=9,mtime=0)
    path.write_bytes(data)
    print(path.name,len(data),'bytes,',len(raw),'unpacked')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=DATA/'shinjuku-light.bin.gz')
    parser.add_argument('--samples',type=int,default=16)
    args = parser.parse_args()
    bake(args.out,args.samples)
