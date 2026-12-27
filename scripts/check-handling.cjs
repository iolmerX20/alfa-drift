// node scripts/check-handling.cjs — same scripts as production, with controlled
// positions and pedals. Independent of WebGL quality and frame scheduling.
const assert=require('node:assert/strict')
const sim=require('./race-sim.cjs'),ground=require('./proving-ground.cjs')
const dry=ground().results
for(const field of ['brakeDry','brakeWet','stepX','rack90','center']){
 assert.equal(new Set(dry.map(c=>c[field])).size,7,field)
}
for(const c of dry){
 assert.ok(c.brakeDry>9&&c.brakeWet>c.brakeDry*1.1,c.name)
 assert.ok(c.link.changes===2&&c.link.entry<.4&&c.link.peakSlip>22&&c.link.slidingTime>1.35,c.name)
 assert.ok(c.slalom.right<7.9&&c.slalom.left> -7.9&&c.moose.right>2&&Math.abs(c.moose.end)<1,c.name)
 assert.ok(Math.abs(c.circle.end)<.01&&c.circle.roll>1,c.name)
}
assert.ok(dry[0].brakeDry<dry[3].brakeDry&&dry[3].brakeDry<dry[5].brakeDry)
assert.ok(dry[6].rack90<dry[2].rack90&&dry[4].coast<dry[3].coast-8)
assert.ok(dry[4].zero100<dry[1].zero100&&dry[5].link.peakSlip>dry[0].link.peakSlip)
for(const hz of [30,60,240]){
 const sample=ground(undefined,hz).results
 for(const [i,c] of sample.entries()){
  assert.ok(Math.abs(c.brakeDry-dry[i].brakeDry)<.6)
  assert.ok(Math.abs(c.link.peakSlip-dry[i].link.peakSlip)<4)
  assert.equal(c.link.changes,2)
 }
}
const slick=ground(undefined,120,{tyre:1}).results
const drift=ground(undefined,120,{tyre:2}).results
for(const [i,c] of dry.entries()){
 assert.ok(slick[i].brakeDry<c.brakeDry&&slick[i].brakeWet>c.brakeWet,c.name)
 assert.ok(drift[i].link.peakSlip>=c.link.peakSlip,c.name)
}
console.log('PASS seven cars, dry/wet braking, two linked transitions, tyres, 30/60/120/240 Hz')
sim(()=>{
 const dt=1/120
 function sample(id,n,steer,hand,gas,brake=false,v=36,wet=0){
  start(id);clock=1;weatherAt=()=>({wet,rain:wet})
  for(let j=0;j<n;j++){
   speed=v;clock+=dt;dynamics(dt,steer,hand,gas,brake)
  }
  return {slip,x,loadTransfer,angle,film:chassis48.film,front:chassis48.front,rear:chassis48.rear}
 }
 assert.ok(sample(0,20,0,false,true).loadTransfer>0)
 assert.ok(sample(0,20,0,false,false,true).loadTransfer<0)
 assert.ok(sample(3,65,1,true,true).x<sample(3,65,1,true,false).x)
 assert.ok(sample(1,65,1,true,true).slip>sample(1,65,1,true,false).slip)
 assert.ok(sample(1,65,1,false,true).slip>.15)
 assert.ok(sample(2,65,1,false,true).slip<.1)
 const recovery=steer=>{
  sample(3,86,1,true,true)
  for(let j=0;j<12;j++)dynamics(dt,steer,false,true,false)
  return abs(slip)
 }
 assert.ok(recovery(-1)<recovery(0))
 assert.equal(wetness48(2400,0,{rain:1,wet:1}),0)
 assert.equal(wetness48(3616,11,{rain:1,wet:1}),0)
 assert.equal(wetness48(203,0,{rain:1,wet:1}),1)
 for(let id=0;id<7;id++){
  start(id);const h=setup.handling
  assert.ok(surface48(6,4.025-.78,1,0,h,chassis48)>surface48(6,0,1,0,h,chassis48))
  assert.equal(chassis48.film,0)
  let peak=0
  weatherAt=()=>({rain:1,wet:1})
  for(let j=0;j<240;j++){
   speed=54;clock+=dt;dynamics(dt,0,false,true,false)
   peak=max(peak,chassis48.film)
  }
  assert.ok(peak>.9)
  weatherAt=()=>({rain:0,wet:0})
  for(let j=0;j<36;j++)dynamics(dt,0,false,true,false)
  assert.equal(chassis48.film,0)
 }
 start(4);speed=45
 const reserve=fuel
 for(let j=0;j<120;j++)dynamics(dt,0,false,false,false)
 const energy=chassis48.energy,coasting=speed
 assert.ok(energy>0&&energy<=104&&energy<.5*(45**2-speed**2))
 for(let j=0;j<34;j++)dynamics(dt,0,false,true,false)
 const fast=speed
 assert.ok(chassis48.energy<energy&&fuel===reserve)
 start(4);speed=coasting;assert.equal(chassis48.energy,0)
 for(let j=0;j<34;j++)dynamics(dt,0,false,true,false)
 assert.ok(speed<fast)
 // Actual jump timeout and first-contact penalty, once per landing.
 // Launch with E and hold steer only in the air. No edited landing pose.
 function landing(turn){
  start(4);speed=46;clock=5;d=100;bot=[FINISH,FINISH]
  launch();assert.ok(flight)
  for(let j=0;j<205&&flight;j++){
   keys.KeyD=turn&&flight<.99
   race(dt)
   if(flight)assert.equal(x,0)
  }
  assert.ok(!flight&&!chassis48.air)
  const v=speed,load=chassis48.land
  race(dt);assert.ok(speed>v-1)
  return {v,load}
 }
 const off=landing(true),straight=landing(false)
 assert.ok(off.v<straight.v-2&&off.load>straight.load)
 for(const dir of [-1,1]){
  sample(3,26,dir,true,false,true)
  assert.equal(chassis48.turnDir,dir)
  let maxAngle=0,prev=0
  for(let i=0;i<200;i++){
   dynamics(dt,0,false,true,false)
   const a=chassis48.pivot*dir
   if(a)assert.ok(a>=prev&&a-prev<.09)
   maxAngle=max(maxAngle,a);prev=a
  }
  assert.ok(maxAngle>6.2&&!chassis48.pivot&&speed>0&&abs(x)<7)
 }
 sample(3,60,1,true,true)
 assert.ok(!chassis48.turnDir)
 start(3)
 assert.ok(!chassis48.film&&!chassis48.land&&!chassis48.spin&&!chassis48.turnDir&&!chassis48.held)
 function smack(id,z,peer=1){
  start(id);speed=40
  crash(.55,1,false,'slide',z,{choice:peer})
  return {speed,knock,spin:chassis48.spin,damage}
 }
 const light=smack(3,1.6),heavy=smack(2,1.6)
 assert.ok(heavy.speed>light.speed&&heavy.knock<light.knock&&heavy.damage<light.damage)
 assert.ok(light.spin<0&&smack(3,-1.6).spin>0&&smack(3,0).spin===0)
 for(let a=0;a<7;a++)for(let b=0;b<7;b++){
  const impulse=i=>handling48[i].mass*bodyResponse48(i,i===a?b:a)
  assert.ok(abs(impulse(a)-impulse(b))<1e-9)
 }
 console.log('PASS torque, axle loads, counter-steer, paint, puddles, shelter, landing, handbrake turn and 49 contact pairs')
 // Sweep slider extremes with every compound. Check all forces remain bounded.
 for(let id=0;id<7;id++)for(let tyre=0;tyre<3;tyre++)for(let mask=0;mask<64;mask++){
  start(id);clock=32;speed=55
  const a=Array.from({length:6},(_,i)=>(mask>>i&1)*4)
  setup=performanceKit(id,[0,2,2,1,tyre],a)
  for(let i=0;i<180;i++){
   clock+=1/60;dynamics(1/60,i<65?1:i<124?-1:0,i<115,i<125,i>=125)
   assert.ok(Number.isFinite(x+d+speed+slip+yaw+angle+wheelAngle+chase)&&abs(angle)<=1.15&&abs(slip)<=.89&&chassis48.front>0&&chassis48.rear>0)
  }
 }
 console.log('PASS 1344 extreme setups × 180 ticks')
})

sim(()=>{
 // The next oncoming car is outside the current avoidance plan. Predict
 // where it meets the Roadster as the wheels come back down.
 start(3,[4,0],112)
 const b=drivers[0]
 clock=12
 b.velocity=53;b.vx=0;b.traffic=null;b.awareness=[]
 bot[0]=trafficAt(5)-1.64*(b.velocity+trafficSpeed(5))
 b.x=trafficX(5)
 assert.equal(safeLanding(0,b),false)
 b.x+=b.x>0?-3.4:3.4
 assert.equal(safeLanding(0,b),true)
 b.x=trafficX(5)
 observeTraffic(bot[0]);strikeTraffic(5,1)
 assert.equal(safeLanding(0,b),true)
 console.log('PASS Roadster landing lane, lateral clearance and cleared wreck')
})
