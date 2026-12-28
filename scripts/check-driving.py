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
      // The V42.12 fixed totals depended on identical trajectories. Rebuild
      // the score independently from the V48 speeds and observed slip.
      for(let i=0;i<7;i++){
        menu();garageView(false);choose(i);begin(0)
        check(points===0&&combo===0&&hero.rig.index===i,'reset '+i)
        clock=1;d=80;speed=30;fuel=1
        let longest=0,series=0,total=0
        for(let j=0;j<240;j++){
          const drift=j>=10&&j<190
          keys={KeyW:true,Space:drift,KeyD:drift&&(j<50||j>=130&&j<170),KeyA:j>=50&&j<130}
          race(dt)
          if(Math.abs(slip)>.105&&speed>7){
            series+=dt;total+=dt*speed*(1+Math.floor(series))
          }else series=Math.max(0,series-3*dt)
          check(combo===series&&Math.abs(points-total)<1e-7,'score tick '+i+' '+j)
          longest=Math.max(longest,combo)
        }
        const expected=Math.floor(total)
        check(expected>75&&Math.floor(points)===expected&&longest>1&&fuel>1&&!damage,'drift '+i+' '+points)
        check($('score').textContent===expected+' ОЧКОВ','score display '+i)
      }
      for(let i=0;i<specs.length;i++){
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
        for(let j=0;j<80&&speed>0;j++)run(1,0,false,true)
        check(speed===0&&d>120&&d<134,'brake '+i)
        const start=d,w=hero.rig.wheels.wheel_fl
        run(24,1,false,true)
        const spin=w.userData.hub.rotation.x
        run(1,1,false,true)
        check(w.rotation.y<0&&w.userData.hub.rotation.x>spin&&x<7.8&&d<start,'wheel '+i)
        run(70,0,true,false)
        check(speed>0&&Math.abs(wheelAngle)<.02,'forward '+i)
      }
      const touch=(ox,od,v)=>{
        menu();garageView(false);choose(0,false);rosters[0].length=0;begin(0)
        clock=2;fuel=10;speed=30;d=20;bot=[d+od,FINISH]
        Object.assign(drivers[0],{x:ox,velocity:v,yaw:0,vx:0,flight:0})
        rules.pass('car0',6,.1,4.46)
        let events=0
        for(let i=0;i<101;i++){
          clock+=dt;contacts[0]=Math.max(0,contacts[0]-dt)
          x=0;d=20;bot[0]=d+od;drivers[0].x=ox
          contact492.begin();contact492.solve(0,0)
          events+=contact492.events.filter(e=>e.first===0).length
        }
        check(events===1&&damage>0,'one contact '+[ox,od,v,events,drivers[0].car])
        rules.pass('car0',-6,.1,4.46)
        return fuel
      }
      check(touch(1.83,0,29)===12,'one graze only')
      check(touch(1.83,0,10)===10,'hard side')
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
    print("PASS 7 cars, drift scores, HUD, reverse, steering, return, contact rewards and remote reverse")
    browser.close()
