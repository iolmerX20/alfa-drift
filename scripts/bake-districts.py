"""Rebuild the R8 light field using only the public game.

python scripts/bake-districts.py  # needs Node 22, numpy, scipy and embreex
The 200 m reference has its own, unchanged high-density R3 atlas.
R8 has a 16 m gutter at each end of both districts and two columns of
half-metre road samples. X, elevation, tangent and pit flare are paired
16-bit quantities. This avoids separate GLSL copies of the course spline.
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
W, H = 96, 1616
LAYOUT = r"""
const fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(name+'.js','utf8')
function span(name,from,to){
 const js=read(name), start=js.indexOf(from),end=js.indexOf(to,start)
 if(start<0||end<=start)throw Error(from)
 return js.slice(start,end)
}
const ctx=vm.createContext({console:{warn:()=>{}}})
vm.runInContext(read('engine'),ctx)
vm.runInContext('const T=THREE, {sin,cos,abs,min,max}=Math,pi=Math.PI,LAP=3200;\n'+
 span('game','const localDist=', 'let city=group(S)')+
 ['circuit','roadside','shinjuku','shinjuku-light','districts','okutama'].map(read).join('\n'),ctx)
const make=vm.runInContext('('+function(n){
 const lots=[],land=[],trees=[]
 const register=(key,d,m,tile)=>lots.push({key,d,m:m.toArray(),tile})
 shinjukuLots(register);districtLots(register)
 const axis=Array.from({length:2*n},(_,j)=>{
  const t=(j+.5)/2,s=t<704?t-16:t+656
  return [s,X(s),hill(s),Math.tan(slope(s)),pitOffset(s)]
 })
 for(const side of [-1,1]){
  land.push(Array.from({length:1025},(_,i)=>okutamaSection(1256+i,side)))
  for(let a=1256;a<2280;a+=64){
   okutamaTrees(a,side,row=>trees.push(row))
   okutamaThickets(a,side,row=>trees.push(row))
  }
 }
 // Use the same four-metre roof sections as the service road, including
 // the curve and the uphill grade. The roof shadows are shared by all tiers.
 const roofs=[]
 for(const start of pitStarts)if(start<LAP){
  const edge=(s,x)=>[X(s)+x,hill(s)+4.57,-s]
  for(let a=start+72;a<start+104;a+=4)
   roofs.push([edge(a,9.18),edge(a,15.77),edge(a+4,15.77),edge(a+4,9.18)])
 }
 return {lots,lights:[...shinjukuSources(),...districtSources()],axis,land,trees,roofs}
}+')',ctx)
process.stdout.write(JSON.stringify(make(+process.argv[1])))
"""


def silhouettes(layout):
    side = np.asarray(layout['land'], dtype='f')[..., :3]
    quad = np.stack((side[:, :-1, :-1], side[:, :-1, 1:],
                     side[:, 1:, 1:], side[:, 1:, :-1]), axis=-2).reshape(-1, 4, 3)
    # Match the diagonal and winding of okutamaTerrain, also used by okutamaRoot.
    yield quad[:, [0, 3, 1, 3, 2, 1]].reshape(-1, 3, 3), [.027, .046, .05]
    # The punctured crowns have less coverage than solid cones.
    foliage = []
    for tree in layout['trees']:
        x, y, z, h, r = (tree[k] for k in ('x', 'y', 'z', 'height', 'radius'))
        for dx, dz in ((.66*r, 0), (0, .66*r)):
            foliage.append([[x-dx, y+h*.16, z-dz], [x+dx, y+h*.16, z+dz],
                            [x+tree['lean'], y+h, z]])
    yield np.asarray(foliage, 'f'), [.013, .046, .037]
    # Overhead service roofs, outside the through lanes.
    shade = np.asarray(layout['roofs'], 'f')
    yield shade[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3, 3), [.066, .091, .102]


def bake(out, samples):
    layout = json.loads(subprocess.check_output(['node', '-e', LAYOUT, str(H)], cwd=DATA.parents[1]))
    parts = light['read_parts'](DATA/'west-gate.glb.gz')
    print(len(layout['lots']), 'modules,', len(layout['trees']), 'trees', flush=True)
    scene, mesh, reflectance = light['load_scene'](layout, parts, silhouettes(layout))
    axis = np.array(layout['axis'])
    atlas = np.zeros((2*H, W+2, 4), dtype='u1')
    for layer, elevation in enumerate([.027, 1.13, 3.54, 7.23]):
        ground = layer == 0
        h, w, width = (H, W, 30) if ground else (H//2, W//2, 42)
        s, x, y = axis.reshape(h, -1, 5).mean(1).T[:3]
        grid = x[:, None]+3+width*((np.arange(w)+.5)/w-.5)
        pos = np.column_stack((grid.ravel(), np.repeat(y+elevation, w),
                               np.repeat(-s, w))).astype('f')
        sky, bounce = light['sky_term'](scene, reflectance, pos, samples*(6 if ground else 4))
        left, right = light['area'](scene, layout['lights'], pos, ground, samples)
        def pack(rgb):
            return light['encode'](rgb+bounce*(.79 if ground else .74), sky, (h, w), .81)
        if ground:
            atlas[:H, :W] = pack(left)
        elif layer == 1:
            atlas[H:H+h, :w] = pack(left)
            atlas[H:H+h, w:W] = pack(right)
        else:
            start = w*(layer-2)
            atlas[H+h:, start:start+w] = pack((left+right)*.5)
    packed = (axis[:, 1:]+[64, 0, 1, 0]) / [128, 64, 2, 8]
    assert np.min(packed) >= 0 and np.max(packed) <= 1
    atlas[:, W:] = np.ascontiguousarray((packed*65535).round(), '>u2').view('u1').reshape(2*H, 2, 4)
    header = struct.pack('<4sHH', b'R8D1', W+2, H*2)
    delta = atlas.copy()
    delta[:, 1:] -= atlas[:, :-1]
    delta[1:] -= delta[:-1]
    out.write_bytes(gzip.compress(header+delta.tobytes(), compresslevel=9, mtime=0))
    print(out.name, out.stat().st_size, 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=DATA/'districts.bin.gz')
    parser.add_argument('--samples', type=int, default=12)
    args = parser.parse_args()
    bake(args.out, args.samples)
