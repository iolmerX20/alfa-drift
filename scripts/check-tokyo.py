"""V50. Render checkpoints and play back two real V43 clips in Chromium.
Run python scripts/check-tokyo.py [--webkit]. Optional CHROMIUM_PATH.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


PREPARE = """async () => {
 await document.fonts.ready
 await Damage49.crew?.ready
 if(sfx)$('sound').click()
 const sky=weatherAt
 window.check50=(ok,label)=>{if(!ok)throw Error(label+' at '+d+' / '+clock)}
 window.start50=(id=3,rain=1)=>{
  menu();garageView(false);choose(id,false);$('lap2').click()
  rosters[id].length=0
  weatherAt=rain<0?sky:()=>({wet:rain,rain})
  let seed=3185
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  begin(0);tokyo50?.reset(3851);view=0
  weather.reset();weather.screen.invalidate()
 }
 window.paint50=()=>{
  camera(clock)
  const gl=R.getContext()
  check50(!gl.getError()&&!gl.isContextLost(),'WebGL')
 }
 window.frame50=(s,t)=>{
  d=s;clock=t;speed=48;x=0;bot=[d-115,d+121]
  layout(d);put(hero,d,x,0)
  resetTraffic();observeTraffic(d);encounter(0)
  paint50()
  return tokyo50?.inspect()
 }
 start50()
}"""

SCENES = """() => {
 const world=tokyo50,{scene}=world
 check50(scene.reactions.sites.length===72,'work areas')
 const a=frame50(215,6.12),b=frame50(215,6.36),again=frame50(215,6.12)
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y)
 check50(a.rail.pass&&a.rail.dir===1&&b.rail.nose>a.rail.nose&&same(again.rail,a.rail),'train')
 check50(a.key===3851&&again.key===a.key&&same(again.avenues,a.avenues),'clock')
 const meeting=frame50(355,8.85)
 check50(meeting.meet.count===8&&meeting.avenues.rides.length>0,'meeting off pit lane')
 const beacon=frame50(566,13.2).avenues.siren
 check50(beacon&&Number.isFinite(beacon.x+beacon.s+beacon.age),'ambulance')
 const p=frame50(910,18.75).port,second=frame50(LAP+910,76.8).port
 check50(p.lights===12&&p.ships.length===4&&p.cranes.length===8,'working docks')
 check50(p.air.kind==='plane'&&second.air.kind==='helicopter','air traffic')
 check50(p.cranes[4][3]==='travel'&&second.cranes[4][3]==='deck','loaded deck')
 check50(p.tug.x!==second.tug.x||p.tug.s!==second.tug.s,'tug path')
 check50(p.ships.every((v,i)=>!same(v,second.ships[i])),'ship motion')
 const docks=scene.docks
 for(const {o,anchor,berth} of docks.navigation)
  check50(anchor.clone().applyMatrix4(docks.ships[berth].now).distanceTo(o.position)<1e-5,'detached lamp')
 const box=new T.Matrix4(),point=new T.Vector3()
 docks.boxes.o.getMatrixAt(4,box)
 point.setFromMatrixPosition(box).applyMatrix4(docks.ships[2].now.clone().invert())
 check50(point.distanceTo(new T.Vector3(0,12.635,12.782))<.0002,'unmoored container')
 const stations=p.cranes.map(()=>new Set())
 for(let i=0;i<80;i++){
  world.update(i/2,d,null)
  for(const [j,c] of docks.cranes.entries())stations[j].add(c.phase)
 }
 check50(stations.every(s=>s.has('lift')&&s.has('travel')&&s.has('lower')),'stationary crane')
 check50(same(frame50(910,18.75).port,p),'port clock rewind')
 const western=frame50(112,4.52)
 check50(western.avenues.rides.length>0&&!!western.avenues.crowd===!!scene.q,'city street')
 const left=frame50(LAP-.01,61.51),right=frame50(LAP+.01,61.52)
 check50(left.key===right.key&&left.rail.run===right.rail.run&&
  Math.abs(left.rail.nose-right.rail.nose)<1&&scene.base===LAP,'lap seam')
 const reverse=frame50(LAP+271,63.42).rail
 check50(reverse.pass&&reverse.dir===-1,'westbound train')
 const green=frame50(2778,51.25).gardens
 check50(green.trees>0&&green.cars>0&&!!green.fans===!!scene.q,'ginkgo LOD')
 const gorge=frame50(1441,27.56).mountain
 check50(gorge.tufts&&gorge.streams,'valley')
 const subway=frame50(2358,43.617)
 check50(subway.metro.fans&&subway.metro.beams.length&&subway.water.drops===0,'tunnel headlights')
 const fronts=[]
 for(const n of [0,1,2,3]){
  const t=(310+n*trafficRange-166)/21
  const road=frame50(146,t)
  const car=road.oncoming.find(c=>c.num===n)
  check50(car&&car.index===n%3&&car.wiping&&car.isCab===(n===0),'pool reuse '+n)
  fronts.push(car.paint)
 }
 check50(fronts[0]!==fronts[3]&&!hero.rig.registration50,'private plate')
 const led=frame50(18,.3).screens.find(b=>b.id===49)
 const wave=frame50(18,1.35).screens.find(b=>b.id===49)
 check50(led&&wave&&Math.abs(led.peek-wave.peek)>.03,'Push')
 const q=scene.q
 const wet=frame50(1551,29)
 start50(3,0)
 const dry=frame50(1551,29)
 check50(!dry.water.drops&&!dry.water.wakes&&!dry.oncoming.some(c=>c.wiping),'dry road')
 return {q,foliage:green.trees,rail:a.rail.run,crowd:western.avenues.crowd,cars:fronts,lights:p.lights,
  ginkgo:green.fans,spurs:subway.metro.fans,wet:wet.water.drops,air:second.air.kind}
}"""

CONTACT = """() => {
 const world=tokyo50,sites=world.scene.reactions.sites
 const counts=[]
 for(const [lane,air] of [[0,0],[-4,0],[-7.79,.5],[-7.79,0]]){
  start50(air?4:3)
  hero.visible=true;red.visible=gold.visible=false;resetTraffic()
  speed=40;x=lane;flight=air
  for(let n=0;n<141;n++){
   clock=1+n/120;d=97+speed*n/120
   put(hero,d,x,angle);fly(hero,flight);world.step(1/120)
  }
  counts.push(sites.filter(o=>o.hit).length)
 }
 check50(String(counts)==='0,0,0,6','contact sweep '+counts)
 check50(damage===0&&speed===40,'visual props changed physics')
 const snap=(s)=>{
  world.update(1+(s-97)/40,s,null)
  const info=world.inspect().response
  const p=[]
  for(const name of ['Cones','Work signs','Water barriers','Loose brackets','Skidding feet']){
   const o=world.scene.root.getObjectByName('V50/'+name)
   p.push(Array.from(o.instanceMatrix.array.slice(0,16*o.count)))
  }
  return JSON.stringify([info,p])
 }
 const a=snap(98),b=snap(128)
 check50(a!==b&&world.inspect().response.fallen===6,'standing props')
 if(metro.quality)check50(world.inspect().response.sparks&&world.inspect().response.pieces,'debris')
 snap(136);snap(118)
 check50(snap(128)===b&&snap(98)===a,'non-repeatable response')
 world.update(83,3323,null)
 check50(world.inspect().response.fallen===6,'second lap')
 start50()
 check50(world.inspect().response.fallen===0,'restart')
 return counts
}"""

REPLAY = """() => {
 start50()
 const world=tokyo50
 const clips=[]
 let last=0
 function snap(){
  const {rail,port,oncoming,screens,key,response,water}=world.inspect()
  const colors=oncoming.map(c=>[c.num,c.paint,c.lamp,c.isCab,c.turn,c.braking,c.wiping])
  const poses=oncoming.map(c=>c.s)
  const events=[key,colors,screens.map(c=>c.id),response.fallen]
  const values=poses.concat(oncoming.map(c=>c.sweep),screens.map(c=>c.peek))
  if(rail)values.push(rail.nose,rail.tail,rail.dir,rail.run)
  if(port){
   values.push(port.air.x,port.air.y,port.tug.s,...port.ships.flat())
   for(const c of port.cranes)values.push(c[1],c[2],c[4],c[5])
  }
  return {events,values,time:world.scene.time,drops:water.drops}
 }
 for(const center of [395,1130]){
  tape43.reset()
  const reference=[]
  for(let i=last+1;i<=center+95;i++){
   const n=Math.max(0,trafficIndex(d)),lane=trafficLane[n%8]
   const target=Math.abs(lane)<2.2?-Math.sign(lane)*1.16:0
   const aim=target-x-lateralSpeed*.18-rack*.72
   keys={KeyW:1,KeyA:+(aim<-.18),KeyD:+(aim>.18)}
   if(i===center)tape43.candidate('V50',i/60,1e6)
   race(1/60)
   if(i>=center-30&&i<=center+30&&!(i%5)){
    paint50()
    reference.push(snap())
   }
  }
  last=center+95
  tape43.lock()
  check50(tape43.count>230&&tape43.bytes<400000&&tape43.clip.label==='V50','clip length')
  const t=clock,b=d,points0=points,wear=damage,slot0=tape43.seek(0)[0]
  // Move pool identities forward to require the stored IDs on seek.
  const numbers=traffic.map(o=>o.num)
  for(const o of traffic)o.num+=39
  let worst=0
  for(const a of [...reference,...reference.slice().reverse()]){
   const pos=tape43.seek(Math.fround(a.time)-slot0)
   layout(pos[1])
   weather.update({time:pos[0],at:pos[1],lane:hero.position.x-X(pos[1]),replay:pos})
   world.update(pos[0],pos[1],pos)
   const z=snap()
   check50(JSON.stringify(a.events)===JSON.stringify(z.events),'replay identities '+JSON.stringify([a.events,z.events]))
   check50(a.values.length===z.values.length,'pose count')
   for(let j=0;j<a.values.length;j++)worst=Math.max(worst,Math.abs(a.values[j]-z.values[j]))
  }
  check50(worst<.002,'replay error '+worst)
  check50(clock===t&&d===b&&points===points0&&damage===wear,'replay affected race')
  numbers.forEach((v,i)=>traffic[i].num=v)
  tape43.pose(tape43.finish);layout(d)
  clips.push({frames:tape43.count,poses:reference.length*2,maxError:worst})
 }
 done=117;d=FINISH;photo43.show();$('photoClip').click();paint50()
 check50(photo43.playing&&world.scene.time<22&&world.scene.air,'highlight camera')
 $('photoHold').click()
 const paused=world.scene.time
 photo43.update(.2);paint50()
 check50(world.scene.time===paused&&clock<22,'paused replay')
 $('photoNext').click();paint50()
 check50(!photo43.playing&&!trafficRoot.visible,'finish photo')
 menu()
 return clips
}"""


def check(browser, url, profile, fallback=''):
    opts = dict(viewport=dict(width=1280, height=720))
    if not profile:
        opts.update(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True)
    page = browser.new_page(**opts)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','{profile}')
      localStorage.setItem('midnight-model','3')
      localStorage.setItem('drift-music','off')""")
    page.goto(url + fallback)
    page.wait_for_function('!bootMenu.loading&&models[0]&&collection?.level===' + str(profile),
                           polling=100, timeout=90000)
    page.evaluate('requestModel(1); requestModel(6)')
    page.wait_for_function('models[1]&&models[6]&&route10.ready&&route9.ready&&okutama.ready',
                           polling=100, timeout=90000)
    page.evaluate(PREPARE)
    if fallback:
        assert page.evaluate("""()=>{
          frame50(237,6);frame50(919,19);frame50(2360,43)
          return !tokyo50&&!route9.moving&&!route9.passages&&mode==='play'
        }""")
        print('PASS ordinary route without V50')
    else:
        results = [page.evaluate(case) for case in (SCENES, CONTACT, REPLAY)]
        print('PASS', profile, *results)
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    folder = Path(__file__).resolve().parents[1] / 'public'
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(folder))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                if '--webkit' in sys.argv:
                    b = pw.webkit.launch()
                else:
                    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                           args=['--enable-unsafe-swiftshader', '--mute-audio'])
                endpoint = f'http://127.0.0.1:{server.server_port}/race.html'
                check(b, endpoint, 2)
                check(b, endpoint, 0)
                check(b, endpoint, 2, '?tokyo=0')
                b.close()
        finally:
            server.shutdown()
