"""Inspect front hubs at the v41 opening angle and both service bays."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SNAP','/tmp/detail42'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                 args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    page = browser.new_page(viewport={'width':800,'height':450})
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','2')
        localStorage.setItem('midnight-model','4')""")
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    page.wait_for_function("!!collection&&collection.level===2&&!!models[0]&&!!models[2]&&!bootMenu.loading",polling=100,timeout=90000)
    ev = page.evaluate
    ev('garageView(false);requestModel(6)')
    page.wait_for_function('!!models[6]',polling=100)
    ev('choose(4);begin(0);view=0;speed=0;clock=-3.6;race(0)')
    def capture(name,setup):
        raw=ev(setup+";camera(2);R.domElement.toDataURL('image/jpeg',.93)")
        assert not errors,errors
        assert ev("R.getContext().getError()===0&&!R.getContext().isContextLost()")
        (out/(name+'.jpg')).write_bytes(base64.b64decode(raw.split(',')[1]))
        print(name,'PASS',flush=True)
    for i in (4,1,3,5,6,2):
        ev(f"choice={i};selectCar(hero,choice);driveWheels(hero,0,0)")
        assert ev("""Object.values(hero.rig.wheels).every(w=>{
            let stamped=false
            w.traverseVisible(n=>{if(n.material?.customProgramCacheKey().startsWith('wheel-42-'))stamped=true})
            return stamped
        })"""),i
        capture('hub-'+str(i),'clock=-3.6')
    capture('forged','builds[2][1]=3;fitKit(hero,hero.rig)')
    for dist in (416,2000):
        capture('pit-'+str(dist),f'clock=15;d={dist};x=12.32;bot=[d+20,d+40];race(1/60)')
        assert ev("spans.some(({pit,p})=>pit&&p.visible&&p.userData.pit===pitAt(d))")
    browser.close()
