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
            const y=wheels.wheel_fl.position.y
            for(const k of ['KeyW','KeyS']){
             keys={[k]:1};speed=12
             for(let n=0;n<13;n++)race(1/60)
             check((k==='KeyW'?gas:brake).rotation.x>-.16,'pedal')
             check(k==='KeyW'?shell.rotation.x>0:shell.rotation.x<0,'pitch')
             check(wheels.wheel_fl.position.y===y,'hub height')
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
    browser.close()
