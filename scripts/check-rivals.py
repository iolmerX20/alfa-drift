"""Browser checks for solo AI. Run with Python Playwright and CHROMIUM_PATH."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Local(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


def check(browser, url, canvas=False):
    page = browser.new_page(viewport=dict(width=844, height=390),
                            is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script("""{
      const frames=requestAnimationFrame.bind(window)
      window.requestAnimationFrame=fn=>fn.name==='frame'?0:frames(fn)
      localStorage.setItem('drift-world','0')
    }""")
    if canvas:
        page.add_init_script("""{
          const get=HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext=function(kind,...args){
            return kind.includes('webgl')?null:get.call(this,kind,...args)
          }
        }""")
    else:
        # A missing script must fail on the loader, not during a first lap.
        page.route('**/traffic.js*', lambda route: route.abort(), times=1)
    page.goto(url, wait_until='domcontentloaded')
    if not canvas:
        page.locator('#loadAction').wait_for(state='visible')
        assert page.locator('#loadStage').text_content() == 'Ошибка запуска'
        assert errors == ['Missing driver scripts'], errors
        errors.clear()
        page.locator('#loadAction').tap()
        page.wait_for_url('**retry=*')
    page.wait_for_function("typeof mode!=='undefined'&&!bootMenu.loading",
                           polling=80, timeout=90000)
    ev = page.evaluate
    assert ev('!R.isWebGLRenderer') == canvas
    page.locator('#start').tap()
    page.locator('#raceGo').tap()
    page.wait_for_function("mode==='play'")
    assert ev('choice===3&&drivers[0].car===4&&drivers[1].car===0')
    # Restart by key. Tactical memory must disappear while the roster rotates.
    ev('drivers[0].hits=2;drivers[1].inside=2')
    page.keyboard.press('r')
    assert ev("""drivers.every(b=>b.hits===0&&b.inside===0&&b.pressure===0&&
                   ![3,4,0].includes(b.car))""")
    result = ev("""() => {
      if(sfx)$('sound').click()
      let grids=0,rendered=0
      for(let id=0;id<7;id++){
        menu();garageView(false);choose(id);rosters[id].length=0
        const six=new Set()
        for(let k=0;k<3;k++){
          begin(0)
          if(approaching.size||damage||botHit.some(Boolean))throw Error('dirty restart')
          const pair=drivers.map(b=>b.car)
          if(!k&&String(pair)!==String(duelSlots[id]))throw Error('first pair '+id)
          for(let i=0;i<2;i++){
            const o=fleet[i+1]
            if(o.choice!==pair[i]||R.isWebGLRenderer&&o.rig.index!==pair[i])throw Error('mesh '+id)
            six.add(pair[i])
          }
          keys={KeyW:true}
          for(let j=0;j<65;j++)race(1/60)
          view=k;camera(clock);grids++
        }
        if(six.size!==6||six.has(id))throw Error('roster '+id)
      }
      menu();garageView(false);choose(3);begin(0)
      const sky=weatherAt
      weatherAt=()=>sky(95)
      view=2;clock=12;speed=52;d=trafficAt(2)-116;travel=d
      x=1.56;bot=[d-164,d-224];keys={KeyW:true}
      for(const b of drivers)b.velocity=50
      let gap=0,minSpeed=21
      for(let j=0;j<166;j++){
        race(1/60)
        const v=incomingCar(2),o=traffic[2]
        if(!v)throw Error('missing car')
        minSpeed=Math.min(v.speed,minSpeed)
        if(o.visible&&o.num===2){
          if(Math.abs(o.position.z+trafficAt(2))>.001||
             Math.abs(o.position.x-X(trafficAt(2))-v.x)>.001)throw Error('pose mismatch')
          rendered++
        }
        if(!gap&&trafficAt(2)<=d)gap=Math.abs(v.x-x)
        if(j%15===0)camera(clock)
      }
      weatherAt=sky
      return {grids,rendered,gap,minSpeed,damage,profile:collection?.level}
    }""")
    assert result['grids'] == 21 and result['rendered'] >= 90, result
    assert result['gap'] > 2.12 and result['minSpeed'] < 16 and not result['damage'], result
    assert not errors, errors
    print('PASS', 'Canvas' if canvas else 'WebGL + retry', result)
    page.close()


if __name__ == '__main__':
    public = Path(__file__).resolve().parents[1] / 'public'
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Local, directory=str(public))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                              args=['--enable-unsafe-swiftshader', '--mute-audio'])
                for fallback in (False, True):
                    check(browser, f'http://127.0.0.1:{server.server_port}/race.html?car=priora', fallback)
                browser.close()
        finally:
            server.shutdown()
