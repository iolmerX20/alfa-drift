"""R6. Run from the checkout with Python, Playwright and a Chromium browser."""
from fleet_review import MOTORS, LEVELS, page_for, verify, webgl

CARS = [0, 1, 2, 4, 5, 6]


def assets():
    mounts = {}
    for car in CARS:
        mounts[car] = {'Tyre', 'Rim', 'Disc', 'Carrier', 'Trim', 'Fin' if car == 6 else 'Wing'}
        if car == 2:
            mounts[car].update(('Hood', 'Left', 'Right'))
    verify('Coachwork-R6', 6, mounts)


def ready(p, q):
    p.wait_for_function(f'collection?.level==={q} && !collection.previewBase', polling=70, timeout=80000)


def matrix(browser, url, q):
    with page_for(browser, url, q, (1, 2, 4)[q]) as p:
        ready(p, q)
        p.wait_for_function('!!collection.coach', polling=50)
        assert p.evaluate('collection.coach.meta.level') == LEVELS[q]
        result = p.evaluate("""()=>{
          function check(ok,step){if(!ok)throw Error(choice+' '+step)}
          const ids=[]
          for(let id=0;id<7;id++){
           if(id){menu();garageView(false)}
           choose(id);$('lap2').click();begin(0)
           check(choice===id&&hero.rig.index===id,'selected')
           const r=hero.rig,{wheels,shell,wing,paint}=r
           ids.push(r.index)
           check(!!shell.userData.stop6===(id!==3),'variant')
           check(Object.keys(wheels).length===4,'wheel count')
           clock=3;d=156;x=0;speed=30;bot=[176,200];view=0
           race(0);camera(3)
           if(id===3){check(shell.userData.stop5,'Priora changed');continue}
           const level=collection.coach.groups[id]
           check(shell.getObjectByName('R6 Trim'),'trim')
           check(wing.children.length&&hero.fire.parent===shell,'wing/exhaust')
           if(id<2||id>4)check(shell.userData.removed6>0,'source cleanup')
           const initial=paint.color.getHex()
           driveWheels(hero,11,.27)
           const angles=Object.values(wheels).map(w=>w.userData.hub.rotation.x)
           driveWheels(hero,11.31,.27,id===5?.18:0)
           let k=0
           for(const [name,w]of Object.entries(wheels)){
            const hub=w.userData.hub,p=n=>w.getObjectByName('R6 '+n)
            const f=name.startsWith('wheel_f')
            check(!!w.rotation.y===f&&hub.rotation.x!==angles[k++],'spin')
            check(p('Carrier').parent===w&&p('Disc').parent===hub&&p('Tyre').parent===hub,'axle')
            check(p('Rim').geometry===level.Rim,'profile')
            check(Math.sign(w.position.x)===p('Rim').scale.x,'outboard')
            check(Math.abs(w.position.y-w.userData.fit6[0])<.0002,'hub radius')
           }
           if(id===5)check(shell.position.y===.18,'hydraulics')
           keys={KeyS:1};driveWheels(hero,12,0)
           check(shell.userData.stop6.value===1,'brake')
           keys={};driveWheels(hero,13,0)
           check(shell.userData.stop6.value===0,'brake reset')
           for(const option of [1,2,3]){
            previewKit=[id===5?11:5,option,2,1,1+option%2];wear(hero,.75)
            for(const w of Object.values(wheels)){
             const info=w.userData
             check(info.rim===option&&info.options[option].visible,'kit')
             check(!w.getObjectByName('R6 Rim').visible&&w.getObjectByName('R6 Disc').visible,'rim swap')
             check(info.compound.value===previewKit[4],'compound')
            }
            check(wing.visible&&paint.color.getHex()!==initial,'respray')
            if(id<3)check(r.dents.every(n=>n.morphTargetInfluences[0]===.75)&&r.dents.length,'damage')
           }
           previewKit=null;wear(hero,0)
           check(paint.color.getHex()===initial&&wheels.wheel_fl.getObjectByName('R6 Rim').visible,'factory')
           if(id===2){
            const move=conceptPanels(shell);move(1,1)
            for(const [name,sign]of [['Left',-1],['Right',1],['Hood',0]]){
             const o=shell.getObjectByName('R6 '+name).parent.rotation
             check(sign?o.y*sign>.87:o.x<-.68,'hinge '+name)
            }
            move(0,0)
           }
           selectCar(red,id)
           check(red.rig.index===id&&red.rig.shell.userData.stop6!==shell.userData.stop6,'rival')
           clock=34;d=176;speed=30;bot=[180,201];race(0);camera(34)
           const gl=R.getContext()
           check(!gl.isContextLost()&&!gl.getError(),'WebGL')
          }
          return ids
        }""")
        assert result == list(range(7))
    print('seven rigs,', LEVELS[q], flush=True)


def fallback(browser, url, mode, car):
    served = []
    def setup(page):
        page.on('request', lambda r: served.append(r.url) if 'Coachwork-R6' in r.url else None)
        if mode == 'missing':
            page.route('**/coachwork.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
        if mode in ('short', 'corrupt'):
            file = MOTORS / 'Coachwork-R6-Low.glb.pack'
            data = file.read_bytes()
            if mode == 'short':
                data = data[:-10]
            else:
                data = data[:-5] + bytes([data[-5] ^ 255]) + data[-4:]
            page.route('**/' + file.name + '*', lambda r: r.fulfill(body=data, content_type='application/octet-stream'))
    tail = '&' + mode if '=' in mode else ''
    with page_for(browser, url, 0, car, tail, setup) as p:
        ready(p, 0)
        assert bool(served) == (mode in ('short', 'corrupt')), served
        assert p.evaluate("""()=>{ $('lap2').click();begin(0);clock=3;speed=30;d=156;race(0);camera(clock)
         return !collection.coach&&!hero.rig.shell.userData.stop6&&hero.rig.index===choice&&
          !R.getContext().getError()&&!R.getContext().isContextLost() }""")
    print('original trim,', mode, flush=True)


def delayed(browser, url):
    def setup(p):
        p.add_init_script("""const realFetch=window.fetch.bind(window)
          const held=new Promise(done=>window.release6=done)
          window.fetch=async (u,o)=>{
           if(String(u).includes('Coachwork-R6-High')){window.waiting6=true;await held}
           return realFetch(u,o)
          }""")
    with page_for(browser, url, 0, 5, setup=setup) as p:
        p.evaluate("$('worldDetail').value='2';$('worldDetail').dispatchEvent(new Event('change'))")
        p.wait_for_function('window.waiting6&&collection.level===0', polling=90)
        p.evaluate("""()=>{
          $('lap2').click();begin(0);clock=3;d=121;speed=23;race(0)
          builds[5]=[11,2,2,0,2];wear(hero,.46)
          keys={KeyS:1};driveWheels(hero,119,.21,.18)
          window.pose6=()=>{
           const {shell,wheels,wing}=hero.rig
           return [shell.position.y,wing.visible,shell.userData.stop6.value,
            ...Object.values(wheels).flatMap(w=>[w.rotation.y,w.userData.hub.rotation.x,w.userData.rim,w.userData.compound.value]),
            hero.spinAt,hero.damage,clock,d,speed]
          }
          window.first6=pose6();release6()
        }""")
        ready(p, 2)
        p.wait_for_function('!!collection.coach', polling=50)
        assert p.evaluate('!!collection.coach&&first6[0]===.18&&first6[2]===1&&JSON.stringify(first6)===JSON.stringify(pose6())')
    print('delayed upgrade, spin and lift preserved', flush=True)


def stalled(browser, url, change):
    def setup(page):
        page.add_init_script("""const realFetch=window.fetch.bind(window)
          const held=new Promise(done=>window.go6=done)
          window.fetch=async (u,o)=>{
           if(String(u).includes('Coachwork-R6-Low')){
             window.wait6=true;await held
             const response=await realFetch(u,o)
             window.sent6=true
             return response
           }
           return realFetch(u,o)
          }""")
    with page_for(browser, url, 2, 5, setup=setup) as p:
        p.evaluate("$('worldDetail').value='0';$('worldDetail').dispatchEvent(new Event('change'))")
        p.wait_for_function('window.wait6&&collection.trimPending&&!collection.coach', polling=60, timeout=10000)
        p.wait_for_function("!$('raceGo').disabled", polling=70, timeout=10000)
        if change:
            p.evaluate("""()=>{$('worldDetail').value='1'
             $('worldDetail').dispatchEvent(new Event('change'))}""")
            p.wait_for_function("collection.level===1&&!!collection.coach", polling=50)
            p.evaluate('window.go6()')
            p.wait_for_function("window.sent6&&!!Coachwork", polling=50)
            p.evaluate("async()=>{await Coachwork.read(0)}")
            assert p.evaluate('collection.level===1&&collection.coach.level===1&&hero.rig.index===5')
        else:
            p.evaluate("""()=>{$('lap2').click();begin(0);clock=3;d=171;speed=20
             race(0);keys.KeyS=true;wear(hero,.36);driveWheels(hero,119,.21,.18);window.go6()}""")
            p.wait_for_function("!!collection.coach&&hero.rig.shell.userData.stop6", polling=50)
            assert p.evaluate("""()=>{const r=hero.rig
             return mode==='play'&&choice===5&&r.index===choice&&r.shell.userData.stop6.value===1&&
              Math.abs(r.shell.position.y-.18)<1e-6&&hero.damage===.36&&clock===3&&d===171&&speed===20}""")
    print('stalled trim,', 'late Low discarded' if change else 'playable base and late trim', flush=True)


if __name__ == '__main__':
    assets()
    with webgl() as (browser, url):
        for level in (2, 1, 0):
            matrix(browser, url, level)
        delayed(browser, url)
        for change in (False, True):
            stalled(browser, url, change)
        for variant, car_id in [('r6=0', 0), ('r5=0', 6), ('missing', 4), ('short', 5), ('corrupt', 1)]:
            fallback(browser, url, variant, car_id)
