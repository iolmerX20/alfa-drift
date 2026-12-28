// The road is a strip of one-metre chords of hill(), extruded across world X.
// Match the actual triangles, including a car sliding across a steep section.
function wheelContacts12(car,ride,air,dt){
 const wheels=ride.wheels
 const a=car.rotation.x,b=-car.rotation.y,sa=sin(a),ca=cos(a),sb=sin(b),cb=cos(b)
 const centre=-car.position.z
 let front=0,rear=0,left=0,right=0
 for(let i=0;i<4;i++){
  const w=wheels[i],m=w.userData,r=m.restRadius,p=w.position
  const side=i&1?1:-1,end=i<2?-1:1
  // Positive pitch is squat. Positive roll compresses the outside (left)
  // tyre in a right turn. The unloaded pose is never used to advance a hub.
  const load=air?0:clamp(1+end*ride.longitudinal-side*ride.lateral+ride.compression,.26,1.94)
  const deflect=air?0:clamp((load-1)*ride.flex,-.0024,.008)
  m.load12.value=load
  if(air){
   p.y=r-ride.droop;m.lip492=0
   w.rotation.x=w.rotation.z=0
   m.patch12.value.set(0,1,0,0)
   m.lastRoad12=undefined
   continue
  }
  const station=centre-sb*p.x-cb*ca*p.z
  const y0=car.position.y-sa*p.z
  // The world Z of a hub changes slightly as it travels along the upright.
  // Re-evaluate the chord if the corrected centre crosses a triangle edge.
  let height=r,dy=0,norm=1,axis=1,s=station-cb*sa*r
  for(let k=0;k<2;k++){
   const j=Math.floor(s),h=hill(j)
   dy=hill(j+1)-h
   norm=Math.sqrt(1+dy*dy)
   axis=ca+dy*cb*sa
   height=(h+(station-j)*dy-y0+(r-deflect)*norm)/axis
   s=station-cb*sa*height
   if(Math.floor(s)===j)break
  }
  // XZY puts steering last in wheel space. Upright, rotor, option rims
  // and caliper remain together, with the roll axis tangent to the road.
  if(typeof shoulder492!=='undefined'){
   const u=car.position.x+cb*p.x-sb*(ca*p.z+sa*height)
   const lip=shoulder492.lip(u,s)
   height+=lip/axis
   m.lip492=lip
  }
  p.y=height
  w.rotation.x=Math.atan2(dy*cb*ca-sa,axis)
  w.rotation.z=-Math.asin(clamp(dy*sb/norm,-1,1))
  m.patch12.value.set(0,1/norm,dy/norm,deflect)
  const base=height-r+deflect*norm/axis
  if(i<2)front+=base;else rear+=base
  if(side<0)left+=base;else right+=base
  // R9 has a raised pair of steel lips every 32 m on Tokyo Bay only.
  // A swept crossing catches narrow seams even at high speed / 30 Hz.
  const prev=m.lastRoad12
  const point=s+dy*(r-deflect)/norm,mid=32*Math.round(point/32)
  const zone=localDist(mid)
  if(dt>0&&prev!==undefined&&zone>=672&&zone<=1376&&
   abs(point-prev)<6&&((prev<mid&&point>=mid)||(prev>mid&&point<=mid))){
   const kick=min(1,abs((point-prev)/dt)/34)
   ride.joint+=.047*kick
   ride.pitch.v-=end*.048*kick
   ride.roll.v+=side*.034*kick
   ride.seams++
  }
  m.lastRoad12=point
 }
 if(air){ride.bedY=ride.bedX=ride.bedZ=0;return}
 const f=wheels[0].position,r=wheels[2].position
 ride.bedX=Math.atan((front-rear)*.5/(r.z-f.z))
 ride.bedZ=Math.atan((right-left)*.5/(-f.x-r.x))
 ride.bedY=(front+rear)*.25+sin(ride.bedX)*(f.z+r.z)*.5
}

function fitWheel12(w){
 const m=w.userData
 m.restRadius=w.position.y
 m.patch12={value:new T.Vector4(0,1,0,0)}
 m.load12={value:1}
 w.rotation.order='XZY'
}
// Project the wheel's own motion onto its rolling axis. At large slip
// angles the front wheels counter-steer and the rear tyres slide sideways.
// Keep the kinematic solution at discontinuities, while airborne or in the garage.
function rollPath12(o,w,dist,expected,dt,pivot=0){
 const m=w.userData,p=w.position,a=-o.rotation.y
 const x0=o.position.x+cos(a)*p.x-sin(a)*p.z
 const z0=o.position.z+sin(a)*p.x+cos(a)*p.z
 const dx=x0-m.roadX12,dz=m.roadZ12-z0
 m.roadX12=x0;m.roadZ12=z0
 if(!dist||!dt||!Number.isFinite(dx)||m.load12.value===0)return expected
 const heading=a-w.rotation.y
 const step=sin(heading)*dx+cos(heading)*dz
 // Clamp only visual rolling distance. Lateral collision separation and
 // reconnection must not kick the rim through several revolutions.
 // At the halfway point of a pivot the car still advances along the
 // track while its tyres are travelling backwards in their own frame.
 if((!pivot&&step*dist<0)||abs(step)>abs(dist)*1.48+.005)return expected
 const vertical=dz*m.patch12.value.z
 return Math.sign(step)*Math.hypot(step,vertical)
}

function releaseWheels12(rig){
 for(const w of Object.values(rig.wheels)){
  const m=w.userData
  w.position.y=m.restRadius;m.lip492=0
  w.rotation.x=w.rotation.z=0
  m.patch12.value.set(0,1,0,0);m.load12.value=1
  m.lastRoad12=m.roadX12=m.roadZ12=m.roll493=undefined
 }
}

// Each row describes the visible shell, not the drivetrain. Frequency in
// Hz, damping ratio, pitch and roll at ~2g, vertical travel, tyre compliance.
// Index order follows specs. Hydro interpolates between the two stances.
const suspensionTuning12=[
 //   Hz    ζ   pitch   roll   heave  flex
 [3.28,.82,.024,.034,.023,.0042], // 458 GT
 [2.41,.71,.036,.055,.034,.0063], // 458 Italia
 [2.91,.79,.026,.041,.025,.0046], // Concept X
 [2.16,.65,.028,.052,.026,.0066], // Priora
 [2.76,.70,.033,.046,.039,.0051], // Roadster
 [1.58,.53,.037,.074,.057,.0078], // Lowrider
 [3.46,.60,.030,.044,.024,.0049]  // Antons Car
]
function rideState12(rig){
 const {wheel_fl:fl,wheel_fr:fr,wheel_rl:rl,wheel_rr:rr}=rig.wheels
 const axis=()=>({p:0,v:0})
 return {wheels:[fl,fr,rl,rr],roll:axis(),pitch:axis(),bounce:axis(),
  longitudinal:0,lateral:0,compression:0,joint:0,seams:0,droop:0,
  bodyX:0,bodyZ:0,bodyY:0,bedX:0,bedZ:0,bedY:0,age:0,
  flex:suspensionTuning12[rig.index][5],lastVX:0,lastSpeed:0,wasAir:false,
  pendantX:axis(),pendantZ:axis(),mastX:axis(),mastZ:axis(),hanger:axis(),neckX:axis(),neckZ:axis(),eye:axis(),
  pipe:0,eyeBlend:0,ripple:0,strikes:0,scrapes:0,landings:0,catches:0,nextSpark:0,scrub:0,
  sliding:false,slideSign:0,boosted:false,lift:0,liftRate:0,kick:0,side:0}
}
const axleRate12=14
function spring12(axis,target,hz,damping,dt,from=target){
 const w=2*pi*hz
 // Subdivide by time, with an identical integration grid at 30/60/120 Hz.
 const steps=Math.ceil(dt*240),h=steps?dt/steps:0
 // Pitch follows the axle load continuously, including during brake release.
 const fade=from===target?0:1-Math.exp(-axleRate12*h)
 for(let i=0;i<steps;i++){
  from+=(target-from)*fade
  axis.v+=(w*w*(from-axis.p)-2*damping*w*axis.v)*h
  axis.p+=axis.v*h
 }
}
// Wrap the installed material, preserving its wet finish and probe shader.
// The console, number plate, glass, wheel rims and driver are separate parts.
function flexPart12(material,bend,mast){
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+(mast?'-antenna12':'-pipe12')
 material.onBeforeCompile=function(s,r){
  compile.call(this,s,r)
  s.uniforms.flex12=bend
  const pose=mast?`
   // Only the tapered mast and tip, in R6 body coordinates.
   if(position.x>.66&&position.z>1.82&&position.y>.9){
    float span12=clamp((position.y-.9)/.535,0.,1.);
    transformed.xz+=flex12.xy*span12*span12;
    transformed.y-=dot(flex12.xy,flex12.xy)*span12*span12*span12;
   }`:`
   // The R5 shell is a quarter turn from the road frame. Flex about
   // the inboard hanger, carrying the chrome lip and the inner bore.
   if(position.x>1.88&&abs(position.z-.514)<.074&&position.y<.13)
    transformed.y+=flex12.z*smoothstep(1.88,2.14,position.x);`
  s.vertexShader='uniform vec3 flex12;\n'+s.vertexShader.replace('#include <project_vertex>',pose+'\n#include <project_vertex>')
 }
}
function secondary12(car,r,dt,active,quiet,v){
 const shell=car.rig.shell,flex=shell.userData.flex12
 const impulse=clamp(r.bounce.v,-1,1)
 const f=active&&!quiet?1:0
 const k=f*clamp(abs(v)/12,0,1)
 if(flex){
  const u=flex.value
  if(car.rig.index===5){
   spring12(r.mastX,(-.073*r.lateral+.022*r.side*r.kick)*f,3.8,.29,dt)
   spring12(r.mastZ,(.059*r.longitudinal-.018*impulse)*f+.057*k*clamp(v/60,-1,1),3.7,.32,dt)
   u.set(k*clamp(r.mastX.p,-.095,.095),k*clamp(r.mastZ.p,-.1,.1),0)
  }else if(car.rig.index===3){
   spring12(r.hanger,(.0022*r.pitch.v-.0038*impulse)*f,9,.31,dt)
   r.pipe=k*clamp(r.hanger.p+.0008*sin(72*clock),-.0038,.0038)
   u.z=r.pipe
   car.fire.position.y=.082+r.pipe
  }
 }
 // The driver lags the shoulder line. Paws remain anchored to the rim.
 spring12(r.neckX,f*clamp(-r.longitudinal*.105-.021*r.pitch.v+.018*impulse,-.09,.09),3.42,.65,dt)
 spring12(r.neckZ,f*clamp(r.lateral*.114+.026*r.roll.v-.055*r.side*r.kick,-.12,.12),2.93,.62,dt)
 if(car!==hero)return
 r.quiet=quiet
 const sway=f*clamp(-yaw*v*.016-lateralSpeed*.021-r.lateral*.41+r.side*r.kick*.29,-.61,.61)
 const swing=f*clamp(roadAccel*.016+.15*r.bodyX-.12*impulse,-.41,.4)
 spring12(r.pendantX,swing,1.14,.42,dt)
 spring12(r.pendantZ,sway,1.23,.38,dt)
 spring12(r.eye,f*clamp(r.longitudinal*1.76,-1,1),2.16,.83,dt)
 // A linear speed fade made the chase camera back up just before the
 // car stopped. Bring the offset and its slope to zero before standstill.
 const ease=clamp((abs(v)-1.25)/17,0,1)
 r.eyeBlend=f*ease*ease*(3-2*ease)
 r.ripple=f*clamp(r.bounce.v*.029,-.021,.021)
}

// Complete the short returns between the sill and chrome on both sides.
// Interpolate the panel attributes at four new vertices per corner so the
// existing paint, damage and detail continue all the way to the surround.
function skirts493(g,z0){
 const p=g.attributes.position,a=g.index.array,extra=[],tri=[]
 for(const side of [-1,1])for(const end of [-1,1]){
  let foot=-1,lip=-1
  for(let i=0;i<p.count;i++){
   const x=side*p.getX(i),z=end*(p.getZ(i)-z0),y=p.getY(i)
   if(x<.92)continue
   if(z>.46&&z<.54&&abs(y-.185)<.006)foot=i
   if(abs(z-.335)<.001&&abs(y-.518)<.005)lip=i
  }
  if(foot<0||lip<0)continue
  let prev=lip
  for(const [dy,dz,x] of [[.14,.351,.961],[.092,.366,.958],[.008,.378,.951],[-.148,.378,.933]]){
   const next=p.count+extra.length
   extra.push([foot,lip,(dy+.148)/.334,[side*(x+(end<0?.005:0)),.333+dy,z0+end*dz]])
   if(side*end>0)tri.push(foot,next,prev)
   else tri.push(foot,prev,next)
   prev=next
  }
 }
 if(!extra.length)return
 function extend(attr,pos){
  const n=attr.itemSize,src=attr.array,dst=new src.constructor(src.length+n*extra.length)
  dst.set(src)
  let k=src.length
  for(const [f,l,t,v] of extra)for(let j=0;j<n;j++)
   dst[k++]=pos?v[j]:src[f*n+j]*(1-t)+src[l*n+j]*t
  return new T.BufferAttribute(dst,n,attr.normalized)
 }
 for(const [key,attr] of Object.entries(g.attributes))g.setAttribute(key,extend(attr,key==='position'))
 for(const [name,list] of Object.entries(g.morphAttributes))g.morphAttributes[name]=list.map(attr=>extend(attr,false))
 const idx=new a.constructor(a.length+tri.length)
 idx.set(a);idx.set(tri,a.length)
 g.setIndex(new T.BufferAttribute(idx,1))
}
// The right front of the '64 has two overlapping pairs of faces across
// the chrome lip. Reconnect their outer edges using the existing rim of
// the opening. The vertices, paint UVs and damage attributes stay put.
function return493(g,z0){
 const p=g.attributes.position,a=g.index.array
 const edge=[[.905,.794,2.335],[.941,.667,-.169],[.935,.703,.005],
  [.869,.756,-.840],[.932,.185,.529],[.941,.662,.178],[.958,.597,.260]]
 const ids=new Map()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)
  if(x<.86)continue
  const y=p.getY(i),z=p.getZ(i)-z0
  for(let j=0;j<edge.length;j++){
   const [u,v,w]=edge[j]
   if(abs(u-x)<.0006&&abs(v-y)<.0006&&abs(w-z)<.0006)ids.set(i,j)
  }
 }
 const pairs=[[[0,1,3],[0,1,2],[0,2,3],[2,1,3]],[[4,5,0],[5,6,4],[4,6,0],[6,5,0]]]
 for(const [t,u,v,w] of pairs){
  const indices=[],lookup=[]
  for(let i=0;i<a.length;i+=3){
   if(!ids.has(a[i]))continue
   for(const [j,test] of [t,u].entries()){
    if(test.every((part,k)=>ids.get(a[i+k])===part)){
     indices[j]=i
     test.forEach((part,k)=>lookup[part]=a[i+k])
    }
   }
  }
  if(indices[0]===undefined||indices[1]===undefined)continue
  a.set(v.map(j=>lookup[j]),indices[0])
  a.set(w.map(j=>lookup[j]),indices[1])
  g.index.needsUpdate=true
 }
}
// Roll just the shallow front returns on the per-car geometry created by
// damage.js. Leave sill height, body width and stock GLBs intact.
function relieveArch493(rig){
 const {index:id,shell}=rig,lada=id===3
 if(lada?!shell.userData.stop5:id===2||id>5||!shell.userData.stop6)return
 const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
 const z0=rig.wheels.wheel_fl.position.z
 shell.traverse(n=>{
  const g=n.geometry
  if(!g?.attributes.part49||g.userData.arch493)return
  const p=g.attributes.position
  g.userData.arch493=true
  if(id===5){
   if(n.name==='Body_2'){return493(g,z0);skirts493(g,z0)}
   return
  }
  let changed=false
  for(let i=0;i<p.count;i++){
   const z=(lada?p.getX(i):p.getZ(i))-z0
   if(abs(z)>.49)continue
   const x=abs(lada?p.getZ(i):p.getX(i)),y=p.getY(i)
   const f=lada?
    ease(.55,.75,x)*ease(.23,.48,y)*ease(.785,.594,y)*ease(.335-.079*ease(.48,.53,y),.16,abs(z)):
    ease(.64,.83,x)*ease(.20,.35,y)*ease(.912,.735,y)*ease(.49,.39,abs(z))
   if(f<=0)continue
   p.setY(i,y+f*(lada?.049:id===4?.008:.023))
   if(!lada)p.setZ(i,z0+z*(1+(id===4?.015:.045)*f))
   changed=true
  }
  if(changed){
   p.needsUpdate=true
   g.boundingBox=null;g.boundingSphere=null
  }
 })
}

// Bump stops for the front corners. Measured usable travel (metres) at
// the upper shoulder of each wheel aperture. The spring keeps its energy.
// Only the sprung mass responds, never the wheel/road contact or the race.
const travel493=[.012,.012,.014,.014,.015,.019,.016]
function stopFront493(rig,r,lift){
 const {wheels,index}=rig
 const q=wheels.wheel_fr
 const x=q.position.x,z=q.position.z
 const clearance=travel493[index]
 const lean=abs(sin(r.bodyZ))*x,dive=sin(r.bodyX)*z
 const heave=lift+r.bodyY
 // Split the reaction between pitch, roll and heave. The rear remains
 // loaded and the nose does not pitch up when steering on level ground.
 const excess=lean+dive-heave-clearance
 if(excess<=0)return
 // Keep the settled braking and cornering responses. The bump stop
 // progressively resists the remaining angular travel and carries the
 // balance in the vertical spring, as a loaded outer corner would.
 const brake=Math.min(Math.max(0,dive+.018*z)*.76,excess*.46)
 const side=Math.min(Math.max(0,lean-.022*x)*.69,(excess-brake)*.57)
 r.bodyX+=brake/(-z)
 r.bodyZ-=Math.sign(r.bodyZ)*side/x
 r.bodyY+=excess-brake-side
 rig.shell.rotation.x=r.bedX+r.bodyX
 rig.shell.rotation.z=r.bedZ+r.bodyZ
}

function suspension42(){
 const quiet=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
 function follow(){
  const r=hero.rig?.ride12
  if(!r||clock<=0)return
  const reduced=quiet?.matches,k=reduced?0:r.eyeBlend
  if(view===1){
   if(reduced)return
   C.position.y+=k*(r.bodyY*.48+r.ripple*.48)
   C.rotateX(k*(.32*r.bodyX+.063*r.ripple))
   C.rotateZ(-.62*r.bodyZ*k)
  }else{
   const rear=view===0,dir=slope(d)+chase*(rear?1:.52)
   const h=setup.handling
   const shift=r.eye.p*k*(rear?.28:.36)*clamp(6/h.camera,.85,1.27)
   C.position.x-=shift*sin(dir)
   C.position.z+=shift*cos(dir)
   C.position.y+=k*(r.bodyY*(rear?.36:.2)+r.ripple-.075*chassis48.land)
   // Lift clear of the outside wall and keep the car in frame when the
   // camera would otherwise sit on the far side of the guard rail.
   const pos=-C.position.z,center=X(pos)
   const lateral=C.position.x-center
   const dx=clamp(lateral,-8.45,pitSide(pos)+.5)-lateral
   const distance=rear?8:12
   C.position.x+=dx
   // A camera outside the barrier can see the back of trackside buildings
   // even when the driver has disabled bobbing, pitch and roll.
   if(reduced){
    if(dx)C.rotateY(dx/distance)
    return
   }
   C.position.y+=chassis48.wall*.48
   C.rotateY(dx/distance-chassis48.look*(rear?.53:.42))
   C.rotateX(-chassis48.wall*.48/distance)
   C.rotateZ(-k*((rear?.25:.12)*r.bodyZ+r.side*r.kick*.013*sin(clock*48)))
  }
 }

 // A thin lower envelope measured on the game meshes. Use the road plane
 // below the car, not the height of the camera or the collision volumes.
 const limits=[
  [[.75,.143,-2.16],[.36,.106,2.1]],
  [[.78,.145,-2.17],[.72,.15,1.93]],
  [[.87,.12,-2.14],[.71,.089,1.12],[.44,.091,2.23]],
  [[.831,.026,-.96],[.831,.026,.85],[.82,.052,-1.65],[.81,.042,1.53],[.64,.077,-2.07]],
  [[.92,.104,-2.18],[.574,.0635,1.97],[.3,.092,2.39]],
  [[.89,.16,-2.23],[.68,.148,2.34]],
  [[.87,.085,-2.21],[.52,.073,-1.97],[.52,.073,1.97],[.77,.099,2.25]]
 ]
 // Extremal vertices on the outlet rim. Low and Medium use different
 // polygons, so the closest vertex can switch when the car rolls.
 const outlet=[
  [[-.52312,.04203],[-.50488,.04203]],
  [[-.5168,.0411],[-.50566,.04186]],
  [[-.514,.041],[-.522,.04179],[-.506,.04179]]
 ]
 const sparks=typeof createSparks12==='function'&&R.isWebGLRenderer?createSparks12():null
 const tip=typeof T!=='undefined'?new T.Vector3():null
 function support(car,r,v,lift,dt,active){
  const rig=car.rig,shell=rig.shell
  stopFront493(rig,r,lift)
  const side=abs(sin(r.bodyZ)),end=sin(r.bodyX)
  for(const [x,y,z] of limits[rig.index]){
   const yMin=side*x+end*z-y-lift
   if(r.bodyY<yMin)r.bodyY=yMin
  }
  shell.position.y=lift+r.bedY+r.bodyY
  if(!shell.userData.stop5||!tip)return
  // The R5 outlet is the lowest metal at the back. Its height differs
  // slightly on each profile. The lower rubber skirts cannot spark.
  let depth=-Infinity,tx,ty,s,k
  for(const [ox,oy] of outlet[collection.previewBase?2:collection.level]){
   tip.set(ox,oy+r.pipe,2.165).applyQuaternion(shell.quaternion).add(shell.position)
   tip.applyQuaternion(car.quaternion).add(car.position)
   const pos=-tip.z,j=Math.floor(pos),h=hill(j),dy=hill(j+1)-h
   const road=h+(pos-j)*dy
   if(road-tip.y>depth){depth=road-tip.y;tx=tip.x;ty=road;s=pos;k=dy}
  }
  r.clearance=-depth
  if(depth>0){
   const up=cos(car.rotation.x)+k*cos(car.rotation.y)*sin(car.rotation.x)
   const correction=depth/up
   shell.position.y+=correction;r.bodyY+=correction
   if(active&&abs(s-d)<36&&abs(v)>8&&clock>=r.nextSpark&&r.scrub<.19){
    const force=clamp(depth*42+.1*abs(r.pitch.v)+abs(v)/110,.16,1)
    if(sparks?.emit(tx,ty,-s,-car.rotation.y,v,-1,force,true)){
     r.scrapes++;r.nextSpark=clock+.063
    }
   }
   r.scrub+=dt
  }else if(depth<-.0015)r.scrub=0
 }
 function impact(hit,push,type,z,other,point){
  if(!hero.rig||flight||rules.servicing||clock<=0||mode!=='play')return
  const r=hero.rig.ride12??=rideState12(hero.rig)
  const side=-Math.sign(push),lateral=type==='wall'||type==='slide'
  const energy=clamp(hit,.08,1)
  r.roll.v+=push*energy*(lateral?2.45:1.04)
  r.pitch.v+=Math.sign(z)*energy*(lateral?.41:1.62)
  r.bounce.v-=energy*.47
  r.kick=energy;r.side=side
  if(point?.axle!==undefined){
   r.joint+=.18*energy
   r.pitch.v+=(point.axle?-1:1)*energy*.25
   r.roll.v+=side*energy*.33
  }
  if(other?.rig){
   const peer=other.rig.ride12??=rideState12(other.rig)
   peer.roll.v-=push*energy*(lateral?2.45:1.04)
   peer.pitch.v-=Math.sign(z)*energy*(lateral?.41:1.62)
   peer.bounce.v-=energy*.47;peer.kick=energy;peer.side=-side
  }
  // Existing cooldowns generate just one onset per collision. A graze
  // has an outward fan, a nose impact a short burst at the corner.
  if(point?.axle!==undefined||abs(speed)<6||(!lateral&&energy<.29))return
  const heading=slope(d)+angle+(point?chassis48.pivot:0),c=cos(heading),s=sin(heading)
  const width=[1,.98,1.04,.855,1,.97,.94][hero.rig.index]
  const u=point?.x??side*(lateral?width+.035:width*.89)
  const px=point?.atX??(X(d)+x+c*u-s*z),pz=point?.atD!==undefined?-point.atD:-d+s*u+c*z
  if(sparks?.emit(px,hill(-pz)+(lateral?.37:.47),pz,heading,speed,side,energy,false,type==='wall',!lateral))r.strikes++
 }
 function reset(){
  sparks?.clear()
  for(const car of fleet)for(const {rig} of Object.values(car.cache||{})){
   if(!rig.ride12)continue
   releaseWheels12(rig)
   rig.shell.position.y=0
   rig.shell.rotation.set(0,0,0)
   rig.shell.userData.flex12?.value.set(0,0,0)
   if(rig.shell.userData.stop5)car.cache[rig.index].flames.position.y=.082
   rig.ride12=null
  }
 }
 function advance(car,ride,dt,v,ax,ay,air,lift,park,boosted,drift,remote){
  const rig=car.rig,id=rig.index
  const [baseHz,baseDamping,xMax,zMax,stroke]=suspensionTuning12[id]
  const {pitch,roll,bounce}=ride
  const high=id===5?clamp(lift/.18,0,1):0
  const tune=car===hero&&typeof setup!=='undefined'?setup?.handling:null
  const stiffness=tune?.spring??remote?.[0]??0,level=tune?.height??remote?.[1]??0
  const hz=baseHz*(1-.18*high+.083*stiffness),zeta=baseDamping-.055*high+.019*stiffness
  const active=!air&&!park
  // Weight goes rearwards on throttle and to the outer side in a turn.
  // Normalise the combined transfer so a tyre cannot carry negative load.
  const forward=active?clamp(ax/22,-1.16,1.08):0
  const lateral=active?clamp(ay/20,-1.13,1.13):0
  const capacity=max(1,abs(forward)*.54+abs(lateral)*.73)
  const previousLoad=ride.longitudinal,driveLoad=forward*.48/capacity
  ride.longitudinal=damp(previousLoad,driveLoad,axleRate12,dt)
  ride.lateral=damp(ride.lateral,lateral*.66/capacity,23,dt)
  ride.compression=clamp(-bounce.p/stroke*.36,-.14,.42)
  // Distinct impulses for grip recovery, boost onset and hydraulic travel.
  const inSlide=abs(drift)>.1&&active&&abs(v)>7
  if(active&&dt>0){
   if(ride.sliding&&!inSlide&&abs(v)>7){
    const catchUp=clamp(abs(v)/48,.22,1)*ride.slideSign
    roll.v-=.61*catchUp
    bounce.v-=.115*abs(catchUp)
    ride.catches++
   }
   if(boosted&&!ride.boosted){
    pitch.v+=.31
    bounce.v-=.094
   }
   if(id===5){
    const rate=(lift-ride.lift)/dt
    if(ride.age&&abs(rate)<1.9&&abs(ride.liftRate)<1.9){
     bounce.v-=.32*(rate-ride.liftRate)
     pitch.v+=.11*(rate-ride.liftRate)
    }
    ride.liftRate=rate
   }
  }
  if(inSlide)ride.slideSign=Math.sign(drift)
  ride.sliding=inSlide;ride.boosted=boosted;ride.lift=lift
  ride.kick=max(0,ride.kick-dt*3.1)
  ride.droop=air?.05*min(1,altitude(air)*2):0
  if(ride.wasAir&&!air&&active){
   const normal=abs(ride.fallSpeed)/Math.hypot(1,Math.tan(car.rotation.x))
   const strokeV=clamp(.17*normal+abs(v)*.004,.43,1.69)
   bounce.v=-strokeV
   pitch.v-=strokeV*.38
   ride.compression=.52
   ride.landings++
  }
  // Sample the landing load on the first frame back on the ground.
  wheelContacts12(car,ride,air,dt)
  bounce.v+=ride.joint;ride.joint=0
  ride.fallSpeed=air?3.32*pi*cos(pi*air)/1.64:0
  ride.wasAir=!!air
  // Drive pitch from the same gradual axle load that compresses the tyres.
  // A little extra pitch damping settles the brake release without stiffening roll.
  const travelScale=1-.075*stiffness+.038*level
  const range=xMax*(1+high*.18)*travelScale/.48
  spring12(pitch,driveLoad*range,hz*1.07,max(.81,zeta),dt,previousLoad*range)
  spring12(roll,lateral*zMax*travelScale*(1+high*.24),hz*.87,zeta,dt)
  // Load initially compresses the outside springs. The shell follows as
  // a rigid body, with a slower rebound on the classic chassis.
  const settle=-stroke*(.13*abs(lateral)+.09*abs(ride.longitudinal/.48))
  spring12(bounce,settle,hz*1.16,zeta,dt)
  ride.bodyX=clamp(pitch.p,-xMax*1.31,xMax*1.22)
  ride.bodyZ=clamp(roll.p,-zMax*1.45,zMax*1.45)
  ride.bodyY=clamp(bounce.p,-stroke,stroke*.76)
  const shell=rig.shell
  shell.rotation.x=ride.bedX+ride.bodyX
  shell.rotation.z=ride.bedZ+ride.bodyZ
  secondary12(car,ride,dt,active,quiet?.matches,v)
  if(air)shell.position.y=ride.bodyY
  else support(car,ride,v,lift+.013*level,dt,active)
  ride.age+=dt
  ride.lastSpeed=v
 }
 function rival(o,dt,v,vx,air,lift,park,boost,slide,acc,remote){
  if(!o.rig||!o.visible||dt<=0)return
  const pose=o.rig.ride12??=rideState12(o.rig)
  const s=-o.position.z
  const reset=park||pose.coasting||clock<=0||!pose.age||abs(s-pose.lastD)>5
  pose.coasting=park
  const curvature=(slope(s+3)-slope(s-3))/6
  const rate=reset?0:clamp((v-pose.lastSpeed)/dt,-34,27)
  const sideways=reset?0:clamp((vx-pose.lastVX)/dt,-19,19)
  pose.lastVX=vx;pose.lastD=s
  if(reset){
   for(const w of pose.wheels)w.userData.lastRoad12=undefined
   pose.wasAir=false;pose.sliding=false;pose.liftRate=0;pose.lift=lift
  }
  // Corrections of delayed positions are not acceleration, wheel spin
  // or landing events. Use the filtered pose and the existing acceleration.
  const forward=Number.isFinite(acc)&&!reset ? .72*acc+.28*rate : rate
  advance(o,pose,dt,v,forward,sideways+curvature*v*v,air,lift,park||clock<=0,boost,slide,remote)
  if(park)pose.wasAir=false
 }
 function step(dt){
  if(dt<=0||paused&&!net||!hero.rig)return
  const rig=hero.rig,ride=rig.ride12??=rideState12(rig)
  const curve=(slope(d+3)-slope(d-3))/6
  const ay=ride.age?(roadVX-ride.lastVX)/dt:0
  const lateral=clamp(ay+speed*speed*curve,-24,24)
  ride.lastVX=roadVX
  const lift=rig.index===5?rig.shell.position.y:0
  advance(hero,ride,dt,speed,roadAccel,lateral,flight,lift,rules.servicing||clock<=0,nitro>0,sliding?slip:0)
  rig.details?.update(dt)
  sparks?.step(dt)
 }
 // Sliding metal keeps shedding sparks without a second impact or debit.
 function rub(point,side){
  const r=hero.rig?.ride12
  if(!r||!sparks||clock<(r.rubAt??0)||point.axle!==undefined)return
  const heading=slope(d)+angle+chassis48.pivot
  if(sparks.emit(point.atX,hill(point.atD)+.34,-point.atD,heading,speed,side,.12,false,true,false))
   r.rubAt=clock+.108
 }
 return {step,reset,impact,follow,rival,rub}
}

// Same shift points as the sound mixer. The instruments work with audio muted.
function readCluster(){
 if(Motor494.has(choice))return Motor494.read()
 const v=abs(speed),g=min(5,Math.floor(v/12)),ev=choice===4
 const load=keys.KeyW||keys.ArrowUp||controls.auto||nitro
 const rev=g?.36+min(1,(v-g*12)/12)*.64:min(1,v/12)
 return {km:Math.round(v*3.6),gear:speed<-.05?'R':ev?'D':'D'+(g+1),
  rpm:ev?min(1,v/60):.12+.8*rev+(load?.08:0)}
}

// Surface centres measured on the original meshes, in local car coordinates.
// A shallow domed lens and a separate polished bezel sit on each reflector.
function projectorCaps(shell,id){
 const config=shell.userData.stop6&&Coachwork.projectors(id)||[
  [[.678,.608,-1.855,.031,.031,0]],
  [[.678,.608,-1.855,.031,.031,0]],
  [[.551,.644,-2.058,.036,.014,.47],[.646,.663,-2.012,.034,.014,.51]],
  [[.59,.493,-2.144,.046,.045,.49],[.69,.529,-2.066,.038,.04,.62]],
  [[.644,.493,-2.24,.061,.017,.1]],
  [[.573,.569,-2.333,.071,.071,0],[.784,.569,-2.333,.069,.069,0]],
  [[.565,.551,-2.089,.039,.036,0],[.732,.551,-2.089,.039,.036,0]]
 ][id]
 const glass=new T.MeshPhysicalMaterial({color:0xc6e5ff,roughness:.055,clearcoat:1,
  clearcoatRoughness:.035,transparent:true,opacity:.28,depthWrite:false,envMapIntensity:1.4})
 const edge=lit(0x8695a1);edge.metalness=.89;edge.roughness=.17
 const cap=new T.InstancedMesh(new T.SphereGeometry(1,24,12),glass,config.length*2)
 const rim=new T.InstancedMesh(new T.TorusGeometry(1,.062,6,32),edge,config.length*2)
 const pose=new T.Object3D()
 let k=0
 for(const [x,y,z,w,h,yaw,pitch=0] of config)for(const side of [-1,1]){
  pose.position.set(x*side,y,z)
  pose.rotation.set(pitch,-yaw*side,0,'YXZ')
  pose.scale.set(w,h,h*.36);pose.updateMatrix();cap.setMatrixAt(k,pose.matrix)
  pose.scale.z=h;pose.updateMatrix();rim.setMatrixAt(k++,pose.matrix)
 }
 cap.name='Projector lenses';rim.name='Lens bezels'
 shell.add(cap,rim)
 // One optical centre per cluster, shared with the road and fog passes.
 const centre=new T.Vector3()
 for(const [x,y,z] of config){centre.x+=x;centre.y+=y;centre.z+=z}
 return centre.multiplyScalar(1/config.length)
}

// Coordinates in metres relative to the upper hinge. Use the same pads and travel
// in the car and in the inspection camera. Small fasteners only exist in close-up.
function castPad(parent,m,x,y,z,w,h,d,r){
 const a=w/2,b=h/2,s=new T.Shape()
 s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
 s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b)
 s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
 const bevel=min(.0015,d*.28)
 return mesh(parent,new T.ExtrudeGeometry(s,{depth:d,curveSegments:4,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel}),m,x,y,z)
}
function pedalAssembly(foot,id,detail){
 const classic=id===5,stock=id===3
 const steel=new T.MeshStandardMaterial({color:classic?0xd4bea1:0xafbac6,metalness:.63,roughness:.36})
 const rubber=matte(0x17181b),arm=lit(0x343b47),edge=lit(0x656e78)
 const accent=lit([0xd6f336,0xd02214,0xf6a826,0x697484,0x35cccc,0xc79956,0xbe2434][id])
 const pin=(p,m,x,y,z,r,h,n)=>{cyl(p,m,x,y,z,r,h,n).rotation.x=pi/2}
 if(detail){
  const felt=matte(0x282938)
  // Contact shade in footwell coordinates, shared by the carpet and tunnel.
  felt.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 feltPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
    feltPos=(modelMatrix*vec4(transformed,1.)).xyz;
    #include <project_vertex>`)
   s.fragmentShader='varying vec3 feltPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 p=feltPos;
    vec2 weave=floor((p.xy+p.z*vec2(.73,.41))*1670.);
    float fleck=fract(sin(dot(weave,vec2(123.14,67.1)))*9347.);
    float pocket=1.-smoothstep(.19,.31,abs(p.x));
    float seam=smoothstep(-.14,-.08,p.y)*smoothstep(-.095,-.042,p.z);
    float shade=exp(-dot((p.xy+vec2(.08,.036))*vec2(12.,9.),(p.xy+vec2(.08,.036))*vec2(12.,9.)));
    shade+=exp(-dot((p.xy-vec2(.10,-.04))*vec2(19.,7.),(p.xy-vec2(.10,-.04))*vec2(19.,7.)));
    outgoingLight*=(.25+.75*pocket)*(.39+.61*seam)*(.61+fleck*.73)*(1.-.86*shade);
    #include <opaque_fragment>`)
  }
  box(foot,felt,0,-.116,-.113,1,.62,.045)
  box(foot,felt,0,-.332,.15,.94,.04,.62)
  for(const s of [-1,1]){
   box(foot,felt,.324*s,-.133,.06,.12,.49,.59).rotation.z=.15*s
   stroke3(foot,rubber,.014,[.26*s,-.31,.45],[.26*s,-.31,0],[.26*s,-.22,-.077],[.26*s,.03,-.078])
  }
  const mat=group(foot,0,-.309,.162)
  mat.rotation.x=-pi/2
  castPad(mat,rubber,0,0,0,.49,.46,.004,.03)
  castPad(mat,arm,0,-.028,.005,.32,.196,.003,.022)
  for(let i=-9;i<=9;i++)box(mat,rubber,i*.016,-.028,.009,.012,.17,.003)
  for(const x of [-.23,.23])box(mat,accent,x,0,.005,.002,.398,.001)
  const rest=group(foot,-.189,-.21,.026)
  rest.rotation.x=-.58;rest.rotation.z=-.09
  castPad(rest,arm,0,0,0,.081,.224,.022,.014)
  castPad(rest,stock?rubber:edge,0,0,.023,.072,.211,.005,.012)
  for(let j=-5;j<=5;j++)castPad(rest,rubber,0,j*.016,.03,.055,.009,.003,.004)
  castPad(foot,arm,0,.01,-.074,.34,.105,.032,.016)
  cyl(foot,steel,0,0,0,.012,.31).rotation.z=pi/2
  for(const x of [-.152,.152])castPad(foot,rubber,x,0,-.06,.023,.069,.083,.01)
  for(const x of [-.13,.14])stroke3(foot,arm,.008,[x,0,-.04],[x,-.06,-.071],[x*.86,-.135,-.08])
 }
 return [-.054,.086].map((x,n)=>{
  const pivot=group(foot,x,0,0),w=n?(classic?.049:.058):[.105,.098,.105,.092,.114,.129,.11][id]
  const h=n?[.144,.15,.161,.129,.155,.166,.146][id]:classic?.064:.078
  pivot.name=n?'Accelerator':'Brake'
  pivot.rotation.x=-.31
  const dx=n?.019:-.019
  const lever=stroke3(pivot,arm,.012,[0,0,0],[0,-.074,-.005],[dx,-.131,-.009],[dx,-.211,.009])
  lever.scale.z=.72
  const pad=group(pivot,dx,n?-.207:-.198,.01)
  pad.rotation.z=n?-.054:.02
  if(collection?.cabins){
   Cabins.pad(pad,id,n)
   if(detail){
    cyl(pivot,edge,0,0,0,.023,.042).rotation.z=pi/2
    stroke3(pivot,edge,.003,[0,-.017,.009],[0,-.074,.005],[dx,-.131,.004],[dx,-.179,.011])
    for(const s of [-1,1]){
     cyl(pivot,rubber,s*.023,0,0,.025,.004,20).rotation.z=pi/2
     cyl(pivot,steel,s*.027,0,0,.017,.007,18).rotation.z=pi/2
    }
   }
   return pivot
  }
  castPad(pad,rubber,0,0,-.005,w,h,.011,.014)
  castPad(pad,stock?arm:steel,0,0,.007,w-.005,h-.005,.004,.012)
  if(detail){
   cyl(pivot,edge,0,0,0,.023,.042).rotation.z=pi/2
   stroke3(pivot,edge,.003,[0,-.017,.009],[0,-.074,.005],[dx,-.131,.004],[dx,-.179,.011])
   for(const s of [-1,1]){
    const px=s*(w/2-.012),py=s*(h/2-.012)
    pin(pad,arm,px,py,.012,.004,.002,24)
    pin(pad,steel,px,py,.013,.003,.002,16)
    pin(pad,rubber,px,py,.014,.0016,.001,6)
   }
   if(!stock)castPad(pad,accent,0,h/2-.011,.012,.019,.003,.001,.001)
  }
  const rows=n?7:3,cols=n?3:6
  if(detail&&[0,2,6].includes(id)){
   for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
    const u=(k-(cols-1)/2)*(w-.026)/(cols-1),v=(j-(rows-1)/2)*(h-.045)/(rows-1)
    pin(pad,arm,u,v,.012,.0068,.002,20)
    pin(pad,rubber,u,v,.014,.0054,.004,20)
   }
  }else{
   const face=group(pad)
   if(classic)face.rotation.z=pi/2
   const width=classic?h:w,height=classic?w:h,count=Math.max(3,Math.floor(height/.015))
   for(let j=0;j<count;j++){
    const y=(j-(count-1)/2)*(height-.037)/(count-1)
    castPad(face,rubber,0,y,.012,width-.019,classic&&n?.004:.007,.004,.003).rotation.z=id===4?.085:0
   }
  }
  return pivot
 })
}

function footwell42(shell,id){
 const foot=group(shell.userData.inside5||shell,shell.userData.seat7?.eye.x??[-.38,-.38,0,-.367,-.373,-.39,-.35][id],.51,id===2?-1.14:-.65)
 foot.name='Pedal box'
 const pedals=pedalAssembly(foot,id,false)
 return (dt,gas,brake)=>{
  // After crossing zero the same key drives in reverse. The opposite
  // direction first brakes the car. Mirror the priority in dynamics().
  if(shell.userData.seat7&&speed<-.05)[gas,brake]=[brake,gas&&!brake]
  pedals[0].rotation.x=damp(pedals[0].rotation.x,brake?-.04:-.31,22,dt)
  pedals[1].rotation.x=damp(pedals[1].rotation.x,gas&&!brake?-.085:-.31,19,dt)
 }
}

function vehicleDetails(shell,id){
 // R5 already contains its two pairs of bowls and the clear covers.
 // The generic cap coordinates put a second set of circles over them.
 const priora=!!shell.userData.stop5,port=shell.userData.outlet6
 // The outer R5 projector is the dipped lamp (see optics in priora.js).
 const projector=priora?new T.Vector3(.652,.491,-2.096):projectorCaps(shell,id)
 const pedals=footwell42(shell,id)
 const mist=group(shell)
 mist.name='Condensation'
 if(id!==4&&metro.quality){
  const offset=port?port[0]:priora?.514:[.12,.12,.57,.52,0,.65,.115][id]
  for(let j=0;j<8;j++){
   const puff=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xcddaea,transparent:true,depthWrite:false,opacity:0}))
   puff.position.x=(id===3?-1:j%2?1:-1)*offset+(port?port[3]:0)
   mist.add(puff)
  }
 }
 mist.visible=false
 return {mist,projector,update(dt){
  pedals(dt,clock>0&&(keys.KeyW||keys.ArrowUp||controls.auto),keys.KeyS||keys.ArrowDown)
  mist.visible=id!==4&&abs(speed)<8&&!nitro&&!rules.servicing&&!flight
  if(!mist.visible)return
  const v=abs(speed)
  mist.children.forEach((p,i)=>{
   const t=((clock*1.38+i*.379)%1+1)%1
   p.position.y=(port?port[1]:priora?.082+(shell.userData.flex12?.value.z||0):id===6?.21:.29)+t*t*.26
   p.position.z=(port?port[2]:[2.25,2.25,2.13,2.18,0,2.4,2.32][id])+t*(.52+v*.075)
   p.scale.setScalar((priora?.083:.13)+.52*t)
   p.material.opacity=.135*sin(pi*t)*(1-v/8)
  })
 }}
}
