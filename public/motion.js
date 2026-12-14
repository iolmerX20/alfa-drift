// Sprung mass in metres and radians. Keep tyre centres, collision bounds,
// drivetrain and network positions independent of visual suspension travel.
function suspension42(){
 const roll={p:0,v:0},pitch={p:0,v:0},bounce={p:0,v:0}
 let wasAir=false
 function spring(axis,target,hz,dt){
  const w=2*pi*hz
  for(let t=min(dt,.12);t>0;t-=1/120){
   const h=min(t,1/120)
   axis.v+=(w*w*(target-axis.p)-1.38*w*axis.v)*h
   axis.p+=axis.v*h
  }
 }
 function reset(){
  for(const axis of [roll,pitch,bounce])axis.p=axis.v=0
  wasAir=false
 }
 function step(dt){
  if(dt<=0||paused)return
  const air=!!flight,rig=hero.rig
  if(!rig)return
  const {wheel_fl:f,wheel_rl:r}=rig.wheels
  const hz=[2.7,2.35,2.6,2.15,2.8,1.65,2.25][rig.index]
  const front=d-f.position.z,rear=d-r.position.z
  // The wheelbase separates the two impulses from each road joint.
  function contact(s){
   const dist=s-16*Math.round(s/16)
   const joint=-.006*Math.exp(-dist*dist/.21)
   const curvature=hill(s)-hill(d)-(s-d)*Math.tan(grade(d))
   return clamp(curvature+joint,-.016,.016)
  }
  const a=contact(front),b=contact(rear),active=!air&&!rules.servicing
  if(wasAir&&!air)bounce.v=-.43
  wasAir=air
  spring(roll,active?bodyRoll:0,hz,dt)
  spring(pitch,active?bodyPitch+(a-b)/(front-rear):0,hz,dt)
  spring(bounce,active?(a+b)*.5:0,hz*1.15,dt)
  const shell=rig.shell
  const idle=rig.index===4||air||rules.servicing?0:.0013*cos(clock*75)*max(0,1-abs(speed)/9)
  shell.rotation.x=clamp(pitch.p,-.047,.039)
  shell.rotation.z=clamp(roll.p,-.076,.076)
  shell.position.y+=clamp(bounce.p,-.021,.015)+idle
  rig.details?.update(dt)
 }
 return {step,reset}
}

// Same shift points as the sound mixer. The instruments work with audio muted.
function readCluster(){
 const v=abs(speed),g=min(5,Math.floor(v/12)),ev=choice===4
 const load=keys.KeyW||keys.ArrowUp||controls.auto||nitro
 const rev=g?.36+min(1,(v-g*12)/12)*.64:min(1,v/12)
 return {km:Math.round(v*3.6),gear:speed<-.05?'R':ev?'D':'D'+(g+1),
  rpm:ev?min(1,v/60):.12+.8*rev+(load?.08:0)}
}

// Surface centres measured on the original meshes, in local car coordinates.
// A shallow domed lens and a separate polished bezel sit on each reflector.
function projectorCaps(shell,id){
 const config=[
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
 for(const [x,y,z,w,h,yaw] of config)for(const side of [-1,1]){
  pose.position.set(x*side,y,z)
  pose.rotation.y=-yaw*side
  pose.scale.set(w,h,h*.36);pose.updateMatrix();cap.setMatrixAt(k,pose.matrix)
  pose.scale.z=h;pose.updateMatrix();rim.setMatrixAt(k++,pose.matrix)
 }
 cap.name='Projector lenses';rim.name='Lens bezels'
 shell.add(cap,rim)
}

function footwell42(shell,id){
 const foot=group(shell,[-.38,-.38,-.395,-.367,-.373,-.39,-.35][id],.51,-.65)
 foot.name='Pedal box'
 const steel=lit(0x999fa2),rubber=matte(0x191a1c)
 steel.metalness=.78;steel.roughness=.31
 const pedals=[-.063,.083].map((x,n)=>{
  const pivot=group(foot,x,0,0),w=n?.056:.097,h=n?.142:.072
  pivot.name=n?'Accelerator':'Brake'
  const pieces=[[0,-.092,0,.019,.206,.014],[0,-.2,.014,w,h,.009]]
  for(let j=-2;j<=2;j++)pieces.push([0,-.2+j*h*.17,.021,w*.77,.006,.006])
  const batch=new T.InstancedMesh(cube,steel,pieces.length),pose=new T.Object3D()
  pieces.forEach(([x,y,z,w,h,d],i)=>{
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix()
   batch.setMatrixAt(i,pose.matrix);batch.setColorAt(i,i<2?new T.Color(0xffffff):rubber.color)
  })
  pivot.add(batch);pivot.rotation.x=-.31
  return pivot
 })
 return (dt,gas,brake)=>{
  pedals[0].rotation.x=damp(pedals[0].rotation.x,brake?-.04:-.31,22,dt)
  pedals[1].rotation.x=damp(pedals[1].rotation.x,gas&&!brake?-.085:-.31,19,dt)
 }
}

function vehicleDetails(shell,id){
 projectorCaps(shell,id)
 const pedals=footwell42(shell,id)
 const mist=group(shell)
 mist.name='Condensation'
 if(id!==4&&metro.quality){
  const offset=[.12,.12,.57,.52,0,.65,.115][id]
  for(let j=0;j<8;j++){
   const puff=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xcddaea,transparent:true,depthWrite:false,opacity:0}))
   puff.position.x=(id===3?-1:j%2?1:-1)*offset
   mist.add(puff)
  }
 }
 mist.visible=false
 return {mist,update(dt){
  pedals(dt,clock>0&&(keys.KeyW||keys.ArrowUp||controls.auto),keys.KeyS||keys.ArrowDown)
  mist.visible=id!==4&&abs(speed)<8&&!nitro&&!rules.servicing&&!flight
  if(!mist.visible)return
  const v=abs(speed)
  mist.children.forEach((p,i)=>{
   const t=((clock*1.38+i*.379)%1+1)%1
   p.position.y=(id===6?.21:.29)+t*t*.26
   p.position.z=[2.25,2.25,2.13,2.18,0,2.4,2.32][id]+t*(.52+v*.075)
   p.scale.setScalar(.13+.52*t)
   p.material.opacity=.135*sin(pi*t)*(1-v/8)
  })
 }}
}
