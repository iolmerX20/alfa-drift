"""Check start shots, clock, motion preferences and optional nitro FOV."""
import base64
import math
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    page = browser.new_page(viewport=dict(width=640, height=360))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','2')
      localStorage.setItem('midnight-model','3')""")
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    ev = page.evaluate
    page.wait_for_function("""typeof collection!=='undefined'&&collection?.level===2
        &&models[2]&&!bootMenu.loading""", polling=80, timeout=90000)
    def capture(tag, code):
        raw = ev(code+";R.domElement.toDataURL('image/jpeg',.9)")
        if os.getenv('SNAP'):
            with open(os.path.join(os.environ['SNAP'],tag+'.jpg'),'wb') as out:
                out.write(base64.b64decode(raw.split(',')[1]))
        assert not errors, errors
    capture('garage','garageView(false);choose(3);camera(1)')
    assert ev("lens.shot==='garage'&&Number($('focus43').value)===0&&lens.fx.y===0")
    for offset, weight in [(30, 1), (0, 0)]:
        ev(f"$('focus43').value={offset};camera(1)")
        assert ev("lens.fx.y")==weight
    page.wait_for_function('!!staging.ready', polling=80, timeout=90000)
    assert ev('staging.ready')
    ev("begin();window.anchor=startAt")
    assert ev('clock===-6.4&&!!staging.rig')
    for sec,shot in [(5.65,'grid'),(4.05,'wheel'),(2.85,'flag'),(1.65,'flag'),(.8,'flag'),(.1,'drive')]:
        capture('start'+str(sec),f"clock=-{sec};race(0);camera(6.4+clock)")
        assert ev("lens.shot")==shot
        assert ev("$('call').textContent")==("" if sec>3 else str(math.ceil(sec)))
        assert ev("startAt===anchor&&clock")==-sec
    ev("window.pose=()=>[...C.position.toArray(),...C.quaternion.toArray(),C.fov];window.basePose=pose();clock=0;camera(3)")
    assert ev('pose()')==ev('basePose')
    ev("begin(1.25);race(0);camera(1)")
    assert ev("lens.shot==='flag'")
    for v in [1,2]:
        ev(f"view={v};camera(1)")
        assert ev("lens.shot")==('driver' if v==1 else 'flag')
        ev('begin();window.anchor=startAt')
        assert ev('clock===-6.4')
        poses=[]
        for sec,shot in [(6.2,'grid'),(4.05,'wheel'),(2.85,'flag'),(1.65,'flag'),(.8,'flag'),(.12,'drive')]:
            capture(f'view{v}-{sec}',f'clock=-{sec};race(0);camera(6.4+clock)')
            assert ev("lens.shot")==('driver' if v==1 and sec>.12 else shot)
            assert ev('startAt===anchor&&clock')==-sec
            poses.append(ev('pose()'))
        assert len(set(map(str,poses)))==len(poses)
        ev('clock=0;camera(6.4)')
        assert ev('pose()')==poses[-1]
        ev("begin(1.25);race(0);camera(1)")
    ev("view=0;begin();clock=-4;race(0);camera(2.4);window.anchor=startAt")
    for v, shot in [(1,'driver'), (2,'wheel'), (0,'wheel')]:
        page.keyboard.press('v')
        ev('camera(2.4)')
        assert ev("view")==v and ev('lens.shot')==shot
        assert ev("startAt===anchor&&clock===-4&&!d&&!speed")
        assert ev("$('cam').textContent")==['Сзади · V','Из салона · V','Погоня · V'][v]
    ev("view=0;$('cameraTravel').click();camera(1)")
    assert ev("lens.shot==='drive'")
    for v in range(3):
        ev(f"view={v};begin();camera(0)")
        assert ev("clock===-3&&lens.shot==='drive'")
    ev("view=0;$('cameraTravel').click();clock=1;nitro=1;camera(4)")
    assert ev('C.fov')==51
    ev("$('cameraBoost').click();camera(4)")
    assert ev('C.fov')==55
    page.emulate_media(reduced_motion='reduce')
    ev('camera(4)')
    assert ev('C.fov')==51
    for v in range(3):
        ev(f"view={v};begin();camera(0)")
        assert ev("clock===-3&&lens.shot==='drive'")
    assert not errors,errors
    print('Camera OK')
    browser.close()
