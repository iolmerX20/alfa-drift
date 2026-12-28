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
              const paws=hero.rig.shell.getObjectByName('E_Prop')
              const gesture=new T.Vector3(-1,0,0).applyQuaternion(paws.getWorldQuaternion(new T.Quaternion()))
              const tip=paws.getObjectByName('E_Flash').getWorldPosition(new T.Vector3())
              const ray=stars[0].turn.end.clone().sub(tip).normalize()
              const look=red.position.clone().sub(actor.getWorldPosition(new T.Vector3())).setY(0).normalize()
              return actor.visible&&tagged===1&&facing.setY(0).normalize().dot(look)>.999&&
                gesture.dot(ray)>.999999&&tip.distanceTo(stars[0].glow)<1e-6&&
                [0,3].every(j=>bolts[j].visible&&gesture.dot(bolts[j].getWorldDirection(new T.Vector3()))>.999999)
            }""")
        # Check both edges of the animation, including a crossing of the
        # signed-angle cut, a repeated frame and a lost target.
        ev("""()=>{
          const shell=hero.rig.shell,actor=shell.getObjectByName('Push'),paws=shell.getObjectByName('E_Prop')
          const direction=(node,x,y)=>new T.Vector3(x,y,0)
            .applyQuaternion(node.getWorldQuaternion(new T.Quaternion())).setY(0).normalize()
          for(const lost of [false,true]){
           let last
           tagged=1
           for(let i=52;i<=182;i++){
            const t=i/60,a=pi+.65*(t-1.3)
            clock=burstAt+t
            red.position.copy(hero.localToWorld(new T.Vector3(7*sin(a)-1.6,.1,-7*cos(a))))
            if(lost&&i===110)tagged=0
            burstFX()
            if(!tagged&&(bolts[0].visible||bolts[3].visible||stars[0].flash.visible||
               paws.getObjectByName('E_Flash').visible||pulseLamp.intensity))throw Error('firing after target loss at '+i)
            const pose=[direction(actor,0,-1),direction(paws,-1,0)]
            if(last&&pose.some((v,n)=>v.angleTo(last[n])>.42))throw Error('animation jump at '+i)
            if(bolts[0].visible){
             const glow=paws.getObjectByName('E_Flash').getWorldPosition(new T.Vector3())
             const eye=actor.getWorldPosition(new T.Vector3())
             const look=red.position.clone().sub(eye).setY(0).normalize()
             const axis=new T.Vector3(-1,0,0).transformDirection(paws.matrixWorld)
             const end=stars[0].turn.end,delta=end.clone().sub(glow).normalize()
             if(Math.hypot(end.x-red.position.x,end.z-red.position.z)>.001||
                !tagged||pose[0].dot(look)<.999||axis.dot(delta)<.999999)throw Error('pose mismatch at '+i)
             for(const j of [0,3]){
              const bolt=bolts[j]
              if(j===3&&t<1.3+.5/7){
               if(bolt.visible)throw Error('second round started in mid-air at '+i)
               continue
              }
              if(!bolt.visible||bolt.getWorldDirection(new T.Vector3()).dot(axis)<.999999||
                 bolt.position.clone().sub(glow).cross(axis).length()>.001)throw Error('streak at '+i)
             }
             if(glow.distanceTo(stars[0].glow)>1e-6||
              (stars[0].flash.visible&&pulseLamp.position.distanceTo(glow)>1e-6))throw Error('detached glow at '+i)
            }else if(tagged&&i>78&&i<=156)throw Error('missing cue at '+i)
            const previous=paws.position.clone()
            burstFX()
            if(previous.distanceTo(paws.position)>1e-6||pose[1].angleTo(direction(paws,-1,0))>1e-6)
             throw Error('pose accumulated at '+i)
            last=pose
           }
          }
        }""")
        # A real dodge can clear the lock on the very first firing tick.
        # The shot still leaves the muzzle, without chasing the airborne car.
        ev("""()=>{
          const gun=hero.rig.shell.getObjectByName('E_Prop'),tip=gun.getObjectByName('E_Flash')
          const star=stars[0],v=()=>new T.Vector3()
          tagged=1;clock=burstAt+1.29;put(red,d+18,-4,0);burstFX()
          const aim=star.turn.delta.clone()
          tagged=0;missedAt=burstAt
          for(const t of [1.300001,1.37,1.58,2,2.60]){
           clock=burstAt+t;put(red,d+t*16,4,0);fly(red,.5);burstFX()
           const src=tip.getWorldPosition(v()),axis=v().set(-1,0,0).transformDirection(gun.matrixWorld)
           if(!bolts[0].visible||burstFor(0).target!==-1||botSlowed(0)||botSlowed(1)||
              star.turn.delta.distanceTo(aim)>.001)throw Error('dodge retargeted or cancelled the burst')
           if(t===1.300001){
            const tail=bolts[0].localToWorld(v().set(0,0,-.48))
            if(tail.distanceTo(src)>.001||!star.flash.visible||!tip.visible||
               star.flash.getWorldPosition(v()).distanceTo(src)>.001||!pulseLamp.intensity)
             throw Error('missing muzzle flash or detached first round')
           }
           for(const b of [bolts[0],bolts[3]])if(b.visible&&
            (b.getWorldDirection(v()).dot(axis)<.999999||b.position.clone().sub(src).cross(axis).length()>.001))
             throw Error('miss outside the barrel axis')
          }
          clock=burstAt+2.62;burstFX()
          if(bolts[0].visible||bolts[3].visible||tip.visible||star.flash.visible||pulseLamp.intensity)
           throw Error('volley did not end')
        }""")
        ev("clock=burstAt+4;burstFX()")
        assert ev("!hero.rig.shell.getObjectByName('Push').visible")
        # An empty road can never grant a late hit on a passing car.
        assert ev("""()=>{
          clock=burstAt+8;bot=[d+115,d+160];activate()
          clock=burstAt+1.31;burstFX()
          const aim=stars[0].turn.delta.clone()
          bot[0]=d+6;put(red,bot[0],3,0)
          clock=burstAt+1.65;burstFX()
          return !tagged&&burstFor(0).target===-1&&!botSlowed(0)&&$('attack').textContent==='Вне зоны'&&
           bolts[0].visible&&bolts[3].visible&&aim.z<0&&aim.distanceTo(stars[0].turn.delta)<.001
        }""")
        ev("resetBurst()")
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
