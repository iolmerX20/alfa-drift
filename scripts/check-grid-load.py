"""Hold the starter GLB back, then release it or fail once. Use a served race.html."""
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
        page.route('**/marshal-v2.glb',lambda route:held.append(route))
        page.goto(sys.argv[1],wait_until='domcontentloaded')
        page.wait_for_function('typeof collection!=="undefined"&&collection&&models[3]&&bootMenu.loading',
                               polling=80,timeout=90000)
        ev=page.evaluate
        ev("$('start').click();$('raceGo').click()")
        assert ev("mode==='home'&&!garageOpen&&$('start').disabled&&!staging.rig")
        assert page.locator('#loadScreen').is_visible() and not page.locator('#start').is_visible()
        assert len(held)==1
        if retry:
            held[0].abort()
        else:
            held[0].continue_()
        assert ev("staging.ready")
        page.wait_for_function("!bootMenu.loading&&!$('start').disabled",polling=80)
        ev("$('start').click();$('raceGo').click()")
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
    browser.close()
