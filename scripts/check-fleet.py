"""Reproducible WebGL acceptance check. Pass a served race.html or Pages URL.
Set CHROMIUM_PATH to select a browser. Frame timings include GPU readback.
"""
import base64
import os
import re
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1]
# A deployed page must agree with the checkout being tested.
document = (Path(__file__).resolve().parents[1] / "public/race.html").read_text()
expected_build = re.search(r'data-build="([^"]+)"', document).group(1)
out = Path(os.environ.get("SNAP", "/tmp/alfa-fleet"))
out.mkdir(exist_ok=True, parents=True)
levels = ["Low", "Medium", "High"]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    for q in map(int, sys.argv[2:] or [0,1,2]):
        for mobile in ({"phone":[True],"desk":[False]}.get(os.getenv("VIEWPORT"),[False,True])):
            prefix = levels[q] + ("-phone" if mobile else "-desk")
            w,h = (844,390) if mobile else (960,540)
            page = browser.new_page(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
            page.add_init_script(f"""window.requestAnimationFrame=()=>0
                localStorage.setItem('drift-world','{q}')
                localStorage.setItem('midnight-model','3')""")
            page.goto(url, wait_until="domcontentloaded")
            ev = page.evaluate
            page.wait_for_function("""typeof collection!=='undefined'&&collection?.level===metro.quality&&!!models[0]&&
                !!models[2]&&!bootMenu.loading""",polling=80,timeout=90000)
            assert ev("document.documentElement.dataset.build")==expected_build
            assert ev("collection.level")==q
            requests = ev("""performance.getEntriesByType('resource')
                .filter(r=>r.name.includes('/fleet/')).map(r=>[r.name.split('/').pop(),r.encodedBodySize])""")
            assert sum(levels[q] in name for name,size in requests)==(9 if q==2 else 6)
            assert all((levels[q] in name or q==2 and '-Low.glb' in name) and size>0 for name,size in requests)
            print(prefix,"ready ms",ev("performance.now()"),requests,flush=True)
            def capture(tag, code):
                raw = ev(code+";R.domElement.toDataURL('image/jpeg',.9)")
                (out/(prefix+"-"+tag+".jpg")).write_bytes(base64.b64decode(raw.split(",")[1]))
                assert not errors, errors
            ev("requestModel(6);garageView(false)")
            page.wait_for_function("!!models[6]",polling=80)
            ev("""()=>{for(let i=0;i<7;i++){
              choose(i)
              const {shell,wheels,index}=hero.rig
              if(index!==i||Object.keys(wheels).length!==4||!hero.visible)throw Error('missing car '+i)
              for(const angle of [-.21,0,.21]){
               driveWheels(hero,3,angle,i===5?.18:0)
               hero.updateMatrixWorld(true)
               if(Math.abs(shell.userData.steering.rotation.z+angle*3.16)>1e-5)throw Error('steering')
               hero.traverseVisible(n=>{if(!n.matrixWorld.elements.every(Number.isFinite))throw Error('transform')})
              }
              if(i===5){
               if(shell.position.y!==.18||wheels.wheel_fl.position.y!==.333)throw Error('lift')
               driveWheels(hero,3,0,0)
               if(shell.position.y!==0)throw Error('lower')
              }
              if(i===3)for(const age of [0,2,4]){
               shell.userData.pose(age)
               if(shell.getObjectByName('Push').visible!==(age===2))throw Error('window')
              }
            }}""")
            capture("garage","choose(3);showroom.nudge(15);camera(1)")
            ev("begin(0);clock=5;speed=32;keys.KeyW=true;view=0")
            frames=[]
            for distance,lane in [(0,0),(80,0),(120,0),(185,0),(345,10),(387,12),(416,12)]:
                ms = ev("""([s,l])=>{
                 const start=performance.now()
                 d=s;x=l;speed=32;fuel=25;bot=[s+8,s+12];race(1/60);camera(2)
                 const gl=R.getContext()
                 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
                 if(gl.getError()||gl.isContextLost())throw Error('WebGL')
                 return performance.now()-start
                }""",[distance,lane])
                frames.append(round(ms,1))
            print(prefix,frames,round(1000*len(frames)/sum(frames),3),"fps",max(frames),"worst ms",flush=True)
            capture("track","camera(2)")
            capture("cabin","view=1;wheelAngle=-.13;camera(2)")
            assert ev("probeMap.width")==[128,256,512][q]
            ev("view=0;clock=34;d=185;x=0;bot=[193,197];speed=32;race(1/60)")
            capture("storm","camera(2)")
            ev("view=1;for(let i=0;i<42;i++){clock+=1/60;weather.update()}")
            capture("wipers","camera(2)")
            assert ev("weather.u.rain.value>.999 && weather.swish>0")
            assert ev("R.getContext().getError()")==0
            ev("d=2440;clock+=.05;weather.update()")
            assert ev("weather.u.rain.value===0 && weather.u.wet.value>.9")
            ev("d=185;clock+=.05;weather.update()")
            assert ev("weather.u.rain.value>.999")
            if q==2:
                for i in [4,5,6,0,1,2]:
                    ev(f"choice={i};selectCar(hero,choice);view=0;driveWheels(hero,3,.12)")
                    capture(str(i)+"-track","camera(2)")
                    capture(str(i)+"-cabin","view=1;wheelAngle=.13;camera(2)")
            print(prefix,"PASS",flush=True)
            page.close()
    browser.close()
