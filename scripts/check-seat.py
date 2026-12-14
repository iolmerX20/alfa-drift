"""Check Concept X seating in the garage and on the track."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SNAP','/tmp/studio'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                 args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    page = browser.new_page(viewport={'width':800,'height':480})
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','1')
        localStorage.setItem('midnight-model','4')""")
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    page.wait_for_function("!!collection&&collection.level===1&&!!models[0]&&!!models[2]&&!bootMenu.loading",polling=100,timeout=90000)
    ev = page.evaluate
    ev('garageView(false)')
    ev("choose(2);showroom.frame(1)")
    page.wait_for_function("S.getObjectByName('Midnight service').userData.loaded",polling=100)
    def snap(tag,code):
        raw=ev(code+";camera(performance.now()/1000);R.domElement.toDataURL('image/jpeg',.95)")
        assert not errors,errors
        (out/(tag+'.jpg')).write_bytes(base64.b64decode(raw.split(',')[1]))
    ev("""choose(2);$('inspect43').click();showroom.nudge((-pi+.92)*12/pi)
        $('zoom43').value=139;$('zoom43').dispatchEvent(new Event('input'))""")
    assert ev("""()=>{
        const shell=hero.rig.shell, driver=shell.getObjectByName('Push driver')
        const column=shell.userData.steering.parent,foot=shell.getObjectByName('Pedal box')
        return driver.position.x===0&&driver.position.z>-.4&&driver.position.z<-.21&&
            column.position.x===0&&column.position.z<driver.position.z&&foot.position.x===0&&foot.position.z<column.position.z
    }""")
    snap('front-seat','void 0')
    snap('door-seat',"""showroom.nudge(5);$('doors43').click()
        for(let i=0;i<36;i++)showroom.frame(performance.now()/1000+i/30)""")
    snap('side-seat',"""showroom.nudge(1);$('doors43').click()
        for(let i=0;i<36;i++)showroom.frame(performance.now()/1000+i/30)""")
    snap('inside-seat',"document.querySelector('[data-inspect=cabin]').click()")
    snap('race-seat',"""$('exit43').click();begin(0);view=1;clock=1;speed=20;race(.016)""")
    print("PASS Concept X")
