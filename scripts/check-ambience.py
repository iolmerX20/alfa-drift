"""Reproducible checks of the V45.3 audio scene, without audio hardware.

Run with Python Playwright, WEBKIT=1 for WebKit or CHROMIUM_PATH for Chrome.
The route and the two weather extremes are controlled fixtures. The game,
Web Audio graph, decoders, street geometry and MP3/WAV files are real.
"""
import json
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


SERVER = runpy.run_path(str(Path(__file__).with_name('check-sound.py')))['Static']
CHECK = r"""async ({kind,hz})=>{
 const ok=(x,why)=>{if(!x)throw Error(why)}
 const wait=async ready=>{
  for(let i=0;i<1200&&!ready();i++)await new Promise(r=>setTimeout(r,15))
  ok(ready(),'decode timeout')
 }
 const mobile=kind==='cache',normal=kind==='bank',absent=kind==='missing'
 const actors=kind==='actors'
 const span=mobile?52:actors?22:normal?19:5
 const ctx=new OfflineAudioContext(2,span*hz,hz)
 ctx.createMediaElementSource=()=>ctx.createGain()
 window.AudioContext=function(){return ctx}
 const resume=ctx.resume.bind(ctx)
 ctx.resume=async()=>{};unlock();ctx.resume=resume
 ok(ac===ctx,'unexpected audio context')
 const field=sound45.field
 await wait(()=>!!effects&&streetBank&&skid&&sound45.sampled.ready(3))
 field.seed(22217)
 if(!mobile)await field.prepare()
 const stats=()=>field.info(),data=stats()
 if(absent)ok(data.files.length===0&&data.failed.length===20,'total fallback')
 if(kind==='corrupt')ok(data.files.length===18&&data.failed.includes('tube')&&data.failed.includes('arcade'),'individual fallback')
 if(normal)ok(data.files.length===20&&!data.failed.length&&data.bytes<30e6,'PCM budget')
 garageView(false);choose(3,false);$('lap2').click();begin(0)
 view=1;speed=20;keys={};x=0
 let wet=1,now=3
 weatherAt=()=>({wet,rain:wet})
 const put=(at,lane=0)=>{
  d=at;x=lane;clock=now;bot=[-501,-470]
  weather.surface.prepare()
  weather.u.wet.value=wet
  weather.u.rain.value=weather.surface.shelter(X(d)+x,d)?0:wet
  mix()
  const s=sound45.state,f=field.state
  ok(s&&f,'field unavailable at '+at)
  const weights=[f.urban,f.bay,f.mountain,f.tube,f.park]
  ok(weights.every(v=>v>=0&&v<=1)&&Math.abs(weights.reduce((a,b)=>a+b)-1)<1e-8,'zone gap at '+at)
  return [s,f]
 }
 if(actors){
  tokyo50.reset(3851);view=0;speed=57.5
  const scene=tokyo50.scene,notes=[],heard=new Set()
  let voices=0,reflection=0
  const listen=(at,t,dir=1)=>{
   now=t;d=at;layout(d);tokyo50.update(now,d,null)
   C.position.set(X(at),hill(at)+2.73,-at)
   C.lookAt(C.position.x,C.position.y,-at-dir*9)
   const [,output]=put(at)
   const live=stats()
   const row=output.playing.map(v=>({...v}))
   ok(!['siren','ship','plane','train','crane'].includes(live.active),'random duplicate')
   ok(output.gust50===scene.line.gust(t),'wrong wind clock')
   ok(live.tracked<=3,'voice count')
   reflection=Math.max(reflection,output.reflection50)
   voices=Math.max(voices,live.tracked)
   for(const v of row){
    heard.add(v.name)
    const p=({train:scene.train,siren:scene.siren,plane:scene.air,helicopter:scene.air,meet:scene.meet})[v.name]
    if(p)ok(Math.hypot(p.x-v.x,p.y-v.y,p.s-v.s)<1e-5,'detached '+v.name)
    ok(Number.isFinite(v.pitch+v.hz+v.blocked+v.position+v.gain)&&Math.abs(v.position)<=1,'invalid pan')
   }
   return row
  }
  const train=(s,t=6.4,dir=1)=>listen(s,t,dir).find(v=>v.name==='train')
  const near=train(214),away=train(214,6.4,-1),under=train(139)
  ok(near&&away&&under&&near.position>.25&&Math.abs(near.position+away.position)<.001,'train stereo')
  ok(under.gain<near.gain&&under.hz<near.hz&&under.gap>near.gap,'occlusion')
  pause();mix()
  ok(!field.state&&!stats().tracked,'train paused')
  pause()
  const back=train(214,6.56)
  ok(back&&Math.abs(back.age-near.age-.16)<.001,'resume offset')
  field.reset()
  const n=span*30,steps=[]
  for(let i=1;i<n;i++)steps.push(ctx.suspend(i/30))
  let active=new Set()
  const tick=i=>{
   const t=i/30+4.5
   const at=124+(t-4.5)*57.5
   const current=listen(at,t)
   const names=new Set(current.map(c=>c.name))
   for(const name of names)if(!active.has(name))notes.push(name)
   active=names
  }
  tick(0)
  const done=ctx.startRendering()
  for(let i=1;i<n;i++){await steps[i-1];tick(i);await ctx.resume()}
  const out=await done
  for(const name of ['train','siren','meet','plane','crane','ship'])
   ok(notes.filter(k=>k===name).length===1,'wrong count for '+name+' '+notes)
  for(let i=0;i<62;i++)listen(2358+i,43+i/47)
  ok(reflection>.38,'tunnel wall')
  listen(4102,76.4)
  ok(heard.has('helicopter'),'missing patrol')
  menu();mix()
  ok(!stats().tracked&&!stats().active&&!stats().rooms.length,'menu leak')
  const channel=out.getChannelData(0)
  let peak=0
  for(let i=0;i<channel.length;i++)peak=Math.max(peak,Math.abs(channel[i]))
  ok(peak>.01&&peak<.842,'bad level '+peak)
  return {kind,hz,notes,voices,peak,reflection,pan:[near.position,away.position],under:under.hz,open:near.hz}
 }
 if(!mobile){
  const [,q]=put(2400)
  ok(q.tube===1&&(normal?q.impulse===1&&q.delay===0:q.impulse===0&&q.delay>.5),'room / bypass')
  if(!normal)ok(!stats().rooms.includes('tube'),'bad IR played')
 }
 const mobileRoute=[0,156,402,612,768,920,1120,1390,1488,1750,1990,2180,2390,2692,2820,3110]
 const fade=(a,b)=>Math.max(...['urban','bay','mountain','tube','park'].map(k=>Math.abs(a[k]-b[k])))
 let maxChange=0,maxBeds=0,maxRooms=0,stops=0
 if(normal){
  for(const a of [0,672,1376,2256,2736,3200,3872,4576,5456,5936,6400]){
   let prev
   for(let j=-64;j<=64;j++){
    const [,f]=put(a+j)
    if(prev)maxChange=Math.max(maxChange,fade(prev,f))
    prev=f
   }
  }
  ok(maxChange<.06,'hard cut')
  for(const [a,expect] of [[2255,1],[2256,1],[2279,.5],[2302,0],[2715,0],[2725.5,.5],[2736,1],[2302,0],[2279,.5],[2255,1]]){
   const [s]=put(a)
   ok(Math.abs(s.wet-expect)<.00001&&s.rain===+(a<2256||a>=2736),'wet portal '+a)
  }
  for(const a of [416,2000,3616,5200]){
   const [s,f]=put(a,12)
   ok(f.box===1&&s.outside===1&&s.rain===0&&!f.impulse,'pit cover')
   ok(put(a)[1].box===0,'pit over main lane')
  }
  ok(put(156)[1].impulse===1&&field.state.delay===0&&stats().rooms.includes('under'),'overpass')
  C.position.set(X(55),2,-55);C.lookAt(X(55),2,-80)
  const [,left]=put(55)
  C.lookAt(X(55),2,-30)
  const [,right]=put(55)
  ok(left.arcadePan<-.4&&Math.abs(right.arcadePan+left.arcadePan)<.002,'camera pan')
  ok(put(55)[1].arcadeGain>put(342)[1].arcadeGain,'distance')
  burstAt=now-1
  const [glass,open]=put(55)
  ok(glass.window===1&&open.windowGain>.4&&glass.closed<.2,'open glass')
  burstAt=-50
  ok(put(55)[0].closed===1&&field.state.windowGain===0,'closed glass')
  view=0;ok(put(55)[0].closed===0,'outside')
  menu();garageView(false);choose(5,false);begin(0);view=1
  ok(put(55)[0].closed===0,'lowrider')
  menu();garageView(false);choose(3,false);begin(0);view=1
  ok(!stats().rooms.length&&!stats().loops.length,'restart leak')
 }
 const verifyReset=()=>{
  ok(!field.state&&!stats().rooms.length&&!stats().loops.length&&!stats().active,'tail after pause')
  stops++
 }
 const saved=[],entries=[]
 async function step(i){
  if(mobile){
   now=5+i*1.5
   const at=mobileRoute[i%16]+(i>=16?3200:0)
   put(at)
   await wait(()=>stats().remaining===0)
   put(at)
   saved.push([at,stats().bytes,stats().packedBytes,stats().loads])
  }else if(!normal){
   now=3+i*.05;put(i<50?2350:58)
  }else{
   now=5+i/20
   if(i===90){pause();mix();verifyReset();return}
   if(i>90&&i<110)return
   if(i===110)pause()
   if(i===160){$('sound').click();mix();verifyReset();return}
   if(i>160&&i<180)return
   if(i===180)$('sound').click()
   if(i===215){
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'));mix();verifyReset();return
   }
   if(i>215&&i<234)return
   if(i===234){
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'));mix()
    ok(paused&&!field.state&&!stats().loops.length,'resumed audio before the driver')
    $('resume').click()
    ok(!paused,'driver resume')
   }
   if(i===340){menu();mix();verifyReset();return}
   if(i>340)return
   if(i>=237)now+=22
   const a=i<90?2180+4*i:i<160?2450:i<215?137+i%34:i<300?900+2*(i-235):2850
   put(a)
   const f=stats()
   if(f.count>entries.length)entries.push(f.lastCue)
  }
  maxBeds=Math.max(maxBeds,stats().loops.length);maxRooms=Math.max(maxRooms,stats().rooms.length)
 }
 const n=mobile?32:20*span,frames=[]
 for(let i=1;i<n;i++)frames.push(ctx.suspend(mobile?i*1.5:i/20))
 await step(0)
 const done=ctx.startRendering()
 for(let i=1;i<n;i++){await frames[i-1];await step(i);await ctx.resume()}
 const b=await done,L=b.getChannelData(0),R=b.getChannelData(1)
 const rms=(a,c)=>{
  let sum=0
  for(let i=hz*a;i<hz*c;i++)sum+=L[i]*L[i]+R[i]*R[i]
  return Math.sqrt(sum/((c-a)*2*hz))
 }
 let peak=0
 for(let i=0;i<L.length;i++)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]))
 ok(peak<.842&&peak>.01&&rms(1,2)>.002,'invalid output '+peak)
 if(normal){
  for(const t of [5,8.5,11.25,18])ok(rms(t,t+.2)<.0001,'muted leak at '+t)
  ok(stops===4&&maxRooms<=2,'cleanup')
  ok(entries.length&&entries.every((v,i)=>!i||v!==entries[i-1]),'cue scheduler')
 }
 const info=stats()
 if(mobile){
  ok(!info.failed.length&&info.packedBytes===saved[15][2]&&info.packedBytes>1.6e6,'repeat transfer')
  ok(info.peakBytes<28e6&&info.loads>20&&maxBeds<10,'mobile eviction '+JSON.stringify(info))
 }
 return {kind,hz,peak,maxChange,maxBeds,maxRooms,stops,entries,pcm:info.bytes,
  peakPCM:info.peakBytes,packed:info.packedBytes,loads:info.loads,failed:info.failed.length,saved}
}"""


def exercise(browser, url, kind, hz):
    page = browser.new_page(viewport=dict(width=960, height=540), has_touch=kind == 'cache')
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world',0)
      localStorage.setItem('drift-music','off')
      localStorage.setItem('midnight-model',3)""")
    requests, errors = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if 'Audio mix' in m.text else None)
    page.on('request', lambda r: requests.append(r.url) if '/sound/tokyo/' in r.url else None)
    if kind == 'missing':
        page.route('**/sound/tokyo/**', lambda r: r.abort())
    if kind == 'corrupt':
        page.route('**/sound/tokyo/tube.wav', lambda r: r.fulfill(body='bad PCM'))
        page.route('**/sound/tokyo/arcade.mp3', lambda r: r.fulfill(status=404, body=''))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('!bootMenu.loading&&models.every(Boolean)&&route10.ready', polling=80, timeout=80000)
    assert not requests, 'ambience on the critical path'
    if kind == 'cache':
        # The mobile policy uses the primary pointer, not a phone user agent.
        assert page.evaluate("matchMedia('(pointer:coarse)').matches")
    try:
        result = page.evaluate(CHECK, dict(kind=kind, hz=hz))
        assert not errors, errors
        assert len(requests) == len(set(requests)) == 20, requests
        print('PASS', browser.version, json.dumps(result, separators=(',', ':')), flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 64
    directory = Path(__file__).resolve().parents[1] / 'public'
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SERVER, directory=str(directory)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            webkit = os.getenv('WEBKIT') == '1'
            engine = pw.webkit if webkit else pw.chromium
            options = {} if webkit else dict(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader', '--mute-audio'])
            browser = engine.launch(**options)
            url = f'http://127.0.0.1:{server.server_port}/race.html'
            for kind, hz in [('bank', 44100), ('bank', 48000), ('missing', 44100), ('corrupt', 48000), ('cache', 48000), ('actors', 48000)]:
                exercise(browser, url, kind, hz)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
