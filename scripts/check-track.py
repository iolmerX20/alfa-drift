"""Regression checks against the actual game in Chromium.
Run with Python Playwright, optionally setting CHROMIUM_PATH.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(page, expanded):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    # Step the actual physics clock manually. No online rooms or test hooks
    # are used by the shipped race.
    page.add_init_script('window.requestAnimationFrame = () => 0')
    route = '' if expanded else '?r8=0'
    page.goto(f'http://127.0.0.1:{server.server_port}/race.html{route}', timeout=90000)
    page.wait_for_function('!bootMenu.loading && !!models[0] && !!models[2]', polling=100)
    page.wait_for_function('offices[0].version>1 && spans.filter(s=>s.p.userData.bank!=null).length===4',polling=100)
    page.wait_for_function('metro.ready', polling=100, timeout=60000)
    if expanded:
        page.wait_for_function('okutama.ready && shinjuku.ready && route10.ready', polling=100)
        assert page.evaluate('Object.keys(metro.models).length===14 && !metro.models.cedar && !metro.models.basalt')
    else:
        assert page.evaluate('Object.keys(metro.models).length===16')
    for level, width in enumerate((768,960,1280)):
        assert page.evaluate('''level=>{
          const el=$('worldDetail')
          el.value=String(level);el.onchange()
          layout(795)
          const bridge=route9?.ready?
            route9.bay.visible&&route9.batches.some(b=>b.key==='Beacon'&&b.o.visible):
            city.children.some(o=>o.visible&&o.name.startsWith('span'))
          return [metro.quality,reflection.width,bridge]
        }''',level)==[level,width,expanded or level>0]
    assert page.evaluate('!!R.isWebGLRenderer'), 'WebGL unavailable'
    page.evaluate('garageView(false);choose(2);showroom.frame(1)')
    page.mouse.move(660,273)
    page.mouse.down()
    page.mouse.move(848,273,steps=4)
    page.mouse.up()
    assert page.evaluate('showroom.frame(1.02); hero.rotation.y') > 0
    for model in [3,4,5,6,0,1,2]:
        page.evaluate("$('nextCar').click()")
        if model==6: page.wait_for_function("!!models[6]",polling=100)
        assert page.evaluate('choice===hero.rig.index ? choice : -1') == model
        assert page.evaluate("$('bottles').childElementCount") == (3 if model in (3,4) else 4)
    page.evaluate("$('raceGo').click()")
    for w,h in [(393,852),(960,540)]:
        page.set_viewport_size(dict(width=w,height=h))
        # Deliberately hold the last HUD frame across a scene change.
        assert page.evaluate("instruments(1);getComputedStyle(fx).display!=='none'")
        assert page.evaluate("menu();garageView(false);getComputedStyle(fx).display==='none'")
        page.evaluate("$('raceGo').click()")
    assert page.evaluate("laps===1 && FINISH===3200 && gate.position.z===-3200")
    page.evaluate("menu();$('lap2').click();begin()")
    page.wait_for_function("displays.material.visible && needles.visible && detailV3.image.width===1024", polling=100)
    # Exercise the actual WebGL programs, not just the physics loop.
    page.evaluate("""() => {
      begin(0);clock=12;speed=20
      for(const at of [45,405,795,1550,2300,FINISH-32]){
        d=at;view=at===45?1:0;x=at===405?12:0
        layout(d);put(hero,d,x,0);approach();camera(12)
      }
      if(!gate.visible||hasPlayed||inFilm||portalScreen.visible||filmRequested)throw Error('unexpected finish portal')
      if(R.getContext().getError())throw Error('WebGL error')
      menu();$('lap2').click();begin()
    }""")
    report = page.evaluate('''() => {
 let mins={},out=[],counts={}
 function check(p,key,rad){
  const lateral=p.x-X(-p.z)
  const c=Math.abs(lateral)-rad-(lateral>0&&key!=='sign'?pitOffset(-p.z):0)
  mins[key]=Math.min(mins[key]??1000,c)
  counts[key]=(counts[key]??0)+1
  if((!Number.isFinite(c)||c<(key==='rail'?9:9.5))&&out.length<5)out.push([key,p.x,-p.z,c])
 }
 const seen=new Set(),inspected=new Set(),point=new T.Vector3()
 if(route9){
  if(!route9.ready)throw Error('Missing R9')
  const m=new T.Matrix4()
  for(const {o,key} of route9.batches){
   const v=o.geometry.attributes.position
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,m)
    for(let i=0;i<v.count;i++){
     point.fromBufferAttribute(v,i).applyMatrix4(m)
     const h=point.y-hill(-point.z)
     if(!Number.isFinite(point.x+h+point.z))throw Error('R9 non-finite '+key)
     if(h<-.05||h>4.1)continue
     const c=Math.abs(point.x-X(-point.z))
     const k='R9/'+key
     mins[k]=Math.min(mins[k]??1000,c)
     if(key==='Beacon')counts.bridge=(counts.bridge||0)+1
     if(c<(h<.06?8.47:9)&&out.length<5)out.push([k,-point.z,c,h])
    }
   }
  }
 }
 if(route10){
  if(!route10.ready||route10.bays.length!==2)throw Error('Missing R10')
  const m=new T.Matrix4()
  for(const {o,key,site} of route10.batches){
   const v=o.geometry.attributes.position
   counts['R10/'+key]=(counts['R10/'+key]||0)+o.count
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,m)
    function test(point){
     const a=-point.z,h=point.y-hill(a),x=point.x-X(a)
     if(!Number.isFinite(x+h+a))throw Error('R10 non-finite '+key)
     if(h<-.05||h>(site?4.53:4.1))return
     const c=Math.abs(x),k='R10/'+key
     mins[k]=Math.min(mins[k]??1000,c)
     // Leave room for the high camera as well as a rolling Roadster.
     const lane=site&&x>9.06&&x<15.61
     if((c<(h<.06?8.47:9)||lane)&&out.length<5)out.push([k,a,c,h])
    }
    for(let i=0;i<v.count;i++)test(point.fromBufferAttribute(v,i).applyMatrix4(m))
    if(site){
     // A diagonal brace can cross the envelope with both ends outside it.
     // Sample all three edges of each triangle along the curved approach.
     const idx=o.geometry.index.array,a=new T.Vector3(),b=new T.Vector3()
     for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
      a.fromBufferAttribute(v,idx[i+k]).applyMatrix4(m)
      b.fromBufferAttribute(v,idx[i+(k+1)%3]).applyMatrix4(m)
      const n=Math.ceil(a.distanceTo(b)/.08)
      for(let j=1;j<n;j++)test(point.lerpVectors(a,b,j/n))
     }
    }
   }
  }
 }
 function inspect(o){
  if(!o.name.startsWith('v3/')||!o.isMesh||inspected.has(o))return
  inspected.add(o)
  const pos=o.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
   const a=-point.z,h=point.y-hill(a)
   if(!Number.isFinite(point.x+h+a))throw Error('Invalid vertex '+o.name)
   if(h<0||h>4.1)continue
   const c=Math.abs(point.x-X(a))
   mins[o.name]=Math.min(mins[o.name]??1000,c)
   if(c<9&&out.length<5)out.push([o.name,a,c,h])
  }
 }
 for(let at=0;at<FINISH;at+=16){
  layout(at)
  for(const root of city.children)if(root.visible&&/^(span|rail|pit|vault|ridge|cedar)[0-9]/.test(root.name)){
   root.updateMatrixWorld(true)
   root.traverseVisible(inspect)
  }
  for(const {p,ridge,bay,tube,town} of blocks){
   const a=p.dist;if(a<0||a>FINISH||seen.has(a))continue
   p.updateMatrixWorld(true);seen.add(a)
   for(const {parts,mesh} of p.userData.groups)for(const part of parts){
    if(part.scale.y>5)check(p.localToWorld(part.position.clone()),'lamp',.1)
    if(part.scale.z>10&&part.scale.x<.6)for(const z of [-.5,0,.5]){
      const v=new T.Vector3(0,0,z);v.applyMatrix4(part.matrix);check(p.localToWorld(v),'rail',part.scale.x/2)
    }
   }
   if(town.visible)for(const el of town.children){
    const panel=el.userData.displays?.face
    if(!panel||!el.visible)continue
    const v=panel.geometry.attributes.position
    for(let i=0;i<v.count;i++){
     const pt=panel.localToWorld(new T.Vector3().fromBufferAttribute(v,i))
     check(pt,'displays',0)
     if(pt.y-hill(-pt.z)<4.2)throw Error('low shop sign '+a)
    }
   }
   if(ridge.visible)for(const item of ridge.children){
    const v=item.geometry.attributes.position
    for(let i=0;i<v.count;i++){
     const pt=item.localToWorld(new T.Vector3().fromBufferAttribute(v,i))
     check(pt,item.material===rock?'rock':'trees',0)
    }
   }
   if(bay.visible)for(const b of bay.children)if(b.scale.y>5&&b.scale.x<2)for(let f=-.5;f<=.5;f+=.025){
    const v=b.localToWorld(new T.Vector3(0,f,0))
    check(v,'bridge',b.scale.x*.5)
   }
  }
 }
 for(const p of adGroups.values())for(const item of p.children)if(item.scale.y>2&&item.geometry===cube)check(item.getWorldPosition(new T.Vector3()),'ad',item.scale.x*.5)
 // Include the actual stepped planters, extended canopy and stair rails.
 for(const {p} of spans)if(p.userData.bank!=null){
  p.updateMatrixWorld(true)
  p.traverse(el=>{
   if(!el.isMesh)return
   const geom=el.geometry
   if(!geom.boundingBox)geom.computeBoundingBox()
   const {min,max}=geom.boundingBox,m=new T.Matrix4()
   for(let i=0;i<(el.isInstancedMesh?el.count:1);i++){
    if(el.isInstancedMesh)el.getMatrixAt(i,m)
    for(const x of [min.x,max.x])for(const z of [min.z,max.z])for(const y of [min.y,max.y]){
     check(el.localToWorld(new T.Vector3(x,y,z).applyMatrix4(m)),'office',0)
    }
   }
  })
 }else p.traverse(el=>{
  if(el.geometry?.type==='CylinderGeometry'||el.geometry===cube&&el.scale.y>4&&el.scale.x<2)
   check(el.getWorldPosition(new T.Vector3()),'sign',el.geometry===cube?el.scale.x*.5:.23)
 })
 if(okutama?.ready)for(const c of okutama.chunks){
  for(const [item,key] of [[c.land,'rock'],[c.crowns,'trees'],[c.fans,'trees'],[c.floor,'scree']]){
   const v=item.geometry.attributes.position
   for(let i=0;i<v.count;i++)check(point.fromBufferAttribute(v,i),key,0)
  }
 }
 return {mins,out,counts,ads:adGroups.size,blocks:seen.size}
}''')
    print(report)
    assert report['blocks'] == 401
    legacy = ()
    if not expanded:
        legacy = ('service','pylon','stays','parapet','tunnel','alarm','basalt','cedar')
    else:
        assert report['counts']['scree'] > 0
        assert 'v3/service' not in report['mins']
        assert all('R10/'+k in report['counts'] for k in ('AkasakaTower','StudioBay','PeakTruss','PowerUnit','Signals'))
        assert all('R9/'+k in report['mins'] for k in ('Beacon','Saddle','Refuge','box','pipe'))
    assert all('v3/'+name in report['mins'] for name in legacy)
    assert not report['out'], report['out']
    assert all(report['counts'].get(k) for k in ('bridge','rail','lamp','rock','trees','ad','sign','office','displays'))
    results = []
    for model in range(7):
        results.append(page.evaluate('''id => {
  menu()
  $('lap'+(id%2+1)).click()
  choose(id);begin(0);
  if(laps!==1+id%2)throw Error('lap selection '+[id,laps,selectedLaps,FINISH])
  if(gate.position.z!==-FINISH||lapOf(FINISH)!==laps)throw Error('gate')
  keys.KeyW=1
  const tank=fuel/32
  for(let i=0;i<tank;i++){boost();nitro=0}
  if(fuel!==0)throw Error('reserve')
  let jumps=[]
  for(let frame=0;frame<60*360&&mode==='play';frame++){
   const prev=drivers.map(o=>o.jumps)
   // Use ordinary steering to avoid head-on collisions and
   // alternate between two safe lines as the next oncoming car approaches.
   const n=Math.max(0,trafficIndex(d)),lane=trafficLane[n%8]
   const target=Math.abs(lane)<2.2?-Math.sign(lane)*1.16:0
   const aim=target-x-lateralSpeed*.18-rack*.72
   keys.KeyD=Number(aim>.18);keys.KeyA=Number(aim<-.18)
   race(1/60)
   drivers.forEach((v,i)=>{if(v.jumps!==prev[i])jumps.push([Math.round(clock),v.car])})
  }
  if(mode!=='photo'||photo43.result.rank!==positionNow())throw Error('photo '+[id,mode,done])
  $('photoNext').click()
  if(!['end','split'].includes(mode)||!done)throw Error('finish '+[id,mode,d,damage,x,clock])
  return [id,tank,d,mode,clock,jumps]
}''',model))
    for model, charges, distance, scene, elapsed, jumps in results:
        assert charges == (3 if model in (3,4) else 4)
        assert 3200*(model%2+1) <= distance < 3200*(model%2+1)+3 and scene in ("end","split"), results
        print(model, charges, distance, round(elapsed, 2), jumps)
    assert not errors, errors
    print('PASS showroom, seven nitro reserves, clearance, seven simulated finishes')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'public'
    # Serve the initial burst of deferred scripts without dropping connections.
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(root))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--enable-unsafe-swiftshader'])
            for expanded in (True, False):
                page = browser.new_page(viewport={'width':960,'height':540})
                check(page, expanded)
                page.close()
            browser.close()
        server.shutdown()
