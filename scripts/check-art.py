"""Render controlled moments using the production camera and HUD.

Set --capture to write the four documentation frames to docs/.
"""
import base64
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, url, root):
    errors = []
    page = browser.new_page(viewport=dict(width=1366, height=768))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script('window.requestAnimationFrame=()=>0')
    page.goto(url)
    page.wait_for_function('!bootMenu.loading && models[0]&&models[2]&&offices[0].version>1', polling=100)
    page.add_style_tag(content='*{transition:none!important;animation:none!important}')
    page.evaluate('document.fonts.ready')
    ev = page.evaluate
    assert ev('R.isWebGLRenderer')
    cdp = page.context.new_cdp_session(page)
    ev("""()=>{
      window.setScene=(model,dist,cam)=>{
       menu();garageView(false);choose(model);begin(0);view=cam;clock=18
       d=dist;x=-1;speed=48;bot=[d+21,d+36];keys={KeyW:1}
       race(1/60);hero.updateMatrixWorld()
      }
      window.painted=()=>{
       // Draw just the event layer to check coverage without the instruments.
       const pad=document.createElement('canvas');pad.width=innerWidth;pad.height=innerHeight
       const g=pad.getContext('2d')
       art.paint(g,pad.width,pad.height,(s,z,y)=>[innerWidth/2+s*90,innerHeight*.79-y*70])
       const p=g.getImageData(0,0,pad.width,pad.height).data,counts=[0,0]
       for(let i=3;i<p.length;i+=4)if(p[i]>70)counts[Number((i>>2)%pad.width>pad.width/2)]++
       return counts
      }
    }""")

    def scene(label, car, at, command, cam=0, capture=True):
        counts = ev("""()=>{
          setScene(%d,%d,%d)
          if(painted().some(Boolean))throw Error('uncleared effect')
          %s
          camera(clock);instruments(clock)
          if(R.getRenderTarget()!==null||!R.autoClear)throw Error('renderer state leaked')
          return painted()
        }""" % (car, at, cam, command))
        assert sum(counts) > 250, (label, counts)
        if label == 'near':
            assert counts[0] > 4 * counts[1], counts
        if capture and '--capture' in sys.argv:
            data = cdp.send('Page.captureScreenshot', {'format':'webp', 'quality':88})
            (root / 'docs' / f'{label}-v27.webp').write_bytes(base64.b64decode(data['data']))
        print('PASS', label, counts, flush=True)

    scene('nitro', 1, 802, 'boost();for(let i=0;i<6;i++)race(1/60)')
    scene('drift', 3, 651, """
      keys.Space=keys.KeyD=1
      for(let j=0;j<12;j++){
       for(let i=0;i<4;i++)race(1/60)
       hero.updateMatrixWorld();instruments(clock)
      }
    """)
    scene('near', 4, 2535, """
      speed=33;fuel=34;damage=1;wear(hero,damage)
      for(let z=9;z>=-5;z--)rules.pass(15,z,.26,4.38,true,-2)
      clock+=.21;race(1/60)
      if(fuel!==40||$('speedLimit').hidden)throw Error('missing bonus')
    """)
    scene('impact', 0, 871, 'crash(.92,-1);clock+=.073;race(1/60)')
    assert ev('clock+=1;!painted().some(Boolean)')
    scene('cockpit', 4, 478, 'rules.evasion();rules.finishJump();clock+=.17;race(1/60)', 1, False)
    page.set_viewport_size(dict(width=393, height=852))
    scene('chase', 2, 1881, 'resize();boost();race(1/60)', 2, False)
    full = sum(ev('painted()'))
    page.emulate_media(reduced_motion='reduce')
    assert 0 < sum(ev('painted()')) < full
    assert not errors, errors
    print('PASS reset, expiry, reduced motion and render state')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    # The loading screen dispatches multiple texture and model requests at once.
    ThreadingHTTPServer.request_queue_size = 64
    handler = partial(Quiet, directory=str(root / 'public'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
        check(browser, f'http://127.0.0.1:{server.server_port}/race.html', root)
        browser.close()
        server.shutdown()
