"""v49 appearance tests on actual WebGL rigs, deterministic clocks, no live players."""
import json
from fleet_review import webgl, page_for

FLEET = r"""q=>{
 const check=(v,m)=>{if(!v)throw Error(m+' / '+[q,choice,clock,d,damage])}
 if(sfx)$('sound').click()
 const gl=R.getContext()
 function clean(car){
  const r=car.rig.damage49
  return !r.local&&!r.u.count49.value&&!r.rails.some(x=>x.visible)&&r.light.every(v=>v===1)
 }
 function advance(n){
  for(let i=0;i<n;i++){clock+=1/60;Damage49.update()}
  camera(clock)
 }
 // A moving car with a crooked wing and cover already on one fixing.
 // Measure in shell space to distinguish a teleport from road velocity.
 function detach(id){
  begin(0);clock=18;d=184;speed=23;x=.51
  const {rig}=hero,r=rig.damage49,w=rig.wing
  const sign=id===6?1:-1,center=new T.Vector3(0,.217,r.profile[2]-.12)
  const pose=()=>{
   const m=r.u.rear49.value
   return [w.position.clone(),w.quaternion.clone(),center.clone().applyMatrix4(m),
     new T.Quaternion().setFromRotationMatrix(m)]
  }
  const diff=(a,b)=>[a[0].distanceTo(b[0]),a[1].angleTo(b[1]),a[2].distanceTo(b[2]),a[3].angleTo(b[3])]
  const strike=()=>{
   r.contact(.92,-sign*.29,2.08,'nose',false,sign*.49,red)
   wear(hero,.42)
  }
  put(hero,d,x,.035);strike();advance(26)
  const bent=pose(),start=clock
  check(w.visible&&bent[0].distanceTo(r.base)>.02,'first fixing never bent')
  strike();Damage49.update()
  let prev=pose(),wing=0,rear=0,peak=0,turn=0
  const jump=Math.max(...diff(bent,prev))
  check(jump<.00001,'reset at impact '+jump)
  const samples=[]
  for(let n=1;n<=46;n++){
   clock=start+n/120;d=184+speed*n/120
   put(hero,d,x,.035);Damage49.update()
   const now=pose(),delta=diff(prev,now)
   if(w.visible){
    wing++
    peak=Math.max(peak,delta[0]);turn=Math.max(turn,delta[1])
   }
   if(now[2].y>-50){
    rear++
    peak=Math.max(peak,delta[2]);turn=Math.max(turn,delta[3])
   }
   if(n===6||n===10||n===16||n===41)samples.push({t:clock,d,now})
   prev=now
  }
  check(peak<.153&&turn<.15,'position or rotation spike '+[peak,turn])
  check(wing>=18&&rear>=11&&(!q||wing===46&&rear===46),'premature removal')
  check(diff(bent,samples[2].now)[1]>.061,'no hinge motion')
  const clip=diff(samples[0].now,samples[1].now)[1]
  check(id===6?clip<.003:clip>.01,'connector sequence '+clip)
  if(q){
   const b=r.loose[1],f=r.run.flying[2]
   check(b.age>0&&f.age>0&&b.track.count>4&&f.track.count>4,'missing trajectories')
   check(b.age>f.age&&Math.abs(f.age-(id===6?.217:.125))<.021,'wrong part order')
  }
  // Seek across the hinge backwards, including the first unlocked poses.
  for(const key of [3,0,2,0]){
   const sample=samples[key]
   put(hero,sample.d,x,.035)
   r.playback(sample.t,speed)
   const error=Math.max(...diff(pose(),sample.now))
   check(error<(key===3?.06:key===2?.003:.00001),'pose while scrubbing '+[key,error])
  }
  return {jump,peak,turn,wing,rear,clip}
 }
 function serviceOrder(){
  begin(0);clock=26;d=380;x=12.4;angle=0;speed=14
  const r=hero.rig.damage49
  r.contact(.92,.28,-2.08,'nose',false,-.59)
  r.contact(.55,.72,-.18,'wall',true)
  r.contact(.72,.24,2.08,'nose',false,-.44)
  damage=.47;wear(hero,damage)
  d=389;put(hero,d,x,angle);rules.service();advance(30)
  d=410;put(hero,d,x,angle);rules.service()
  const at=clock,initial=Damage49.packet()
  const sample=t=>{
   clock=at+t;rules.service();Damage49.update()
   check(rules.servicing&&damage===.47&&Damage49.packet()===initial,'premature write')
   return [...r.u.dents49.value.slice(0,3).map(v=>v.w),r.light[0],r.u.front49.value.elements[14]]
  }
  const a=sample(0),b=sample(.611),c=sample(1.12),e=sample(1.88)
  check(Math.abs(a[4])>.01&&Math.abs(b[4])<Math.abs(a[4]),'front clamp')
  check(b[0]<a[0]&&b[0]>0&&b[1]===a[1]&&b[2]===a[2]&&!b[3],'front before side')
  check(!c[0]&&c[1]<a[1]&&c[1]>0&&c[2]===a[2]&&c[3]===1,'lamp before rear')
  check(!e[0]&&!e[1]&&!e[2]&&e[3]===1,'late panels')
  clock=at+2;rules.service();Damage49.update()
  check(!rules.servicing&&!damage&&clean(hero)&&!Damage49.packet(),'service commit')
 }

 const results=[]
 for(let id=0;id<7;id++){
  if(mode!=='home')menu()
  garageView(false);choose(id,false)
  builds[id][2]=1
  begin(0);clock=34;speed=37;d=168;bot=[245,303];x=.1;view=0
  race(0);camera(clock)
  const {rig}=hero,r=rig.damage49
  check(r&&r.level===q&&fleet.every(clean)&&traffic.every(clean),'fresh grid')
  check(r.mirrors.every(Boolean)&&r.aero,'attachments')
  let count=0
  const types=[0,0,0,0,0,0]
  rig.shell.traverse(n=>{
   const g=n.geometry,a=g?.attributes?.part49
   if(!a)return
   count++
   const ix=g.index.array
   for(let j=0;j<ix.length;j+=3){
    const tag=a.array[ix[j]]
    check(tag<6&&a.array[ix[j+1]]===tag&&a.array[ix[j+2]]===tag,'split triangle')
    types[tag]++
   }
  })
  check(types.slice(0,5).every(n=>n>0),'empty seam')
  const baseline=JSON.stringify([rig.wing.position,rig.wing.rotation,rig.plate?.position])
  crash(.51,.72,true,'wall',-1.42)
  const l=r.run.ledger,first=l.marks[0].e
  crash(.55,.72,true,'wall',-1.42)
  check(l.marks[0].e>first&&l.marks.length===1,'repeat')
  crash(.97,1,false,'slide',-.35,red)
  crash(.98,1,false,'slide',-.35,red)
  check(r.run.state.windows[0]>.75&&!r.run.state.windows[1]&&!r.run.state.sill[1],'opposite glass')
  check(l.marks[1].paint===red.rig.paint.color.getHex(),'paint transfer')
  crash(1,.28,false,'nose',-2.08,null,-.57)
  crash(1,.28,false,'nose',-2.08,null,-.57)
  crash(1,-.28,false,'nose',2.08,null,.53)
  crash(1,-.28,false,'nose',2.08,null,.53)
  check(l.marks.map(m=>m.k).join()==='0,1,8,13','zone order')
  check(!r.run.state.panel[4]&&!rig.paint.userData.scuff.value,'clean opposite wing')
  check(!rig.dents.some(n=>n.morphTargetInfluences[0]),'global deformation')
  check(r.run.state.roof>0,'transmitted load')
  check(fleet.slice(1).every(clean),'linked rigs')
  speed=24;advance(32)
  const lights=r.light.slice()
  check(lights[0]===0&&lights[1]===1&&lights[2]===1&&lights[3]<.12,'directional optics '+lights)
  check(drivingLights.right.intensity>0&&drivingLights.lamp.intensity===0,'road lamps')
  check(r.loose.every(p=>!!p===!!q),'loose limit')
  check(!!r.run.flying[0]===(q===2)&&!r.run.flying[1]&&!!r.run.flying[2]===!!q,'part levels')
  if(id===3){
   rig.shell.userData.pose(1.71)
   check(rig.shell.getObjectByName('Push').visible&&rig.shell.getObjectByName('DriverWindow').morphTargetInfluences[0]>.9,'open E')
   rig.shell.userData.pose(0)
  }
  for(view=0;view<3;view++){camera(clock);instruments(clock);check(!gl.getError(),'WebGL camera '+view)}
  view=0;advance(142)
  check(!rig.wing.visible&&r.u.front49.value.elements[13]<-50&&
   r.u.left49.value.elements[13]<-50,'missing parts across profiles')
  if(q)check(r.loose.every(b=>b.bounces>0)&&r.run.flying[2].bounces>0,'road bounces')
  const wire=Damage49.packet()
  check(panels49.decode(wire).marks.length===4,'marks packet')
  const before=damage
  const pit=(at)=>{
   d=at+61;x=12.4;angle=0;speed=11;rules.service()
   d=at+82;put(hero,d,x,0);rules.service()
   const t=clock
   check(rules.servicing,'no pit')
   clock=t+1;rules.service();camera(clock)
   check(rules.servicing,'early pit release')
   clock=t+2;rules.service();camera(clock)
   check(!rules.servicing,'pit release')
  }
  pit(328)
  check(before>.5&&damage===before-.5&&l.marks.length===4&&wire!==Damage49.packet(),'partial')
  pit(1912)
  check(!damage&&clean(hero)&&!Damage49.packet()&&rig.wing.visible,'full')
  check(baseline===JSON.stringify([rig.wing.position,rig.wing.rotation,rig.plate?.position]),'attachment drift')
  check(!gl.isContextLost()&&!gl.getError(),'WebGL repair')
  const detachments=detach(id)
  serviceOrder()
  results.push({id,count,types,lights,bytes:wire.length,before,detachments})
 }
 return results
}"""

CHAIN = r"""q=>{
 const check=(v,m)=>{if(!v)throw Error(m+' / '+[q,choice,clock,d,damage])}
 menu();garageView(false);choose(3,false);$('lap2').click()
 // Keep the partner models fixed. Their actual corners determine panel IDs.
 rosters[3].length=0;begin(0);clock=34;speed=46;d=142;x=0;angle=move=0;bot=[145.98,138]
 for(let i=0;i<2;i++){
  const o=fleet[i+1],b=drivers[i]
  b.x=i?.93:-.93;b.velocity=i?57:16;b.yaw=0;b.flight=0
  put(o,bot[i],b.x,0)
 }
 put(hero,d,x,0)
 contact492.begin();contact492.solve(0,0)
 check(contact492.events.filter(e=>e.type==='car'&&e.first===0).length===2,'two impacts')
 clock+=.62;camera(clock)
 const zones=()=>fleet.map(o=>o.rig.damage49.run.ledger.marks.map(m=>m.k))
 const before=zones()
 check(JSON.stringify(before)==='[[8,13],[13],[8]]','three car collision '+JSON.stringify(before))
 const hit=botHit.slice(),old=damage
 clock+=.1
 bot=[d+3.98,d-4];contact492.begin();contact492.solve(0,0)
 check(JSON.stringify(zones())===JSON.stringify(before)&&damage===old&&String(hit)===String(botHit),'duplicate debit')
 const b=drivers[0]
 b.stopAt=328;bot[0]=412;b.x=12.4;b.release=clock+.1
 clock+=.11;serviceDriver(0,b,1/60)
 check(!red.rig.damage49.local&&gold.rig.damage49.local&&hero.rig.damage49.local,'independent pit')
 for(const car of fleet)car.rig.damage49.playback(34.15,30)
 check(fleet.map(o=>o.rig.damage49.u.count49.value).join()==='2,1,1','rival replay')
 Damage49.update()
 check(red.rig.damage49.u.count49.value===0,'replay changed race')
 // Strike both headlamps and the centre of the same approaching car.
 // The former 1.14 m sample now hits just inside the right lamp.
 const vehicle=traffic[34%3],victim=vehicle.rig.damage49
 for(const [lane,zone,left,right] of [[2.3,8,0,1],[1.56,9,1,1],[1.14,9,1,null],[.8,10,1,0]]){
  begin(0);clock=33.5;d=4961.5;x=lane;speed=51;angle=move=0;bot=[d+21,d+38]
  keys={KeyW:1}
  for(let i=0;i<20&&lastCollision<0;i++)race(1/60)
  check(Math.abs(d-4970)<1.5,'district collision')
  const event=contact492.events.find(e=>e.first===0&&e.type==='traffic')
  clock+=.6;camera(clock)
  const mark=victim.run.ledger.marks[0]
  check(lastCollision===34&&vehicle.num===34&&victim.local&&mark?.k===zone,'traffic contact '+lane)
  check(Math.hypot(mark.touchX-event.other.x,mark.touchZ-event.other.z)<1e-6,'traffic point')
  check(victim.light[0]===left&&(right===null?victim.light[1]>0&&victim.light[1]<.3:victim.light[1]===right),
   'traffic lamps '+[lane,...victim.light])
 }
 const at=clock
 d=trafficAt(37)-23;encounter(0);camera(clock)
 check(vehicle.num===37&&!victim.local&&victim.u.count49.value===0&&victim.light.every(l=>l===1),'traffic reuse')
 victim.playback(at-.02,20)
 check(victim.u.count49.value===1,'lost oncoming history')
 Damage49.update()
 check(!victim.u.count49.value,'old oncoming state')
 begin(0);clock=1;d=140;speed=25;bot=[165,165.2];drivers[0].x=-.85;drivers[1].x=.8
 contact492.begin();contact492.solve(0,0)
 check(!hero.rig.damage49.local&&red.rig.damage49.local&&gold.rig.damage49.local,'AI pair')
 const pair=zones()
 check(pair[1][0]>3&&pair[2][0]<4,'AI direction')
 begin(0);clock=1;camera(clock)
 check([...fleet,...traffic].every(o=>!o.rig.damage49.local&&!o.rig.damage49.u.count49.value),'dirty restart')
 return {before,pair,traffic:vehicle.num,gl:R.getContext().getError()}
}"""

WIRE = r"""()=>{
 const check=(v,m)=>{if(!v)throw Error(m)}
 const ledger=damageLedger49(),frame={ledger,strain:[1,1]}
 for(const z of [-1.6,-.49,.62,1.52])for(const side of [-1,1])
  ledger.hit(.93,side,z,'slide',true,0,0x33bbaa,2)
 for(const z of [-2,2])for(const x of [-.65,0,.65])
  ledger.hit(1,-1,z,'nose',false,x,0xc0ffee,3)
 const wire=panels49.encode(frame),dec=panels49.decode(wire)
 check(wire.length===152&&dec.marks.length===14&&dec.bits===3,'max packet')
 const corners={strain:[0,1],ledger:{marks:ledger.marks.map(m=>({...m,
  z:m.k<8?Math.sign(m.z)*2.31:m.z,touchX:m.x,touchZ:Math.sign(m.z)*2.31}))}}
 const wide=panels49.encode(corners),points=corners.points492
 check(wide.length===152&&points.length===76&&panels49.decode(wide),'legacy corner bounds')
 const accurate=panels49.decode(wide,points)
 check(accurate.marks.every((m,i)=>m.touchX===corners.ledger.marks[i].touchX&&
  m.touchZ===corners.ledger.marks[i].touchZ),'precise corner positions')
 for(const p of [null,'','_',points.slice(4),points+'AA',btoa('x'.repeat(56))])
  check(!panels49.decode(wide,p),'bad contact positions')
 check(dec.marks.every((m,i)=>m.k===ledger.marks[i].k&&m.paint===ledger.marks[i].paint&&Math.abs(m.e-ledger.marks[i].e)<.00002),'lossy marks')
 const bytes=atob(wire)
 const bad=[null,'',{},[],42,wire+'AAAA','xxxxxxxxxxxx',wire.slice(1),
   btoa(bytes.slice(0,9)+bytes.slice(1,9)),btoa('Z'+bytes.slice(1)),
   btoa(bytes.slice(0,4)+'\xff\xff'+bytes.slice(6)),btoa(bytes.slice(0,1)+'\x0f'+bytes.slice(2))]
 for(const v of bad)check(!panels49.decode(v),'accepted malformed snapshot')
 const r=red.rig.damage49
 r.receive(wire);const n=r.run.changes.length
 Damage49.update()
 const absent=()=>r.u.front49.value.elements[13]<-50&&r.u.rear49.value.elements[13]<-50
 const bodies=()=>[...r.loose,...r.run.flying].filter(Boolean)
 check(absent()&&!bodies().length,'initial snapshot replayed an old impact')
 for(let j=0;j<70;j++)r.receive(wire)
 check(r.run.changes.length===n,'duplicate snapshot')
 r.receive(undefined)
 check(!r.local&&r.light.every(v=>v===1),'legacy peer')
 clock+=.1
 r.receive(wire,true);Damage49.update()
 const launched=bodies().length
 check(r.level?launched>=2:!launched&&absent(),'live snapshot did not respect quality')
 const first=bodies().slice()
 clock+=.05;r.receive(wire,true);Damage49.update()
 check(launched===bodies().length&&bodies().every((b,i)=>b===first[i]),'duplicate flight')
 clock+=4;r.receive(undefined);r.receive(wire,false);Damage49.update()
 check(absent()&&!bodies().length&&r.run.ledger.marks.length===14,'recovery spawned free parts')
 r.receive(undefined)
 check(!r.local&&!bodies().length,'recovery state survived a reset')
 return {bytes:wire.length,invalid:bad.length,launched,recovered:true}
}"""

def run(browser, url, levels=(2, 1, 0)):
    for q in levels:
        with page_for(browser, url, q, 3) as p:
            p.wait_for_function(
                'q=>collection.level===q&&!collection.cabinPending&&!collection.trimPending',
                arg=q, polling=100)
            print('PASS bodies', q, json.dumps(p.evaluate(FLEET, q)), flush=True)
            print('PASS rivals', q, p.evaluate(CHAIN, q), flush=True)
            print('PASS wire', q, p.evaluate(WIRE), flush=True)

if __name__ == '__main__':
    with webgl() as (browser, url):
        run(browser, url)
