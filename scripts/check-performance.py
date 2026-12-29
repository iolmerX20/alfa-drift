"""AD-001. Chromium with a touch viewport, lifecycle suspension and WebGL loss.

Run from the repo with Python Playwright. CHROMIUM_PATH selects the browser.
A desktop touch viewport does not establish phone hardware performance.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = Path(os.environ['SNAP']) if os.getenv('SNAP') else None
if output:
    output.mkdir(exist_ok=True, parents=True)


class Assets(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *_):
        pass


def exercise(browser, url):
    p = browser.new_page(viewport=dict(width=844, height=390), device_scale_factor=2,
                         is_mobile=True, has_touch=True, accept_downloads=True)
    errors, warnings = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: (errors if m.type == 'error' else warnings).append([m.location['url'],m.text[:350]])
         if m.type in ('error', 'warning') and not m.location['url'].endswith('/favicon.ico') else None)
    ev = p.evaluate

    def wait(expr, seconds=38):
        try:
            p.wait_for_function(expr, polling=75, timeout=seconds * 1000)
        except Exception:
            print(expr, errors[:4], warnings[-3:])
            print(ev('''()=>({ms:performance.now(),title:document.title,hidden:document.hidden,
                flags:document.body.className,stats:window.driftStats?.().events.slice(-7)})'''))
            raise

    def image(name):
        if output:
            p.screenshot(path=output / f'{name}.png')

    def detail(level):
        ev("""level=>{const el=$('worldDetail');el.value=String(level);el.dispatchEvent(new Event('change'))}""", level)

    def textures(level):
        width = [512, 768, 1024][level]
        wait(f'collection?.level==={level}&&!collection.streaming&&hero.rig?.index===choice&&' +
             f'[asphalt.uniforms.bumps,asphalt.uniforms.aggregate,asphalt.uniforms.roughTex].every(t=>t.value.image.width==={width})')
        return ev("""()=>[R.domElement.width,R.domElement.height,metro.quality,
            ...[asphalt.uniforms.bumps,asphalt.uniforms.aggregate,asphalt.uniforms.roughTex].map(t=>t.value.image.width)]""")

    cdp = p.context.new_cdp_session(p)
    cdp.send('Page.enable')
    p.add_init_script("localStorage.setItem('drift-music','off')")
    p.goto(url + '?stats=1&car=priora', wait_until='domcontentloaded')
    wait('!bootMenu.locked && !bootMenu.loading && !!collection')
    assert ev('metro.quality===1&&perf51.mobile&&localStorage.getItem("drift-world")===null')
    print('Browser', browser.version, ev("""()=>{const gl=R.getContext()
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}"""))
    if ev('sfx'):
        ev("$('sound').click()")
    p.locator('#start').tap()
    wait('garageOpen && garageModelReady()')
    medium = textures(1)
    assert medium[0] == 1198, medium
    detail(0)
    low = textures(0)
    assert low[0] == 1012, low
    wait('driftStats().events.filter(e=>e.name==="profileReady").at(-1)?.profile===0')
    detail(2)
    detail(0)
    detail(2)
    high = textures(2)
    assert high[0] == 1350, high
    wait('driftStats().events.filter(e=>e.name==="profileReady").at(-1)?.profile===2 && !collection.streaming')
    assert ev('driftStats().events.filter(e=>e.name==="profileReady").some(e=>e.profile===0)')
    print('PASS rapid detail and data maps', medium, low, high)
    assert ev("localStorage.getItem('drift-world')")== '2'
    p.reload(wait_until='domcontentloaded')
    wait('!bootMenu.locked&&!bootMenu.loading && !!collection')
    assert ev('metro.quality===2')
    ev("()=>{if(sfx)$('sound').click()}")
    p.locator('#start').tap()
    wait('garageOpen&&garageModelReady()')
    p.wait_for_timeout(580)
    image('garage-stats')
    ev('begin(0)')
    wait('mode==="play"&&clock>.55')
    for w,h in [(844,390), (390,844), (844,390)]:
        p.set_viewport_size(dict(width=w, height=h))
        wait(f'portrait==={str(w<h).lower()}&&R.domElement.width>={w}&&R.domElement.height>={h}')
        rect = p.locator('[data-k="KeyW"]').bounding_box()
        assert rect, (w,h)
        x,y = rect['x']+rect['width']*.5,rect['y']+rect['height']*.5
        assert 0<x<w and 0<y<h, (rect,w,h)
        start = ev('d')
        cdp.send('Input.dispatchTouchEvent', dict(type='touchStart',touchPoints=[dict(x=x,y=y,id=1)]))
        wait('keys.KeyW && d>'+str(start+.7),8)
        image('race-'+str(w))
        cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd',touchPoints=[]))
        wait('!keys.KeyW')
    print('PASS touch and orientation')
    # A same-origin navigation to a second document and back gives even
    # headless Chrome a real hidden/frozen interval. Require the exact page
    # object to return from bfcache instead of silently accepting a reload.
    ev("""()=>{addEventListener('pagehide',e=>{window.left51=[e.persisted,clock]})
        addEventListener('pageshow',e=>{window.return51=e.persisted})}""")
    p.goto(url.rsplit('/',1)[0]+'/menu.css')
    p.wait_for_timeout(750)
    p.go_back(wait_until='commit')
    assert ev('!!window.return51 && left51[0]')
    before = ev('left51[1]')
    wait('!document.hidden&&paused',6)
    assert ev('clock')-before<.3
    assert ev("driftStats().events.map(e=>e.name).includes('hidden')&&driftStats().events.map(e=>e.name).includes('visible')")
    p.locator('#resume').tap()
    wait('!paused&&clock>'+str(before+.2))
    print('PASS lifecycle suspension and resume')
    ev("""()=>{window.loseTest=R.getContext().getExtension('WEBGL_lose_context')
        loseTest.loseContext()}""")
    wait('perf51.lost && paused',6)
    p.wait_for_timeout(380)
    ev('loseTest.restoreContext()')
    wait('!perf51.lost&&!R.getContext().isContextLost()&&probeReady')
    image('restored-pause')
    p.locator('#resume').tap()
    wait('!paused&&R.info.render.calls>50&&R.info.memory.textures>60&&R.info.memory.geometries>150')
    p.wait_for_timeout(950)
    image('restored-play')
    assert ev('R.getContext().getError()')==0
    with p.expect_download(timeout=7000) as response:
        p.locator('#stats51').tap()
    file = response.value
    report = json.loads(file.path().read_text())
    if output:
        file.save_as(str(output/'stats.json'))
    phases = [e['name'] for e in report['events']]
    for name in ['menu','garageFrame','gridReady','sceneReady','gridFrame','control','moving',
                 'hidden','visible','contextLost','contextRestored']:
        assert name in phases, (name,phases)
    row = report['samples'][-1]
    assert all(row[key]>0 for key in ['fps','low','p95','calls','triangles','geometries','textures','objects','active'])
    print('PASS WebGL loss, restore and JSON',row)
    assert not errors,errors[:5]
    p.close()

    desktop = browser.new_page()
    desktop.goto(url, wait_until='domcontentloaded')
    desktop.wait_for_function('!bootMenu.loading')
    assert desktop.evaluate("metro.quality===2&&!perf51.mobile&&!window.driftStats&&!$('stats51')")
    print('PASS desktop default, diagnostics disabled')
    desktop.close()


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 64
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(Assets,directory=str(root/'public')))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                ignore_default_args=['--disable-back-forward-cache'],
                args=['--enable-features=BackForwardCache','--no-proxy-server','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
            exercise(browser,f'http://127.0.0.1:{server.server_port}/race.html')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
