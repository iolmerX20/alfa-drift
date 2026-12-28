// node scripts/check-racecraft.cjs. No WebGL, fixed input and race seeds.
const simulate=require('./race-sim.cjs')
simulate(()=>{
 const dt=1/60
 // Isolate the bend and the three drivers from oncoming traffic.
 trafficIndex=()=>-4
 function atBend(seed=991){
  start(3,[0,1],seed)
  clock=12;weatherAt=()=>originalWeather(95)
  d=260;x=0;speed=44;bot=[250,0]
  const b=drivers[0]
  b.velocity=48;b.x=b.goal=b.fuel=0
  return b
 }
 let b=atBend()
 planDriver(0,b)
 const first=b.command
 for(let k=0;k<2;k++){
  activate()
  for(let n=0;n<Math.ceil((pushRecovery+.4)/dt);n++){clock+=dt;actBots(dt)}
  assert.equal(b.hits,k+1)
  planDriver(0,b)
 }
 assert.ok(b.command<first-4&&b.action==='watch')
 for(let j=0;j<2;j++){
  x=-3.3
  for(d of [235,249,256])rememberPasses(0,b)
  assert.equal(b.inside,j+1)
  assert.ok(b.retake>clock)
 }
 clock+=6;d=236;speed=49.8;x=0;b.pass=null;b.defendUntil=0
 planDriver(0,b)
 assert.ok(b.action==='defend'&&b.goal< -3,'protect the inside before overlap')
 b=atBend()
 assert.equal(b.inside+b.hits+b.pressure+b.retake+b.caution,0)
 planDriver(0,b);assert.equal(first,b.command)
 for(let j=0;j<360;j++){clock+=dt;d=240;actBots(dt)}
 assert.equal(b.pressure,1)
 d=10
 for(let j=0;j<240;j++){clock+=dt;actBots(dt)}
 assert.equal(b.pressure,0)
 console.log('PASS two hits, two inside passes, cover, pressure, rematch reset')
 b=atBend()
 const open={id:-1,gap:17,lane:0,closing:6,vx:0},road=roadLine(b,250)
 b.awareness=[open]
 assert.equal(chooseSide(b,open,road,.5).length,2)
 b.traffic={t:.79,lane:3.1,path:3.1}
 assert.equal(chooseSide(b,open,road,.5)[0].side,-1)
 b.awareness.push({id:1,gap:7,lane:-3.1,closing:4,vx:0})
 assert.equal(chooseSide(b,open,road,.5).length,0)
 b.pass={id:-1,side:1,show:0,until:clock+3}
 passingLine(b,road,.5,open,null)
 assert.equal(b.action,'abort');assert.equal(b.pass,null)
 b.traffic=null;b.awareness.pop();clock+=1
 const fake=b.feint
 let switched=false
 for(let n=0;n<80&&!switched;n++){
  b.action='line';b.pass=null;clock+=10
  const offer=passingLine(b,road,.5,open,null)
  if(b.action!=='feint')continue
  clock+=.57
  const commit=passingLine(b,road,.5,open,null)
  switched=b.action==='pass'&&offer*commit<0
 }
 assert.ok(fake>0&&switched)
 // The same warning can start a windup and still miss a departing car.
 start(4,[3,1]);clock=12;bot=[420,30];d=447;speed=59
 b=drivers[0];b.velocity=46
 for(let j=0;j<60&&!b.windup;j++){clock+=dt;actBots(dt)}
 assert.ok(b.windup)
 d=540
 for(let j=0;j<80;j++){clock+=dt;actBots(dt)}
 assert.ok(b.attack>12&&b.target===-1&&slowedUntil<0)
 console.log('PASS both sides, blocked pass, abort, feint, mistimed Priora attack')
 b=atBend()
 const visibility=[]
 for(const [t,dx] of [[95,0],[34,6],[34,0]]){
  x=dx;weatherAt=()=>originalWeather(t);senseRoad(0,b)
  visibility.push(b.looking)
 }
 assert.ok(visibility[0]===0&&visibility[1]>0&&visibility[2]>visibility[1])
 d=345;senseRoad(0,b);assert.equal(b.awareness.length,0)
 weatherAt=()=>originalWeather(95)
 senseRoad(0,b);assert.equal(b.awareness.length,1)
 clock+=1;d=247;x=3
 let seen=0
 for(let k=0;k<50;k++){
  clock+=.7;senseRoad(0,b)
  seen+=b.awareness.length
 }
 assert.ok(seen>0&&seen<50)
 b=atBend();d=0;bot[1]=30
 planDriver(0,b)
 const safe=b.riskNow
 assert.equal(b.protect,false)
 rememberPasses(0,b);planDriver(0,b);assert.ok(b.protect&&b.riskNow<safe)
 const early=b.riskNow
 bot[0]+=LAP
 planDriver(0,b);assert.ok(b.riskNow>early)
 console.log('PASS sight distance, spray, blind spot, lead and final-lap risk')
 // An ongoing Push takes priority over covering a rapidly closing car.
 b=atBend()
 b.defendUntil=clock+2;b.cover=4.3;b.x=b.goal=-3.2
 b.pass={id:-1,side:1,until:clock+2,show:0}
 d=236;speed=55;x=0;activate();clock+=1.5;planDriver(0,b)
 assert.ok(botSlowed(0)&&b.action==='steady'&&b.goal< -2.8)
 assert.equal(b.defendUntil,0);assert.equal(b.pass,null)
 // The steering actuator anticipates lateral stopping distance. It may
 // countersteer but cannot change the position instantaneously.
 b=atBend();b.x=2.41;b.goal=0;b.vx=-3;d=bot[0]-6;speed=54
 b.awareness=[{id:-1,at:clock,gap:-6,closing:-6,lane:0,vx:0}]
 const before=b.x
 for(let k=0;k<17;k++){clock+=dt;driveRivals(dt)}
 assert.ok(b.x<before&&b.x>1.94&&b.vx>0&&contacts[0]===0)
 console.log('PASS predictable line under Push and bounded countersteer')
})
simulate(()=>{
 const dt=1/60,index=trafficIndex
 function trial(hit){
  trafficIndex=index
  start(1,[0,2],3249152)
  weatherAt=()=>originalWeather(95)
  clock=10;d=100;bot=[trafficAt(2),trafficAt(2)+.16]
  const b=drivers[0],o=drivers[1]
  b.velocity=54;o.velocity=43;b.x=trafficX(2);o.x=b.x+1.88
  b.nextBoost=o.nextBoost=Infinity
  const at=bot[0]
  advanceTraffic(dt)
  if(hit==='pair'){
   approaching.clear() // Isolate both drivers from the oncoming lane.
   contact492.begin();contact492.solve(0,0)
   assert.ok(b.velocity<54&&o.velocity<43)
   assert.ok(botHit.every(v=>v>0)&&b.contacts===1&&o.contacts===1)
   const dents=[...botHit]
   o.x=b.x+1.8;contact492.begin();contact492.solve(0,0)
   assert.deepEqual(botHit,dents)
  }
  if(hit==='traffic'){
   bot[1]=FINISH
   contact492.begin();contact492.solve(0,0)
  }
  if(hit)assert.ok(b.caution>clock&&botHit[0]>0)
  // For all three branches run the same empty 240 m after the contact.
  trafficIndex=()=>-4
  bot[1]=FINISH;const low=b.velocity
  let recovered=0
  for(let j=0;j<700&&bot[0]<at+240;j++){
   clock+=dt;actBots(dt);driveRivals(dt)
   if(!recovered&&b.velocity>=.9*54)recovered=clock-10
  }
  assert.ok(bot[0]>=at+240&&recovered&&clock>b.caution)
  return {low:+low.toFixed(2),recovered:+recovered.toFixed(3),seconds:+(clock-10).toFixed(3)}
 }
 const clean=trial(null),touch=trial('pair'),trafficHit=trial('traffic')
 assert.ok(clean.seconds<touch.seconds&&touch.seconds<trafficHit.seconds)
 console.log('PASS 240 m after contact', {clean,touch,trafficHit})
})
simulate(()=>{
 // Leave the player behind and observe the two leaders from the start.
 // Count passes over a full car length, not just crossing the same metre.
 const campaigns=()=>{
  const stats={races:0,attacks:0,dodged:0,passes:0,feints:0,contacts:0,oncoming:0,lifts:0,sliding:specs.map(()=>0)}
  for(let id=0;id<specs.length;id++)for(let k=1;k<=9;k++){
   const pair=k%3===0?[3,4]:[id,(id+k%6+1)%7]
   const player=specs.findIndex((v,n)=>!pair.includes(n))
   start(player,pair,((k*99813401)^(id*746291))>>>0,k%2+1)
   const spent=[-50,-50]
   let lead=0,until=0
   for(let frame=0;frame<60*220;frame++){
    const a=drivers.map(b=>[b.attack,b.dodged,b.action,b.fuel,b.raised,b.boostUntil,b.earned])
    const old=botTraffic.slice()
    race(1/60)
    for(let j=0;j<2;j++){
     const b=drivers[j],r=a[j]
     assert.ok(b.aggression>=0&&b.aggression<=1&&abs(b.x)<=7.45&&b.velocity>=0)
     assert.ok(b.fuel>=0&&b.fuel<=fuelLimit(b.car)&&botHit[j]<=1)
     assert.ok(b.velocity<=b.kit.limit+boostHeadroom+.001)
     if(b.fuel<r[3]){
      assert.ok(abs(r[3]-b.fuel+b.earned-r[6]-32)<1e-6)
      assert.ok(clock>=r[5]&&clock-spent[j]>=7,'one charge per activation')
      spent[j]=clock
     }
     if(b.action==='feint'&&r[2]!=='feint')stats.feints++
     if(b.attack>r[0]&&b.target>0)stats.attacks++
     if(b.dodged&&!r[1])stats.dodged++
     if(abs(b.drift)>.105)stats.sliding[b.car]++
     if(b.raised&&!r[4])stats.lifts++
     if(botTraffic[j]!==old[j])stats.oncoming++
    }
    if(min(...bot)>60&&max(...bot)<FINISH&&abs(bot[0]-bot[1])>5){
     const next=Math.sign(bot[0]-bot[1])
     if(lead&&next!==lead)stats.passes++
     lead=next
    }
    assert.ok(approaching.size<64)
    if(min(...bot)>=FINISH){until=clock;break}
   }
   assert.ok(until&&d===0&&damage===0,'both drivers finish independently')
   stats.races++
   stats.contacts+=drivers[0].contacts
  }
  return stats
 }
 const result=campaigns()
 assert.ok(result.attacks>result.dodged&&result.dodged>0&&result.passes>0&&result.feints>0)
 assert.ok(result.lifts>0&&result.sliding[5]>result.sliding[2])
 assert.ok(result.contacts+result.oncoming<result.races*.6)
 console.log('PASS unattended one/two lap duels, charges, limits, styles and recovery',result)
})
