"""Check R10 geometry, illumination, service clock and graceful fallback.

Run from any folder with Python Playwright. CHROMIUM_PATH is optional.
Only a local HTTP server and the game's own graphics and physics are used.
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
MESHES = {
    'akasaka': 'AkasakaTower Atrium DealingRoom Garden Crown Parking Mechanical Shelter BusinessHall Gallery14 Teahouse Concourse Passerelle TrafficEye',
    'line': 'Marker TimingBridge',
    'urban': 'StudioBay StudioLetters Alignment Alloys Scanner Bench Signals',
    'summit': 'PeakSign PeakTruss Buttress RelayCabinet PowerUnit',
}


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


def assets():
    atlas = gzip.decompress((DATA/'akasaka.bin.gz').read_bytes())
    assert struct.unpack_from('<4sHH', atlas) == (b'RAD1', 98, 1344)
    assert len(atlas) == 8+98*1344*4
    counts = {}
    for key, names in MESHES.items():
        data = gzip.decompress((DATA/(key+'.glb.gz')).read_bytes())
        magic, version, size, n, kind = struct.unpack_from('<4sIII4s', data)
        assert (magic, version, size, kind) == (b'glTF', 2, len(data), b'JSON')
        doc = json.loads(data[20:20+n])
        assert sorted(m['name'] for m in doc['meshes']) == sorted(names.split())
        for mesh in doc['meshes']:
            primitive, = mesh['primitives']
            attrs = primitive['attributes']
            assert set(attrs) == {'POSITION','NORMAL','_SURFACE','_GLOW','COLOR_0'}
            assert len({doc['accessors'][i]['count'] for i in attrs.values()}) == 1
            n = doc['accessors'][primitive['indices']]['count']
            assert n > 0 and n % 3 == 0
            counts[mesh['name']] = n//3
    return counts


LOAD = r"""()=>{
 const {atlas,enabled,root,lights,batches,bays,models,arch}=route10
 ok(route10.ready&&!route10.failed&&enabled.value===1,'activation')
 const image=atlas.value.image,data=image.data
 ok(image.width===98&&image.height===1344&&data.length===98*1344*4,'atlas')
 let maxError=[0,0,0,0]
 for(let j=0;j<1344;j++){
  const t=(j+.5)/2,s=t<512?t+2712:t<592?t-136:t+1368
  const p=(98*j+96)*4
  const a=[X(s)+64,hill(s),Math.tan(slope(s))+1,pitOffset(s)]
  for(let n=0;n<4;n++){
   const k=p+2*n
   const v=(256*data[k]+data[k+1])*[128,64,2,8][n]/65535
   maxError[n]=Math.max(maxError[n],Math.abs(v-a[n]))
  }
 }
 ok(Math.max(...maxError)<.001,'baked alignment '+maxError)
 const layout=akasakaLayout()
 const count=key=>layout.parts.filter(a=>a.key===key).length
 const signs=type=>layout.panels.filter(a=>a.type===type)
 ok(count('StudioBay')===4&&count('PeakTruss')===4&&count('Signals')===8,'bay cells')
 ok(count('TimingBridge')===1&&count('AkasakaTower')===1&&count('Marker')===6,'finish furniture')
 ok(count('BusinessHall')===1&&signs('lobby').length===1,'flagship')
 ok(count('Garden')===6&&count('Crown')===6&&count('Teahouse')>=4&&count('Gallery14')>=3,'planting and rooms')
 ok(count('Concourse')&&count('Passerelle')&&count('Parking')&&count('TrafficEye')&&count('Shelter'),'street')
 ok(signs('metres').map(s=>s.index).sort().join()==='100,100,200,200,300,300','distances')
 ok(signs('brand').length>0&&signs('bank').length===4,'bank')
 ok(lights.length>100&&lights.every(l=>l.akasaka&&l.p.every(Number.isFinite)),'area lamps')
 ok(bays.length===2&&bays.every(b=>b.water.count>0),'gutters')
 ok(arch.final.parent===portalFrame&&arch.second.parent===arch.rack&&arch.label.parent===arch.rack,'frames')
 ok(arch.final.geometry===arch.second.geometry&&arch.final.material===arch.second.material,'reuse')
 ok(arch.final.geometry.index.count===models.TimingBridge.index.count,'bridge')
 const wires=route9.batches.filter(b=>b.key==='pipe'&&b.port&&!b.tier)
 ok(wires.reduce((n,b)=>n+b.o.count,0)===240&&wires.every(b=>b.o.geometry.index.count===6),'ribbon count')
 const bad=batches.filter(b=>!Number.isFinite(b.o.boundingSphere.radius)||b.o.count<1)
 ok(!bad.length,'bounds')
 return {meshes:Object.keys(models).sort(),maxError,lamps:lights.length,instances:layout.parts.length,panels:layout.panels.length}
}"""

DRIVE = r"""()=>{
 const gl=R.getContext()
 // Simulate a single newly linked program without drawing a frame.
 if(R.extensions.has('KHR_parallel_shader_compile')){
  const programs=R.info.programs,oldClock=clock
  let ready=false,u=0,a=0
  try{
   R.info.programs=[{isReady:()=>ready,getUniforms:()=>++u,getAttributes:()=>++a}]
   clock=-2;primeLocations()
   ok(!u&&!a,'never block on the linker')
   ready=true;clock=-.85;primeLocations()
   ok(!u&&!a,'skip near green light')
   clock=-2;primeLocations();primeLocations()
   ok(u===1&&a===1,'resolve shader locations just once')
  }finally{R.info.programs=programs;clock=oldClock}
 }
 window.r10Sky=weatherAt
 const crossings=[],jobs=[]
 const eyes=[0,1,2],{arch,root,show,bays,batches}=route10
 function frame(a,offset,t,cam){
  x=offset;d=a;view=cam;angle=move=0;speed=34
  clock=t;bot=[d+66,d+93];race(0);camera(t)
  ok(!gl.getError()&&!gl.isContextLost(),'graphics')
 }
 for(const wet of [0,1]){
  weatherAt=()=>r10Sky(wet?34:95)
  for(const n of [1,2]){
   $('lap'+n).click();begin(0)
   for(let lap=0;lap<n;lap++){
    const base=lap*LAP,last=lap===n-1
    for(const a of [970,2735,2736,2744,2843.99,2844,2844.01,2857,2900,2972,3000,3100,3121,3161,3198]){
     frame(a+base,1.14,34+a/55,eyes[crossings.length%3])
     const rain=weather.u.rain.value,onRoof=Math.abs(a-2844)<1
     ok(Math.abs(rain-(wet&&a!==2735&&!onRoof?1:0))<1e-6,'rain at '+a+' '+rain)
     const probe=streetRoad.localWater(X(d)+x,d,1,weather.u.cover.value)
     if(onRoof||a===3100)ok(probe.exposure===Number(!onRoof),'wrong cover')
     if(a>2700){
      ok(root.visible&&root.position.z===-base,'station origin')
      ok(streetLight.weight===1&&streetRoad.inside===1,'continuous illumination')
      ok(route10.end.value===FINISH,'finish distance')
      for(const {p,town} of blocks)if(zone(p.dist)===4&&p.visible)
       ok(!town.visible,'duplicate shell')
     }
     if(a===2735)ok(batches.some(b=>b.key==='AkasakaTower'&&b.o.visible),'tower sightline')
     if(a>2800&&a<=2844)ok(!gate.visible&&!arch.rack.visible,'early truss')
     if(a>2844){
      ok(gate.visible===last&&arch.rack.visible!==last,'wrong finish arch')
      ok(!portalEnabled&&!inFilm&&!hasPlayed&&!filmRequested,'unexpected movie')
      ok(arch.final.instanceMatrix!==undefined&&finishSign.visible,'screen')
     }
     crossings.push([wet,n,base,a,rain,gate.visible,arch.rack.visible])
    }
    if(!last){
     frame(LAP+.31,1.14,94,0)
     ok(mode==='play'&&!done&&lapOf(d)===2&&city.getObjectByName('R2/Shinjuku').visible,'second lap')
     ok(city.getObjectByName('R2/Shinjuku').position.z===-LAP&&streetLight.weight===1&&streetRoad.inside===1,'seam')
    }
   }
  }
  $('lap2').click()
  for(const a of pitStarts){
   begin(0);damage=.73
   const c=fuelLimit(choice),bay=bays[a%LAP===328?0:1],span=spans.find(s=>s.p.userData.pit===a)
   // The old PIT STOP panel could cover the entire high chase view
   // between the sampled approach and the turn onto the service road.
   for(const s of [a-102,a+4]){
    const sign=span.p.children.find(o=>o.geometry===plane&&Math.abs(o.position.z+s-.135)<1e-4)
    ok(!!sign&&sign.scale.x>=6.3&&sign.scale.y>=1.55,'missing pit direction')
    const low=sign.position.y-hill(s)-sign.scale.y*.5-.065
    ok(low>5.24+altitude(.5)*.34+.7,'pit sign too low for the chase camera')
    for(const delta of [10.5,11.85,13.2]){
     frame(s+delta,6.6,32+delta/60,2)
     ok(span.p.visible&&sign.visible&&sign.position.y-C.position.y>2.4,'chase pit sign')
    }
   }
   begin(0);damage=.73
   fuel=c*.28
   frame(a+58,12.4,32,1)
   ok(!span.p.userData.stockBay.visible&&!span.p.userData.bayTrim.visible,'legacy pit')
   ok(bay.root.visible&&bay.water.visible===!!wet&&bay.root.position.z===-LAP*Number(a>LAP),'pit placement')
   const snapshots=[]
   for(const ms of [0,150,310,900,1499,1510,1700,1900,1999,2000]){
    const i=ms/1000
    frame(a+82,12.4,34+i,eyes[snapshots.length%3])
    const [gain,sweep,bar,go]=show.job.value.toArray()
    ok(rules.servicing===(ms<2000)&&speed===0,'real service clock')
    ok(!weather.u.rain.value&&Math.abs(streetRoad.uniforms.r4Flow.value.z-wet)<1e-6,'roof and wet paint')
    ok(Math.abs(gain-(ms===0?0:ms===150?.5:1))<.00001,'lamp')
    ok((sweep>=0)===(ms>300&&ms<1500),'diagnostics')
    ok(ms<=1500?bar===0:ms>=1900?bar>.9999:bar>0&&bar<1,'charge')
    ok(go===Number(ms===2000)&&rules.used.has(a)===(ms===2000),'release')
    ok(Math.abs(damage-(ms<2000?.73:.23))<1e-6&&Math.abs(fuel/c-(ms<2000?.28:.78))<1e-6,'economy')
    snapshots.push([ms,gain,sweep,bar,go])
   }
   fuel=0
   frame(a+89,12.4,37,2)
   ok(fuel===0&&!rules.servicing,'repeat charge')
   frame(a+137,10.05,40,1)
   ok(Math.abs(weather.u.rain.value-wet)<1e-6,'exit')
   begin(0);damage=0;fuel=c
   frame(a+55,12.4,33,1);frame(a+82,12.4,34,0)
   ok(!rules.servicing&&!rules.pitJob&&!show.active&&rules.used.has(a),'full tank')
   jobs.push({wet,a,snapshots})
  }
 }
 weatherAt=r10Sky
 return {crossings:crossings.length,jobs:jobs.length,one:jobs[0],programs:R.info.programs.length}
}"""


AUDIO = r"""()=>{
 const old=[ac,sfx,fxGain],voices=[],panners=[]
 const crew=Object.getOwnPropertyDescriptor(Damage49,'crew')
 const ctx=new OfflineAudioContext(2,48000,48000)
 const adapter=new Proxy(ctx,{get(o,k){
  if(k==='state')return 'running'
  if(k==='createStereoPanner')return ()=>{
   const p=o.createStereoPanner()
   panners.push(p)
   return p
  }
  if(k==='createBufferSource')return ()=>{
   const src=o.createBufferSource(),start=src.start.bind(src)
   src.start=()=>{
    voices.push([clock,src.playbackRate.value,src.buffer.duration,panners.at(-1).pan.value])
    start()
   }
   return src
  }
  return typeof o[k]==='function'?o[k].bind(o):o[k]
 }})
 try{
  ac=adapter;fxGain=ctx.createGain()
  const b1=toolSample(ac).getChannelData(0),b2=toolSample(ac).getChannelData(0)
  ok(b1.every((x,i)=>x===b2[i]&&Number.isFinite(x)),'non-deterministic wrench')
  ok(Math.max(...b1)>.25&&Math.max(...b1)<1&&Math.min(...b1)>-1,'wrench levels')
  const runs=[]
  for(const name of ['normal','muted','late','full','unmute','same side','opposite','slow frame']){
   const count=voices.length
   const sides=name==='same side'?[1,1]:name==='opposite'?[1,-1]:null
   Object.defineProperty(Damage49,'crew',{configurable:true,value:{stations:sides?.map(side=>({side}))}})
   rules.reset();d=390;x=12.4;speed=20;clock=21;flight=0
   sfx=name!=='muted'&&name!=='unmute'
   damage=name==='full'?0:.33;fuel=fuelLimit(choice)
   rules.service();d=410
   const schedule=name==='late'?[0,.99,1.64,2]:name==='slow frame'?[0,.42,.71,1.09,2]:
    [0,.21,.35,.37,.50,.57,1,1.09,1.19,1.24,2,2.1]
   for(const at of schedule){
    clock=22+at
    if(name==='unmute'&&at>.55)sfx=true
    rules.service()
    route10.show.update(true)
    route10.show.update(true)
   }
   const newVoices=voices.slice(count)
   // Each tool engages twice. Discard missed contacts after a long frame.
   const pulses=[[.35,.941,0],[.5,1.128,1],[1,1.128*1.052,1],[1.09,.941*1.052,0]]
   const expected=['muted','late','full'].includes(name)?[]:name==='unmute'?pulses.slice(2):
    name==='slow frame'?[[.42,.941,0],[1.09,1.128*1.052,1],pulses[3]]:pulses
   ok(newVoices.length===expected.length,'voice count '+name)
   for(const [i,[at,rate,rear]] of expected.entries()){
    const [when,hz,span,pan]=newVoices[i]
    ok(Math.abs(when-22-at)<.0001&&Math.abs(span-.221)<.0001,'timing '+name)
    ok(Math.abs(hz-rate)<.0001,'rate '+name)
    const direction=(sides||[-1,1])[rear]*(rear?.49:.61)
    ok(Math.abs(pan-direction)<.0001,'side '+name)
   }
   runs.push({name,newVoices})
  }
  return runs
 }finally{
  Object.defineProperty(Damage49,'crew',crew)
  ;[ac,sfx,fxGain]=old
 }
}"""


def exercise(browser, url, variant='normal', q=2):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:900]) if m.type == 'error'
            and not m.location['url'].endswith('/favicon.ico') else None)
    if variant in ('script','service'):
        js = 'akasaka' if variant == 'script' else 'service'
        page.route('**/'+js+'.js*',lambda r:r.fulfill(body='',content_type='application/javascript'))
    if variant in (*MESHES,'atlas'):
        file = 'akasaka.bin.gz' if variant == 'atlas' else variant+'.glb.gz'
        page.route('**/art/metro/'+file+'*',lambda r:r.fulfill(body=b'Broken stream'))
    if variant == 'delayed':
        page.add_init_script(r"""const fetch10=window.fetch
          window.pending10=0
          const hold10=new Promise(r=>window.release10=r)
          window.fetch=(url,...args)=>/\/(?:akasaka|urban|line|summit)\.(?:bin|glb)\.gz/.test(String(url))
           ?(pending10++,hold10.then(()=>fetch10(url,...args))):fetch10(url,...args)""")
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','{q}')
      localStorage.setItem('midnight-model','3')
      let seed=1057;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    try:
        page.goto(url+('?r10=0' if variant=='off' else ''),timeout=80000)
        if variant == 'delayed':
            page.wait_for_function('pending10>=1',polling=80,timeout=40000)
            assert page.evaluate("bootMenu.loading && !$('start').disabled && !route10.ready && !route10.root.visible")
            # The rear part of the street is visible in the grid and
            # front-wheel shots. Never swap in its wet lighting mid-shot.
            page.wait_for_function('models.every(Boolean) && !collection.streaming && streetLight.ready',
                                   polling=60, timeout=30000)
            page.evaluate("$('start').click();$('queue51').click()")
            assert page.evaluate("!route10.ready && !gridReady51 && queued51 && $('raceGo').disabled && mode==='home'")
            page.evaluate("$('garageBack').click()")
            assert page.evaluate("!garageOpen && !queued51")
            page.evaluate('release10()')
        page.wait_for_function("""q=>typeof route10!=='undefined'&&!bootMenu.loading&&!!staging.ready&&
            collection?.level===q&&models.every(Boolean)&&shinjuku.ready&&
            streetLight.ready&&streetRoad.ready&&(!q||metro.ready)&&okutama.ready&&route9.ready&&streetLight.extension()===1""",
            arg=q,polling=100,timeout=90000)
        page.evaluate("""() => {
          garageView(false);choose(3);$('lap2').click();begin(0)
          if(sfx)$('sound').click()
          window.ok=(condition,what)=>{if(!condition)throw Error(what+' at '+d+' / '+metro.quality)}
        }""")
        status = page.evaluate(r"""()=>({
          active:!!route10?.ready,failed:!!route10?.failed,attempts:performance.getEntriesByType('resource')
          .filter(e=>/\/(?:akasaka|urban|line|summit)\.(?:bin|glb)\.gz/.test(e.name)).length})""")
        assert status['active']==(variant in ('normal','delayed')), (variant,status)
        assert status['failed']==(variant in (*MESHES,'atlas')), (variant,status)
        assert status['attempts']==(0 if variant in ('off','script','service') else 5), (variant,status)
        if status['active']:
            status['geometry']=page.evaluate(LOAD)
            if variant=='normal':
                status['route']=page.evaluate(DRIVE)
                status['audio']=page.evaluate(AUDIO)
        else:
            page.evaluate("""()=>{
             for(const a of [410,1994,2968,3610,5194,6168,6300]){
              d=a;clock=34;speed=30;x=1.14;bot=[d+30,d+70];race(0);camera(clock)
              const gl=R.getContext()
              ok(!gl.getError()&&!gl.isContextLost(),'fallback GL')
              if(zone(a)===4){
               ok(blocks.find(b=>Math.abs(b.p.dist-a)<8.1).town.visible,'fallback towers')
               ok(streetRoad.inside===0&&streetLight.weight===0,'fallback illumination')
               ok(drivingLights.right.intensity===48&&drivingLights.lamp.intensity===48,'fallback headlights')
               if(a===6300)ok(weather.u.rain.value===0,'fallback R8 bridge')
              }else{
               const at=pitAt(a)
               const span=spans.find(s=>s.p.userData.pit===at)
               ok(span.p.visible&&span.p.userData.bayTrim.visible,'fallback trim')
               ok(city.getObjectByName('pit'+span.at)?.visible,'fallback service')
              }
             }
            }""")
        assert not errors, (variant,errors)
        return status
    except Exception:
        if errors:
            print(errors[:3],flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    counts=assets()
    ThreadingHTTPServer.request_queue_size=64
    report={}
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(PUBLIC))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                    args=['--enable-unsafe-swiftshader','--no-proxy-server'])
                try:
                    url=f'http://127.0.0.1:{server.server_port}/race.html'
                    for level in (2,1,0):
                        report[level]=exercise(browser,url,q=level)
                        assert report[level]['geometry']['meshes']==sorted(counts)
                    for variant in ('off','script','service',*MESHES,'atlas','delayed'):
                        report[variant]=exercise(browser,url,variant)
                    print(json.dumps(dict(triangles=counts,checks=report),indent=2))
                finally:
                    browser.close()
        finally:
            server.shutdown()
