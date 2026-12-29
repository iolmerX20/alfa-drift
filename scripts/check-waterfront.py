"""Exercise the two R9 districts, fallback loading and both mirrors of the finale.
Use Python Playwright, with CHROMIUM_PATH set to a local browser if needed.
"""
import gzip
import json
import os
import struct
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
DATA = PUBLIC / 'art/metro'


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def assets():
    atlas = gzip.decompress((DATA/'waterfront.bin.gz').read_bytes())
    assert struct.unpack_from('<4sHH', atlas) == (b'R9D1', 98, 2688)
    assert len(atlas) == 8+98*2688*4
    glb = gzip.decompress((DATA/'waterfront.glb.gz').read_bytes())
    magic, version, size, n, kind = struct.unpack_from('<4sIII4s', glb)
    assert (magic, version, size, kind) == (b'glTF', 2, len(glb), b'JSON')
    doc = json.loads(glb[20:20+n])
    assert {m['name'] for m in doc['meshes']} == {
        'Beacon', 'Saddle', 'Refuge', 'Turbine', 'Caisson', 'Portainer', 'Feeder', 'Derrick'}
    triangles = 0
    for m in doc['meshes']:
        p, = m['primitives']
        attrs = p['attributes']
        assert {'POSITION', 'NORMAL', 'COLOR_0', '_SURFACE', '_GLOW'} == set(attrs)
        assert len({doc['accessors'][i]['count'] for i in attrs.values()}) == 1
        a = doc['accessors'][p['indices']]
        assert a['count'] % 3 == 0
        triangles += a['count']//3
    return triangles


def start(browser, url, variant='normal'):
    errors = []
    quality = 0 if variant == 'low' else 2
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:550]) if m.type == 'error'
            and not m.location['url'].endswith('/favicon.ico') else None)
    if variant == 'missing':
        page.route('**/waterfront.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    if variant in ('glb', 'bin'):
        page.route('**/art/metro/waterfront.'+variant+'.gz*', lambda r: r.fulfill(body=b'Broken stream'))
    if variant == 'delayed':
        page.add_init_script(r"""const realFetch=window.fetch
          window.waiting9=0
          const hold=new Promise(resolve=>window.release9=resolve)
          window.fetch=(url,...args)=>/waterfront\.(bin|glb)/.test(String(url))
            ?(waiting9++,hold.then(()=>realFetch(url,...args))):realFetch(url,...args)""")
    if variant == 'low':
        page.add_init_script("""window.imageUploads9=new WeakMap()
          for(const method of ['texSubImage2D','texImage2D']){
            const proto=WebGL2RenderingContext.prototype,original=proto[method]
            proto[method]=function(...args){
              const image=args.at(-1)
              if(image instanceof HTMLImageElement){
                if(!imageUploads9.has(image))imageUploads9.set(image,[])
                imageUploads9.get(image).push([bootMenu.loading,image.width,image.height])
              }
              return original.apply(this,args)
            }
          }""")
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','{quality}')
      localStorage.setItem('midnight-model','3')
      let seed=78167;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    page.goto(url+('?r9=0' if variant == 'off' else ''), timeout=90000)
    if variant == 'delayed':
        page.wait_for_function('waiting9===2 && collection?.level===2 && models.every(Boolean)', polling=80)
        page.wait_for_function('gridReady51', polling=80, timeout=80000)
        assert page.evaluate("bootMenu.loading && !$('start').disabled && !route9.ready && !route9.root.visible && route10.ready")
        page.evaluate("$('start').click();choose(3);$('lap2').click();$('raceGo').click()")
        assert page.evaluate("mode==='play' && laps===2 && !garageOpen && !route9.ready && !route9.root.visible")
        assert page.evaluate("districtAmount(0)===1 && districtAmount(3198)===1 && districtAmount(925)===0 && districtAmount(2370)===0")
        page.evaluate('release9()')
    page.wait_for_function("""q=>typeof route9!=='undefined'&&!bootMenu.loading&&!!staging.ready&&
        collection?.level===q&&!!models[0]&&!!models[2]&&!!models[3]&&shinjuku.ready&&
        streetLight.ready&&streetRoad.ready&&(!q||metro.ready)&&okutama.ready&&streetLight.extension()===1""",
        arg=quality, polling=100, timeout=80000)
    page.evaluate("""() => {
      if(mode==='home'){garageView(false);choose(3);$('lap2').click();begin(0)}
      if(sfx)$('sound').click()
      window.check9=(ok,what)=>{if(!ok)throw Error(what+' at '+d+' / '+metro.quality)}
      window.checkSign9=active=>{
       const lift=active?1.8:0
       for(const at of [670,3870]){
        const rack=spans.find(s=>s.at===at).p
        const posts=rack.children.filter(m=>m.geometry?.parameters?.height===8.35)
        check9(posts.length===2&&(rack.userData.bayLift||0)===lift,'Tokyo Bay gantry')
        for(const post of posts){
         const ground=hill(at-post.position.x*sin(slope(at)))-hill(at)
         const half=post.scale.y*8.35/2
         check9(Math.abs(post.position.y-half-(-.635+ground))<1e-6,'gantry foot')
         check9(Math.abs(post.position.y+half-(7.715+lift))<1e-6,'gantry head')
        }
        check9(rack.children.some(m=>m.position.z===.397&&Math.abs(m.position.y-6.98-lift)<1e-6),'gantry face')
       }
      }
      window.step9=(s,t=34,v=0)=>{
       d=s;x=1.14;view=v;speed=51;clock=t;angle=move=0;bot=[d+21,d+38];race(0);camera(t)
       const gl=R.getContext()
       check9(!gl.getError()&&!gl.isContextLost(),'WebGL')
      }
    }""")
    return page, errors


GEOMETRY = """() => {
 const {root,batches,lights,atlas,models}=route9
 check9(route9.ready&&!route9.failed&&route9.enabled.value===1,'loading')
 checkSign9(true)
 check9(atlas.value.image.width===98&&atlas.value.image.height===2688,'field')
 check9(lights.every(o=>o.waterfront&&o.p.every(Number.isFinite)),'luminaires')
 const layout=waterfrontLayout(route9.moving,route9.passages),all=k=>layout.parts.filter(o=>o.key===k)
 const counts=Object.fromEntries(Object.keys(models).map(k=>[k,all(k).length]))
 check9(counts.Beacon===5&&counts.Saddle===120&&counts.Refuge===11&&counts.Turbine===14&&
    counts.Portainer===8&&counts.Feeder===4&&counts.Derrick===2,'module counts '+JSON.stringify(counts))
 check9(batches.reduce((n,b)=>n+b.o.count,0)===layout.parts.length,'lost instances')
 const point=(m,x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(new T.Matrix4().fromArray(m))
 let berthClearance=Infinity
 for(const {m} of all('Feeder')){
  check9(m[13]===-2&&m[1]===0&&m[9]===0,'ship waterline')
  const hull=models.Feeder.getAttribute('position'),v=new T.Vector3()
  const tx=new T.Matrix4().fromArray(m)
  for(let j=0;j<hull.count;j++){
   v.fromBufferAttribute(hull,j).applyMatrix4(tx)
   berthClearance=Math.min(berthClearance,Math.abs(v.x-X(-v.z))-16,v.x+58,88-v.x)
  }
 }
 check9(berthClearance>2,'quay or cable clearance '+berthClearance)
 check9(all('Derrick').every(({m})=>all('Feeder').some(b=>b.m.every((n,j)=>n===m[j]))),'displaced boom')
 const ends=all('pipe').filter(o=>o.k===.17&&-o.m[14]<1400)
 const feet=all('Saddle').map(o=>point(o.m,0,1.81,1))
 const tops=[]
 for(const o of all('Beacon'))for(let i=0;i<6;i++)for(const s of [-1,1])for(const e of [-1,1]){
  const h=14.5+2.55*i
  tops.push(point(o.m,s*(13.25-.18*h),h-.3,e*(3.14-.02225*(h-1.7))))
 }
 const endPoints=ends.flatMap(o=>[-.5,.5].map(y=>point(o.m,0,y,0)))
 const gap=Math.max(...feet.concat(tops).map(p=>Math.min(...endPoints.map(q=>q.distanceTo(p)))))
 check9(ends.length===240&&gap<1e-5,'detached stays '+gap)
 const cells=all('box').filter(o=>o.f===3&&o.c===0xb6b7b2)
 const openings=route9.passages?serviceTunnels50:[]
 check9(cells.length===120+counts.Refuge-openings.length,'ceramic cells')
 if(route9.passages){
  const closed=waterfrontLayout(route9.moving,false)
  check9(openings.length===6&&closed.parts.length-layout.parts.length===8*openings.length,'cut lining and back wall only')
 }
 // Raycast the lower part of every door. A continuous base strip used to
 // cover the handle and both leaves of the door in the maintenance recess.
 const ray=new T.Raycaster(),parts=batches.filter(b=>!b.port).map(b=>b.o)
 root.position.z=0;root.updateMatrixWorld(true)
 for(const [i,s] of openings){
  const a=2260+8*i
  ray.set(new T.Vector3(X(a),hill(a)+2.6,-a),new T.Vector3(s,0,0));ray.far=12
  check9(!ray.intersectObjects(parts,false).length,'blocked passage '+i)
  ray.set(new T.Vector3(X(a),hill(a)+.56,-a),new T.Vector3(s,0,0))
  const rail=ray.intersectObjects(parts,false)[0]
  check9(rail&&rail.distance<10,'lost safety rail '+i)
 }
 for(const o of all('Refuge')){
  const origin=point(o.m,-.78,1.31,.61),aim=point(o.m,0,1.31,.61)
  ray.set(origin,aim.sub(origin).normalize());ray.far=1.04
  const hit=ray.intersectObjects(parts,false)[0]
  check9(hit?.object.name.startsWith('R9/Refuge/'),'obscured door '+o.m[14]+' '+hit?.object.name)
 }
 // The last two columns encode road position, elevation and tangent.
 const {data,width}=atlas.value.image
 let error=0
 for(let j=0;j<2688;j++){
  const t=(j+.5)/2,s=t<768?t+640:t+1440
  const at=(width*j+96)*4
  const read=i=>(256*data[at+2*i]+data[at+2*i+1])/65535
  error=Math.max(error,Math.abs(128*read(0)-64-X(s)),Math.abs(64*read(1)-hill(s)),
   Math.abs(2*read(2)-1-Math.tan(slope(s))))
 }
 check9(error<.001,'atlas axis '+error)
 return {counts,lights:lights.length,instances:layout.parts.length,batches:batches.length,signs:layout.signs.length,
  sockets:ends.length,maxSocketGap:gap,maxAxisError:error}
}"""

ROUTE = """q=>{
 const {root,bay,tube,batches,water}=route9
 const ids=batches.map(b=>b.o.uuid).join()
 const anchors=[176,638,671,672,673,752,896,914,970,1040,1184,1312,1375,1376,1377,1550,
  2200,2242,2255,2256,2257,2263,2292,2350,2390,2496,2670,2710,2735,2736,2737,2776,3199]
 const passes=[]
 const first=new Map()
 for(const base of [0,LAP]){
  let maxWeightGap=0
  for(const a of anchors){
   step9(base+a,34,base?1:0)
   const z=zone(a),expected=districtAmount(d-districtOrigin(d))
   maxWeightGap=Math.max(maxWeightGap,Math.abs(streetLight.weight-expected),Math.abs(streetRoad.inside-expected))
   if(z===1||z===3){
    check9(root.visible&&root.position.z===-base&&bay.visible===(z===1)&&tube.visible===(z===3),'region')
    check9(water.sea.visible===(z===1),'sea clipping')
    if(z===1){
     check9(water.sea.material.uniforms.hasEcho9.value===Number(q>0),'water pass')
     if(q)check9(water.target.width===(q===2?576:320),'water resolution')
     check9(batches.every(b=>!b.port||b.tier>q||b.chunk<a||b.o.visible),'missing skyline')
    }
    const sig=batches.filter(b=>b.o.visible).map(b=>b.o.name+':'+b.o.count).join()
    if(!base)first.set(a,sig)
    else check9(sig===first.get(a),'lap batching')
   }
   for(const {p,bay:legacySea,tube:legacyTube} of blocks){
    if(![1,3].includes(zone(p.dist)))continue
    check9(!legacySea.visible&&!legacyTube.visible&&p.userData.waterfront,'legacy shell')
    check9(p.userData.groups.every(g=>!g.mesh.visible),'old rails')
    check9(!p.children.some(o=>o.isSprite&&o.visible),'old lamps')
   }
   check9(!spans.some(o=>o.p.userData.oldPortal&&o.p.visible),'old portal')
   if(a>=2200&&a<2777)check9(weather.u.rain.value===(z===3?0:weatherAt(clock).rain),'rain boundary')
   if(a===2390){
    const floor=streetRoad.localWater(X(d)+x,d,1,weather.u.cover.value)
    check9(!floor.exposure&&!floor.pooling&&floor.amount<.05,'wet interior')
   }
   if(a===3199)check9(!root.visible,'return to start')
  }
  check9(maxWeightGap<.00001,'light or surface '+maxWeightGap)
  passes.push({base,anchors:anchors.length,maxWeightGap})
 }
 check9(ids===batches.map(b=>b.o.uuid).join()&&city.children.filter(o=>o.name==='R9/Waterfront').length===1,'duplicates')
 const sky=weatherAt
 const waterLog=[]
 try{
  weatherAt=()=>sky(34)
  for(const base of [0,LAP]){
   weather.reset()
   let last=1,jump=0
   const readings=[]
   for(let i=0;i<=512;i++){
    const a=2253+i;clock=34+i/51;d=base+a;speed=51;x=1.14;view=0
    put(hero,d,x,0);weather.update()
    const value=weather.u.wet.value,inside=a>=2256&&a<2736
    check9(weather.u.rain.value===(inside?0:sky(34).rain),'rain leak')
    check9(value>.83&&value<=1&&(!inside||value<=last),'car film')
    jump=Math.max(jump,Math.abs(value-last));last=value
    if([2255,2256,2298,2390,2735,2736,2752].includes(a))readings.push([a,value,weather.u.rain.value])
   }
   check9(last===1&&jump<.015,'water rebuilt in one frame '+jump)
   waterLog.push({base,jump,readings})
  }
 }finally{weatherAt=sky}
 return {q,passes,waterLog,children:root.children.length}
}"""

SPLIT = """()=>{
 const water=fork.children.find(o=>o.material?.uniforms?.sceneMap)
 const deck=fork.children.find(o=>o.material?.uniforms?.mirrorMap&&o.material.uniforms.carA)
 const below=fork.getObjectByName('Below_structure'),bases=fork.getObjectByName('Below_R9_caissons')
 const stays=fork.getObjectByName('Upper_R9_stays')
 check9(below&&bases?.count===20&&stays?.count===64,'rigging')
 check9(fork.children.filter(o=>o.name==='Upper_legacy_stays').every(o=>!o.visible),'old lines')
 const render=R.render,records=[]
 let frame
 R.render=function(scene,eye){
  const to=R.getRenderTarget(),pass=to===reflection?'deck':to?.texture===water.material.uniforms.sceneMap.value?'water':null
  if(pass){
   const names=[]
   fork.traverseVisible(o=>{if(o.name)names.push(o.name)})
   const upper=names.filter(s=>s.startsWith('Upper_')),lower=names.filter(s=>s.startsWith('Below_'))
   check9(upper.includes(stays.name)&&upper.length>=2,'missing upper works')
   check9(pass==='deck'?lower.length===0:lower.includes(bases.name),'wrong reflection layer')
   check9(!deck.visible&&!water.visible&&hero.visible&&rivalCar.visible,'reflection feedback')
   records.push({frame,pass,upper,lower})
  }
  return render.call(this,scene,eye)
 }
 try{
  for(const t of [0,1.9,3.8,5.9,7.4,8.35]){
   frame=t;C.fov=crossing.move(t);C.updateProjectionMatrix();crossing.reflectDeck()
   check9(below.visible&&water.visible&&deck.visible&&hero.visible&&rivalCar.visible,'pass cleanup')
   R.render(S,C)
  }
 }finally{R.render=render}
 check9(records.length===12&&records.every((r,i)=>r.pass===(i%2?'water':'deck')),'missing pass')
 check9(!R.getContext().getError()&&!R.getContext().isContextLost(),'fork WebGL')
 return records
}"""


def run(browser, url):
    page, errors = start(browser, url)
    report = dict(geometry=page.evaluate(GEOMETRY), profiles=[], fallback={})
    for q in (2, 0, 1, 2):
        if q != page.evaluate('metro.quality'):
            page.evaluate("""q=>{
              $('worldDetail').value=String(q)
              $('worldDetail').dispatchEvent(new Event('change'))
            }""", q)
            page.wait_for_function('q=>collection?.level===q&&metro.quality===q', arg=q,
                                   polling=100, timeout=80000)
        report['profiles'].append(page.evaluate(ROUTE, q))
    page.evaluate("() => {clock=34;speed=36;done=34;bot=[FINISH+1,FINISH-1];conclude()}")
    page.wait_for_function("mode==='split' && fork.userData.viaduct", polling=100)
    report['split'] = page.evaluate(SPLIT)
    assert not errors, errors
    page.close()
    page, errors = start(browser, url, 'low')
    report['coldLow'] = page.evaluate("""()=>{
      check9(route9.ready&&metro.quality===0,'cold start on Low')
      const picture=stoneMap.image,uploads=imageUploads9.get(picture)
      check9(picture.width>1&&uploads?.length===1&&uploads[0][0],'rock image before menu')
      for(const s of [672,910,912,914,970,1080,2256,4114])step9(s,34,1)
      check9(uploads.length===1&&picture===stoneMap.image,'rock texture reused')
      return {uploads}
    }""")
    assert not errors, errors
    page.close()
    for variant in ('off', 'missing', 'glb', 'bin', 'delayed'):
        page, errors = start(browser, url, variant)
        result = page.evaluate(r"""()=>{
          const active=!!route9?.ready
          checkSign9(active)
          for(const a of [970,2390,4170,5590]){
           step9(a)
           const box=blocks.find(b=>Math.abs(b.p.dist-a)<8.1)
           check9(box&&(zone(a)===1?box.bay:box.tube).visible!==active,'fallback mesh')
           check9(streetLight.weight===Number(active)&&streetRoad.inside===Number(active),'fallback light')
          }
          return {active,failed:!!route9?.failed,attempts:performance.getEntriesByType('resource')
            .filter(r=>r.name.includes('/art/metro/waterfront.')).length}
        }""")
        assert result['active'] == (variant == 'delayed'), (variant, result)
        assert result['failed'] == (variant in ('glb', 'bin')), (variant, result)
        assert result['attempts'] == (0 if variant in ('off', 'missing') else 2), (variant, result)
        assert not errors, (variant, errors)
        report['fallback'][variant] = result
        page.close()
    return report


if __name__ == '__main__':
    triangles = assets()
    ThreadingHTTPServer.request_queue_size = 64
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(PUBLIC)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                args=['--enable-unsafe-swiftshader', '--no-proxy-server'])
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}/race.html')
                print(json.dumps(dict(triangles=triangles, **result), indent=2))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
