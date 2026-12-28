// Road-relative arcade model. Speeds and accelerations use metres and seconds,
// angles are radians. These are game balance values, not manufacturers' data.
// Drive is the front fraction of torque. Inertia scales the yaw response.
const handling48=[
 //      kg, drive, CG,   brake, grip, rack, return, yaw, catch, aero, regen, camera
 [    1390,     0, .42,   29.5, 1.10, 11.6,   16.8, .95,  9.8, .135,    0, 6.45],
 [    1460,     0, .46,   27.6, 1.04, 13.5,   15.6, .88,  7.2, .067,    0, 5.95],
 [    2230,   .52, .61,   22.1,  .99,  8.4,   12.2,1.33,  8.6, .042,    0, 4.85],
 [    1120,     1, .53,   24.1,  .96, 14.6,   18.4, .78,  9.1, .029,    0, 6.10],
 [    1870,   .40, .36,   28.3, 1.06, 12.3,   17.5,1.01, 10.5, .085,  3.6, 6.75],
 [    2040,     0, .66,   20.8,  .93,  7.3,   10.4,1.46,  4.7, .016,    0, 4.25],
 [    1310,   .32, .48,   26.3, 1.01, 15.8,   19.6, .81,  8.1, .054,    0, 7.10]
].map(([mass,front,cg,brake,grip,steer,center,inertia,recovery,aero,regen,camera])=>
 ({mass,front,cg,brake,grip,steer,center,inertia,recovery,aero,regen,camera}))

// The five visual kit fields stay compatible with older peers. Each client
// simulates its own chassis and transmits the resulting pose as before.
const presets48=[[2,2,2,2,2,2],[4,1,3,3,2,4],[1,2,4,1,3,1]]
function validSuspension48(a){return Array.isArray(a)&&a.length===6&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=4)}
const suspension48=handling48.map((_,id)=>{
 try{
  const a=JSON.parse(localStorage.getItem('drift-chassis-'+id))
  if(validSuspension48(a))return a
 }catch{}
 return presets48[0].slice()
})
function tune48(id,tyre,wing,values=suspension48[id]){
 const h=handling48[id]
 const [spring,height,diff,bias,pressure,downforce]=values.map(v=>v-2)
 return {...h,tyre,spring,height,diff,bias,pressure,
  cg:h.cg+.025*height,steer:h.steer*(1+.057*spring-.026*height),
  center:h.center*(1+.039*spring),inertia:h.inertia*(1+.047*height-.038*spring),
  grip:h.grip*[1,1.078,.955][tyre]*(1-.012*abs(pressure)-.008*height),
  wetLoss:[.158,.283,.191][tyre]-.014*pressure+.008*spring,
  aero:h.aero+.019*wing+.025*downforce,brake:h.brake*(1-.013*abs(bias)),
  recovery:h.recovery*(1+.043*spring-.055*diff+.045*bias)}
}
const trafficModel48=[3,1,4]
function bodyResponse48(id,other){
 const mass=handling48[id].mass,peer=handling48[other]?.mass||1550
 return 2*peer/(mass+peer)
}
function wetness48(s,l,sky){
 const z=localDist(s)
 if((z>=2256&&z<2736)||(l>9.4&&(abs(z-416)<15||abs(z-2000)<15)))return 0
 return clamp(sky.wet*.78+sky.rain*.22,0,1)
}
// At both front contact patches, use the same retention field as the spray.
// During fallback rendering the road uses the analytic puddle bands.
function surface48(s,l,wet,v,h,model){
 if(!wet)return 0
 const center=X(s),dash=abs((s+5.586)%8-4)<1.586
 const width=.78
 let deep=0,paint=0
 for(let i=-1;i<=1;i+=2){
  const side=l+i*width,px=center+side
  const pool=typeof streetRoad!=='undefined'&&streetRoad?.weight(s)>.5?
   streetRoad.retention(px,s):poolDepth(px,-s)
  deep=max(deep,pool)
  if(dash&&abs(abs(side)-4.025)<.17||abs(abs(side)-8.25)<.16)paint+=.5
 }
 const water=clamp((deep*wet-.66)*4,0,1)*clamp((v-27)/20,0,1)
 model.film=max(model.film,water)
 return wet*(h.wetLoss+.12*paint)
}
function newChassis48(){
 return {
  reset(){
   this.slideTime=this.energy=this.roll=this.film=this.land=this.spin=this.catch=this.breakaway=this.look=this.wall=0
   this.air=this.held=false
   this.pivot=this.windup=this.turnTime=this.turnDir=0;this.front=this.rear=1
  },
  // A deliberate brake + handbrake flick starts a pendulum turn.
  // Retain forward momentum while the body turns through 180 degrees.
  turn(dt,request,steer){
   this.windup=request?this.windup+dt:0
   if(!this.turnDir&&this.windup>=.16){
    this.turnDir=Math.sign(steer);this.turnTime=0
   }
   if(!this.turnDir)return
   this.turnTime+=dt
   const f=clamp(this.turnTime/1.46,0,1)
   this.pivot=this.turnDir*2*Math.PI*(f-Math.sin(2*Math.PI*f)*.74/(2*Math.PI))
   if(f===1)this.pivot=this.turnDir=this.windup=0
  },
  impact(id,force,push,z){
   // The game mesh points along -Z. A shove behind the centre turns the nose away.
   this.spin=clamp(this.spin-push*z*force*1.58/handling48[id].inertia,-2.4,2.4)
  }
 }
}
const chassis48=newChassis48()
chassis48.reset()

// Display state only. The chassis owns rack, yaw and the velocity angle.
// Share a single filtered centre angle with the hub pair, driver and peer.
// A physical end stop and a rate limit survive frame-rate changes without
// a second spring overshooting centre during a quick left/right exchange.
function approachLock493(from,target,dt,rate,limit){
 const step=limit*dt
 return from+clamp((target-from)*-Math.expm1(-rate*dt),-step,step)
}
function frontPose493(dt,steer,curve){
 const v=abs(speed),rolling=clamp(v/9,0,1)
 // Keep manual steering while stopped or reversing. Road curvature and
 // body yaw do not impose a new steering angle on a stationary vehicle.
 const guide=rolling*(Math.atan(curve*2.7)+clamp(yaw*.036,-.074,.074))
 const command=rack*setup.turn*.52/(1+.0021*v*v)
 // Slip in the force model leads the body. Project the velocity into the
 // visible body frame so counter-steer lasts until the car actually lines
 // up. The small anticipatory term lets the driver catch a new slide.
 const beta=angle-move
 const offset=.83*beta+.17*slip
 const phase=clamp((abs(offset)-.025)/.23,0,1)
 const slide=flight?0:phase*phase*(3-2*phase)*clamp((speed-6)/6,0,1)
 // While sliding the input requests a line, not full lock into the skid.
 // Preserve a small amount of driver trim rather than cancelling the catch.
 let target=guide+command*(1-.82*slide)-.96*slide*offset
 if(chassis48.turnDir){
  // The Priora pivot is additional to chassis yaw. Lateral velocity goes
  // through zero at the backwards-facing point, without a ±π wrap.
  target=guide+.32*command-.55*sin(chassis48.pivot+beta)
 }
 const knee=.45
 if(abs(target)>knee)target=Math.sign(target)*(knee+.15*Math.tanh((abs(target)-knee)/.15))
 // Ease back slowly against stationary rubber. Turn-in still follows the
 // car's own rack response, also on the first frame after a stop.
 const rate=steer?12+7*rolling:4+12*rolling
 return approachLock493(wheelAngle,target,dt,rate,2.4+1.6*rolling)
}

// B1. A charge opens immediately. At low road speed most of the available
// traction is already in use. Full boost arrives as the wheels hook up.
const boostHeadroom=14.5
function nitroThrust(acc,v,grip){
 const blend=clamp(v/47,0,1)**2
 return acc+(26-acc)*(.14+.86*blend)*clamp(grip*1.13,.62,1)
}
function tractionB1(h,loss,film){
 return 1-(loss+.20*film)*(.25+.38*abs(2*h.front-1))
}
function roadGripB1(h,loss,film,v){
 return clamp(h.grip*(1-loss-.24*film)+h.aero*min(1.44,v*v/3600),.49,1.36)
}
function landingLossB1(error){
 return .106*error+.116*clamp((error-.28)/.72,0,1)**2
}
function speedCapB1(damage,power){
 // A scrape is recoverable. The original 58.5% floor still applies.
 return (1-damage*.415*(.22+.78*damage))*power
}

// Distance is measured along the centreline. Following the inside of a
// bend shortens the path slightly, provided the tyres are pointed down it.
function lineGainB1(curve,lane,slip,flight){
 return flight?1:1+clamp(curve*lane,-.016,.016)*clamp(1-abs(slip)*2,0,1)
}
function slideDragB1(active,time,slip){
 const scrub=clamp((time-.64)/.72,0,1)*clamp(abs(slip)*3,0,1)
 return (active?4.9+9.6*scrub:0)+abs(slip)*3.2
}

// The same overlap, body mass and armour give the same immediate penalty.
function collisionCostB1(strength,mass,armor){
 const hit=min(1,max(.08,strength)*mass)
 return {hit,keep:1-(.34+.14*hit)*hit,wear:(.035+.21*hit)/armor}
}
function oncomingCostB1(width,dx,v,n){
 const overlap=clamp(1-abs(dx)/width,0,1)
 const central=clamp((overlap-.08)/.65,0,1),closing=clamp((v+trafficSpeed(n))/74,.28,1)
 return {overlap,central,closing,strength:(.16+.84*central)*closing}
}
