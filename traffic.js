// The shared race clock is still the source of truth online. In a solo race
// keep one response per road user, even if the leaders are out of camera range.
// The three render objects are recycled independently of the simulation.
const approaching=new Map()
// In the same order as populate(): early braking, decisive steering,
// then a quicker reaction with a smaller lateral correction.
const trafficDrivers=[
 {reaction:.31,braking:9.8,lateral:3.16,accel:10.2},
 {reaction:.29,braking:8.1,lateral:3.63,accel:12.2},
 {reaction:.21,braking:9,lateral:3.34,accel:11}
]
function incomingCar(n){
 const v=approaching.get(n)
 return net&&!v?.online?undefined:v
}
function trafficX(n){return incomingCar(n)?.x??trafficLane[n%trafficLane.length]}
function trafficSpeed(n){return incomingCar(n)?.speed??cruising}
function trafficAt(n){
 const car=incomingCar(n)
 return car?.wreck?.s??(310+n*trafficRange-cruising*max(0,clock)+(car?.offset||0))
}
function trafficIndex(s){return Math.round((s+cruising*max(0,clock)-310)/trafficRange)}
function inTraffic(v){return v>45&&v<FINISH-215}
// A wreck can still be drawn as it spins. There is no second pass-by sound,
// collision or evasive manoeuvre for a car that has already left the race.
function movingTraffic(n,s){
 return n>=0&&inTraffic(s)&&!(incomingCar(n)?.crashAt>=0)
}
function observeTraffic(s){
 if(s>FINISH-215)return
 const near=trafficIndex(s)
 for(let n=max(0,near-1);n<=near+1;n++){
  if(approaching.has(n))continue
  const ahead=trafficAt(n)-s
  if(ahead< -28||ahead>212||s+ahead<=45)continue
  const base=trafficLane[n%trafficLane.length]
  const driver=trafficDrivers[n%3]
  approaching.set(n,{driver,base,online:net,x:base,goal:base,vx:0,speed:cruising,offset:0,
   reaction:driver.reaction+.13*((n*13+7)%17)/16,alert:0,hold:0,brake:0,check:0,crashAt:-20,side:0})
 }
}
function yieldToRacers(v,s,rain){
 const hazards=[]
 let nearest=Infinity,danger=false
 for(let i=-1;i<2;i++){
  const gap=s-(i<0?d:bot[i]),racer=drivers[i]
  const closing=v.speed+(i<0?speed:racer.velocity)
  if(gap< -5||gap>115-30*rain||gap>closing*1.7)continue
  const t=max(0,gap/max(1,closing))
  const air=i<0?flight:racer.flight
  if(air&&air+t/1.64<1&&altitude(air+t/1.64)>1.61)continue
  const lane=i<0?x:racer.x
  if(abs(lane)>9)continue
  // A short extrapolation prevents following a driver who is already
  // steering away. Never rely on them maintaining that input for a second.
  const vx=i<0?roadVX:racer.vx
  const path=lane+clamp(vx*min(.31,t),-1.25,1.25)
  hazards.push({lane,path})
  nearest=min(t,nearest)
  if(abs(v.x-path)<2.12)danger=true
 }
 if(!danger){
  v.alert=0
  // A second car may still be passing. Don't steer back through its path.
  const goal=clock>v.hold?v.base:v.goal
  const clear=hazards.every(h=>(h.path-v.x)*(h.path-goal)>0&&abs(h.path-goal)>2.12)
  v.goal=clear?goal:v.x
  return
 }
 if(!v.alert)v.alert=clock+v.reaction+.15*rain
 if(clock<v.alert)return
 // Stick to an escape once committed. A blocked shoulder calls for braking,
 // not a last-moment swerve across an adjacent, previously safe car.
 let best=0,goal=v.x
 for(const side of [-1,1]){
  const limit=clamp(v.base+side*2.52,-7.22,7.22)
  let room=abs(limit-v.x),need=0
  if((limit-v.x)*side<=0||nearest<.22)continue
  for(const h of hazards){
   const near=(h.lane-v.x)*side,far=(h.path-v.x)*side
   if(max(near,far)>.14){room=min(room,min(near,far)-2.23);continue}
   need=max(need,2.36+far)
  }
  if(room<=.12||need<=0)continue
  const score=min(room,need)+room*.05+(side*v.vx>.1?.46:0)
  if(score>best){best=score;goal=v.x+side*min(room,need)}
 }
 if(nearest>=.22||v.hold<clock)v.goal=goal
 v.hold=clock+.46
 v.brake=clock+(best?.23:.46)
}
function advanceTraffic(dt){
 if(dt<=0)return
 if(net){
  // Moving traffic keeps exactly the shared time and lane. Only a
  // locally struck car leaves that schedule, as in previous rooms.
  for(const [n,v] of approaching){
   const s=trafficAt(n)
   if(s<=45||s<d-50){approaching.delete(n);continue}
   if(v.wreck)contact492.rollWreck(v,dt)
  }
  return
 }
 observeTraffic(d)
 for(let i=0;i<2;i++)observeTraffic(bot[i])
 for(const [n,v] of approaching){
  const s=trafficAt(n)
  if(s<=45||s<min(d,bot[0],bot[1])-50){approaching.delete(n);continue}
  if(v.wreck){contact492.rollWreck(v,dt);continue}
  if(inTraffic(s)&&v.crashAt<0&&clock>=v.check){
   v.check=clock+.083
   yieldToRacers(v,s,zone(s)===3?0:weatherAt(clock).rain)
  }
  // Bound the delay so that even several successive braking events
  // cannot move the vehicle out of its 158 m scheduling interval.
  const brake=v.brake>clock&&v.offset<18
  const target=brake?10:cruising+min(2.8,v.offset*.55)
  v.speed+=clamp(target-v.speed,-v.driver.braking*dt,5*dt)
  v.offset=max(0,v.offset+(cruising-v.speed)*dt)
  const desired=clamp((v.goal-v.x)*4.4,-v.driver.lateral,v.driver.lateral)
  v.vx+=clamp(desired-v.vx,-v.driver.accel*dt,v.driver.accel*dt)
  v.x=clamp(v.x+v.vx*dt,-7.32,7.32)
 }
}
function strikeTraffic(n,side){
 const v=incomingCar(n)
 if(v){v.crashAt=clock;v.side=side;v.goal=v.x;v.vx=0}
}
