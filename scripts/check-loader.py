"""Hold real downloads at independent byte offsets. Use --capture to update the title images."""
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
car, road, engine, detail, seat = (Event() for _ in range(5))
italia = (root / 'public' / 'italia.pack').read_bytes()
split = round(len(italia) * .67)


class Assets(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/game.js':
            engine.wait(20)
        if path.endswith('Cabins-R7-High.glb.pack'):
            seat.wait(30)
        if path.endswith('.part3'):
            detail.wait(30)
        if path == '/italia.pack' and not car.is_set():
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            # This response deliberately has no Content-Length.
            self.end_headers()
            self.wfile.write(italia[:split])
            self.wfile.flush()
            car.wait(20)
            self.wfile.write(italia[split:])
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
    def ev(expr):
        return page.evaluate(expr)

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=15000)

    page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('drift-world','2')")
    page.goto(url, wait_until='commit')
    wait("typeof bootMenu!=='undefined' && bootMenu.loading && bootMenu.audio")
    assert page.locator('#loadScreen').is_visible() and not page.locator('#start').is_visible()
    assert not page.locator('#loadAction').is_visible() and not page.locator('#loadStats').is_visible()
    assert ev("!document.getElementById('loadRail').hasAttribute('aria-valuenow')")
    assert [r for r in requests if r.endswith('.mp3')] == ['tokyo-drift.mp3']
    assert page.locator('#loadSound').is_visible() and ev("bootMenu.audio.state==='suspended'")
    ev("""()=>{
      window.samples=[]
      const update=bootMenu.progress
      bootMenu.progress=(done,total,retry)=>{samples.push([done,total]);update(done,total,retry)}
    }""")
    page.keyboard.press('Enter')
    engine.set()
    wait("typeof ac!=='undefined' && ac?.state==='running' && $('tune').textContent.includes('Tokyo Drift')")
    wait("samples.length && performance.getEntriesByType('resource').some(r=>r.name.includes('viaduct.glb.gz'))")
    # Use the files actually requested, with independent on-disk lengths.
    names = ev("Object.keys(startupSizes)")
    files = {Path(f).name: (root / 'public' / f).stat().st_size for f in names}
    paths = [r for r in requests if r in files]
    assert len(set(paths)) == len(paths) and not any('-Low.' in r for r in paths), paths
    total = sum(files[r] for r in paths)
    pending = ['Priora-R5-High.glb.pack.part3', 'Cabins-R7-High.glb.pack', 'nor_gl.jpg']

    def progress(remaining):
        loaded = total - remaining
        wait(f"samples.at(-1)[0]==={loaded} && samples.at(-1)[1]==={total}")
        tenths = max(1, round(remaining / 100000))
        done = round(total / 100000) - tenths
        mb = lambda t: f'{t / 10:.1f} МБ'.replace('.', ',')
        assert ev("[$('loadDone').textContent,$('loadLeft').textContent,+$('loadNumber').textContent]") == [
            mb(done), mb(tenths), min(99, 100*loaded//total)]
        assert ev("bootMenu.loading && !$('start').disabled && !$('online').disabled && !garageOpen && !gridReady51")
        assert page.locator('#start').is_visible() and not page.locator('#loadAction').is_visible()

    progress(len(italia) - split + sum(files[f] for f in pending))
    ev("$('start').click();$('raceGo').click()")
    assert ev("mode==='home'&&garageOpen&&$('raceGo').disabled&&$('inspect43').disabled")
    ev("$('queue51').click()")
    assert ev("queued51&&$('queue51').getAttribute('aria-pressed')==='true'")
    ev("choose(3)")
    assert ev("!queued51&&choice===3&&$('raceGo').disabled")
    ev("$('queue51').click();$('garageBack').click()")
    assert ev("!garageOpen&&!queued51")
    cdp = page.context.new_cdp_session(page)
    for width, height in [(1366,768), (393,852), (844,390), (320,568), (568,320), (768,1024), (1920,1080)]:
        page.set_viewport_size(dict(width=width, height=height))
        assert all(page.locator(sel).is_visible() for sel in ('.route','#lap1','#lap2')), (width,height)
        assert ev("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect()
          const [title,stage,num,rail,left,right]=['.loadTitle','#loadStage','.loadAmount','#loadRail',
                '#loadStats div','#loadStats div+div'].map(rect)
          return title.left>0 && title.right<stage.left && stage.right<num.left && num.right<innerWidth &&
           Math.max(num.bottom,stage.bottom,title.bottom)<rail.top && rail.bottom<Math.min(left.top,right.top) &&
           rail.width>.8*innerWidth && rail.x>0 && rail.right<innerWidth && left.left>0 && left.right<right.left &&
           right.right<innerWidth && Math.max(left.bottom,right.bottom)<innerHeight
        }"""), (width, height)
        if '--capture' in sys.argv and width in (1366, 393):
            # Use the same CDP session for emulation and capture. Chrome's
            # window on macOS is wider than a phone even in headless mode.
            cdp.send('Emulation.setDeviceMetricsOverride',
                     dict(width=width, height=height, deviceScaleFactor=1, mobile=False))
            page.wait_for_timeout(250)
            data = cdp.send('Page.captureScreenshot', {'format':'webp', 'quality':88})
            cdp.send('Emulation.clearDeviceMetricsOverride')
            view = 'loader-phone' if width == 393 else 'loader'
            (root / 'docs' / f'{view}-r8.webp').write_bytes(base64.b64decode(data['data']))
    page.set_viewport_size(dict(width=1366, height=768))
    page.emulate_media(reduced_motion='reduce')
    assert ev("getComputedStyle(document.getElementById('loadFill'),'::after').display==='none'")
    car.set()
    progress(sum(files[f] for f in pending))
    detail.set()
    # Long enough to cross the old 900 ms optional layer deadline.
    page.wait_for_timeout(1120)
    progress(sum(files[f] for f in pending[1:]))
    seat.set()
    progress(files['nor_gl.jpg'])
    assert ev('collection?.level===2 && collection.coach && collection.cabins && !collection.cabinPending')
    ev("garageView(true);choose(4);choose(3)")
    assert ev("wantsOnline && hero.rig.index===3 && $('raceGo').disabled && !$('inspect43').disabled")
    ev("$('queue51').click();$('queue51').click();closeGarage()")
    road.set()
    wait("!bootMenu.loading")
    assert ev("""!garageOpen && levels.every((n,i)=>n>=0 && (!i||n>=levels[i-1])) &&
       levels.at(-1)===100 && samples.every(([n,t],i)=>n<=t&&t===samples[0][1]&&(!i||n>=samples[i-1][0])) &&
       samples.at(-1)[0]===samples.at(-1)[1] && $('loadLeft').textContent==='0,0 МБ'"""), ev('samples')
    assert page.locator('#start').is_visible() and not page.locator('#loadScreen').is_visible()
    assert all(page.locator(sel).is_visible() for sel in ('.route','#lap1','#lap2'))
    ready = ev("async()=>[models.every(Boolean),metro.ready,shinjuku.ready,streetLight.ready,streetRoad.ready,await staging.ready]")
    assert all(ready), ready
    ev("$('start').click()")
    for i in range(7):
        ev(f"choose({i})")
        state = ev("[garageOpen,hero.rig.index,$('raceGo').disabled,$('modelTransfer').textContent]")
        assert state == [True, i, False, ''], state
    ev("choose(3);$('raceGo').click();clock=35;d=180;race(0);camera(35)")
    assert ev("mode==='play' && hero.rig.index===3 && !!staging.rig && traffic.every(o=>o.rig)"), ev('[mode,hero.rig.index,traffic.map(o=>!!o.rig)]')
    page.wait_for_timeout(240)
    assert [r for r in requests if r in files] == paths
    print('PASS 7 layouts, reduced motion, early gesture, byte counts, complete garage, no late loads',
          total, 'bytes', ev('levels'), flush=True)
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
    assert requests.index('concept.pack') < requests.index('italia.pack')
    assert 'concept.bin' not in requests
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
    wait("!$('loadAction').hidden && $('loadStage').textContent==='Сбой загрузки'")
    assert ev("bootMenu.loading && $('start').disabled && $('loadLeft').textContent!=='0,0 МБ'")
    assert page.locator('#loadAction').is_visible() and not page.locator('#start').is_visible()
    ev('window.saved=collection;window.other=models[2]')
    for pattern in ['**/italia.pack*','**/italia.bin*']:
        page.unroute(pattern)
    page.evaluate("$('loadAction').click()")
    wait("!bootMenu.loading && models.every(Boolean) && !$('start').disabled")
    assert ev("saved===collection && other===models[2] && $('loadLeft').textContent==='0,0 МБ'")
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
            seat.set()
            road.set()
            browser.close()
            server.shutdown()
