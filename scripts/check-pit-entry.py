"""Regression for a held right turn from the racing line into a pit.

Pass a served race.html URL. Clear traffic phase is set before each run.
The browser receives keyboard or touchscreen input; the regular game tick
handles steering, collision, pit admission, repairs and release.
"""
import os
import sys
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                 args=['--no-proxy-server', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','0')
        localStorage.setItem('midnight-model','3')""")
    page.goto(sys.argv[1], wait_until='domcontentloaded')
    page.wait_for_function("""typeof collection!=='undefined'&&collection?.level===0
        &&models[2]&&!bootMenu.loading""", polling=70, timeout=90000)
    ev = page.evaluate
    ev("""()=>{
        if(sfx)$('sound').click()
        garageView(false);choose(3)
        window.prepareEntry=(at)=>{
            $('lap'+(at>3200?2:1)).click();begin(0)
            const phase=at===328?2:6+8*Math.round(((at-36+cruising*(at/45)-310)/trafficRange-6)/8)
            d=at-12;x=0;speed=50;clock=(310+phase*trafficRange-at+36)/cruising;travel=d
            bot=[d+173,d+220];damage=.62;fuel=.19*fuelLimit(choice)
            put(hero,d,x,angle);race(0);camera(1)
        }
        window.driveUntil=(at)=>{
            for(let step=0;step<220&&d<at&&!rules.servicing;step++)race(1/60)
            return {x,d,rack,damage,service:rules.servicing,right:!!(keys.KeyD||keys.ArrowRight)}
        }
        window.pitRelease=()=>{
            const elapsed=clock
            for(let j=0;j<119;j++)race(1/60)
            const held=rules.servicing&&!speed
            race(1/60)
            const released=!rules.servicing
            race(1/60)
            return {held,released,damage,fuel:fuel/fuelLimit(choice),used:[...rules.used],
                    reentered:rules.servicing,seconds:clock-elapsed-1/60}
        }
    }""")
    cdp = page.context.new_cdp_session(page)

    def right(key, pressed):
        if key != 'touch':
            (page.keyboard.down if pressed else page.keyboard.up)(key)
            return
        box = page.locator('[data-k="KeyD"]').bounding_box()
        assert box, 'right steering button unavailable'
        point = dict(x=box['x']+box['width']/2, y=box['y']+box['height']/2, id=1)
        cdp.send('Input.dispatchTouchEvent', dict(type='touchStart' if pressed else 'touchEnd',
                                                 touchPoints=[point] if pressed else []))

    for bay in (328, 1912, 3528, 5112):
        for key in ('d', 'ArrowRight', 'touch', 'straight', 'tap'):
            ev('at=>prepareEntry(at)', bay)
            page.keyboard.down('w')
            before = ev('at=>driveUntil(at)', bay+24)
            assert abs(before['x']) < .01 and not before['right'], before
            if key != 'straight':
                right('d' if key == 'tap' else key, True)
                ev('race(1/60)')
                assert ev('!!(keys.KeyD||keys.ArrowRight)&&rack>0')
                if key == 'tap':
                    right('d', False)
            gate = ev('at=>driveUntil(at)', bay+64)
            end = ev('at=>driveUntil(at)', bay+106)
            page.keyboard.up('w')
            if key in ('tap', 'straight'):
                assert not end['service'] and not end['right'] and abs(gate['x']) < 3, (key, gate, end)
                assert abs(end['damage']-.62)<1e-5, end
            else:
                right(key, False)
                assert ev('!keys.KeyD&&!keys.ArrowRight')
                assert gate['x'] >= 10.9 and gate['right'] and gate['rack']>.5, gate
                assert end['service'] and 82 <= end['d']-bay <= 104, end
                assert abs(end['damage']-.62)<1e-5, end
                r = ev('pitRelease()')
                assert r['held'] and r['released'] and not r['reentered'] and r['used']==[bay], r
                assert abs(r['seconds']-2)<1e-6 and abs(r['damage']-.12)<1e-6 and abs(r['fuel']-.69)<1e-6, r
            print(bay, key, 'divider x', round(gate['x'], 3), 'service', end['service'], flush=True)
    assert not errors, errors
    browser.close()
