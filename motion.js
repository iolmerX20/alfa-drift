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
   p.position.y=(port?port[1]:priora?.082:id===6?.21:.29)+t*t*.26
   p.position.z=(port?port[2]:[2.25,2.25,2.13,2.18,0,2.4,2.32][id])+t*(.52+v*.075)
   p.scale.setScalar((priora?.083:.13)+.52*t)
   p.material.opacity=.135*sin(pi*t)*(1-v/8)
  })
 }}
}
