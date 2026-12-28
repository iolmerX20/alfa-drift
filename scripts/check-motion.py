"""Check the moving body, driver controls, instruments and separate optical components."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SNAP','/tmp/motion42'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                 args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    page = browser.new_page(viewport={'width':960,'height':540})
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','2')
        localStorage.setItem('midnight-model','4')""")
    page.goto(sys.argv[1],wait_until='domcontentloaded')
    page.wait_for_function("!!collection&&collection.level===2&&!!models[0]&&!!models[2]&&!bootMenu.loading",polling=100,timeout=90000)
    ev = page.evaluate
    ev('garageView(false);requestModel(6)')
    page.wait_for_function('!!models[6]',polling=100)
    ev('choose(4);begin(0);view=0;speed=0;clock=-3.6;race(0)')
    def capture(name,setup):
        raw=ev(setup+";R.domElement.toDataURL('image/jpeg',.93)")
        assert not errors,errors
        assert ev("R.getContext().getError()===0&&!R.getContext().isContextLost()")
        (out/(name+'.jpg')).write_bytes(base64.b64decode(raw.split(',')[1]))
    for i in (3,4,5,1,2,0,6):
        ev(f'choice={i};selectCar(hero,choice);clock=2;speed=0;d=15;resetChassis();race(1/60)')
        ev("""()=>{
            const check=(value,label)=>{if(!value)throw Error(label+' '+choice)}
            const {shell,details,wheels}=hero.rig
            if(choice===3&&collection.detail.userData?.r5){
             let covers=0
             shell.traverseVisible(n=>{
              if(n.material?.name!=='Optical polycarbonate')return
              const attr=n.geometry.attributes.position
              for(let j=0;j<attr.count;j++){
               if(attr.getX(j)<-1.9&&Math.abs(attr.getZ(j))>.45) covers|=attr.getZ(j)>0?1:2
              }
             })
             check(covers===3&&!shell.getObjectByName('Projector lenses')&&!shell.getObjectByName('Lens bezels'),'native lens pair')
            }else check(shell.getObjectByName('Projector lenses').count>=2,'lens')
            check(details.mist.visible===(choice!==4),'electric')
            const gas=shell.getObjectByName('Accelerator'),brake=shell.getObjectByName('Brake')
            const radii=Object.values(wheels).map(w=>w.userData.restRadius)
            for(const k of ['KeyW','KeyS']){
             keys={[k]:1};speed=12
             for(let n=0;n<13;n++)race(1/60)
             check((k==='KeyW'?gas:brake).rotation.x>-.16,'pedal')
             check(k==='KeyW'?shell.rotation.x>0:shell.rotation.x<0,'pitch')
             const front=wheels.wheel_fl.userData.load12.value,rear=wheels.wheel_rl.userData.load12.value
             check(k==='KeyW'?rear>front:front>rear,'axle transfer')
             // On this flat section each hub follows the compressed radius.
             for(const [i,w] of Object.values(wheels).entries()){
              const {patch12,restRadius}=w.userData
              check(restRadius===radii[i]&&Math.abs(w.position.y+patch12.value.w-restRadius)<1e-6,'loaded hub '+i)
             }
            }
            keys={};speed=-6;check(readCluster().gear==='R','reverse')
            speed=24;check(readCluster().km===86,'units')
        }""")
        if i in (3,4,5):
            capture('cluster-'+str(i),'view=1;camera(1)')
        if i==3:
            capture('pedals',"""view=0;const foot=hero.rig.shell.getObjectByName('Pedal box')
                const temp=new T.Scene(),eye42=new T.PerspectiveCamera(50,C.aspect,.001,3)
                temp.add(foot.clone(),new T.HemisphereLight(0xffffff,0xcccccc,2))
                eye42.position.set(foot.position.x,foot.position.y-.16,foot.position.z+.45)
                eye42.lookAt(foot.position.x,foot.position.y-.16,foot.position.z)
                R.render(temp,eye42)""")
    print('PASS pedals, travel, reverse and optics on all 7 cars')
    # A controlled contact under the outlet, then a side impact with a live bot.
    # No extra vehicle damage, points or random draws are allowed from sparks.
    sample = """()=>{
      const check=(v,n)=>{if(!v)throw Error(n)}
      let seed=71203;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)
      menu();garageView(false);choose(3)
      if(sfx)$('sound').click()
      const hot=S.getObjectByName('R12 / contact with metal')
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
      const result=[]
      for(const phase of [0,22,12]){
       const side=phase!==0
       // V47 normally rotates the grid. Compare identical Roadster drivers
       // and inputs in both motion modes, independent of mesh allocation.
       rosters[3].length=0;begin(0);seed=71203;resetDrivers()
       check(drivers[0].car===4,'same live Roadster')
       clock=side?2.78:1;d=side?42:717;speed=side?32:47
       travel=hero.spinAt=d;bot=[-200,-250]
       if(side){bot[0]=d+.1;drivers[0].velocity=31;x=-2.16}
       // Renderers may allocate random object IDs. Compare simulation draws alone.
       seed=71203
       let count=0,metal=0,hits=0,closest=Infinity,events=0
       for(let i=0;i<175;i++){
        keys={KeyW:true,KeyA:side&&i>=phase&&i<42}
        if(!side&&i===60)boost()
        race(1/60)
        const r=hero.rig.ride12
        if(side){
          const b=drivers[0],H=footprint492
          const a0=H.pose(3,X(d)+x,d,slope(d)+angle)
          const b0=H.pose(4,X(bot[0])+b.x,bot[0],slope(bot[0])+b.yaw)
          closest=Math.min(closest,H.distance(a0,b0).gap)
          events+=contact492.events.filter(e=>e.first===0).length
        }
        if(metal!==r.scrapes)check(r.clearance<0&&speed>8,'ground contact')
        if(hits!==r.strikes)check(damage>0,'collision')
        metal=r.scrapes;hits=r.strikes
        if(hot.visible){
         count++
         check(!reduced&&hot.geometry.drawRange.count<=144*6,'particle cap')
        }
        if(reduced)check(!r.ripple&&!r.neckX.p&&!r.pendantZ.p&&!r.pipe,'reduced motion')
       }
       if(reduced)check(!count&&!hits&&!metal,'no flashes')
       else if(phase===22)check(!hits&&!events&&!damage&&closest>.18&&closest<.23,'clean pass '+[hits,events,damage,closest])
       else if(side)check(hits===1&&events===1&&count>1&&damage>0&&closest>=-.001,'one side hit '+[events,damage,hits,count,closest])
       else check(!hits&&metal>0&&metal<=3&&count>1,'bounded scrape')
       check(!hot.visible,'cooling')
       result.push([clock,d,x,speed,damage,points,seed,closest,events])
      }
      begin(0);clock=1;speed=0;d=32;keys={}
      for(let i=0;i<80;i++)race(1/60)
      const r=hero.rig.ride12
      check(!hot.visible&&!r.scrapes&&!r.strikes&&!r.eyeBlend,'still')
      for(const w of r.wheels)check(w.userData.hub.rotation.x===0,'stopped rim')
      speed=28
      const prior=seed
      sprung.impact(.43,1,'slide',.5)
      check(seed===prior,'independent random source')
      race(1/60);view=0;camera(clock)
      check(hot.visible!==reduced,'visible impact')
      menu()
      check(!hot.visible&&!hero.rig.ride12,'clean garage')
      return result
    }"""
    page.emulate_media(reduced_motion='no-preference')
    ev("""()=>{
      if(sfx)$('sound').click()
      for(const id of [3,5,0,1,2,4,6]){
       menu();garageView(false);choose(id);begin(0)
       view=2;clock=5;d=travel=hero.spinAt=14;x=-3.2;speed=0;bot=[-200,-260]
       const check=(ok,what)=>{if(!ok)throw Error(what+' car '+id)}
       const wheels=Object.values(hero.rig.wheels)
       let end,launch,previousZ=Infinity
       for(let i=0;i<190;i++){
        keys={KeyW:i>=18&&i<60||i>=168,KeyS:i>=84&&i<168&&speed>0}
        race(1/60)
        const pitch=hero.rig.shell.rotation.x
        // Keep each car's own travel. The first six frames should take up
        // less than 40% of its sustained pitch on the same throttle.
        if(i===23)launch=pitch
        if(i===59)check(launch>0&&launch<.4*pitch,'first 100 ms of acceleration')
        if(i<84)continue
        camera(clock)
        check(C.position.z<=previousZ+1e-7,'chase camera reversed')
        previousZ=C.position.z
        if(i>=168)continue
        if(!speed){
         const spin=wheels.map(w=>w.userData.hub.rotation.x)
         if(!end){
          check(pitch<0,'brake dive')
          end={d,z:previousZ,spin}
         }
         check(end.d===d&&end.z===previousZ&&spin.every((a,k)=>a===end.spin[k]),'creep at rest')
         check(pitch<.001,'rebound')
        }
       }
       check(end&&speed>0&&d>end.d,'restart')
      }
    }""")
    print('PASS launch, coast, chase braking to rest and restart on all 7 cars')
    ev(sample)  # Warm both road sections and the traffic pool before comparing RNG state.
    standard = ev(sample)
    print("step 22 vs step 12",standard[1:])
    page.emulate_media(reduced_motion='reduce')
    reduced = ev(sample)
    assert reduced==standard,(standard,reduced)
    assert not errors,errors
    assert ev("R.getContext().getError()===0&&!R.getContext().isContextLost()")
    print('PASS ground scrape, single rival contact, rest, reset and reduced motion')
    browser.close()
