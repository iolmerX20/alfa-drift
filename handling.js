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
   this.energy=this.roll=this.film=this.land=this.spin=this.catch=this.breakaway=this.look=this.wall=0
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
