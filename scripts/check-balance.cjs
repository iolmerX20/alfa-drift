// B1 controlled road tests. No scripted finish results or rendering hooks.
// OUT=report.json node scripts/check-balance.cjs
const sim=require('./race-sim.cjs'),fs=require('node:fs')
const result=sim(()=>{
 const dt=1/60,fix=n=>+n.toFixed(4)
 const sky=t=>{weatherAt=()=>originalWeather(t)}
 const closed=(id,s=0,v=0,l=1)=>{
  start(id,duelSlots[id],852346,l)
  clock=1;speed=v;d=s;bot=[FINISH,FINISH]
  sky(95);keys.KeyW=true
 }
 trafficIndex=()=>-4;advanceTraffic=()=>{}
 const data={boost:[],bends:[],stops:[],botStops:[],range:[],landing:[],wall:[]}
 for(let id=0;id<7;id++){
  for(const wet of [false,true])for(const rolling of [false,true]){
   const distances=[]
   for(const pulse of [false,true]){
    closed(id,670,rolling?52:0);sky(wet?34:95)
    if(pulse){
     boost();boost()
     assert.equal(fuel,fuelLimit(id)-32)
     assert.equal(nitro,boostDuration)
    }
    for(let frame=0;frame<99;frame++)race(dt)
    distances.push(d-670)
   }
   const gain=distances[1]-distances[0]
   assert.ok(gain>0)
   data.boost.push({id,wet,rolling,gain:fix(gain)})
   if(rolling)assert.ok(gain>data.boost.at(-2).gain)
  }
  for(const s of [192,1665])for(const type of ['arc','early','timed','late','long']){
   closed(id,s,52)
   const entry={arc:0,early:0,timed:16,late:35,long:16}[type]
   let exit=null,peak=0
   for(let n=0;n<300&&d<s+178;n++){
    keys.KeyD=n>=16&&n<39;keys.KeyA=n>=39&&n<62
    keys.Space=type!=='arc'&&n>=entry&&n<entry+(type==='long'?94:23)
    race(dt);peak=max(peak,abs(slip))
    if(n===79)exit=speed
   }
   assert.ok(d>=s+178&&!damage)
   data.bends.push({id,s,type,seconds:fix(clock-1),exit:fix(exit),slip:fix(peak),points:Math.floor(points),fuel:fix(fuel)})
  }
  for(const wall of ['clean','touch','hit','grind']){
   closed(id,827,51)
   if(wall!=='clean'){x=7.934;lateralSpeed=wall==='touch'?1.2:8}
   for(let n=0;n<162;n++){
    keys.KeyD=wall==='grind'
    race(dt)
   }
   data.wall.push({id,wall,metres:fix(d-827),wear:fix(damage)})
  }
  const [clean,touch,hit,grind]=data.wall.slice(-4)
  assert.ok(clean.metres>touch.metres&&touch.metres>hit.metres&&hit.metres>grind.metres)
  assert.ok(!clean.wear&&touch.wear<hit.wear&&hit.wear<grind.wear)
 }
 for(const range of [6,52,104.99,105.1]){
  start(3,[2,6]);bot=[range,180];drivers[0].x=0
  clock=3;activate()
  assert.equal(tagged,Number(range<=105))
  if(tagged){
   assert.equal(burstRange,range)
   const at=burstAt
   bot=[12,1];clock+=1.31;assert.ok(botSlowed(0)&&!botSlowed(1))
   actBots(dt);clock=at+2.66;actBots(dt);actBots(dt)
   assert.deepEqual(botHit,[.04,0]);assert.equal(burstRange,range)
   const duration=pushDuration(range)
   clock=at+duration+.01;assert.ok(!botSlowed(0))
   clock=at+pushRecovery-.01;activate();assert.equal(burstAt,at)
   clock+=.02;activate();assert.equal(burstAt,clock)
   data.range.push({range,power:fix(pushPower(range)),slow:fix(duration-1.3)})
  }
 }
 assert.ok(data.range[0].power<data.range[1].power&&data.range[1].power<data.range[2].power)
 assert.ok(data.range[0].slow>data.range[1].slow&&data.range[1].slow>data.range[2].slow)
 // Isolate the recipient of a single committed burst. With the shooter out
 // of the driving lane, the delta at the next marker comes from the hit or
 // the leap, never traffic. Measure speed just before the next legal burst.
 data.responses=[]
 for(const wet of [false,true])for(const range of [6,52,104.99]){
  for(const response of ['clean','hit','jump']){
   start(4,[3,2],852346,1)
   clock=2;speed=53;d=700;fuel=56;keys.KeyW=true;sky(wet?34:95)
   bot=[d-range,FINISH];drivers[0].x=0
   if(response!=='clean'){
    drivers[0].windup=clock
    considerPush(0,drivers[0])
    assert.equal(rivalAt,clock)
    assert.ok(abs(drivers[0].range-range)<1e-6)
   }
   bot[0]=FINISH
   const startAt=clock
   let recovered=0
   for(let frame=0;frame<900&&d<1210;frame++){
    if(response==='jump'&&frame===56)launch()
    race(dt)
    if(frame===Math.floor(pushRecovery/dt)-2)recovered=speed
   }
   assert.ok(d>=1210&&recovered>0)
   assert.equal(damage,response==='hit'?.04:0)
   assert.equal(fuel,response==='jump'?66:56)
   data.responses.push({range,wet,response,seconds:fix(clock-startAt),speed:fix(recovered),wear:damage})
  }
  const [clean,hit,jump]=data.responses.slice(-3)
  assert.ok(hit.seconds>clean.seconds&&hit.speed>.96*clean.speed)
  // The barrel roll costs coasting time. It wins back time up close. At
  // maximum range its value is the clean body and the ten energy units.
  assert.ok(jump.seconds>clean.seconds)
  if(range===6)assert.ok(jump.seconds<hit.seconds)
  if(range===104.99)assert.ok(hit.seconds<jump.seconds)
 }
 // Two pursuers. A bot can wait for an opening, never shoot past the
 // closest car. In the last 440 m it can still fight for second place.
 start(2,[3,1])
 const shooter=drivers[0]
 shooter.awareness=[{id:1,gap:10,closing:-1,car:1},{id:-1,gap:55,closing:-1,car:2}]
 clock=13;d=655;bot=[600,610];considerPush(0,shooter)
 assert.equal(shooter.windup,null)
 clock++;d=FINISH-375;bot=[FINISH-430,FINISH-420];considerPush(0,shooter)
 assert.ok(shooter.windup>clock)
 clock=shooter.windup;considerPush(0,shooter)
 assert.equal(shooter.target,2)
 assert.equal(shooter.attack,clock)
 assert.equal(slowedUntil,-1)
 assert.equal(burstFor(1).target,2)
 bot[1]=FINISH
 assert.equal(burstFor(1).target,-1)
 assert.equal(shooter.target,2)
 for(const condition of ['straight','yaw','contact']){
  closed(4,520,47)
  launch()
  assert.equal(cooldown,jumpRecovery)
  while(flight){keys.KeyD=condition==='yaw';race(dt)}
  if(condition==='contact')crash(.5,-1,false,'nose',-2,red)
  data.landing.push({condition,speed:fix(speed),wear:fix(damage)})
  launch();assert.equal(flight,0)
  while(cooldown)race(dt)
  launch();assert.ok(flight)
 }
 assert.ok(data.landing[0].speed>data.landing[1].speed&&data.landing[0].speed>data.landing[2].speed)
 // Real pedal and steering input through all four entrances. Use boosts on
 // the remaining straight portions in both branches, including any refill.
 function pitTrial(id,at,laps,wear0,initial,enter){
  closed(id,at-110,43,laps);damage=wear0;fuel=initial
  const advice=pitAdvantage(at,setup,id,damage,fuel)
  let entryFuel=null,since=null,stop=0,after=null,boostAt=at+260
  for(let tick=0;tick<60*240&&d<FINISH;tick++){
   const pos=d-at
   const line=enter&&pos<114?(pos<0?5.6:12.1):0
   const error=line-x-lateralSpeed*.18-rack*.72
   keys.KeyD=error>.19;keys.KeyA=error<-.19
   if(d>=boostAt&&fuel>=32){boost();boostAt=d+330}
   race(dt)
   if(rules.servicing){
    if(since===null){since=clock;entryFuel=fuel}
    assert.equal(speed,0);assert.equal(damage,wear0)
   }else if(since!==null&&!after){
    stop=clock-since;after={damage,fuel}
   }
  }
  assert.ok(d>=FINISH)
  assert.equal(rules.used.has(at),enter)
  if(enter){
   assert.ok(abs(stop-pitSeconds)<dt)
   assert.equal(after.damage,max(0,wear0-.5))
   assert.equal(after.fuel,min(fuelLimit(id),entryFuel+fuelLimit(id)/2))
  }
  assert.equal(damage,enter?max(0,wear0-.5):wear0)
  return {seconds:fix(clock-1),advice:fix(advice),stop:fix(stop),after}
 }
 for(const id of [0,1,2,3,4,5,6])for(const laps of [1,2])for(const at of pitStarts){
  if(at>=3200*laps)continue
  for(const wear of [0,.14,.47,1])for(const units of [0,64]){
   const skip=pitTrial(id,at,laps,wear,units,false)
   const box=pitTrial(id,at,laps,wear,units,true)
   const saved=fix(skip.seconds-box.seconds)
   if(!wear)assert.ok(saved<0)
   if(wear===1)assert.ok(saved>0)
   data.stops.push({id,laps,at,wear,units,skip,box,saved})
  }
 }
 // Separate bot choices from the driver test above. Start in both outside
 // lanes. The rival must pass the divider on the correct side and rejoin.
 for(let id=0;id<7;id++)for(const at of pitStarts)for(const wear of [0,.67]){
  for(const side of [0,1]){
   const pair=[id,(id+1)%7];if(side)pair.reverse()
   start((id+2)%7,pair,5217,2);clock=4;sky(95)
   bot[side]=at-220;bot[1-side]=FINISH
   const b=drivers[side];b.velocity=43;b.fuel=0;botHit[side]=wear
   let stopped=0,lane=0
   for(let n=0;n<1800&&bot[side]<at+248;n++){
    const previous=b.x
    race(dt)
    assert.ok(abs(b.x-previous)<.28)
    if(b.release){stopped++;assert.equal(b.velocity,0)}
    if(pitMedian(bot[side]))assert.ok(wear?b.x>=10.9:b.x<=7.95)
    lane=max(lane,b.x)
   }
   assert.ok(bot[side]>=at+248&&b.x<7.46)
   assert.equal(b.stops,Number(!!wear))
   if(wear)assert.ok(abs(stopped*dt-pitSeconds)<dt)
   assert.equal(botHit[side],max(0,wear-.5))
   data.botStops.push({id,at,side,wear,stopped,lane:fix(lane)})
  }
 }
 return data
})
console.log('PASS',Object.fromEntries(Object.entries(result).map(([k,v])=>[k,v.length])))
if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(result))
