"""Check the moving body, driver controls, instruments and separate optical components."""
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
        localStorage.setItem('drift-world','2')
        localStorage.setItem('midnight-model','4')""")
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    page.wait_for_function("!!collection&&collection.level===2&&!!models[0]&&!!models[2]&&!bootMenu.loading",polling=100,timeout=90000)
    ev = page.evaluate
    ev('garageView(false);requestModel(6)')
    page.wait_for_function('!!models[6]',polling=100)
    ev("choose(2);showroom.frame(1)")
    page.wait_for_function("S.getObjectByName('Midnight service').userData.loaded",polling=100)
    def capture(name,setup):
        raw=ev(setup+";camera(performance.now()/1000);R.domElement.toDataURL('image/jpeg',.92)")
        assert not errors,errors
        assert ev("R.getContext().getError()===0&&!R.getContext().isContextLost()")
        (out/(name+'.jpg')).write_bytes(base64.b64decode(raw.split(',')[1]))
        print(name,flush=True)
    assert ev("""()=>{
        const room=S.getObjectByName('Midnight service')
        return ['Works_Concrete','Works_Ink','Works_Forged_chrome','Works_Rubber'].every(n=>room.getObjectByName(n)?.isMesh)
            && room.getObjectByName('Overhead structure').children.length===4
            && !room.getObjectByName('Priora')
    }""")
    ev("choose(3);$('inspect43').click()")
    capture('works','showroom.nudge(0)')
    ev("$('exit43').click()")
    for i in [2,3,5,4,0,1,6]:
        ev(f"choose({i});$('inspect43').click()")
        assert ev('hero.rig.index')==i
        offset=ev("hero.rig.index===3||hero.rig.index===6?2.31:hero.rig.index===5?2.79:-.92")
        capture('right'+str(i),f"showroom.nudge((-pi/2-({offset}))*12/pi)")
        capture('left'+str(i),"showroom.nudge(12)")
        if i==2:
            capture('hinges',"""$('doors43').click();showroom.nudge(2)
                for(let n=0;n<40;n++)showroom.frame(n/30)""")
            assert ev("hero.rig.shell.children.filter(o=>o.children.filter(j=>j.userData.panel<2).length>=15).length===2")
            ev("$('doors43').click()")
            page.mouse.move(400,110)
            page.mouse.down()
            page.mouse.move(400,365,steps=4)
            page.mouse.up()
            capture('above',"""$('zoom43').value=75;$('zoom43').oninput({target:$('zoom43')})""")
            assert ev("C.position.y>7&&!S.getObjectByName('Overhead structure').visible")
            ev("$('zoom43').value=100;$('zoom43').oninput({target:$('zoom43')})")
        capture('pedal'+str(i),"document.querySelector('[data-inspect=feet]').click()")
        ev("$('exit43').click()")
    print("PASS both flanks, both hinges, roof and seven footwells")
