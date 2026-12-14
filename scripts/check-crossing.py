"""Run against race.html with CHROMIUM_PATH set to Chromium."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv("SNAP", "/tmp/estuary"))
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    for q in map(int, sys.argv[2:] or [2,1,0]):
        page = browser.new_page(viewport=dict(width=1088, height=612))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.add_init_script(f"""window.requestAnimationFrame=()=>0
          localStorage.setItem('drift-world','{q}')
          localStorage.setItem('midnight-model','3')
          """)
        page.goto(sys.argv[1]+'?meter=0&ssgi=0&volume=0&ao=off', wait_until="domcontentloaded")
        ev = page.evaluate
        page.wait_for_function(f"""typeof collection!=='undefined'&&collection?.level==={q}
            &&models[2]&&!bootMenu.loading""", polling=80, timeout=90000)
        ev("garageView(false);choose(3);begin(0);clock=34;speed=36")
        def snap(tag, code):
            raw = ev(code+";R.domElement.toDataURL('image/png')")
            assert not errors, errors
            assert ev("!R.getContext().isContextLost()&&R.getContext().getError()===0")
            data = base64.b64decode(raw.split(",")[1])
            (out/f"{q}-{tag}.png").write_bytes(data)
            return data

        ev("done=34;bot=[FINISH+1,FINISH-1];conclude()")
        assert ev("mode==='split' && fork.visible")
        page.wait_for_function("fork.userData.viaduct && fork.children.some(o=>o.material?.uniforms?.ready?.value && o.material.uniforms.sceneMap) && fork.children.some(o=>o.material?.uniforms?.shoreMap?.value)",polling=80)
        for t in (0.6,4.4,8.35):
            snap(str(t),f"C.fov=crossing.move({t});C.updateProjectionMatrix();crossing.reflectDeck();R.render(S,C)")
        page.set_viewport_size(dict(width=390,height=844))
        snap("phone","resize();C.fov=epilogue(storyStart+8.4);C.updateProjectionMatrix();crossing.reflectDeck();R.render(S,C)")
        ev("epilogue(storyStart+8.61)")
        assert ev("mode==='end'&&!fork.visible")
        print(q,errors)
        page.close()
