"""Bake the R9 deck and tunnel. Uses the same Embree integrator as R3/R8.

Run from the checkout with Node, NumPy, SciPy and embreex installed. Geometry,
luminaires, tunnel ends and road samples all come from the shipping scripts.
"""
import argparse
import gzip
import json
from pathlib import Path
import runpy
import struct
import subprocess
import numpy as np

light = runpy.run_path(str(Path(__file__).with_name('bake-shinjuku-light.py')))
DATA = light['DATA']
W, H = 96, 1344
LAYOUT = r"""
const fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(name+'.js','utf8')
const ctx=vm.createContext({console:{warn:()=>{}}})
vm.runInContext(read('engine'),ctx)
const game=read('game')
vm.runInContext('const T=THREE,{sin,cos,abs,min,max}=Math,pi=Math.PI,LAP=3200,clamp=(x,l,h)=>max(l,min(x,h));\n'+
 game.slice(game.indexOf('const localDist='),game.indexOf('let city=group(S)'))+'\n'+read('waterfront'),ctx)
const make=vm.runInContext('('+function(n){
 const data=waterfrontLayout()
 data.axis=Array.from({length:2*n},(_,j)=>{
  const t=(j+.5)/2,s=t<768?t+640:t+1440
  return [s,X(s),hill(s),Math.tan(slope(s)),0]
 })
 for(const [name,mesh] of [['box',new T.BoxGeometry()],['pipe',new T.CylinderGeometry(.5,.5,1,6)]]){
  data[name]={pos:Array.from(mesh.attributes.position.array),idx:Array.from(mesh.index.array)}
 }
 return data
}+')',ctx)
process.stdout.write(JSON.stringify(make(+process.argv[1])))
"""


def surfaces(layout):
    models = light['read_parts'](DATA/'waterfront.glb.gz')
    # Colour comes from packed sRGB swatches. Emissive rectangles are also
    # integrated as extended direct sources, separately from diffuse bounce.
    meshes = {}
    for key in ('box', 'pipe'):
        v = layout[key]
        meshes[key] = np.asarray(v['pos'], 'f').reshape(-1, 3)[np.asarray(v['idx']).reshape(-1, 3)]
    for p in layout['parts']:
        m = np.asarray(p['m'], 'f').reshape(4,4).T
        if p['tier'] or abs(m[0,3]) > 75 or p['key'] in ('Feeder','Derrick','Portainer'):
            continue
        if p['key'] in meshes:
            rgb = np.array([(p['c'] >> i) & 255 for i in (16,8,0)])/255
            color = rgb**2.2 * (.087 + p['k']*.12)
            yield meshes[p['key']] @ m[:3,:3].T + m[:3,3], color
        else:
            pos, tri, surf, tint, glow = models[p['key']]
            world = (pos @ m[:3,:3].T + m[:3,3])[tri]
            yield world, tint*(.091 + glow*.39 + surf[:,1:2]/120.)


def bake(out, samples):
    layout = json.loads(subprocess.check_output(['node', '-e', LAYOUT, str(H)], cwd=DATA.parents[1]))
    geom, rgb = [], []
    for faces, color in surfaces(layout):
        geom.append(faces)
        rgb.append(np.broadcast_to(color, (len(faces), 3)))
    triangles = np.ascontiguousarray(np.concatenate(geom), 'f')
    scene = light['rtcore_scene'].EmbreeScene()
    mesh = light['TriangleMesh'](scene, triangles)
    reflectance = np.ascontiguousarray(np.concatenate(rgb), 'f')
    axis = np.array(layout['axis'])
    print(len(triangles), 'triangles,', len(layout['lights']), 'lights', flush=True)
    atlas = np.zeros((2*H,W+2,4),dtype='u1')
    for layer, elevation in enumerate([.027,1.13,3.54,7.23]):
        ground = layer == 0
        h,w,width = (H,W,30) if ground else (H//2,W//2,42)
        s,x,y = axis.reshape(h,-1,5).mean(1).T[:3]
        grid = x[:,None]+3+width*((np.arange(w)+.5)/w-.5)
        pos = np.column_stack((grid.ravel(),np.repeat(y+elevation,w),np.repeat(-s,w))).astype('f')
        sky, bounce = light['sky_term'](scene,reflectance,pos,samples*(6 if ground else 4))
        left, right = light['area'](scene,layout['lights'],pos,ground,samples)
        def pack(rgb):
            return light['encode'](rgb+bounce*(.79 if ground else .74),sky,(h,w),.81)
        if ground:
            atlas[:H,:W] = pack(left)
        elif layer == 1:
            atlas[H:H+h,:w] = pack(left)
            atlas[H:H+h,w:W] = pack(right)
        else:
            start = w*(layer-2)
            atlas[H+h:,start:start+w] = pack((left+right)*.5)
        print('layer',layer,'at',elevation,'m',flush=True)
    packed = (axis[:,1:]+[64,0,1,0]) / [128,64,2,8]
    assert np.min(packed)>=0 and np.max(packed)<=1
    atlas[:,W:] = np.ascontiguousarray((packed*65535).round(),'>u2').view('u1').reshape(2*H,2,4)
    header = struct.pack('<4sHH',b'R9D1',W+2,H*2)
    delta = atlas.copy()
    delta[:,1:] -= atlas[:,:-1]
    delta[1:] -= delta[:-1]
    out.write_bytes(gzip.compress(header+delta.tobytes(),compresslevel=9,mtime=0))
    print(out.name,out.stat().st_size,'bytes')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=DATA/'waterfront.bin.gz')
    parser.add_argument('--samples',type=int,default=16)
    args=parser.parse_args()
    bake(args.out,args.samples)
