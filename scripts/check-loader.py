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
car, road = Event(), Event()


class Assets(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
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

    page.goto(url, wait_until='domcontentloaded')
    wait("bootMenu.loading && $('loadStage').textContent==='Автомобиль' && Number($('loadNumber').textContent)>55")
    ev('document.fonts.ready')
    assert page.locator('#loadScreen').is_visible() and not page.locator('#start').is_visible()
    assert not page.locator('#loadAction').is_visible()
    cdp = page.context.new_cdp_session(page)
    for width, height in [(1366,768), (393,852), (844,390), (320,568), (568,320), (768,1024), (1920,1080)]:
        page.set_viewport_size(dict(width=width, height=height))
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
    assert ev("getComputedStyle($('loadFill'),'::after').display==='none'")
    assert [r for r in requests if r.endswith('.mp3')] == ['tokyo-drift.mp3']
    assert page.locator('#loadSound').is_visible() and ev("bootMenu.audio.state==='suspended'")
    page.keyboard.press('Enter')
    wait("ac?.state==='running' && $('tune').textContent.includes('Tokyo Drift')")
    ev('''window.meter=ac.createAnalyser();vol.connect(meter)
      window.signal=()=>{const v=new Float32Array(2048);meter.getFloatTimeDomainData(v)
        return Math.max(...v.map(Math.abs))}''')
    wait("signal()>.001")
    assert ev("bootMenu.loading && !garageOpen")
    print('PASS Tokyo Drift signal during loader, before menu')
    car.set()
    wait("models[1] && $('loadStage').textContent==='Трасса' && Number($('loadNumber').textContent)>94")
    assert ev("bootMenu.loading && !garageOpen && !!ac")
    assert not {'campaign.webp','cedars.webp','basalt.webp','concept.bin','patio.png','portal.mp4'}.intersection(requests)
    assert [r for r in requests if r.endswith('.mp3')] == ['tokyo-drift.mp3']
    for file in ('midnight.webp','os.woff2','ant.woff2','italia.pack','nor_gl.jpg'):
        assert requests.count(file) == 1, (file, requests)
    road.set()
    wait("!bootMenu.loading && $('tune').textContent.includes('Tokyo Drift') && models[2]")
    assert ev("!garageOpen && levels.every((n,i)=>n>=0 && (!i||n>=levels[i-1])) && levels.at(-1)===100")
    assert page.locator('#start').is_visible() and not page.locator('#loadScreen').is_visible()
    page.locator('#start').click()
    assert ev("garageOpen && !$('raceGo').disabled")
    print('PASS 7 layouts, reduced motion, actual mesh and texture progress, early gesture, menu and garage', ev('levels'))
    page.close()

    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/italia.pack*', lambda r: r.abort())
    page.route('**/nor_gl.jpg', lambda r: r.abort())
    page.goto(url)
    wait('!bootMenu.loading && !!models[1]')
    assert page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('italia.bin'))")
    page.close()
    print('PASS fallback mesh and missing texture')

    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('midnight-model', '2');localStorage.setItem('drift-music','off')")
    requests.clear()
    page.on('request', lambda r: requests.append(Path(urlsplit(r.url).path).name))
    page.goto(url)
    wait('!bootMenu.loading')
    assert page.evaluate('choice===2 && !!models[2]')
    wait('!!models[1]')
    assert requests.index('concept.bin') < requests.index('italia.pack')
    assert not any(name.endswith('.mp3') for name in requests)
    page.close()
    print('PASS saved selection gets priority and saved mute skips preload')

    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name.includes('webgl')?null:get.call(this,name,...args)
      }""")
    page.goto(url)
    wait('!bootMenu.loading')
    assert page.evaluate("!R.isWebGLRenderer && $('loadNumber').textContent==='100'")
    page.close()
    assert not errors, errors
    print('PASS Canvas without WebGL')

    page = browser.new_page(viewport=dict(width=320, height=568))
    page.route('**/game.js*', lambda r: r.abort(), times=1)
    page.goto(url)
    assert page.locator('#loadAction').is_visible() and page.locator('#loadAction').inner_text().lower() == 'повторить'
    with page.expect_navigation():
        page.locator('#loadAction').click()
    wait('!bootMenu.loading')
    assert page.locator('#start').is_visible()
    page.close()
    print('PASS retry after missing script')

    road.clear()
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='domcontentloaded')
    wait("!$('loadAction').hidden && $('loadAction').textContent==='В меню'")
    assert page.evaluate("bootMenu.loading && +$('loadNumber').textContent<100")
    page.locator('#loadAction').click()
    assert page.locator('#start').is_visible()
    road.set()
    page.wait_for_load_state('networkidle')
    assert page.evaluate("!bootMenu.loading && !garageOpen")
    page.close()
    assert not errors, errors
    print('PASS slow connection, menu shortcut and late texture')


if __name__ == '__main__':
    handler = partial(Assets, directory=str(root / 'public'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required'])
        try:
            check(browser, f'http://127.0.0.1:{server.server_port}/race.html?radio=tokyo')
        finally:
            car.set()
            road.set()
            browser.close()
            server.shutdown()
