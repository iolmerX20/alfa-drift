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
        # Check a 5.4 m vehicle envelope throughout the shared part of the shot.
        assert ev("""()=>{
            const aspect=C.aspect
            for(const ratio of [.4,.46,.56,.75,1,1.32,16/9,2.4]){
                C.aspect=ratio
                for(let i=0;i<=86;i++){
                    C.fov=crossing.move(i/10)
                    C.updateProjectionMatrix();C.updateMatrixWorld()
                    for(const car of [hero,rivalCar]){
                        if(i<=58)for(const x of [-1.12,1.12])for(const z of [-2.7,2.7])for(const y of [0,1.6]){
                            const p=car.localToWorld(new T.Vector3(x,y,z)).project(C)
                            if(Math.max(Math.abs(p.x),Math.abs(p.y))>=.95)return false
                        }
                        if(i===85&&car.position.clone().project(C).y>=-1)return false
                    }
                }
            }
            C.aspect=aspect
            return true
        }""")
        for t in (0.0,1.9,3.2,4.8,5.9,6.6,7.4,8.35):
            snap(str(t),f"C.fov=crossing.move({t});C.updateProjectionMatrix();crossing.reflectDeck();R.render(S,C)")
        page.set_viewport_size(dict(width=390,height=844))
        for t in (0.0,3.2,5.9,8.35):
            snap(f"phone-{t}",f"resize();C.fov=epilogue(storyStart+{t});C.updateProjectionMatrix();crossing.reflectDeck();R.render(S,C)")
        ev("epilogue(storyStart+8.61)")
        assert ev("mode==='end'&&!fork.visible")
        print(q,errors)
        page.close()
