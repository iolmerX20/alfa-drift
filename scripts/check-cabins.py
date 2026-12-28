"""R7. Run with Python, Playwright and a Chromium browser with WebGL."""
import math

from fleet_review import MOTORS, LEVELS, data_for, page_for, verify, webgl


def assets():
    mounts = {i: {'Dash', 'Frame', 'Rim', 'Brake', 'Throttle'} for i in range(7)}
    for i in mounts:
        if i != 3:
            mounts[i].add('Grip')
    verify('Cabins-R7', 7, mounts)
    first = None
    for level in LEVELS:
        g, body = data_for(MOTORS / f'Cabins-R7-{level}.glb.pack')
        layout = g['scenes'][g['scene']]['extras']['layout']
        assert len(layout) == 7 and (first is None or layout == first)
        first = layout
        for i, seat in enumerate(layout):
            assert len(seat['sides']) == 2 and len(seat['column']) == 5
            assert len(seat['eye']) == 5 and len(seat['dial']) == 6
            assert seat['eye'][0] == seat['column'][0] == seat['dial'][0]
            assert seat['eye'][0] == 0 if i == 2 else seat['eye'][0] < -200
            assert seat['eye'][2] > seat['column'][2] > seat['dial'][2]
            for part in [seat['eye'], seat['column'], seat['dial'], *seat['sides']]:
                assert all(map(math.isfinite, part))
            assert seat['sides'][0][0] < 0 < seat['sides'][1][0]


def ready(page, level):
    page.wait_for_function(f'collection?.level==={level} && !collection.previewBase',
                           polling=70, timeout=80000)


def matrix(browser, url, q):
    with page_for(browser, url, q, 0) as p:
        ready(p, q)
        p.wait_for_function('!!collection.cabins', polling=50)
        assert p.evaluate('collection.cabins.meta.level') == LEVELS[q]
        result = p.evaluate("""()=>{
          function check(ok,step){if(!ok)throw Error(choice+' '+step)}
          const near=(a,b)=>Math.abs(a-b)<.00001
          if(sfx)$('sound').click()
          const checked=[]
          for(let id=0;id<7;id++){
           if(id){menu();garageView(false)}
           choose(id)
           const rig=hero.rig,s=rig.shell,m=s.userData.seat7,geom=collection.cabins.groups[id]
           check(choice===id&&rig.index===id&&m,'vehicle')
           const get=(o,key)=>o.getObjectByName('R7 '+key)
           for(const key of ['Dash','Rim','Brake','Throttle'])
            check(get(s,key)?.geometry===geom[key],key+' mounting')
           const inspect=key=>{
            document.querySelector('[data-inspect="'+key+'"]').click()
            camera(1);camera(1.05)
           }
           $('inspect43').click()
           inspect('feet');inspect('cabin')
           const {root,glass,seat,meters,steering,pane}=cockpit.seat
           check(meters.reading.gear==='P'&&!meters.reading.km,'park')
           check(seat.position.distanceTo(m.eye)<1e-5,'driver eye')
           check((m.eye.x===0)===(id===2),'centre drive')
           for(const key of ['Dash','Rim','Frame'])check(get(root,key).geometry===geom[key],key+' inside')
           check(get(s,'Dash').getObjectByName('Live cluster').material.map===meters.map,'window')
           check(get(root,'Dash').getObjectByName('Live cluster').material.map===meters.map,'dash')
           check(!!meters.lcd===(id===4),'tablet')
           check(pane.visible&&glass.faces.length===3&&
            glass.faces.every(o=>o.material.map===cockpit.reflection.texture),'mirrors')
           check(glass.plush===cockpit.plush&&glass.hanger===cockpit.hanger,'Push')
           for(const [w,r] of [[steering,root],[s.userData.steering,s]]){
            check(get(w,'Rim')===get(r,'Rim'),'column')
            check(!!get(r,'Grip')===(id!==3),'paws')
            if(id!==3)check(get(w,'Grip')?.geometry===geom.Grip,'grip')
           }
           if(id!==3){
            // Inner surface of the two curled paws, in millimetres from
            // the rim centreline. Include the fine coat in the clearance.
            const radius=collection.cabins.meta.layout[id].column[4]
            const expected=[19.4,19.4,20.4,0,26.2,15.4,17.4][id]
            const gap=[Infinity,Infinity],g=geom.Grip.attributes.position
            for(let i=0;i<g.count;i++){
             const x=g.getX(i),y=g.getY(i),z=g.getZ(i),side=+(x>0)
             const r=id===2||id===4?Math.abs(x):Math.hypot(x,y)
             gap[side]=Math.min(gap[side],Math.hypot(1000*r-radius,1000*z))
            }
            check(gap.every(d=>Math.abs(d-expected)<.5),'grip clearance '+gap)
           }
           $('exit43').click();$('lap2').click();begin(0)
           view=0;cycleCamera()
           check(!sfx&&view===1,'cockpit with sound off')
           clock=3;d=176;x=0;bot=[198,222]
           const brake=s.getObjectByName('Brake'),gas=s.getObjectByName('Accelerator')
           const ink=ctx.fillText
           let indicated,shown
           ctx.fillText=function(text,x,y,...args){
            if(x===0&&y===.573)indicated=text
            if(x===0&&y===.085)shown=Number(text)
            return ink.call(this,text,x,y,...args)
           }
           const settle=(speedMS,key,a)=>{
            speed=speedMS;keys=key?{[key]:true}:{}
            race(0);wheelAngle=a;driveWheels(hero,d,a)
            for(let i=0;i<42;i++)rig.details.update(1/60)
            camera(clock)
            indicated=shown=undefined
            instruments(clock)
            const read=meters.reading
            check(read.km===shown&&read.gear.slice(-1)===indicated,'dial agreement')
            const reverse=speedMS<-.05
            const tests={
            0:['1','1','1','2','3','4','5','6'],
            1:['D1','D1','D1','D2','D3','D3','D5','D6'],
            2:['D1','D1','D1','D2','D3','D4','D5','D6'],
            3:['1','1','1','2','3','3','4','5'],
            5:['D1','D1','D1','D1','D1','D2','D2','D2'],
            6:['1','1','1','2','3','3','4','5']}
            const want=reverse?'R':id===4?'D':tests[id][[0,11.99,12,24,31,36,48,60].indexOf(speedMS)]
            if(!reverse&&id!==4)check(Math.abs(read.rev-read.rpm*[9000,9000,7000,6860,0,5350,7750][id])<.001,'tach scaling')
            check(read.km===Math.round(Math.abs(speedMS)*3.6)&&read.gear===want,'cluster '+want)
            const pushing=key===(reverse?'KeyS':'KeyW'),stopping=key===(reverse?'KeyW':'KeyS')
            check(Math.abs(gas.rotation.x-(pushing?-.085:-.31))<.0001,'throttle '+key)
            check(Math.abs(brake.rotation.x-(stopping?-.04:-.31))<.0001,'brake '+key)
            const z=steering.rotation.z
            check(near(z,s.userData.steering.rotation.z)&&Math.sign(z)===-Math.sign(a),'steering')
            if(Math.abs(a)<=.21)check(near(z,-a*3.16),'drive ratio')
            if(id!==3)for(const wheel of [steering,s.userData.steering]){
             const paw=get(wheel,'Grip')
             check(paw.parent===wheel&&paw.visible&&paw.position.length()<1e-6&&
              near(paw.quaternion.w,1),'grip anchored to ring')
            }
           }
           for(const v of [0,11.99,12,24,36,48,60])settle(v,'KeyW',.21)
           settle(31,'KeyS',-.6);settle(-7,'KeyS',.6);settle(-4,'KeyW',-.21);settle(0,'',0)
           // Rotate the phone while stopped. An unchanged speed must not
           // prevent the legible portrait layout, or leave it on a wide screen.
           if([1,3,5].includes(id)){
            const aspect=C.aspect
            const face=a=>{
             C.aspect=a;C.updateProjectionMatrix();camera(clock)
             return meters.map.image.toDataURL()
            }
            const wide=face(16/9),tall=face(390/844)
            check(tall!==wide&&face(16/9)===wide,'portrait cluster')
            face(aspect)
           }
           ctx.fillText=ink
           check(!sfx&&Math.abs(cockpit.hanger.rotation.z)<1,'animation')
           check(!R.getContext().getError()&&!R.getContext().isContextLost(),'WebGL')
           checked.push(id)
          }
          return checked
        }""")
        assert result == list(range(7))
    print('Seven interiors, garage, steering, pedals and muted instruments,', LEVELS[q], flush=True)


def fallback(browser, url, variant, car):
    served = []

    def setup(page):
        page.on('request', lambda r: served.append(r.url) if 'Cabins-R7-' in r.url else None)
        if variant == 'missing':
            page.route('**/cabins.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
        if variant in ('short', 'corrupt', 'mismatch'):
            file = MOTORS / 'Cabins-R7-Low.glb.pack'
            data = file.read_bytes()
            if variant == 'short':
                data = data[:-10]
            elif variant == 'mismatch':
                data = (MOTORS / 'Cabins-R7-High.glb.pack').read_bytes()
            else:
                data = data[:-5] + bytes([data[-5] ^ 255]) + data[-4:]
            page.route('**/' + file.name + '*', lambda r: r.fulfill(body=data, content_type='application/octet-stream'))

    tail = '&' + variant if '=' in variant else ''
    with page_for(browser, url, 0, car, tail, setup) as p:
        ready(p, 0)
        p.wait_for_function('!collection.cabinPending&&!collection.trimPending', polling=50)
        assert bool(served) == (variant in ('short', 'corrupt', 'mismatch')), served
        assert p.evaluate("!!collection.coach") == (variant != 'r6=0')
        assert p.evaluate("""()=>{
          $('lap2').click();begin(0);view=1;clock=3;d=176;speed=20
          race(0);camera(clock)
          return !collection.cabins&&!hero.rig.shell.userData.seat7&&hero.rig.index===choice&&
           !!cockpit&&!cockpit.seat&&!R.getContext().getError()&&!R.getContext().isContextLost()
        }""")
    print('Original cabin,', variant, flush=True)


def delayed(browser, url, first):
    # Two independent optional files can finish before or after a quality change.
    def setup(page):
        page.add_init_script("""const realFetch=window.fetch.bind(window)
          const held=[new Promise(done=>window.go6=done),new Promise(done=>window.go7=done)]
          window.fetch=async (u,o)=>{
           if(String(u).includes('Coachwork-R6-Low')){window.wait6=true;await held[0]}
           if(String(u).includes('Cabins-R7-Low')){window.wait7=true;await held[1]}
           return realFetch(u,o)
          }""")

    with page_for(browser, url, 2, 5, setup=setup) as p:
        p.evaluate("$('worldDetail').value='0';$('worldDetail').dispatchEvent(new Event('change'))")
        p.wait_for_function('window.wait6&&window.wait7&&!!collection.trimPending&&!!collection.cabinPending',
                            polling=60, timeout=18000)
        p.wait_for_function("!$('raceGo').disabled", polling=70, timeout=10000)
        if first == 'switch':
            p.evaluate("""()=>{
              $('worldDetail').value='1'
              $('worldDetail').dispatchEvent(new Event('change'))
            }""")
            p.wait_for_function("collection.level===1&&!!collection.coach&&!!collection.cabins", polling=60)
            p.evaluate("""async()=>{
              go7();go6();await Promise.all([Coachwork.read(0),Cabins.read(0)])
            }""")
            assert p.evaluate("""()=>{ $('lap2').click();begin(0);clock=3;view=1;race(0);camera(clock)
              return collection.level===1&&collection.coach.level===1&&collection.cabins.level===1&&
               hero.rig.index===5&&cockpit.seat.parts===collection.cabins.groups[5]
            }""")
        else:
            p.evaluate("""()=>{
              $('lap2').click();begin(0);clock=3;d=171;speed=20;view=1;race(0)
              keys.KeyS=true;wheelAngle=.15;wear(hero,.36)
              driveWheels(hero,119,wheelAngle,.18);hero.rig.details.update(.06);camera(clock)
              window.pose7=()=>{
               const s=hero.rig.shell
               return [clock,d,speed,hero.damage,s.position.y,s.getObjectByName('Brake').rotation.x,
                       s.getObjectByName('Accelerator').rotation.x,hero.rig.wheels.wheel_fl.userData.hub.rotation.x]
              }
              window.atFirst=pose7()
            }""")
            for n in (first, 13 - first):
                p.evaluate(f'go{n}()')
                p.wait_for_function('!!collection.' + ('coach' if n == 6 else 'cabins'), polling=50)
                assert p.evaluate("""()=>{
                  camera(clock)
                  return mode==='play'&&view===1&&choice===5&&hero.rig.index===5&&atFirst[5]>-.31&&
                   JSON.stringify(pose7())===JSON.stringify(atFirst)&&!!cockpit.seat===!!collection.cabins
                }""")
            assert p.evaluate("""()=>{const s=hero.rig.shell
              return !!s.userData.seat7&&s.userData.stop6.value===1&&
               Math.abs(s.userData.steering.rotation.z-cockpit.ring.rotation.z)<1e-6&&
               cockpit.seat.meters.reading.km===72
            }""")
    print('Stalled layers,', first, flush=True)


if __name__ == '__main__':
    assets()
    with webgl() as (browser, url):
        for level in (2, 1, 0):
            matrix(browser, url, level)
        for order in (6, 7, 'switch'):
            delayed(browser, url, order)
        for mode, car_id in [('r7=0', 0), ('r6=0', 6), ('missing', 4), ('short', 5), ('corrupt', 1), ('mismatch', 3)]:
            fallback(browser, url, mode, car_id)
