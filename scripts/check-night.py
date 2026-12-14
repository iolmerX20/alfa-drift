"""Run with CHROMIUM_PATH and optional SNAP against a served race.html."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv("SNAP", "/tmp/night"))
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    for q in map(int, sys.argv[2:] or [0, 2]):
        page = browser.new_page(viewport=dict(width=720, height=405))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.add_init_script(f"""window.requestAnimationFrame=()=>0
          localStorage.setItem('drift-world','{q}')
          localStorage.setItem('midnight-model','3')""")
        page.goto(sys.argv[1], wait_until="domcontentloaded")
        ev = page.evaluate
        page.wait_for_function(f"""typeof collection!=='undefined'&&collection?.level==={q}
            &&models[2]&&!bootMenu.loading""", polling=80, timeout=90000)
        ev("garageView(false);choose(3);begin(0);clock=34;speed=32")
        def snap(name, code):
            raw = ev(code+";camera(2);R.domElement.toDataURL('image/jpeg',.92)")
            assert not errors, errors
            assert ev("!R.getContext().isContextLost()&&R.getContext().getError()===0")
            (out/f"{q}-{name}.jpg").write_bytes(base64.b64decode(raw.split(",")[1]))
            print(q, name, flush=True)

        ev("d=176;x=0;bot=[186,230];race(1/60);activate()")
        for i, (ahead, lane) in enumerate([(10,-3),(4,4),(-6,-4)]):
            snap(f"pose{i}", f"clock=burstAt+{1.6+i*.35};put(red,d+{ahead},{lane},0);burstFX()")
            assert ev("""()=>{
              const actor=hero.rig.shell.getObjectByName('Push')
              const facing=new T.Vector3(0,-1,0).applyQuaternion(actor.getWorldQuaternion(new T.Quaternion()))
              const delta=red.position.clone().sub(stars[0].origin.getWorldPosition(new T.Vector3()))
              facing.y=delta.y=0
              return actor.visible&&tagged===1&&facing.normalize().dot(delta.normalize())>.999
            }""")
        ev("clock=burstAt+4;burstFX()")
        assert ev("!hero.rig.shell.getObjectByName('Push').visible")
        for distance in [176, 970, 1550, 2390]:
            for t in (1, 34):
                snap(f"{distance}-{t}", f"""d={distance};clock={t};keys.ArrowDown={int(t==34)};
                  bot=[d+10,d+40];race(1/60);put(red,d+10,1,0)""")
                assert ev("drivingLights.lamp.intensity>0&&drivingLights.forward.z<0")
                assert ev("asphalt.uniforms.stopGlow.value") == int(t==34)
                assert ev("weather.u.rain.value>0") == (t==34 and distance!=2390)
        snap("rear", "view=1;put(red,d-6,.5,0)")
        assert ev("drivingLights.glare>.4")
        snap("clear", "put(red,d+6,.5,0)")
        assert ev("drivingLights.glare===0")
        assert ev("speed=-2;!brakeLightsOn()")
        ev("menu();drivingLights.update()")
        assert ev("drivingLights.lamp.intensity===0")
        assert not errors, errors
        page.close()
    browser.close()
