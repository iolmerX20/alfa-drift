"""Throttle the real model and road separately. Use --capture to update the two title images."""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
from threading import Event, Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
car, road, engine, detail = Event(), Event(), Event(), Event()


class Assets(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/game.js':
            engine.wait(20)
        if path.endswith('.part3'):
            detail.wait(30)
        if path == '/italia.pack' and not car.is_set():
            content = (root / 'public' / 'italia.pack').read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Length', str(len(content)))
            self.end_headers()
            split = round(len(content) * .67)
            self.wfile.write(content[:split])
            self.wfile.flush()
            car.wait(20)
            self.wfile.write(content[split:])
            return
        if path == '/nor_gl.jpg':
            road.wait(20)
        super().do_GET()


def check(browser, url):
    errors, requests = [], []
    page = browser.new_page(viewport=dict(width=1366, height=768))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(Path(urlsplit(r.url).path).name))
    page.add_init_script("""window.levels=[]
      new MutationObserver(()=>{
        const value=document.getElementById('loadRail')?.getAttribute('aria-valuenow')
        if(value!=null) levels.push(Number(value))
      }).observe(document,{subtree:true,attributes:true,attributeFilter:['aria-valuenow']})""")
    ev = page.evaluate

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=15000)

    page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('drift-world','2')")
    page.goto(url, wait_until='commit')
    wait("typeof bootMenu!=='undefined' && bootMenu.loading && +document.getElementById('loadNumber').textContent>55")
    assert page.locator('#loadScreen').is_visible() and not page.locator('#start').is_visible()
    assert not page.locator('#loadAction').is_visible()
    cdp = page.context.new_cdp_session(page)
    for width, height in [(1366,768), (393,852), (844,390), (320,568), (568,320), (768,1024), (1920,1080)]:
        page.set_viewport_size(dict(width=width, height=height))
        assert all(not page.locator(sel).is_visible() for sel in ('.route','#lap1','#lap2')), (width,height)
        assert ev("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect()
          const [title,stage,num,rail,route]=['.loadTitle','#loadStage','.loadAmount','#loadRail','.route'].map(rect)
          return title.left>0 && title.right<stage.left && stage.right<num.left && num.right<innerWidth &&
           Math.max(num.bottom,stage.bottom,title.bottom)<rail.top && rail.bottom<innerHeight &&
           rail.width>.8*innerWidth && rail.x>0 && rail.right<innerWidth && route.bottom<title.top
        }"""), (width, height)
        if '--capture' in sys.argv and width in (1366, 393):
            page.wait_for_timeout(300)
            data = cdp.send('Page.captureScreenshot', {'format':'webp', 'quality':86})
            view = 'loader-phone' if width == 393 else 'loader'
            (root / 'docs' / f'{view}-v28.webp').write_bytes(base64.b64decode(data['data']))
    page.set_viewport_size(dict(width=1366, height=768))
    page.emulate_media(reduced_motion='reduce')
    assert ev("getComputedStyle(document.getElementById('loadFill'),'::after').display==='none'")
    assert [r for r in requests if r.endswith('.mp3')] == ['tokyo-drift.mp3']
    assert page.locator('#loadSound').is_visible() and ev("bootMenu.audio.state==='suspended'")
    page.keyboard.press('Enter')
    engine.set()
    wait("!bootMenu.loading && ac?.state==='running' && $('tune').textContent.includes('Tokyo Drift')")
    assert ev("!garageOpen && levels.every((n,i)=>n>=0 && (!i||n>=levels[i-1])) && levels.at(-1)===100")
    assert page.locator('#start').is_visible() and not page.locator('#loadScreen').is_visible()
    assert all(page.locator(sel).is_visible() for sel in ('.route','#lap1','#lap2'))
    ev("$('start').click()")
    assert ev("garageOpen && $('raceGo').disabled")
    car.set()
    wait("models[1] && collection?.level===0 && !$('raceGo').disabled")
    assert not road.is_set() and not detail.is_set()
    ev("choose(3);$('raceGo').click();clock=35;d=180")
    detail.set()
    wait("collection?.level===2")
    assert ev("clock===35 && d===180 && hero.rig.index===3 && traffic.every(o=>o.rig)")
    road.set()
    print('PASS 7 layouts, reduced motion, early gesture, menu independent of assets and High upgrade during race', ev('levels'))
    page.close()

    page = browser.new_page()
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/italia.pack*', lambda r: r.abort())
    page.route('**/nor_gl.jpg', lambda r: r.abort())
    page.goto(url, wait_until="domcontentloaded")
    wait('!bootMenu.loading && !!models[1]')
    assert page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('italia.bin'))")
    page.close()
    print('PASS fallback mesh and missing texture')

    page = browser.new_page()
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('midnight-model', '2');localStorage.setItem('drift-music','off')")
    requests.clear()
    page.on('request', lambda r: requests.append(Path(urlsplit(r.url).path).name))
    page.goto(url, wait_until="domcontentloaded")
    wait('!bootMenu.loading && !!models[2]')
    assert page.evaluate('choice===2 && !!models[2]')
    wait('!!models[1]')
    assert requests.index('concept.bin') < requests.index('italia.pack')
    assert not any(name.endswith('.mp3') for name in requests)
    page.close()
    print('PASS saved selection gets priority and saved mute skips preload')

    page = browser.new_page()
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name.includes('webgl')?null:get.call(this,name,...args)
      }""")
    page.goto(url, wait_until="domcontentloaded")
    wait('!bootMenu.loading')
    assert page.evaluate("!R.isWebGLRenderer && $('loadNumber').textContent==='100'")
    page.close()
    assert not errors, errors
    print('PASS Canvas without WebGL')

    page = browser.new_page(viewport=dict(width=320, height=568))
    page.add_init_script('window.requestAnimationFrame=()=>0')
    page.route('**/game.js*', lambda r: r.abort())
    page.goto(url, wait_until="domcontentloaded")
    wait("!document.getElementById('loadAction').hidden")
    assert page.locator('#loadAction').is_visible() and page.locator('#loadAction').inner_text().lower() == 'повторить'
    page.unroute('**/game.js*')
    with page.expect_navigation(wait_until='domcontentloaded'):
        page.evaluate("document.getElementById('loadAction').click()")
    wait('!bootMenu.loading')
    assert page.locator('#start').is_visible()
    page.close()
    print('PASS retry after missing script')

    page = browser.new_page()
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.on('pageerror', lambda e: errors.append(str(e)))
    for pattern in ['**/italia.pack*','**/italia.bin*']:
        page.route(pattern, lambda r:r.abort())
    page.goto(url, wait_until='domcontentloaded')
    page.evaluate("$('start').click()")
    wait("$('raceGo').dataset.retry==='1'")
    for pattern in ['**/italia.pack*','**/italia.bin*']:
        page.unroute(pattern)
    page.evaluate("$('raceGo').click()")
    wait("!!models[1] && !!collection && !$('raceGo').disabled && $('raceGo').dataset.retry==='0'")
    page.close()
    assert not errors, errors
    print('PASS retry without a page reload after missing model')


if __name__ == '__main__':
    handler = partial(Assets, directory=str(root / 'public'))
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required'])
        try:
            check(browser, f'http://127.0.0.1:{server.server_port}/race.html')
        finally:
            car.set()
            engine.set()
            detail.set()
            road.set()
            browser.close()
            server.shutdown()
