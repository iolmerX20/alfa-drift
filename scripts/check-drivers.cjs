// node scripts/check-drivers.cjs — exercise actual decisions and hit windows.
const simulate=require('./race-sim.cjs')
simulate(()=>{
 const dt=1/60,step=(frames)=>{for(let n=0;n<frames;n++){clock+=dt;actBots(dt)}}
 const charges=[4,4,4,3,3,4,4]
 assert.equal(duelSlots.length,specs.length)
 assert.equal(drivingStyles.length,specs.length)
 for(const [id,capacity] of charges.entries()){
  assert.equal(fuelLimit(id)/32,capacity)
  const order=[nextOpponents(id),nextOpponents(id),nextOpponents(id)]
  assert.deepEqual(order[0],duelSlots[id])
  assert.deepEqual([id,...order.flat()].sort(),[0,1,2,3,4,5,6])
  assert.deepEqual(nextOpponents(id),duelSlots[id])
 }
 assert.ok(airGap(.4,0));assert.ok(!airGap(.5,.4))
 start(4,[3,1])
 bot=[40,75];d=42;x=0;speed=30;clock=6;drivers[0].velocity=31
 assert.equal(botAim(0),0)
 step(1)
 assert.equal(drivers[0].attack,-50,'observe before firing')
 step(65)
 assert.equal(drivers[0].target,0);assert.equal(rivalAt,drivers[0].attack)
 assert.match(incomingStatus(),/ПРЫГАЙ/)
 clock=rivalAt+1.36;dodge()
 assert.ok(slowedUntil>clock);assert.match(incomingStatus(),/ЗАМЕДЛЕНИЕ/)
 flight=.4;dodge()
 assert.equal(slowedUntil,-1);assert.equal(evadedAt,rivalAt)
 d=180;assert.equal(botAim(0),2)
 bot[1]=FINISH;assert.equal(botAim(0),-1)
 // The player still gets exactly one 50% drift roll. Failure charges once.
 const random=Math.random
 let calls=0
 keys.Space=sliding=true;flight=0;choice=2;damage=0
 for(const result of [.49,.5]){
  Math.random=()=>{calls++;return result}
  rivalAt=clock;slowedUntil=clock+3.93;clock+=1.31
  for(let j=0;j<120;j++){dodge();clock+=.016}
  assert.equal(evadedAt===rivalAt,result<.5)
  assert.equal(damage,result<.5?0:.04)
 }
 assert.equal(calls,2);Math.random=random
 console.log('PASS all reserves, grid rotation, Priora windup, nearest target, player drift/flight and single 4% hit')

 function duel(seed=1){
  start(3,[4,0],seed)
  clock=12;speed=47;d=590;x=-.9;bot=[580,260];drivers[0].velocity=48
  return drivers[0]
 }
 function trials(wet){
  let dodged=0,late=0,stayed=0
  const reactions=new Set()
  for(let k=1;k<=120;k++){
   const b=duel((k*17398313)>>>0)
   weatherAt=()=>originalWeather(wet?34:95)
   activate();assert.equal(tagged,1)
   step(205)
   assert.ok(b.jumps<=1)
   if(b.jumps)reactions.add(Math.round((b.nextJump-jumpRecovery-burstAt)*60))
   if(missedAt===burstAt){dodged++;assert.equal(tagged,0);assert.equal(botHit[0],0)}
   else{
    assert.equal(tagged,1);assert.equal(botHit[0],.04);assert.equal(b.hits,1)
    if(b.jumps)late++;else stayed++
   }
  }
  assert.ok(dodged&&late&&reactions.size>15&&Math.min(...reactions)>12)
  return {dodged,late,stayed,distinct:reactions.size}
 }
 const clear=trials(false),spray=trials(true)
 assert.ok(clear.dodged>spray.dodged)
 console.log('PASS 120 available jumps per condition', {clear,spray})
 let b=duel()
 b.nextJump=clock+4;activate();step(222)
 assert.equal(b.jumps,0);assert.equal(botHit[0],.04)
 // Same lane, same pace, no safe space at the landing point.
 b=duel();x=b.x;d=bot[0]+4.8;speed=b.velocity;activate();step(197)
 assert.equal(b.jumps,0);assert.equal(botHit[0],.04)
 b=duel();bot[0]=FINISH-212;d=FINISH-204;activate();step(207)
 assert.equal(b.jumps,0,'finish exclusion')
 b=duel();bot[1]=FINISH;d=900;clock=100
 trafficIndex=()=>-1
 step(60*20);assert.equal(b.jumps,0,'clear road')
 // Use perceived traffic to isolate the decision from the motion solver.
 b.traffic={t:.64,path:b.x+2.3};considerFlight(0,b)
 assert.equal(b.jumps,0,'adjacent lane')
 b.traffic.path=b.x;considerFlight(0,b);assert.equal(b.jumps,1)
 assert.equal(b.jumpReason,'traffic')
 b.traffic=null;step(60*20);assert.equal(b.jumps,1,'no blind repeats')
 b.awareness=[{gap:15,closing:4,lane:b.x,vx:0,car:2,air:0}]
 considerFlight(0,b);assert.equal(b.jumps,1,'would only pass after landing')
 b.awareness[0].closing=20;considerFlight(0,b)
 assert.equal(b.jumps,2);assert.equal(b.jumpReason,'pass')
 const old=b
 b=duel()
 assert.equal(b.jumps,0);assert.notEqual(old,b)
 // A premature flight is possible before a burst: approach with a Priora,
 // wait for the observed response, then attack during the cooldown.
 let early=false
 for(let k=1;k<=100&&!early;k++){
  b=duel(k*341463);b.velocity=speed+4
  step(1)
  if(b.jumpReason!=='anticipate')continue
  step(37);activate();step(170)
  assert.equal(botHit[0],pushDamage);assert.equal(b.jumps,1)
  early=true
 }
 assert.ok(early)
 console.log('PASS anticipated jump, cooldown, occupied landing, last 215 m, traffic and pass clearance')
})
