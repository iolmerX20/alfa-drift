"""Rebuild the R10 road and vehicle light field from public geometry.

Run with Node, NumPy, SciPy and embreex. The same four layers, half-metre
spline and 16-bit channels as in R8/R9 are used. The first 512 m contain the
city and its two gutters. Two 80 m windows cover the service canopies.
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
west = runpy.run_path(str(Path(__file__).with_name('bake-districts.py')))
DATA = light['DATA']
W, H = 96, 672
LAYOUT = r"""
const fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(name+'.js','utf8')
const ctx=vm.createContext({console:{warn:()=>{}}})
vm.runInContext(read('engine'),ctx)
const game=read('game')
vm.runInContext('const T=THREE,{sin,cos,abs,min,max}=Math,pi=Math.PI,LAP=3200,clamp=(x,l,h)=>max(l,min(x,h));\n'+
 game.slice(game.indexOf('const localDist='),game.indexOf('let city=group(S)'))+
 ['circuit','roadside','shinjuku','shinjuku-light','districts','okutama','waterfront','akasaka','service'].map(read).join('\n'),ctx)
const make=vm.runInContext('('+function(n){
 const data=akasakaLayout(),tube=waterfrontLayout()
 data.axis=Array.from({length:2*n},(_,j)=>{
  const t=(j+.5)/2,s=t<512?t+2712:t<592?t-136:t+1368
  return [s,X(s),hill(s),Math.tan(slope(s)),pitOffset(s)]
 })
 data.box={pos:Array.from(new T.BoxGeometry().attributes.position.array),idx:Array.from(new T.BoxGeometry().index.array)}
 // Keep real neighbouring geometry in the gutters at 2736 and 3200.
 data.parts.push(...tube.parts.filter(p=>-p.m[14]>2672&&p.key==='box'))
 data.lights.push(...tube.lights.filter(p=>p.at>=2672))
 data.lots=[]
 districtLots((key,d,m,tile)=>{
  if(d<64){m.elements[14]-=LAP;data.lots.push({key,d:d+LAP,m:m.toArray(),tile})}
  if(d>=304&&d<=528)data.lots.push({key,d,m:m.toArray(),tile})
 })
 for(const light of districtSources()){
  if(light.oldBay)continue
  if(light.at<64){light.p[2]-=LAP;data.lights.push(light)}
  if(light.at>304&&light.at<528||light.at>1900&&light.at<2100)data.lights.push(light)
 }
 data.land=[];data.trees=[]
 for(const side of [-1,1]){
  data.land.push(Array.from({length:193},(_,i)=>okutamaSection(1904+i,side)))
  for(let a=1896;a<2100;a+=64){
   okutamaTrees(a,side,row=>data.trees.push(row))
   okutamaThickets(a,side,row=>data.trees.push(row))
  }
 }
 return data
}+')',ctx)
process.stdout.write(JSON.stringify(make(+process.argv[1])))
"""


def surfaces(layout):
    models = light['read_parts'](DATA/'akasaka.glb.gz')
    models.update(light['read_parts'](DATA/'line.glb.gz'))
    models.update(light['read_parts'](DATA/'urban.glb.gz'))
    models.update(light['read_parts'](DATA/'summit.glb.gz'))
    # Project pit cuttings and vegetation with the same proxy triangles as R8.
    silhouettes = west['silhouettes'](layout)
    yield next(silhouettes)
    yield next(silhouettes)
    v = layout['box']
    box = np.asarray(v['pos'], 'f').reshape(-1, 3)[np.asarray(v['idx']).reshape(-1, 3)]
    for p in layout['parts']:
        m = np.asarray(p['m'], 'f').reshape(4,4).T
        if p['key'] == 'pane' or p['tier'] or abs(m[0,3]) > 75:
            continue
        if p['key'] == 'box':
            rgb = np.array([(p['c'] >> i) & 255 for i in (16,8,0)])/255
            color = rgb**2.2 * (.087 + p['k']*.12)
            yield box @ m[:3,:3].T + m[:3,3], color
        else:
            pos, tri, surf, tint, glow = models[p['key']]
            world = (pos @ m[:3,:3].T + m[:3,3])[tri]
            yield world, tint*(.091 + glow*.39 + surf[:,1:2]/120.)


def bake(out, samples):
    layout = json.loads(subprocess.check_output(['node', '-e', LAYOUT, str(H)], cwd=DATA.parents[1]))
    parts = light['read_parts'](DATA/'west-gate.glb.gz')
    scene, mesh, reflectance = light['load_scene'](layout, parts, surfaces(layout))
    axis = np.array(layout['axis'])
    assert len(reflectance) > 0 and reflectance.shape[1] == 3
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
    header = struct.pack('<4sHH',b'RAD1',W+2,H*2)
    delta = atlas.copy()
    delta[:,1:] -= atlas[:,:-1]
    delta[1:] -= delta[:-1]
    out.write_bytes(gzip.compress(header+delta.tobytes(),compresslevel=9,mtime=0))
    print(out.name,out.stat().st_size,'bytes')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=DATA/'akasaka.bin.gz')
    parser.add_argument('--samples',type=int,default=16)
    args=parser.parse_args()
    bake(args.out,args.samples)
