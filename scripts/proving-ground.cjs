// Isolated manoeuvres with the production dynamics, no bots, boundaries or rendering.
// node scripts/proving-ground.cjs [public directory] [steps per second]
const assert=require('node:assert/strict')
const simulation=require('./race-sim.cjs')
function run(root,hz=120,options={}){
 assert.ok([30,60,120,240].includes(hz))
 return simulation(({hz,options})=>{
  const dt=1/hz,degrees=180/pi,kph=3.6,route=slope
  const round=n=>Math.round(n*10000)/10000
  const results=[]
  for(let id=0;id<7;id++){
   const kit=[0,0,0,0,options.tyre??0]
   const car={id,name:specs[id].name,kit}
   const begin=(v=0,wet=0,position=0)=>{
    start(id);speed=v;d=position;clock=1
    setup=performanceKit(id,kit,options.settings)
    weatherAt=()=>({rain:wet,wet})
    slope=()=>0
   }
   function tick(steer=0,hand=false,gas=true,brake=false){
    clock+=dt;dynamics(dt,steer,hand,gas,brake)
    assert.ok(Number.isFinite(speed+slip+angle+roadVX+x+d+wheelAngle+chase))
   }
   begin()
   let j=0
   while(speed<100/kph&&j<12*hz){tick();j++}
   assert.ok(speed>=100/kph)
   car.zero100=round(j*dt)
   for(const wet of [0,1]){
    begin(100/kph,wet,12);j=0
    while(speed>0&&j<5*hz){tick(0,false,false,true);j++}
    assert.equal(speed,0)
    car[wet?'brakeWet':'brakeDry']=round(d-12)
   }
   begin(100/kph)
   for(j=0;j<hz;j++)tick(0,false,false)
   car.coast=round(speed*kph)
   begin(30)
   for(j=0;j<hz*.5;j++){
    const old=rack;tick(1)
    if(!car.rack90&&rack>=.9)car.rack90=round((j+(.9-old)/(rack-old))*dt)
   }
   car.stepX=round(x)
   for(j=0;j<hz*2;j++){
    const old=rack;tick()
    if(!car.center&&abs(rack)<.1)car.center=round((j+(old-.1)/(old-rack))*dt)
   }
   for(const name of ['slalom','moose','circle','link']){
    const wet=name==='link',circle=name==='circle'
    begin(circle?30:28,Number(wet),wet?1430:0)
    // In road coordinates steering is additional to the tangent. One full
    // loop of radius 60 m with speed held at 30 m/s, without lane input.
    if(circle)slope=s=>s/60
    if(wet)slope=route
    const end=circle?Math.ceil(4*pi*hz):hz*(wet?4:name==='moose'?3:6)
    let left=0,right=0,peakSlip=0,peakYaw=0,peakG=0,slidingTime=0,entry=0,changes=0,last=0,peakLoad=0
    const samples=[]
    for(j=0;j<end;j++){
     const t=j/hz
     let steer=0,hand=false
     if(name==='slalom')steer=.72*sin(2*pi*t/2)
     if(name==='moose')steer=t<.4?1:t<.8?-1:t<1.2?0:t<1.6?-1:t<2?1:0
     if(wet){hand=t<3;steer=t<.65?1:t<1.95?-1:t<2.6?1:0}
     if(circle)speed=30
     tick(steer,hand,!circle)
     left=min(left,x);right=max(right,x)
     peakSlip=max(peakSlip,abs(slip));peakYaw=max(peakYaw,abs(yaw))
     peakG=max(peakG,abs(bodyRoll));peakLoad=max(peakLoad,abs(loadTransfer))
     if(sliding){slidingTime+=dt;if(!entry)entry=t+dt}
     if(abs(slip)>.105){if(last&&last*slip<0)changes++;last=Math.sign(slip)}
     if(j%(hz/10)===0)samples.push([x,speed,slip*degrees,angle*degrees,roadVX,wheelAngle*degrees,bodyRoll*degrees].map(round))
    }
    car[name]={left:round(left),right:round(right),end:round(x),peakSlip:round(peakSlip*degrees),
     peakYaw:round(peakYaw*degrees),roll:round(peakG*degrees),peakLoad:round(peakLoad),
     slidingTime:round(slidingTime),entry:round(entry),changes,exitSpeed:round(speed*kph),samples}
   }
   results.push(car)
  }
  return {hz,options,columns:['x m','speed m/s','slip deg','angle deg','vx m/s','wheel deg','roll deg'],results}
 },{root,params:{hz,options},track:true})
}
if(require.main===module)console.log(JSON.stringify(run(process.argv[2],Number(process.argv[3]||120))))
module.exports=run
