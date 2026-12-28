"""V45 · Exercise the production audio graph and the profile control.
Python Playwright. CHROMIUM_PATH selects a system Chrome. No audio export.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


# Render the real character bus on its own. This also catches events that
# leak past a mute or a menu transition but are masked by the engine.
DRIVER = r"""async ()=>{
 const hz=44100,ctx=new OfflineAudioContext(2,20*hz,hz)
 const shots=new Set(),calls=[],names=new Map()
 const make=pushCall45
 pushCall45=(c,name)=>{const b=make(c,name);names.set(b,name);return b}
 const create=ctx.createBufferSource.bind(ctx)
 ctx.createBufferSource=()=>{
  const s=create(),start=s.start.bind(s)
  s.start=(...args)=>{calls.push([names.get(s.buffer),choice,ctx.currentTime]);start(...args)}
  return s
 }
 const driver=pushDriver45(ctx,ctx.destination,ctx.destination,shots)
 function step(i){
  if(i===10){garageView(false);choose(0,false)}
  if(i>=20&&i<=70&&i%10===0)choose(i/10-1,false)
  if(i>=80&&i<=86)choose(i-80,false)
  if(i===95){choose(3,false);begin(0);view=1;bot=[22,41];clock=4;activate();tagged=1}
  if(i>=95)clock=4+(i-95)/10
  // Accelerate the clock between uses, including one muted attack.
  if([126,156,186].includes(i)){burstAt=clock;tagged=1}
  if(i===142){missedAt=burstAt;tagged=0}
  if(i===156)sfx=false
  if(i===165)sfx=true
  if(i===170)tagged=0
  if(i===184)paused=true
  if(i===185)paused=false
  if(i===194)Object.defineProperty(document,'hidden',{value:true,configurable:true})
  if(i===196){delete document.hidden;menu()}
  driver.update();driver.update()
 }
 const waits=Array.from({length:199},(_,i)=>ctx.suspend((i+1)/10))
 step(0)
 const done=ctx.startRendering()
 for(let i=1;i<200;i++){await waits[i-1];step(i);await ctx.resume()}
 const b=await done
 pushCall45=make
 const expected='hello curious grin nod peek trill bounce wink wink ready laugh ready sigh nod ready'
 if(calls.map(x=>x[0]).join(' ')!==expected)throw Error('Driver '+JSON.stringify(calls))
 if(calls.slice(1,9).map(x=>x[1]).join('')!=='01234566')throw Error('selection')
 function peak(t,end,ch=0){
  const values=b.getChannelData(ch)
  let max=0
  for(let i=Math.round(t*hz);i<Math.round(end*hz);i++)max=Math.max(max,Math.abs(values[i]))
  return max
 }
 for(const [name,id,t] of calls)if(!(peak(t,t+.18)>.03))throw Error('quiet '+name+' '+id)
 for(const [a,z] of [[0,.4],[8,8.75],[15.95,18.19],[18.45,19.1],[19.46,20]])
  if(peak(a,z)>.0001||peak(a,z,1)>.0001)throw Error('leak '+a)
 if(peak(10.2,10.5)<1.25*peak(10.2,10.5,1))throw Error('window side')
 return {calls:calls.length,buffers:names.size,peak:peak(0,20)}
}"""


OFFLINE = r"""async ({music,hz})=>{
 const ok=(v,msg)=>{if(!v)throw Error(msg)}
 const ctx=new OfflineAudioContext(2,8*hz,hz)
 // The movie is not part of this test. Only use the context's own clock.
 ctx.createMediaElementSource=()=>ctx.createGain()
 window.AudioContext=function(){return ctx}
 const resume=ctx.resume.bind(ctx)
 ctx.resume=async()=>{}
 unlock();ctx.resume=resume
 ok(ac===ctx,'live context')
 const wait=async ready=>{
  for(let n=0;n<800&&!ready();n++)await new Promise(r=>setTimeout(r,10))
  ok(ready(),'sample timeout')
 }
 await wait(()=>!!effects&&streetBank&&skid&&sound45.sampled.ready(1))
 ok(loops.length===0,'unexpected shared motor')
 await Promise.all([0,2,3,4,5,6].map(id=>sound45.sampled.warm(id)))
 ok(sound45.sampled.buffers===7,'bank decode')
 garageView(false);choose(3,false);begin(0)
 if(music){radio.toggle();await wait(()=>$('tune').textContent)}
 const title=$('tune').textContent
 ok(music===!!title,'song state')
 let high=0
 const params=['cinema','race','phone']
 const dt=1/30
 function step(i){
  const t=i*dt
  clock=1+t;speed=38;view=Math.floor(t)%3
  d=2320+t*38;x=0;keys={KeyW:1}
  bot=[d+3,d-2];drivers[0].x=-2;drivers[1].x=2
  if(i%30===0){
   const sel=$('mix45');sel.value=params[(i/30)%3];sel.dispatchEvent(new Event('change'))
   ok(sel.value===mixChoice45.id&&localStorage.getItem('drift-mix45')===sel.value,'profile')
  }
  if(i===90||i===120)$('sound').click()
  if(i===150||i===180)pause()
  if(i<90){
   slip=.54;sliding=true;nitro=1;damage=.92
   if(i%9===3){impactSound(.97);reportSound(0);reportSound(1);reportSound(2)}
  }else{sliding=false;slip=nitro=damage=0}
  if(i===210)menu()
  mix()
  high=Math.max(high,sound45.count)
 }
 const events=[]
 for(let i=1;i<240;i++)events.push(ctx.suspend(i*dt))
 step(0)
 const doneRendering=ctx.startRendering()
 for(let i=1;i<240;i++){await events[i-1];step(i);await ctx.resume()}
 const b=await doneRendering
 let peak=0,clipped=0,stereo=0
 const bins=new Array(8).fill(0)
 for(let i=0;i<b.length;i++){
  const l=b.getChannelData(0)[i],r=b.getChannelData(1)[i]
  peak=Math.max(peak,Math.abs(l),Math.abs(r))
  clipped+=Number(Math.abs(l)>=1||Math.abs(r)>=1)
  stereo+=Math.abs(l-r)/b.length
  if(i%hz>hz*.55)bins[Math.floor(i/hz)]+=(l*l+r*r)/(.9*hz)
 }
 const rms=bins.map(v=>Math.sqrt(v))
 ok(peak<.842&&peak>.31&&!clipped&&stereo>.002,'invalid output '+[peak,clipped,stereo])
 ok([0,1,2,4,6].every(i=>rms[i]>.004),'lost signal '+rms)
 ok([3,5].every(i=>rms[i]<.0001),'mute or pause leak '+rms)
 if(!music)ok(rms[7]<.0001,'garage leak')
 ok(high<36,'source budget')
 return {hz,music,title,peak,clipped,rms,stereo,high}
}"""

LIVE = r"""async ()=>{
 const ok=(v,msg)=>{if(!v)throw Error(msg)}
 const sleep=n=>new Promise(r=>setTimeout(r,n))
 const meter=ac.createAnalyser()
 vol.connect(meter)
 const values=new Float32Array(meter.fftSize)
 function rms(){meter.getFloatTimeDomainData(values);return Math.sqrt(values.reduce((n,x)=>n+x*x,0)/values.length)}
 const graph=sound45,checks=[]
 for(let j=0;j<21;j++){
  const car=j%7
  menu();garageView(false);choose(car,false);begin(0);view=Math.floor(j/7)
  ok(graph===sound45,'new graph at restart')
  for(let i=0;i<38;i++){
   clock=(i+1)/30;d=100+clock*35;speed=i*1.72;keys={KeyW:1}
   mix()
   // Accelerate at 1.72 m/s per tick. The next selection waits for the ongoing shift.
   const boundaries=[[11,15,21,26,32],[11,17,22,28,34],[10,15,21,27,33],[9,17,25,33],[],[21],[11,20,29]][car]
   const gearWant=boundaries.filter(c=>i>=c).length
   ok(sound45.state.gear===gearWant,'gear '+[car,i,sound45.state.gear,gearWant])
   ok(sound45.state.rpm===readCluster().rpm,'cluster')
  }
  clock=4;speed=37;ability();mix()
  if(car===3){
   clock+=.62;mix();ok(sound45.state.window===1,'window down')
   clock+=3.1;mix();ok(sound45.state.window===0,'window closed')
  }
  if(car===4){ok(sound45.state.air>0,'air');flight=0;mix();ok(!sound45.state.air,'landing')}
  if(car===5)ok(sound45.state.raised,'hydraulics')
  if(j===0||j===9||j===20){
   for(let w=0;w<25&&ac.currentTime===0;w++)await sleep(100)
   await sleep(220);mix()
   const value=rms();ok(value>.002,'sound '+JSON.stringify([value,j,ac.state,ac.currentTime,document.hidden,vol.gain.value,motor.gain.value,sound45.bank.engine.gain.value,document.visibilityState]));checks.push(value)
  }
  ok(sound45.count<=36,'voices')
 }
 clock=8;d=2299;mix()
 ok(sound45.state.cover&&!sound45.state.wet,'tunnel')
 speed=0;d=390;x=12;damage=.8;rules.service();d=410;rules.service();mix()
 ok(sound45.state.pit,'service start')
 clock+=2.01;rules.service();mix()
 ok(!sound45.state.pit&&damage<.31,'service end')
 d=FINISH;speed=48;clock=65;bot=[d-3,d-6];approach();mix()
 ok(mode==='photo'&&sound45.state.photo,'finish')
 camera(performance.now()/1000)
 $('photoHold').click();mix();ok(photo43.pinned,'hold')
 $('photoHold').click();photo43.update(.83);mix()
 const count=sound45.count
 for(let j=0;j<8;j++)mix()
 ok(count===sound45.count,'duplicate cue')
 menu();mix();await sleep(330)
 ok(sound45.count===0&&rms()<.0001,'tail in menu')
 return {cars:7,cameras:3,restarts:21,checks,ready:!bootMenu.loading,profile:mixChoice45.id}
}"""


def exercise(browser, url, *, offline=False, music=False, hz=48000, fallback=False):
    page = browser.new_page(viewport=dict(width=390, height=844), has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if 'Audio mix' in m.text else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world',0)
      localStorage.setItem('drift-music','off')
      localStorage.setItem('drift-mix45','phone')""")
    if fallback:
        page.route('**/sound/**', lambda r: r.abort())
    page.goto(url)
    page.wait_for_function('!bootMenu.loading && models.every(Boolean)', polling=80, timeout=80000)
    assert page.evaluate("mixChoice45.id==='phone'&&$('mix45').value==='phone'")
    if offline and not music:
        result = page.evaluate(DRIVER)
        assert not errors, errors
        print('PASS driver', browser.version, result, flush=True)
        page.reload()
        page.wait_for_function('!bootMenu.loading && models.every(Boolean)', polling=80, timeout=80000)
    if offline:
        result = page.evaluate(OFFLINE, dict(music=music, hz=hz))
    else:
        page.locator('#controlsBtn').tap()
        page.locator('#mix45').select_option('race')
        assert page.evaluate("mixChoice45.id==='race' && $('mixHint45').textContent.includes('шины')")
        page.locator('#controls .cta').tap()
        page.wait_for_function("ac&&ac.state==='running'", polling=80, timeout=10000)
        if os.getenv('WEBKIT') == '1':
            # A headless host may advertise 'running' while no output
            # device advances the clock. Report that case separately.
            page.wait_for_timeout(650)
            if page.evaluate('ac.currentTime===0'):
                assert not errors, errors
                print('NO OUTPUT CLOCK', browser.version, 'fallback' if fallback else 'normal', flush=True)
                page.close()
                return
        result = page.evaluate(LIVE)
        if fallback:
            assert page.evaluate("!effects&&!skid&&loops.length===0&&sound45.sampled.buffers===0")
        else:
            assert page.evaluate("effects&&skid&&loops.length===0&&sound45.sampled.buffers===7&&sound45.sampled.count===0")
    assert not errors, errors
    page.close()
    print('PASS', browser.version, 'fallback' if fallback else 'normal', json.dumps(result, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 64
    directory = Path(__file__).resolve().parents[1] / 'public'
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(directory)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            webkit = os.getenv('WEBKIT') == '1'
            engine = pw.webkit if webkit else pw.chromium
            options = {} if webkit else dict(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader', '--mute-audio'])
            browser = engine.launch(**options)
            url = f'http://127.0.0.1:{server.server_port}/race.html'
            for music, hz in [(False, 44100), (True, 48000)]:
                exercise(browser, url, offline=True, music=music, hz=hz)
            for fallback in [False, True]:
                exercise(browser, url, fallback=fallback)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
