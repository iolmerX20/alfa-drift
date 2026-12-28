"""Loopback integration: Python Playwright, Chromium, and peer@1.0.2 on NODE_PATH.
Only the test page's Peer constructor is pointed at local signalling and STUN.
Usage: python scripts/check-room.py [--full] [--intro] [--tokyo]
"""
import os, socket, struct, subprocess, sys, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def binding(sock):
    # Minimal IPv4 STUN binding response for a browser restricted to loopback.
    while True:
        try:
            packet,(ip,port)=sock.recvfrom(1024)
            if packet[:2]!=b'\0\1' or len(packet)<20: continue
            cookie=0x2112a442
            attr=struct.pack('!HHHHI',32,8,1,port^(cookie>>16),int.from_bytes(socket.inet_aton(ip),'big')^cookie)
            sock.sendto(b'\x01\x01\x00\x0c'+packet[4:20]+attr,(ip,port))
        except OSError: return

def run(browser, url, peer_port, stun_port):
    errors=[]
    pages=[]
    host_car = 6 if '--antons' in sys.argv else 2
    for i,car in enumerate([host_car,3,4]):
        p=browser.new_page(viewport=dict(width=844,height=390),has_touch=True)
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('console',lambda m: print(m.text[:250]) if m.type in ['error','warning'] and not m.text.startswith(('Scripts', '[.WebGL')) else None)
        p.add_init_script('window.requestAnimationFrame=()=>0')
        if '--intro' in sys.argv:
            p.goto(url+'?camera='+['rear','driver','chase'][i])
        else:
            p.goto(url)
        p.wait_for_function('!bootMenu.loading',polling=80)
        p.evaluate("""([port,stun,car,i])=>{
          window.Peer=class extends window.Peer{
           constructor(id,opts){
            super(id,{...opts,host:'127.0.0.1',port,debug:2,secure:false,path:'/',config:{iceServers:[{urls:'stun:127.0.0.1:'+stun}]}})
            this.on('error',e=>console.warn(e.type))
           }
          }
          garageView(true);builds[car]=[i+1,1,1,0,0];suspension48[car]=presets48[i].slice();choose(car)
        }""",[peer_port,stun_port,car,i])
        p.wait_for_function("!document.getElementById('raceGo').disabled",polling=80)
        pages.append(p)
    def all_eval(expr): return [p.evaluate(expr) for p in pages]
    def wait(expr,limit=12):
        start=time.monotonic()
        while not all(all_eval(expr)):
            if time.monotonic()-start>limit:
                raise RuntimeError([expr,errors,all_eval("[mode,slot,$('status').textContent,$('msg').textContent,session?.round,session?.players.map(p=>[p?.car,p?.ready,p?.round]),rivals.map(r=>[r.id,r.out,r.finish,r.pose.d])]")])
            time.sleep(.06)
    host=pages[0]
    host.evaluate("$('raceGo').click();$('code').value='ABC';$('join').click()")
    assert host.evaluate("!$('roomError').hidden && $('lobby').open && !session")
    host.evaluate("$('code').value='ZZZZZZ';$('join').click()")
    host.wait_for_function("!$('roomError').hidden && !session && $('errorDetail').textContent.includes('не найдена')", polling=70, timeout=10000)
    host.evaluate("$('soloRace').click()")
    assert host.evaluate("mode==='play' && !net && !session && !$('lobby').open")
    host.evaluate("id=>{menu();garageView(true);choose(id)}",host_car)
    print('PASS invalid code, missing host, solo fallback')
    def world_events():
        # Use the actual room seed and independent clients. Only the observations
        # are stepped to common instants, as in the race state checks below.
        wait("!!tokyo50&&route9.ready")
        observations=all_eval("""()=>{
          const saved=[d,clock],lensAt=[]
          const event=(t,at)=>{
           d=at+slot*21;clock=t;layout(d);put(hero,d,x,0);camera(t)
           lensAt.push(C.position.toArray())
           const v=tokyo50.inspect()
           if(v.t!==t||v.at!==d)throw Error('wrong view of Tokyo')
           return v
          }
          const train=(v)=>[v.key,v.rail.start,v.rail.dir,v.rail.nose,v.rail.tail,v.rail.pass]
          const one=train(event(6.72,219)),bay=event(19.31,939).port
          const base=laps===2?LAP:0
          const two=train(event(63.42,base+206)),next=event(76.5,base+934).port
          const seek=train(event(6.72,219))
          if(one.join()!==seek.join())throw Error('railway clock advanced on seek')
          ;[d,clock]=saved;layout(d);put(hero,d,x,0);camera(clock)
          return {key:tokyo50.scene.line.seed,events:[one,bay,two,next],eye:lensAt}
        }""")
        reference=observations[0]['events']
        assert all(row['events']==reference for row in observations)
        assert len({tuple(row['eye'][0]) for row in observations})==len(pages)
        first,port,second,later=reference
        assert first[2]==1 and second[2]==-1 and first[-1]==second[-1]==1
        assert len(port['ships'])==4 and len(port['cranes'])==8 and port['lights']==12
        assert port['ships']!=later['ships'] and port['tug']!=later['tug']
        assert port['air']['kind']=='plane' and later['air']['kind'] in ('plane','helicopter')
        assert port['cranes'][4][3]!='deck' and later['cranes'][4][3]=='deck'
        print('PASS',len(pages),'clients, same train, port, aircraft and clock on re-entry, independent views')
        return observations[0]['key']
    def start(n):
        for p in pages[:n]:
            p.wait_for_function('models[0]&&models[2]',polling=100)
            p.evaluate("$('raceGo').click()")
        host.evaluate(f"$('roomSize').value='{n}';$('create').click()")
        host.wait_for_function("$('room').textContent.length===6",polling=100)
        code=host.evaluate("$('room').textContent")
        assert host.evaluate(f"""$('status').dataset.kind==='alone' && $('roomTitle').textContent.includes('1 из {n}')
         && !$('soloRace').hidden && $('roomError').hidden""")
        for i,p in enumerate(pages[1:n]):
            p.evaluate("code=>{$('code').value=code;$('join').click()}",code)
            p.wait_for_function('net',polling=70,timeout=9000)
            p.evaluate("$('ready').click()")
            if n==3 and i==0:
                host.evaluate("$('ready').click()")
                time.sleep(.65)
                assert host.evaluate('mode')=='home','early start'
                assert host.evaluate("$('status').dataset.kind==='waiting' && $('soloRace').hidden && $('roomTitle').textContent.includes('2 из 3')")
        if n==2: host.evaluate("$('ready').click()")
        wait("mode==='play'")
        wait('rivals.every(r=>!!r.latest)')
        starts=all_eval('performance.timeOrigin+startAt')
        print('Start',n,'spread ms',max(starts)-min(starts),'RTT',all_eval('session.rtt'))
        assert max(starts)-min(starts)<140
        if '--intro' in sys.argv:
            for i,p in enumerate(pages):
                pose=p.evaluate("""()=>{
                  const start=startAt,original=clock
                  const rows=[]
                  for(const t of [-5.7,-3.9,-2.62,-.12,0]){
                    clock=t;race(0);camera(6.4+t)
                    rows.push([lens.shot,$('call').textContent])
                  }
                  clock=original
                  return [view,start===startAt,x===gridLane(slot),rows]
                }""")
                shots=['driver']*3 if i==1 else ['grid','wheel','flag']
                assert pose==[i,True,True,[list(s) for s in zip(shots+['drive','drive'],['','','3','1','СТАРТ!'])]],pose
            print('PASS',n,'shared countdown with independent cameras')
        assert all(all_eval('rivals.every(r=>r.kit[0]===r.id+1&&r.object.rig.index===r.car&&r.object.rig.paint.color.getHex()===palette[r.kit[0]])'))
    assert all(all_eval("selectedLaps===1"))
    host.evaluate("$('lap2').click()")
    start(3)
    if '--tokyo' in sys.argv:
        first_key=world_events()
    assert all(all_eval("laps===2&&FINISH===6400"))
    wait('rivals.every(r=>r.id===0?!r.latest.ride48:String(r.latest.ride48)===String(presets48[r.id].slice(0,2).map(n=>n-2)))')
    print('PASS three workshop presets, unchanged five-field kits, shared suspension stiffness and ride height')
    # Force controlled checkpoints while the real channels deliver snapshots.
    def step(expr):
        all_eval(expr+';sendRace(session,true)')
        time.sleep(.19)
    # Real guest input and transport for a V48 handbrake turn. The legacy
    # heading remains in range, peers also get the optional body rotation.
    step('clock=1;d=86+slot*80;speed=35;x=0')
    pages[1].evaluate('''()=>{
        for(let i=0;i<42;i++){
         clock+=1/60;dynamics(1/60,i<13?1:0,i<13,false,i<13)
        }
        if(chassis48.pivot<1)throw Error('no pivot')
        sendRace(session,true)
    }''')
    all_eval('clock=2')
    wait('slot===1||rivals.find(r=>r.id===1).latest.pivot48>1')
    assert all(all_eval('''()=>{
        if(slot===1)return true
        const r=rivals.find(r=>r.id===1)
        for(let i=0;i<15;i++)advanceRival(r,1/60)
        return Math.abs(r.pose.pivot-r.latest.pivot48)<.01
    }'''))
    step('clock=3;resetChassis();speed=roadVX=roadAccel=0;x=gridLane(slot)')
    wait('rivals.every(r=>!r.latest.pivot48)')
    print('PASS handbrake turn reaches both peers and clears')
    # The visible left rail in Okutama lies outside the old centre limit.
    # Verify a guest packet, the host relay and the second guest's predictor.
    step('clock=3.5;d=1936+40*(slot-1);x=slot===1?-8.77:0')
    wait('slot===1||rivals.find(r=>r.id===1).latest.x===-8.77')
    assert host.evaluate('session.players[1].x===-7.95&&session.players[1].edge492===-8.77')
    print('PASS extended shoulder on both peers, legacy lane on relay')
    if '--tokyo' in sys.argv:
        # The guest crosses the worksite between two network sends.
        # Neither the host nor the observer sees a local car on that verge.
        step("clock=4;d=101;speed=40;x=0")
        pages[1].evaluate("""()=>{
          const before=[speed,damage,points,fuel]
          for(let i=0;i<105;i++){
           clock=4+(i+1)/120;d=101+(i+1)/3;x=-7.79
           put(hero,d,x,0);tokyo50.step(1/120)
          }
          if(before.join()!==[speed,damage,points,fuel].join())throw Error('prop changed race')
          const p=localState(session)
          if(p.road50.length!==6||!validState(session,p))throw Error('journal '+p.road50)
          if(validState(session,{...p,road50:Array(73).fill(1)})||
             validState(session,{...p,road50:[.1]}))throw Error('invalid journal accepted')
          sendRace(session,true)
        }""")
        wait("tokyo50.scene.reactions.sites.slice(0,6).every(o=>o.hit&&o.hit.slot===1)")
        records=all_eval("""()=>{
          const q=tokyo50.scene.reactions
          const v=q.sites.slice(0,6).map(o=>o.hit)
          const wire=slot===1?q.wire:rivals.find(a=>a.id===1).latest.road50
          q.receive([...wire].reverse(),1,5)
          if(!v.every((h,i)=>q.sites[i].hit===h))throw Error('duplicate release')
          if(slot!==1&&q.wire.length)throw Error('retransmitted guest strike')
          return v
        }""")
        assert records[0]==records[1]==records[2]
        print('PASS 6 guest strikes, host relay, same launch after a packet gap, no duplicate')
    step('clock=10;d=[500,530,532][slot];x=gridLane(slot);if(slot===1){rivals.forEach(r=>{r.pose.d=[500,530,532][r.id]});activate()}')
    wait('(raceAttacks(),slot===2?slowedUntil>clock:slowedUntil<0)')
    # Also inspect the observer. Both guests must be represented there,
    # without applying an attack or broadcasting a dodge on the host.
    wait('slot===1||rivals.find(r=>r.id===1).target===2')
    assert all(all_eval('''()=>{
        clock=11.35
        put(hero,d,x,0)
        for(const r of rivals){
          const p=r.latest
          put(r.object,p.d,p.x,0)
          r.pose.stale=false
        }
        burstFX()
        const actor=slot===1?0:rivals.findIndex(r=>r.id===1)+1
        const target=slot===2?0:rivals.findIndex(r=>r.id===2)+1
        const gun=fleet[actor].rig.shell.getObjectByName('E_Prop')
        const tip=gun.getObjectByName('E_Flash').getWorldPosition(new T.Vector3())
        const axis=new T.Vector3(-1,0,0).transformDirection(gun.matrixWorld)
        const end=stars[actor].turn.end
        return burstFor(actor).target===target&&bolts[actor].visible&&
          Math.hypot(end.x-fleet[target].position.x,end.z-fleet[target].position.z)<.001&&
          axis.angleTo(bolts[actor].getWorldDirection(new T.Vector3()))<.0001&&
          stars[actor].glow.distanceTo(tip)<.001
    }'''))
    assert all(all_eval('''()=>{
        const actor=slot===1?0:rivals.findIndex(r=>r.id===1)+1
        if(slot===2)return true
        const r=rivals.find(r=>r.id===2)
        r.pose.stale=true
        burstFX()
        const clear=burstFor(actor).target===-1&&!bolts[actor].visible&&!bolts[actor+3].visible
        r.pose.stale=false
        return clear
    }'''))
    print('PASS muzzle, tracer, target and loss of signal on shooter, victim and third client')
    step('clock=11.46;if(slot===2){flight=.5;raceAttacks()}')
    wait('slot!==1||missedAt===10')
    wait('slot!==0||rivals[0].dodged===10')
    assert host.evaluate('burstFor(1).target===-1&&localState(session).dodges.length===0')
    assert all(all_eval('''()=>{
        const actor=slot===1?0:rivals.findIndex(r=>r.id===1)+1
        burstFX()
        const gun=fleet[actor].rig.shell.getObjectByName('E_Prop')
        const tip=gun.getObjectByName('E_Flash').getWorldPosition(new T.Vector3())
        const axis=new T.Vector3(-1,0,0).transformDirection(gun.matrixWorld)
        return burstFor(actor).target===-1&&bolts[actor].visible&&bolts[actor+3].visible&&
          stars[actor].flash.visible&&stars[actor].flash.getWorldPosition(new T.Vector3()).distanceTo(tip)<.001&&
          bolts[actor].getWorldDirection(new T.Vector3()).dot(axis)>.999999&&!damage
    }'''))
    print('PASS missed volley leaves the muzzle without a lock or damage on all three clients')
    step('clock=12;flight=0;d=550;if(slot===1)rivals[1].hit={target:2,id:1,power:.4,kick:1,at:clock,touch492:[-.94,.57]}')
    wait('slot!==2||damage>0')
    assert pages[2].evaluate('''()=>{
        const m=hero.rig.damage49.run.ledger.marks.at(-1)
        return Math.hypot(m.touchX+.94,m.touchZ-.57)<1e-6
    }''')
    hits=all_eval('damage')
    assert hits[0]==hits[1]==0
    step('clock=12.2;contacts=[0,0]')
    assert all_eval('damage')==hits
    # Suspend a single uplink. The host still relays that player's last
    # state, which must not keep the stale car eligible for collisions.
    wait('rivals.every(r=>r.latest.time>=12.2)')
    pages[2].evaluate('session.next=performance.now()+8000')
    all_eval("clock=13.2;d=550;for(const r of rivals)r.pose.d=d")
    wait('slot===2||rivals.find(r=>r.id!==2).latest.time===13.2')
    for p in pages[:2]:
        assert p.evaluate("""()=>{
          for(const r of rivals)advanceRival(r,1/60)
          return rivals.every(r=>r.pose.stale===(r.id===2))
        }""")
    pages[2].evaluate('session.next=0;sendRace(session,true)')
    wait('rivals.every(r=>r.latest.time===13.2)')
    assert all(all_eval('rivals.every(r=>{advanceRival(r,1/60);return !r.pose.stale&&!r.pose.recovering})'))
    wait("""slot===2||rivals.find(r=>r.id===2).object.rig.damage49.local""")
    assert all(all_eval("""()=>{
        const o=slot===2?hero:rivals.find(r=>r.id===2).object
        const m=o.rig.damage49.run.ledger.marks
        return m.length===1&&m[0].k===2&&Math.abs(m[0].e-.4*bodyResponse48(4,3))<.00002&&
          Math.hypot(m[0].touchX+.94,m[0].touchZ-.57)<1e-6
    }"""))
    print('PASS stale uplink, one identical contact on all clients, recovery without freezing the other rival')
    # A non-Roadster evades while drifting. The next burst hits once.
    for at,roll in [(20,.49),(30,.5)]:
        step(f"clock={at};d=[800,802,850][slot];if(slot===1){{rivals.forEach(r=>{{r.pose.d=[800,802,850][r.id];r.pose.stale=r.pose.recovering=false}});activate()}}")
        wait(f"slot!==0||rivals[0].attack==={at}")
        host.evaluate(f"""()=>{{
          clock={at}+1.4;sliding=keys.Space=true
          const random=Math.random
          try{{Math.random=()=>{roll};raceAttacks();raceAttacks()}}finally{{Math.random=random}}
          keys.Space=sliding=false
        }}""")
        step(f"clock={at}+2.7;raceAttacks();raceAttacks()")
        if roll<.5:
            wait('slot!==1||missedAt===20')
            assert host.evaluate('damage===0')
        else:
            wait('slot===0?damage===.04:rivals.find(r=>r.id===0).latest.damage===.04')
    print('PASS drift dodge, one 4% hit synchronized on three clients')
    # Both guests see the other guest's stop via the host. A clean car
    # must stay in the box too if it needs a refill.
    all_eval('clock=34;d=185;weather.update()')
    assert min(all_eval('weather.u.rain.value'))>.999
    all_eval('d=2440;clock+=.1;weather.update()')
    assert all(all_eval('!weather.u.rain.value&&weather.u.wet.value>.9'))
    print('PASS synchronized rain and retained water in tunnel')
    all_eval('clock=46;d=1960+slot;x=12;damage=0;fuel=0;rules.service()')
    step('clock=47;d=1994+slot;rules.service()')
    wait('rules.servicing&&rivals.every(r=>r.latest.service&&r.latest.fuel===0)')
    all_eval('clock=48.99;rules.service()')
    assert all(all_eval('rules.servicing&&fuel===0'))
    step('clock=49;rules.service()')
    wait('rivals.every(r=>!r.latest.service&&r.latest.fuel===fuelLimit(r.car)/2)')
    assert all_eval('fuel')==[64,48,48]
    print('PASS pit stop and half-tank refill on all three clients')
    # The second guest must see a full snapshot relayed by the host. A
    # prior steering/attack packet must not reapply the impact or repair.
    step("""clock=50;d=2200+slot*8;x=gridLane(slot)
        if(slot===1){
         crash(.98,.28,false,'nose',-2.08,null,-.58)
         crash(.98,.28,false,'nose',-2.08,null,-.58)
         crash(.95,-1,false,'slide',.54)
        }""")
    step('clock=51')
    wait("rivals.every(r=>r.latest.time===51)")
    details=all_eval("""()=>{
        const o=slot===1?hero:rivals.find(r=>r.id===1).object
        const r=o.rig.damage49
        Damage49.update()
        return [r.run.ledger.marks.map(m=>m.k),r.light.slice(0,2),
          r.run.state.bumper[0]>1.26,r.run.state.windows[1]>.75,o.damage,
          slot===1?Damage49.packet():r.run.wire]
    }""")
    assert all(row==details[1] for row in details),details
    assert details[1][:4]==[[8,6],[0,1],True,True] and details[1][4]>.5,details
    step('clock=52;d=3589;if(slot===1){x=12;rules.service()}')
    step('clock=53;d=3612;if(slot===1)rules.service()')
    wait("slot===1?rules.servicing:rivals.find(r=>r.id===1).latest.service")
    step('clock=55;if(slot===1)rules.service()')
    step('clock=56')
    wait("rivals.every(r=>r.latest.time===56)")
    repaired=all_eval("""()=>{
        const o=slot===1?hero:rivals.find(r=>r.id===1).object
        const r=o.rig.damage49
        Damage49.update()
        return [o.damage,r.run.ledger.marks.length,+r.run.state.bumper[0].toFixed(3),
           r.run.state.windows[1]<.75,r.light[1]]
    }""")
    assert all(row==repaired[1] for row in repaired),repaired
    assert repaired[1][0]==details[1][4]-.5 and 0<repaired[1][2]<1.26 and repaired[1][3:]==[True,1],repaired
    print('PASS 3 clients share distinct contacts, failed lamp, loose fascia and partial repair',repaired[1])
    all_eval('x=gridLane(slot)')
    for at in [3201,6001]:
        step(f'clock={at/42};d={at}+slot*8')
        wait(f'rivals.every(r=>r.latest.d==={at}+r.id*8)')
    # The slowest finisher's packet is delivered first. The card must
    # update without advancing that player's clock or changing the result.
    pages[2].evaluate("clock=152.072;d=6400;damage=1;approach();sendRace(session,true)")
    assert pages[2].evaluate("camera(clock);[photo43.result.rank,photo43.result.waiting]")==[1,True]
    wait("slot===2||rivals.some(r=>r.id===2&&r.finish===152.072)")
    step("if(slot!==2){clock=152+slot*.05;d=6400;damage=1;approach()}")
    wait('rivals.every(r=>!r.out&&r.finish&&r.object.damage===1)')
    assert all(all_eval("mode==='photo'&&$('photoRace').hidden&&clock===done"))
    assert all_eval("camera(clock);[photo43.result.rank,photo43.result.waiting]")==[[1,False],[2,False],[3,False]]
    assert all_eval("photo43.result.gap")==['+0,050 с','+0,022 с','−0,022 с']
    assert all(all_eval("photo43.result.near"))
    all_eval("$('photoNext').click();if(mode==='split')$('skip').click()")
    assert all(all_eval("mode==='end'"))
    print('Result',all_eval("$('result').textContent"))
    assert all_eval('positionNow()')==[1,2,3]
    all_eval("$('again').click()")
    wait("mode==='play'&&session.round===2")
    if '--tokyo' in sys.argv:
        assert world_events()!=first_key
        assert all(all_eval("!tokyo50.scene.reactions.wire.length&&tokyo50.scene.reactions.sites.every(o=>!o.hit)"))
    assert all(all_eval('damage===0&&d===0&&!rules.used.size&&rivals.every(r=>!r.out&&!r.finish&&!r.received)'))
    assert all(all_eval('fleet.every(o=>!o.rig.damage49.local)&&!localState(session).panels49'))
    assert not errors,errors
    print('PASS 3 slots, no early start, kits, targeted attack and evasion between guests, duplicate hit, 3201/6001, all cars finish at 0%, rematch')
    def drive_full():
        # Keep the real-time step and actual physics, skip drawing on software GL.
        all_eval("""if(laps===2&&slot===1)damage=1;window.splits=[]
        window.boosted=false
        window.sentBoost=[]
        window.seenBoost=rivals.map(()=>false)
        window.motion12=rivals.map(r=>({car:r.car,samples:0,pitch:0,roll:0,invalid:0}))
        window.runTimer=setInterval(()=>{
         if(mode!=='play'){clearInterval(runTimer);return}
         const t=(performance.now()-startAt)/1000
         let gap=Math.min(.6,t-clock);clock=t-gap
         while(gap>0&&mode==='play'){
          const n=Math.max(0,trafficIndex(d)),lane=trafficLane[n%8]
          // Separate lines at the grid, then steer around oncoming traffic.
          const aimLane=[-4.1,0,4.1][slot]
          const target=Math.abs(lane-aimLane)<2.38?lane+(lane>aimLane?-2.72:2.72):aimLane
          const aim=target-x-lateralSpeed*.16-rack*.6
          keys.KeyD=Number(aim>.18);keys.KeyA=Number(aim<-.18);keys.KeyW=1
          if(!boosted&&clock>4+slot){
           const previous=fuel
           boost()
           if(fuel===previous-32)boosted=true
          }
          const dt=Math.min(1/60,gap);race(dt);gap-=dt
          if(nitro>0)sentBoost.push([clock,fuel])
          if(mode==='play'&&clock>.1)rivals.forEach(({object:o,pose:q},i)=>{
           const r=o.rig?.ride12,m=motion12[i]
           if(q.n&&!seenBoost[i])seenBoost[i]=[rivals[i].id,q.time,q.fuel]
           if(!r||!o.visible||q.stale||q.recovering)return
           m.samples++
           m.pitch=Math.max(m.pitch,Math.abs(r.bodyX))
           m.roll=Math.max(m.roll,Math.abs(r.bodyZ))
           if(![r.bodyX,r.bodyY,r.bodyZ,...r.wheels.map(w=>w.userData.hub.rotation.x)].every(Number.isFinite)
             ||r.wheels.some(w=>w.userData.load12.value<0||w.userData.load12.value>2))m.invalid++
          })
          if(d>=[FINISH/2,FINISH-400][splits.length])splits.push([d,clock,rivals.every(r=>!r.out&&!r.pose.stale)])
         }
         sendRace(session)
        },30)""")
        wait("done&&rivals.every(r=>r.finish||r.out)",250)
        print('Full race',all_eval('[slot,d,done,positionNow(),session.rtt,damage]'))
        assert all(all_eval('d>=FINISH&&done>0'))
        assert sorted(all_eval('positionNow()'))==list(range(1,len(pages)+1))
        assert all(all_eval('boosted&&seenBoost.every(Boolean)')),all_eval('[boosted,seenBoost]')
        # A near miss or a drift can refill the tank before the next packet.
        # Compare with the sender's actual balance at the received timestamp.
        sent=all_eval('sentBoost')
        seen=all_eval('seenBoost')
        for observer,samples in enumerate(seen):
            assert sorted(s[0] for s in samples)==[n for n in range(len(pages)) if n!=observer]
            for sender,at,fuel in samples:
                assert [at,fuel] in sent[sender],(observer,sender,at,fuel)
        print('PASS remote charge balances at matching timestamps',seen)
        motion=all_eval('motion12')
        assert all(m['samples']>1000 and not m['invalid'] and m['pitch']>.002 and m['roll']>.002 for pair in motion for m in pair),motion
        print('PASS all remote chassis with bounded wheel loads and active suspension',motion)
        print('Checkpoints',all_eval('splits'))
        assert all(all_eval('splits.length===2&&splits.every(v=>v[2])'))
        # Compare all copies of the final leaderboard, including times.
        boards=all_eval('[[slot,done],...rivals.map(r=>[r.id,r.finish])].sort((a,b)=>a[0]-b[0])')
        assert all(board==boards[0] for board in boards),boards
        assert all(all_eval("mode==='photo'&&clock===done"))
        assert all(all_eval("camera(clock);photo43.result.rank===positionNow()&&!photo43.result.waiting"))
        print('PASS',len(pages),'x',host.evaluate('FINISH'),'m, nitro, both checkpoints, all finish times agree')
        return boards,motion
    if '--full' in sys.argv:
        drive_full()
    pages.pop().close()
    wait('session.broken&&rivals[1].left',20)
    all_eval('menu();garageView(true)')
    host.evaluate("$('lap1').click()")
    pages[1].evaluate("$('lap2').click()")
    start(2)
    if '--tokyo' in sys.argv:
        world_events()
    assert all(all_eval("laps===1&&FINISH===3200"))
    assert all(all_eval('fleet.every(o=>!o.rig.damage49.local)&&!localState(session).panels49'))
    if '--full' in sys.argv:
        drive_full()
    else:
        step('clock=85+slot;d=3200;approach();dinner()')
        wait('rivals.every(r=>r.finish)')
        assert all_eval('positionNow()')==[1,2]
    assert all(all_eval('rivals.length===1&&!gold.visible'))
    assert not errors,errors
    print('PASS departure, fresh two-player room')

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]/'public'
    addr=('127.0.0.1',0)
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(addr,partial(Quiet,directory=str(root))) as server, socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as sock:
        sock.bind(addr)
        Thread(target=binding,args=(sock,),daemon=True).start()
        Thread(target=server.serve_forever,daemon=True).start()
        with socket.socket() as tmp:
            tmp.bind(addr);port=tmp.getsockname()[1]
        proc=subprocess.Popen(['node','-e',f"require('peer').PeerServer({{host:'127.0.0.1',port:{port},path:'/'}})"])
        try:
            with sync_playwright() as pw:
                b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns'])
                run(b,f'http://127.0.0.1:{server.server_port}/race.html',port,sock.getsockname()[1])
                b.close()
        finally:
            proc.terminate();proc.wait()
            server.shutdown()
