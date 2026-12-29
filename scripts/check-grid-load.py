"""Hold the starter back, retry once, and verify the built-in fallback."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader","--no-proxy-server"])
    for retry in (False, True):
        page = browser.new_page(viewport=dict(width=390,height=844) if retry else dict(width=844,height=390))
        errors, held = [], []
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.add_init_script("""window.requestAnimationFrame=()=>0
            localStorage.setItem('drift-world','0')
            localStorage.setItem('midnight-model','3')""")
        page.route('**/signal-495-Low.glb.gz',lambda route:held.append(route))
        page.goto(sys.argv[1],wait_until='domcontentloaded')
        page.wait_for_function('typeof collection!=="undefined"&&collection&&models[3]&&bootMenu.loading',
                               polling=80,timeout=90000)
        ev=page.evaluate
        ev("$('start').click();$('raceGo').click()")
        assert ev("mode==='home'&&garageOpen&&$('raceGo').disabled&&!staging.rig")
        assert page.locator('#queue51').is_visible()
        ev("$('queue51').click()")
        assert ev("queued51 && mode==='home'")
        assert len(held)==1
        if retry:
            held[0].abort()
        else:
            held[0].continue_()
        assert ev("staging.ready")
        page.wait_for_function("!bootMenu.loading&&!$('start').disabled",polling=80)
        # The queued start fires once, after the last grid dependency.
        assert ev("mode==='play'&&clock===-6.4&&!!staging.rig")
        assert ev("""()=>{
          let face=false
          staging.rig.Head.traverse(n=>{
            if(n.material?.name==='Honey')face=n.material.map?.image?.width>0
          })
          return face
        }""")
        ev("clock=-2.95;race(1/60);camera(3.45)")
        if os.getenv("SNAP"):
            page.screenshot(path=os.path.join(os.environ['SNAP'],'portrait.png' if retry else 'wide.png'))
        assert not errors,errors
        print("PASS", "texture retry" if retry else "slow model",flush=True)
        page.close()
    page = browser.new_page(viewport=dict(width=844,height=390))
    errors, requests = [], []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','0')
        localStorage.setItem('midnight-model','3')""")
    def corrupt(route):
        requests.append(route.request.url)
        route.fulfill(status=200,content_type='application/octet-stream',body=b'glTF')
    page.route('**/signal-495-Low.glb.gz*',corrupt)
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    page.wait_for_function('typeof collection!=="undefined"&&collection&&!bootMenu.loading',
                           polling=80,timeout=90000)
    ev=page.evaluate
    assert len(requests)==2 and requests[-1].endswith('?retry=1'),requests
    assert not ev('staging.ready')
    ev("$('start').click();$('raceGo').click()")
    assert ev('!staging.rig&&mode==="play"&&clock===-6.4')
    for v in range(3):
        ev(f"view={v};clock=-2.95;race(0);camera(3.45)")
        assert ev("girl.visible&&staging.flag.visible&&!staging.rig&&R.getContext().getError()===0")
        assert ev("view===1?lens.shot==='driver':lens.shot==='flag'&&C.position.distanceTo(girl.position)>3")
        if os.getenv("SNAP"):
            page.screenshot(path=os.path.join(os.environ['SNAP'],f'fallback-{v}.png'))
    assert not errors,errors
    print("PASS built-in starter on two incomplete responses",flush=True)
    browser.close()
