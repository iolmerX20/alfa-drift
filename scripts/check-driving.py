"""Run against race.html with CHROMIUM_PATH set to a local Chromium executable."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    page = browser.new_page(viewport=dict(width=960, height=540))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('drift-world','0')")
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    page.wait_for_function("typeof collection!=='undefined'&&collection&&models[0]&&models[2]&&!bootMenu.loading",polling=80)
    page.evaluate("requestModel(6);garageView(false)")
    page.wait_for_function("!!models[6]",polling=80)
    page.evaluate("""()=>{
      const check=(ok,msg)=>{if(!ok)throw Error(msg)}
      const dt=1/60
      for(let i=0;i<7;i++){
        mode='home';choose(i);begin(0);clock=5
        function run(n,steer,gas,brake){
          for(let j=0;j<n;j++){
            dynamics(dt,steer,false,gas,brake)
            driveWheels(hero,travel,wheelAngle)
          }
        }
        run(1,0,false,true)
        check(speed<0&&d<0,'reverse from grid '+i)
        run(150,0,false,true)
        check(d===-12&&speed===0,'grid limit '+i)
        d=120;x=7.9;speed=20
        run(48,0,false,true)
        check(speed<=0&&d>120,'brake '+i)
        const start=d,w=hero.rig.wheels.wheel_fl
        run(24,1,false,true)
        const spin=w.userData.hub.rotation.x
        run(1,1,false,true)
        check(w.rotation.y<0&&w.userData.hub.rotation.x>spin&&x<7.8&&d<start,'wheel '+i)
        run(70,0,true,false)
        check(speed>0&&Math.abs(wheelAngle)<.02,'forward '+i)
      }
      const touch=(ox,od,v)=>{
        rules.reset();fuel=10;speed=30;d=120;x=angle=move=roadVX=flight=contacts[0]=0
        rules.pass('car0',6,.1,4.46)
        collide(0,d+od,ox,0,v,dt)
        for(let i=0;i<100;i++){x=0;contacts[0]-=dt;collide(0,d+od,ox,0,v,dt)}
        rules.pass('car0',-6,.1,4.46)
        return fuel
      }
      check(touch(1.91,0,29)===12,'one graze only')
      check(touch(1.91,0,10)===10,'hard side')
      check(touch(0,4.3,29)===10,'bumper')
      const r={}
      resetRival(r,0)
      for(let j=1;j<=60;j++){
        clock=j*dt
        acceptPose(r,{time:clock,d:-clock*5,x:0,speed:-5,vz:-5,a:0,car:1})
        advanceRival(r,dt)
      }
      check(r.pose.d<-4.5&&r.pose.speed<0,'remote reverse')
    }""")
    page.evaluate("mode='home';choose(6);begin(0);clock=1;speed=10")
    page.keyboard.down("ArrowDown")
    page.evaluate("for(let i=0;i<100;i++)race(1/60);camera(2)")
    assert page.evaluate("speed<0&&d<0")
    page.keyboard.up("ArrowDown")
    page.keyboard.down("ArrowUp")
    page.evaluate("for(let i=0;i<80;i++)race(1/60)")
    assert page.evaluate("speed>0")
    page.keyboard.up("ArrowUp")
    assert not errors, errors
    print("PASS 7 cars, reverse, steering, return, contact rewards and remote reverse")
    browser.close()
