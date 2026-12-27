"""V43 · Check the HUD, a real long drift, cinematic finish and exports.
Use Python Playwright, optionally with CHROMIUM_PATH and SNAP.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, url, profile, width, height, out):
    mobile = width < 1000
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=mobile, is_mobile=mobile, accept_downloads=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:500]) if m.type == "error" else None)
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','{profile}')
      localStorage.setItem('midnight-model','3')""")
    page.goto(url)
    page.wait_for_function("!bootMenu.loading && models[0] && models[2] && collection?.level===" + str(profile),
                           polling=100, timeout=90000)
    ev = page.evaluate
    ev("requestModel(1); requestModel(6)")
    page.wait_for_function("models[1] && models[6] && route10.ready && route9.ready && okutama.ready",
                           polling=100, timeout=90000)
    ev("""async()=>{
      await document.fonts.ready
      window.draw43=(dt=0)=>{
        if(mode==='photo')photo43.update(dt)
        camera(performance.now()/1000);instruments(clock)
        const gl=R.getContext()
        if(gl.isContextLost()||gl.getError())throw Error('GL '+mode)
      }
      window.start43=(car,cam)=>{
        menu();garageView(false);choose(car);$('lap2').click()
        rosters[car].length=0;begin(0);view=cam
        let seed=401
        Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
        resetDrivers()
      }
      window.controls43=()=>{
        const rects=[...$('photoPanel').querySelectorAll('button')]
          .filter(b=>b.getClientRects().length).map(b=>b.getBoundingClientRect())
        return rects.length>=2&&rects.every((a,i)=>a.left>=0&&a.right<=innerWidth+.5&&
         a.top>=innerHeight*.82&&a.bottom<=innerHeight+.5&&rects.slice(i+1).every(b=>
          a.right<=b.left+.1||a.bottom<=b.top+.1))&&getComputedStyle(fx).display!=='none'
      }
    }""")
    # Keep the actual W, Space, A/D and Shift logic. No injection of score,
    # angle, tyres, position, weather, traffic, camera, or time after begin.
    result = ev("""()=>{
      start43(3,0)
      let turn=1,peak=0
      for(let i=0;i<1464;i++){
        if(i>=450){
          if(x*turn>2&&i>462)turn=-turn
          keys={KeyW:1,Space:1,KeyA:turn<0,KeyD:turn>0}
          if(speed<27)boost()
        }else keys={KeyW:1}
        race(1/60)
        if(i%60===0)draw43()
        const chain=drift43.stats.series
        if(chain){
          peak=Math.max(peak,chain.mult)
          if(chain.mult!==1+Math.floor(combo))throw Error('HUD multiplier')
        }
      }
      draw43()
      return {peak,damage,d,clock,points,display:drift43.stats.series.score,ink:drift43.ink.mesh.visible}
    }""")
    assert result["peak"] >= 15 and not result["damage"], result
    assert result["display"] == int(result["points"]) and result["ink"] == (profile > 0), result
    page.screenshot(path=out / f"series-{width}.jpg", quality=94)
    assert ev("""()=>{
      const count=points
      crash(.42,1,true,'wall')
      if(combo||drift43.stats.series||drift43.stats.last.clean||points!==count)return false
      draw43()
      return drift43.stats.best===Math.floor(count)
    }""")
    # Short wet manoeuvre on each car. Include all cockpit and chase paths.
    for car in range(7):
        row = ev("""car=>{
          start43(car,car%3)
          clock=34;d=168;speed=39;x=-4.4;bot=[222,256];fuel=58
          for(let i=0;i<290;i++){
            const t=i-12
            keys={KeyW:1,Space:t>=0&&t<180,KeyD:t>=0&&t<90,KeyA:t>=90&&t<180}
            race(1/60)
            if([0,24,80,164,258,289].includes(i))draw43()
          }
          return [drift43.stats.best,Math.floor(points),drift43.stats.record]
        }""", car)
        assert 0 < row[0] <= row[1] and row[2] >= row[0], row
        if car == 3:
            assert row == [217, 217, result["display"]], row
    state = ev("""()=>{
      clock=121;d=FINISH-1.6;speed=49;x=1.5;bot=[d+1.04,d-25]
      drivers[0].x=-2.5;drivers[0].velocity=49
      for(let i=0;i<6&&mode==='play';i++)race(1/60)
      for(let i=0;i<15;i++)draw43(.12)
      return [mode,photo43.result,controls43(),tape43.duration,tape43.bytes]
    }""")
    assert state[0] == "photo" and state[1]["rank"] == 2 and state[1]["near"], state
    assert state[2] and state[3] > 1 and state[4] < 400000, state
    page.screenshot(path=out / f"finish-{width}.jpg", quality=94)
    before = ev("[d,x,done,clock,points,damage,fuel,positionNow(),view]")
    with page.expect_download(timeout=10000) as captured:
        ev("$('photoSave').click()")
    file = out / f"download-{width}.png"
    captured.value.save_as(file)
    raw = file.read_bytes()
    assert raw[1:4] == b"PNG" and len(raw) > 16000
    assert [int.from_bytes(raw[n:n+4], "big") for n in (16,20)] == [width, height]
    assert ev("""()=>{
      const age=photo43.age
      draw43(4)
      if(photo43.age!==age)return false
      $('photoClip').click();draw43(.5)
      if(!photo43.playing||!controls43()||-hero.position.z>=500)return false
      $('photoHold').click();const z=hero.position.z;draw43(.5)
      if(z!==hero.position.z)return false
      $('photoHold').click();draw43(.4)
      if(z===hero.position.z)return false
      $('photoNext').click();draw43(.1)
      return !photo43.playing&&mode==='photo'&&controls43()
    }""")
    assert ev("[d,x,done,clock,points,damage,fuel,positionNow(),view]") == before
    assert ev("""()=>{
      draw43(9)
      if(mode!=='split'||!wentApart||getComputedStyle($('photoPanel')).display!=='none')throw Error('photo to split '+mode)
      $('skip').click()
      if(mode!=='end')return false
      start43(3,1);clock=124;d=FINISH;bot=[d-22,d-50];approach();draw43()
      if(mode!=='photo'||photo43.result.rank!==1||!$('photoClip').hidden)return false
      $('photoRace').click()
      return mode==='play'&&!done&&!points&&!d&&!drift43.stats.series&&!drift43.stats.best&&
        !tape43.count&&!C.view?.enabled&&!document.body.classList.contains('photo')
    }""")
    if profile == 2:
        # A tandem partner on the left must remain visible. Inspect the
        # transform used for the real draw, without guessing font pixels.
        pair = ev("""()=>{
          start43(3,0)
          clock=34;d=168;speed=39;x=0;bot=[d+6,d+45];fuel=58
          for(const [i,b] of drivers.entries()){
            const lane=i?5.4:-3.22
            Object.assign(b,{velocity:43,cruise:43,planAt:80,nextJump:80,command:43,x:lane,goal:lane,
              slideSign:i?0:1,slideUntil:i?0:clock+1.5,nextBoost:80,drift:i?0:.27,yaw:i?0:.27})
          }
          const draw=ctx.fillText
          let tx=0
          ctx.fillText=function(...a){
            if(a[0]==='ТАНДЕМ')tx=this.getTransform().e
            return draw.apply(this,a)
          }
          try{
            for(let i=0;i<41;i++){
              keys={KeyW:1,KeyD:.53,Space:1};race(1/60)
              if(!(i%6))draw43()
            }
            draw43()
            const follow=drift43.offset()
            $('cameraDrift').click()
            const disabled=drift43.offset()
            $('cameraDrift').click()
            return [tx>innerWidth*.5,Math.abs(follow)>0,disabled,damage]
          }finally{ctx.fillText=draw}
        }""")
        assert pair == [True, True, 0, 0], pair
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_function("$('cameraDrift').disabled", polling=50)
        assert ev("drift43.offset()===0&&drift43.flare()===0")
    assert not errors, errors
    print("PASS", profile, width, height, result, state, flush=True)
    page.close()


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "public"
    ThreadingHTTPServer.request_queue_size = 64
    with TemporaryDirectory() as work, ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        path = Path(os.getenv("SNAP", work))
        path.mkdir(exist_ok=True, parents=True)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                         args=["--enable-unsafe-swiftshader"])
            for p, w, h in [(0,390,844),(1,844,390),(2,1280,720)]:
                check(browser, f"http://127.0.0.1:{server.server_port}/race.html", p, w, h, path)
            browser.close()
        server.shutdown()
