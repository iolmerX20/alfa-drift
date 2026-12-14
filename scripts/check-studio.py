"""Exercise inspection, kit preview, photo export and race reset on a local server."""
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
    page = browser.new_page(viewport={'width':1100,'height':660})
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','1')
        localStorage.setItem('midnight-model','4')""")
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    page.wait_for_function("!!collection&&collection.level===1&&!!models[0]&&!!models[2]&&!bootMenu.loading",polling=100,timeout=90000)
    ev = page.evaluate
    ev('garageView(false);requestModel(6)')
    page.wait_for_function('!!models[6]',polling=100)
    def snap(tag,code):
        ev(code+";camera(performance.now()/1000)")
        assert not errors,errors
        assert ev("!R.getContext().isContextLost()&&R.getContext().getError()===0")
        page.screenshot(path=str(out/(tag+'-ui.jpg')))
        print(tag,flush=True)
    snap('start',"choose(3);$('paints').lastChild.click()")
    assert ev('hero.rig.paint.userData.livery.value===1')
    ev("$('inspect43').click();$('zoom43').value=124;$('zoom43').oninput({target:$('zoom43')});$('clean43').click()")
    assert ev("document.body.classList.contains('clean43')")
    ev("$('restore43').click()")
    with page.expect_download(timeout=60000) as saving:
        snap('photo',"$('save43').click()")
    assert saving.value.path().read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
    snap('engine',"""$('exit43').click();choose(2);$('inspect43').click();$('doors43').click();$('hood43').click();for(let n=0;n<40;n++)showroom.frame(n/30)""")
    assert ev("""window.moving=hero.rig.shell.children.filter(n=>n.children.some(o=>o.userData.panel!==undefined));moving.length===3&&moving.every(n=>n.rotation.x||n.rotation.y)""")
    snap('feet',"document.querySelector('[data-inspect=feet]').click()")
    snap('cabin',"document.querySelector('[data-inspect=cabin]').click()")
    ev("$('exit43').click()")
    assert ev("moving.every(n=>!n.rotation.x&&!n.rotation.y)")
    page.set_viewport_size(dict(width=844,height=390))
    ev("dispatchEvent(new Event('resize'))")
    snap('tune',"""choose(5);$('paints').lastChild.click();$('tuneCar').click();$('parts').querySelector('[data-part="2"]').click();for(let n=0;n<35;n++)showroom.frame(n/30)""")
    assert ev('hero.rig.sills.visible&&hero.rig.wheels.wheel_fl.userData.rim===2')
    box=page.locator('#compare43').bounding_box()
    page.mouse.move(box['x']+8,box['y']+7)
    page.mouse.down()
    assert ev('hero.rig.wheels.wheel_fl.userData.rim===0')
    page.mouse.up()
    assert ev('hero.rig.wheels.wheel_fl.userData.rim===2')
    snap('low',"""$('install').click();$('inspect43').click();$('lift43').click()""")
    assert ev('hero.rig.shell.position.y>.1')
    page.set_viewport_size(dict(width=390,height=844))
    ev("dispatchEvent(new Event('resize'))")
    snap('portrait',"$('exit43').click();choose(3)")
    snap('portrait-shop',"$('tuneCar').click()")
    assert ev("""()=>{
        const tray=$('parts'),before=builds[choice].join()
        if(tray.querySelector('select')||tray.querySelector('svg').getBoundingClientRect().width<32)return false
        for(const [i,t] of [...tray.firstChild.children].entries()){
            t.click()
            if(tray.lastChild.children.length!==options[i].length-1)return false
            for(const [j,card] of [...tray.lastChild.children].entries()){
                card.click()
                if(previewKit[i+1]!==j||card.getAttribute('aria-pressed')!=='true')return false
            }
        }
        return before===builds[choice].join()
    }""")
    snap('run',"""$('undo').click();begin(0);view=1;clock=1;speed=20;race(.016)""")
    assert ev("""!garageOpen&&!studio.open&&!S.getObjectByName('Midnight service').visible&&
     drivingLights.right.position.distanceTo(drivingLights.lamp.position)>1&&drivingLights.right.intensity===48""")
    print('PASS studio, photo, panels, preview, hydraulics, race and dual lamps',flush=True)
    browser.close()
