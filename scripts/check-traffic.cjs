// Exercise oncoming road users, including cases where yielding is unsafe.
require('./race-sim.cjs')(()=>{
 const dt=1/60,n=2
 function setupRoad(gap=0){
  start(0,[3,4],8067)
  clock=12;weatherAt=()=>originalWeather(95)
  speed=52;x=trafficLane[n]+gap;d=trafficAt(n)-116
  bot=[d-350,FINISH]
 }
 function advance(count,convoy=false){
  for(let j=0;j<count;j++){
   clock+=dt;d+=speed*dt
   if(convoy)for(let i=0;i<2;i++)bot[i]+=speed*dt
   const previous=trafficX(n)
   advanceTraffic(dt)
   const v=incomingCar(n)
   assert.ok(v&&abs(v.x)<=7.32&&v.speed>=10&&v.speed<=23.8)
   assert.ok(abs(v.x-previous)<=v.driver.lateral*dt+1e-6)
  }
 }
 setupRoad();advance(12)
 assert.equal(trafficX(n),x,'reaction delay')
 advance(83)
 const open=incomingCar(n)
 assert.ok(abs(open.x-x)>2.12&&open.speed<cruising&&open.offset>0)
 assert.ok(abs(trafficAt(n)-d)<9)
 advance(180)
 assert.ok(abs(trafficX(n)-x)<.02&&trafficSpeed(n)>=cruising)
 setupRoad(3);advance(108)
 assert.equal(trafficX(n),trafficLane[n]);assert.equal(trafficSpeed(n),cruising)
 // Only one side free, then both shoulders occupied. A clear lane must
 // not become an obstacle because a different car is in trouble.
 for(const count of [1,2]){
  setupRoad()
  for(let i=0;i<count;i++){
   bot[i]=d;drivers[i].x=x+(i?2.3:-2.3);drivers[i].velocity=speed
  }
  advance(90,true)
  assert.ok(trafficSpeed(n)<cruising)
  if(count===2)assert.equal(trafficX(n),x)
  else assert.ok(trafficX(n)>x+1.95)
 }
 console.log('PASS yielding, reaction, recovery, safe pass, clear and blocked shoulders')
 // Isolate the same contacts as before, now through the full solver.
 function resolve(){contact492.begin();contact492.solve(0,0);encounter(0)}
 // The same vehicle is seen by the bots before it reaches the player.
 setupRoad();bot[0]=d+116;drivers[0].x=x;drivers[0].velocity=50
 advanceTraffic(dt);assert.ok(movingTraffic(n,trafficAt(n)));resolve()
 assert.equal(movingTraffic(n,trafficAt(n)),false)
 const hit=incomingCar(n)
 assert.ok(hit.crashAt===clock&&botHit[0]>.1&&drivers[0].velocity<26)
 const dent=botHit[0]
 resolve()
 assert.equal(botHit[0],dent)
 bot[0]=FINISH;d=trafficAt(n);resolve()
 assert.equal(damage,0,'no hidden second impact')
 assert.equal(traffic[n%3].crashAt,clock)
 // Conversely, a real collision must not be waived on a late lane change.
 setupRoad();d=trafficAt(n);advanceTraffic(dt);resolve()
 const first=damage
 assert.ok(first>.18&&speed<7&&lastCollision===n)
 resolve();assert.equal(damage,first)
 bot[0]=d;drivers[0].x=x;d-=30;resolve();assert.equal(botHit[0],0)
 setupRoad();d=trafficAt(n);flight=.5;advanceTraffic(dt);resolve()
 assert.equal(damage,0);assert.equal(lastCollision,-1)
 assert.equal(inTraffic(45),false);assert.equal(inTraffic(FINISH-215),false)
 resetTraffic();assert.equal(approaching.size,0);assert.equal(lastCollision,-1)
 console.log('PASS shared impact, single charge, late merge, vertical clearance and reset')
 // No camera, frame-rate or client input may change the online schedule.
 for(const fps of [30,60,120]){
  setupRoad();advance(80)
  assert.notEqual(trafficX(n),trafficLane[n])
  net=true
  for(let j=0;j<fps*5;j++){
   clock=10+j/fps
   advanceTraffic(1/fps)
   const s=310+158*n-21*clock
   assert.equal(trafficAt(n),s);assert.equal(trafficIndex(s),n)
   assert.equal(trafficX(n),trafficLane[n]);assert.equal(trafficSpeed(n),21)
   assert.ok(movingTraffic(n,s))
  }
 }
 console.log('PASS unchanged online positions, lanes and speeds at 30 / 60 / 120 Hz')
})
