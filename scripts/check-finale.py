"""R13. Exercise the real scene transitions without downloading test fixtures.

Run with Python Playwright. CHROMIUM_PATH may select a local Chrome executable.
Step the game loop explicitly and simulate a stuck audio clock for the last
case only. Media decoding is real.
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

    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            pass


TOAST = [
    "Миллионы приходят и уходят — не в них счастье.",
    "Самым важным на свете всегда будут люди в этой комнате.",
    "Вот здесь.", "Сейчас.", "За семью!",
]


def check(browser, url, canvas=False):
    page = browser.new_page(viewport={"width": 1024, "height": 576})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    if canvas:
        page.add_init_script("""{
          const get = HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext = function(kind, ...args){
            return kind.includes('webgl') ? null : get.call(this, kind, ...args)
          }
        }""")
    page.add_init_script("""{
      // Only hold the music for the first scene. Tag it by the actual response.
      const frames = requestAnimationFrame.bind(window)
      window.requestAnimationFrame = fn => fn.name === 'frame' ? 0 : frames(fn)
      const read = Response.prototype.arrayBuffer, score = new WeakSet()
      Response.prototype.arrayBuffer = async function(){
        const b = await read.call(this)
        if(this.url.endsWith('daybreak.mp3')) score.add(b)
        return b
      }
      const decode = AudioContext.prototype.decodeAudioData, buffers = new WeakSet()
      AudioContext.prototype.decodeAudioData = async function(bytes,...args){
        const data = await decode.call(this,bytes,...args)
        if(score.has(bytes)){
          buffers.add(data)
          await new Promise(ok => window.releaseCue = ok)
        }
        return data
      }
      window.cues = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function(...args){
        if(buffers.has(this.buffer)) cues.push(args)
        return start.apply(this,args)
      }
      window.words = []
      if(window.speechSynthesis) speechSynthesis.speak = msg => words.push(msg.text)
      localStorage.setItem('drift-world','1')
    }""")
    page.goto(url + "?car=priora", wait_until="domcontentloaded")
    ev = page.evaluate

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=60000)

    wait("typeof mode!=='undefined'&&!bootMenu.loading")
    assert ev("!R.isWebGLRenderer") == canvas
    page.keyboard.press("KeyQ")  # Unlock audio.
    ev("""() => {
      begin(0);clock=62;speed=44;d=FINISH-225;bot=[FINISH+1,d-150]
      race(0);camera(62)
    }""")
    wait("crossing.ready && plateScene.image && window.releaseCue && ac.state==='running'")
    assert ev("""() => {
      if(portalEnabled||filmRequested||!radio.cuePending)return false
      d=FINISH;approach();mix();camera(performance.now()/1000)
      if(mode!=='photo'||storyStart===null||cues.length||!$('line').hidden)return false
      const eye=C.position.clone()
      $('photoNext').click();mix();camera(performance.now()/1000)
      return mode==='split'&&storyStart===null&&$('line').hidden&&
        document.body.classList.contains('preparing')&&eye.equals(C.position)&&!cues.length
    }""")
    original = ev("[R.domElement.width,R.domElement.height]")
    page.set_viewport_size({"width": 390, "height": 844})
    ev("resize()")
    assert ev("[R.domElement.width,R.domElement.height]") == original
    assert ev("getComputedStyle(R.domElement).objectFit==='cover' && storyStart===null")
    ev("releaseCue()")
    wait("!radio.cuePending")
    assert ev("""() => {
      const now=performance.now()/1000
      camera(now)
      return portrait && Math.abs(C.aspect-390/844)<.0001 &&
        R.domElement.width<R.domElement.height &&
        storyStart>=now && storyStart<=performance.now()/1000 &&
        !$('line').hidden && $('line').textContent==='— До следующего заезда?' &&
        Math.abs(hero.position.z+6)<.001 && rivalCar.position.z>hero.position.z
    }""")
    for _ in range(2):
        page.keyboard.press("KeyM")
        ev("mix()")
    for _ in range(2):
        ev("$('sound').click();mix()")
    assert ev("cues") == [[0, 0]]
    assert ev("""() => {
      camera(storyStart+3.2)
      if($('line').textContent!=='— До следующего. Береги себя.')return false
      camera(storyStart+5.8)
      if(hero.position.x>=-8||rivalCar.position.x<=8)return false
      camera(storyStart+8.599)
      if(mode!=='split'||!$('line').hidden)return false
      camera(storyStart+8.6)
      return mode==='end' && !fork.visible && patio.visible && !sparePatio &&
        C.fov===36 && !document.body.classList.contains('preparing') &&
        !$('line').hidden && $('line').textContent==='Ты всё-таки приехал. Мы тебя ждали.'
    }""")
    lines = ev("""[2.8,6.9,12,13.45,14.8].map(t=>{
      camera(storyStart+t);return $('line').textContent
    })""")
    assert lines == TOAST
    if ev("!!window.speechSynthesis"):
        assert ev("words") == TOAST
    assert ev("camera(storyStart+17.1);$('line').hidden&&!$('endTitle').hidden")
    assert ev("""() => {
      $('again').click()
      if(mode!=='home'||!garageOpen)return false
      begin(0);clock=64;d=FINISH;bot=[d-125,d-135];approach();camera(64)
      if(mode!=='photo'||photo43.result.rank!==1)return false
      $('photoNext').click();camera(64)
      return mode==='end'&&!wentApart&&$('line').textContent==='С возвращением! Мы оставили тебе место.'&&
        $('result').textContent.includes('Очки')&&!$('again').disabled
    }""")
    for w, h in [(1280, 720), (390, 844), (320, 568), (568, 320), (844, 390), (768, 1024)]:
        page.set_viewport_size({"width": w, "height": h})
        boxes = ev("""() => {
          resize();camera(storyStart+7.2)
          return ['line','result','again'].map(id=>{
            const {left,top,right,bottom}=$(id).getBoundingClientRect()
            return [left,top,right,bottom]
          })
        }""")
        assert all(-1 <= l < r <= w+1 and 0 <= t < b <= h+1 for l,t,r,b in boxes), (w,h,boxes)
        assert boxes[0][3] < boxes[1][1] and boxes[1][3] < boxes[2][1], (w,h,boxes)
    ev("menu();$('family').click();camera(performance.now()/1000)")
    assert ev("""!done&&mode==='end'&&$('result').classList.contains('freeToast')&&
      $('line').textContent==='Садись к нам. Как раз успел.'""")
    ev("menu();$('lap2').click();begin(0);clock=64;d=LAP;approach()")
    assert ev("laps===2&&!done&&mode==='play'&&!filmRequested")
    page.keyboard.press("KeyR")
    assert ev("!d&&mode==='play'&&!hasPlayed&&!wentApart")
    ev("clock=122;d=FINISH;bot=[d+1,d-52];approach();camera(122);$('photoNext').click();camera(122);$('skip').click();camera(122)")
    assert ev("mode==='end'&&wentApart&&!fork.visible&&cues.length===2&&!inFilm")
    # A new context may still be starting. A long-running context stuck
    # on zero must let the picture run. Only the actual output can unmute it.
    ev("""() => {
      menu();portalEnabled=true;begin(0);clock=120;d=FINISH-200;approach()
    }""")
    wait("movie.readyState>=2 && !movie.seeking && ac.state==='running'")
    # Keep the simulated clock local to each synchronous cue. Asynchronous
    # decoders use the real, monotonic context clock between the two probes.
    def cue(age):
        return ev("""age => {
          Object.defineProperty(ac,'currentTime',{value:0,configurable:true})
          try{
            filmLinkedAt=performance.now()-age
            d=FINISH-160;approach()
            return [hasPlayed,movie.muted,waitForOutput,sfx]
          }finally{delete ac.currentTime}
        }""", age)

    assert cue(0) == [True, False, False, True]
    # Resetting a playing movie can schedule an asynchronous rewind.
    # Exercise that seek and let the first frame decode before cueing again.
    page.wait_for_function("movie.currentTime>.035", polling=5, timeout=15000)
    ev("resetFilm()")
    wait("!movie.seeking && movie.readyState>=2 && movie.paused")
    assert cue(1000) == [True, True, True, True]
    # Pause during the first 160 ms of actual playback. The Python file
    # server has no byte ranges, so seeking to this time can return to zero.
    page.wait_for_function("""() => {
      if (movie.seeking||movie.readyState<2||movie.currentTime<.035)return false
      movie.pause();return true
    }""", polling=5, timeout=15000)
    assert ev("""() => {
      d=FINISH;approach();camera(clock)
      const native=movie.classList.contains('onGate')
      return inFilm&&mode==='portal'&&movie.currentTime<.16&&
        native===!!R.isWebGLRenderer&&!movie.classList.contains('screening')&&
        (!native||Number(movie.style.getPropertyValue('--real'))===1)
    }""")
    assert ev("""() => {
      $('sound').click();$('sound').click()
      if(!sfx||!movie.muted)return false
      if(ac.currentTime===0)Object.defineProperty(ac,'currentTime',{value:.2,configurable:true})
      mix()
      delete ac.currentTime
      const resumed=!waitForOutput&&!movie.muted
      menu()
      return resumed&&!hasPlayed&&!filmDue&&movie.paused&&!movie.classList.contains('onGate')
    }""")
    assert ev("!R.isWebGLRenderer||(!R.getContext().isContextLost()&&!R.getContext().getError())")
    assert not errors, errors
    print("PASS", "Canvas" if canvas else "WebGL", "cue delay, 8.6 s, speech, win, replay, layout, free toast, two laps, skip, late native layer, output clock")
    page.close()


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "public"
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                         args=["--enable-unsafe-swiftshader", "--mute-audio"])
            for fallback in (False, True):
                check(browser, f"http://127.0.0.1:{server.server_port}/race.html", fallback)
            browser.close()
        server.shutdown()
