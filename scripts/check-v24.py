"""Integration checks with synthetic phone/tablet sensors and actual race physics."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, url):
    errors = []
    page = browser.new_page(has_touch=True, viewport={'width': 393, 'height': 852})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script('window.requestAnimationFrame=()=>0')
    page.goto(url)
    page.wait_for_function('!bootMenu.loading && models[0] && models[2] && offices[0].version>1', polling=100)
    page.add_style_tag(content='*{animation:none!important;transition:none!important}')
    ev = page.evaluate
    assert ev('R.isWebGLRenderer')
    # First gesture in the menu. Monitor real audio before the output compressor.
    page.touchscreen.tap(26, 457)
    ev('''mix();window.meterNode=ac.createAnalyser();vol.connect(meterNode)
    window.signal=()=>{const v=new Float32Array(2048);meterNode.getFloatTimeDomainData(v)
     return Math.max(...v.map(Math.abs))}''')
    page.wait_for_function("ac.state==='running'&&$('tune').textContent&&signal()>.001", polling=120)
    print('PASS menu audio after touch', ev("[$('tune').textContent,signal()]"))
    # Decode the opener and the five racing tracks. Compare the credits with
    # the active file and test keyboard shortcuts while the garage is open.
    ev('garageView(false)')
    heard=set()
    assert ev("$('tune').textContent===$('demoTrack').textContent && $('demoTrack').getAttribute('aria-current')==='true'")
    for i in range(6):
        if i:
            if i%2:
                page.keyboard.press('n')
            else:
                page.locator('#skipSong').tap(timeout=3500)
            page.wait_for_function("previous => $('tune').textContent && $('tune').textContent!==previous",
                                   arg=title,polling=100,timeout=18000)
        title=ev("$('tune').textContent")
        assert title and title not in heard, (title,heard)
        heard.add(title)
        assert ev("Array.from(document.querySelectorAll('[data-track][aria-current=true]'),e=>e.textContent)")==[title]
        page.wait_for_function('signal()>.001',polling=80,timeout=6000)
    page.keyboard.press('m')
    assert ev("!$('tune').textContent && $('skipSong').hidden")
    page.keyboard.press('m')
    assert ev("$('tune').textContent")==title
    ev('menu()')
    tracks = ev("Array.from(document.querySelectorAll('#radioTracks [data-track]'),e=>e.textContent)")
    assert len(tracks)==5 and set(tracks)==heard-{ev("$('demoTrack').textContent")}
    print('PASS opener, five decoded phonk tracks and garage controls',sorted(heard))
    # Isolate music from the engine and effects at the master bus.
    ev('motor.disconnect();fxGain.disconnect();garageView(false);choose(3);begin(3);mix()')
    for frames in [30,180,120,0]:
        if frames:
            ev(f'keys.KeyW=1;for(let i=0;i<{frames};i++)race(1/60);mix()')
        else:
            ev('begin(0);mix()')
        if frames in (30, 0):
            page.wait_for_function("document.querySelector('#radioTracks [aria-current=true]')",polling=80,timeout=18000)
            title=ev("document.querySelector('#radioTracks [aria-current=true]').textContent")
            assert title in tracks
        assert ev("$('tune').textContent")==title
        page.wait_for_function('signal()>.001',polling=80,timeout=4000)
    ev('menu();motor.connect(vol);fxGain.connect(vol);mix()')
    print('PASS music signal across countdown, launch, acceleration and restart')
    page.wait_for_function('!!effects',polling=80)
    levels=ev('''async () => {
      // Render each collision separately using the production effects and samples.
      const original={ac,motor,fxGain,speed}
      const signals=[]
      for(const [k,scrape] of [[.15,false],[.22,true],[.79,false]]){
        const offline=new OfflineAudioContext(2,44100,44100)
        try{
          ac=offline;motor=fxGain=offline.destination;speed=27
          impactSound(k,scrape)
        }finally{
          ac=original.ac;motor=original.motor;fxGain=original.fxGain;speed=original.speed
        }
        const data=(await offline.startRendering()).getChannelData(0)
        const rms=a=>Math.sqrt(a.reduce((sum,n)=>sum+n*n,0)/a.length)
        const onset=rms(data.slice(0,4400)),tail=rms(data.slice(5500,10700))
        // Low-pass estimate of the sub-bass envelope.
        let low=0
        const bass=rms(data.slice(0,5500).map(n=>low+=.019*(n-low)))
        signals.push([onset,tail,bass])
      }
      return signals
    }''')
    tick,rail,hard=levels
    assert min(row[0] for row in levels)>.002,levels
    assert tick[1]<.0001 and rail[1]>.001 and hard[2]>tick[2]*2,levels
    print('PASS impact audio, short tap, sustained scrape and bass impact', levels)
    ev("begin(0);pause()")
    page.locator('#controlsBtn').tap(timeout=2500)
    assert ev("$('controls').open")
    page.locator('#controls .cta').tap(timeout=2500)
    ev("menu()")
    ev("radio.toggle();mix();garageView(false);choose(3)")
    for w,h in [(320,568),(360,640),(393,852),(430,932),(600,960),(820,1180),
                (568,320),(740,360),(844,390),(1024,768),(1180,820),(1440,900)]:
        page.set_viewport_size(dict(width=w,height=h))
        problem = ev('''() => {
         const box=id=>$(id).getBoundingClientRect()
         const ids=['custom','paints','tuneCar','raceGo','garageBack','prevCar','nextCar','turnCar','modelTitle']
         const out=ids.filter(id=>{const b=box(id);return b.left<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||b.top<0||!b.width})
         if(innerWidth<innerHeight&&box('custom').bottom>box('selection').top)out.push('tuner overlaps title')
         if(box('turnCar').bottom>box('custom').top+.5)out.push('rotation overlaps tuner')
         return out
        }''')
        assert not problem, (w,h,problem)
    print('PASS garage layout on 12 viewports')
    trial=ev("""()=>{
      choose(3);const stock=builds[3].join()
      $('tuneCar').click()
      const fields=$('parts').querySelectorAll('[data-slot]')
      fields[2].click();$('parts').lastChild.children[1].click()
      fields[3].click();$('parts').lastChild.children[2].click()
      const visible=$('comparison').querySelectorAll('.gain,.loss').length
      const delta=performanceKit(3,previewKit).acc-performanceKit(3,builds[3]).acc
      $('undo').click()
      return [visible,delta,stock===builds[3].join()&&!previewKit]
    }""")
    assert trial[0]>=4 and trial[1]>1 and trial[2],trial
    print('PASS live tuning comparisons and cancellation')
    results=ev("""()=>specs.map((cfg,id)=>{
      choose(id);begin(0);clock=5
      let time=0
      for(let i=0;i<720;i++){
        dynamics(1/60,0,false,true,false)
        if(!time&&speed>=100/3.6)time=(i+1)/60
      }
      const top=speed,measured=Number.parseFloat(measures(setup)[1][2])
      function hit(gap){
        begin(0);clock=5;d=trafficAt(0)-7;x=trafficLane[0]+gap;speed=53
        keys={KeyW:1};bot=[FINISH,FINISH]
        for(let k=0;k<12&&lastCollision<0;k++)race(1/60)
        if(lastCollision!==0||!damage)throw Error('expected impact '+[id,gap,d,x])
        const initial=speed
        for(let i=0;i<30;i++)dynamics(1/60,0,false,true,false)
        return [initial,speed,damage]
      }
      const center=hit(0),glance=hit(outlines492[id].width+outlines492[trafficModel48[0]].width-.09)
      menu();garageView(false)
      return [time,measured,top,center,glance]
    })""")
    assert len({r[2] for r in results})==len({r[0] for r in results})==len(results)==7,results
    for actual,listed,top,center,glance in results:
        assert abs(actual-listed)<.025 and center[1]<center[0]<7 and glance[1]>40 and center[2]>glance[2],results
    print('PASS 0-100 s / maximum km/h, frontal vs glancing impact',[(round(t,2),round(top*3.6)) for t,_,top,*_ in results])
    for model in range(5):
        kit=ev('''id=>{
         choose(id);$('paints').children[3].click();$('tuneCar').click()
         const fields=$('parts').querySelectorAll('[data-slot]')
         fields[0].click();$('parts').lastChild.children[1].click();fields[1].click()
         $('parts').lastChild.children[Number(!previewKit[2])].click();$('install').click()
         const results=()=>[hero.rig.paint.color.getHex(),hero.rig.wing.visible,
          ...Object.values(hero.rig.wheels).map(w=>w.userData.options[1].visible)]
         const initial=results();choose((choice+1)%5);choose(id)
         begin(0);const raceKit=results();wear(hero,.55);wear(hero,0);const repaired=results()
         menu();garageView(false);return [initial,raceKit,repaired]
        }''',model)
        assert all(row==[0x04c9c4,model!=0,True,True,True,True] for row in kit),kit
    print('PASS tuning on five models, selection, start, damage and repair')
    # Emulate both sensor permission outcomes. Await the asynchronous grant
    # before dispatching orientation samples in browsers that require it.
    ev("DeviceOrientationEvent.requestPermission=async()=>'granted'")
    for w,h in [(393,852),(852,393),(820,1180),(1180,820)]:
        page.set_viewport_size(dict(width=w,height=h))
        for tilt,auto in [(False,False),(False,True),(True,False),(True,True)]:
            report=ev('''async ([tilt,auto])=>{
              menu();choose(3)
              const toggle=(id,on)=>{if($(id).checked!==on)$(id).click()}
              toggle('autoGas',auto);toggle('tilt',tilt)
              await Promise.resolve()
              const sample=(value)=>dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:value,gamma:value}))
              $('centre').click();sample(0);sample(22)
              begin(0);for(let n=0;n<40;n++)race(1/60)
              const gas=speed,steer=rack
              speed=25;keys.KeyS=keys.KeyA=1
              for(let n=0;n<30;n++)race(1/60)
              damage=.87;rules.hud()
              const h=$('health').getBoundingClientRect()
              const ok=h.left>=0&&h.top>0&&h.right<=innerWidth&&h.height>26&&$('integrity').textContent==='13%'
              return {gas,steer,braked:speed,manual:rack,ok,tilt,auto,sensor:controls.steer(),label:$('sensorStatus').textContent}
            }''',[tilt,auto])
            assert (report['gas']>1)==auto and report['braked']<18,report
            assert (abs(report['steer'])>.001)==tilt and report['manual']<-.8 and report['ok'],report
    print('PASS all four input combinations, manual override and brakes on phone and tablet, both orientations')
    ev("menu();if($('tilt').checked)$('tilt').click();DeviceOrientationEvent.requestPermission=async()=>'denied';$('tilt').click()")
    assert ev("!$('tilt').checked && controls.steer()===0")
    result=ev('''()=>{
      if(controls.auto)$('autoGas').click()
      choose(3);begin(0);clock=10;speed=29;d=325;x=7.39;damage=1;fuel=64
      let saved=null
      for(let i=0;i<1000&&mode==='play';i++){
       const target=d<433?Math.min(12.32,7.44+pitOffset(d+6)):Math.max(3,12.32-(d-433)*.13)
       const aim=target-x-lateralSpeed*.18-rack*.72
       keys.KeyD=Number(aim>.18);keys.KeyA=Number(aim<-.18);keys.KeyW=1
       race(1/60)
       if(!saved&&rules.used.size)saved=[d,clock,damage,fuel]
       if(d>507)break
      }
      const result=[saved,rules.used.size,d,x,mode]
      begin(0);clock=20;d=780;damage=1;speed=0;keys.KeyW=1
      for(let i=0;i<720&&mode==='play';i++)race(1/60)
      result.push(mode,clock,d,!$('speedLimit').hidden)
      for(let model=0;model<5;model++){
       menu();garageView(false);choose(model);begin(0);clock=40
       const run=broken=>{
        speed=0;damage=broken
        for(let i=0;i<720;i++)dynamics(1/60,0,false,true,false)
        return speed
       }
       const clean=run(0),reduced=run(1)
       boost()
       if(!nitro || fuel!==fuelLimit(choice)-32)throw Error('nitro from zero')
       for(let i=0;i<60;i++)dynamics(1/60,0,false,true,false)
       if(speed<=reduced || Math.abs(reduced/clean-.585)>.0001)throw Error('limit '+model)
      }
      launch()
      if(!flight)throw Error('cannot evade at 0%')
      begin(0);clock=120;d=FINISH-200;damage=1;speed=22;fuel=0;keys.KeyW=keys.Space=keys.KeyD=1
      for(let i=0;i<20;i++)race(1/60)
      if(!fuel||!points)throw Error('drift regen')
      keys={KeyW:1};d=FINISH-.1;speed=20;damage=1;race(1/60)
      if(mode!=='photo'||!$('photoResult').textContent.includes('Очки'))throw Error('missing finish card')
      $('photoNext').click()
      result.push(mode,done>0,damage)
      // The photo can be skipped without losing the result. check-portal.py covers the optional film.
      result.push(!portalEnabled&&$('result').textContent.includes('Очки'))
      return result
    }''')
    print('Repair, continued driving, normal finish at zero',result)
    saved,count,d,x,mode,scene,clock,end,warning,finish,timed,damage,ranked=result
    assert saved and 410<=saved[0]<411 and saved[2:]==[.5,96] and count==1
    assert d>=507 and x<8 and mode=='play'
    assert scene=='play' and clock>31.99 and end>920 and warning
    assert finish=='end' and timed and damage==1 and ranked
    refill=ev('''()=>{
      menu();garageView(false);choose(4);begin(0);clock=10;damage=0;fuel=0
      d=378;x=12;rules.service();d=410;rules.service()
      keys.KeyW=1
      for(let i=0;i<119;i++)race(1/60)
      const held=rules.servicing&&d===410&&!speed&&!fuel
      race(1/60);rules.hud()
      const receipt=$('eventLine').textContent
      race(1/60)
      return [held,fuel,damage,d>410,receipt]
    }''')
    assert refill==[True,48,0,True,'НИТРО +50%'],refill
    assert not errors,errors
    print('PASS repair from zero, capped nitro, refill without damage, exit, reduced speed, nitro, jump, drift and finish at 0%')


if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]/'public'
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(root))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
            check(browser, f'http://127.0.0.1:{server.server_port}/race.html')
            browser.close()
        server.shutdown()
