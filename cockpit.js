// The cockpit has a fixed lens independent of the racing camera's speed FOV.
// In these local coordinates one unit spans the screen height at z = -1.
function buildLegacyCockpit(){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(53.13,1,.04,5)
 scene.add(weather.irradiance.inside)
 const body=group(scene),dash=group(body,0,0,-1),metal=lit(0x696d75)
 const leather=matte(0x151820),vinyl=matte(0x292c34),trim=lit(0x353c44)
 const recess=matte(0x06080c),edge=lit(0xb9c0c6),band=lit(0xcf2e24),thread=un(0xeca014)
 const blue=add(scene,new T.DirectionalLight(0xb7dcff,2.4),-2,4,1)
 const following=add(scene,new T.DirectionalLight(0xb7dcff,0),0,.28,1)
 const spill=add(scene,new T.PointLight(0x00ceff,1,2),.5,.1,-.8)
 add(scene,new T.HemisphereLight(0xbcdcff,0xe48587,1.14))
 add(scene,new T.DirectionalLight(0xff3e1a,1.1),1,-1,.3)
 const grain=metallicGrain.clone()
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(5,2);grain.needsUpdate=true
 for(const m of [leather,vinyl]){m.bumpMap=grain;m.bumpScale=.0021;m.roughness=.69}
 metal.metalness=.72;trim.roughness=.23
 // Reuse the paint probe. Only the polished edges see a sharp reflection.
 for(const [m,strength] of [[metal,.84],[edge,.71],[trim,.48],[leather,.16],[vinyl,.24]])varnish(m,strength)
 surfaceFinish(vinyl,'vinyl')
 surfaceFinish(leather,'leather')
 const brushed=metallicGrain.clone()
 brushed.repeat.set(.75,13);brushed.needsUpdate=true
 metal.roughnessMap=brushed;metal.bumpMap=brushed;metal.bumpScale=.00042
 const dim=add(scene,new T.PointLight(0x9de8ff,.018,.54),0,-.238,-.662)
 const glint=new T.MeshPhysicalMaterial({color:0x9bc7e8,roughness:.08,metalness:.28,clearcoat:1,transparent:true,opacity:.18,depthWrite:false})
 varnish(glint,2.1)
 function hoop(p,m,x,y,z,r,thick,arc=2*pi){
  return mesh(p,new T.TorusGeometry(r,thick,10,80,arc),m,x,y,z)
 }
 function rounded(p,m,x,y,z,w,h,depth,r=.014){
  const u=w/2-r,v=h/2-r,shape=new T.Shape()
  shape.moveTo(-u,-v-r);shape.lineTo(u,-v-r);shape.absarc(u,-v,r,-pi/2,0)
  shape.lineTo(u+r,v);shape.absarc(u,v,r,0,pi/2)
  shape.lineTo(-u,v+r);shape.absarc(-u,v,r,pi/2,pi)
  shape.lineTo(-u-r,-v);shape.absarc(-u,-v,r,pi,1.5*pi)
  return mesh(p,new T.ExtrudeGeometry(shape,{depth,bevelSegments:3,bevelSize:.002,bevelThickness:.002,curveSegments:5}),m,x,y,z)
 }
 // Cowl, curved dash, rim light and the stitched upper seam.
 oval(dash,vinyl,0,-.517,-.201,1.85,.27,.189)
 box(dash,leather,0,-.56,-.027,3.8,.59,.19)
 for(const [m,y,r] of [[leather,-.266,.019],[metal,-.282,.004],[thread,-.288,.0012],[recess,-.304,.014]]){
  stroke3(dash,m,r,[-1.42,y-.046,.08],[-.66,y-.009,.061],[-.28,y,0],[.18,y-.024,.042],[.83,y+.016,.052],[1.45,y,.09])
 }
 const hood=group(dash,0,-.299,.074)
 rounded(hood,recess,0,0,0,.443,.208,.039,.066)
 oval(hood,leather,0,.033,-.03,.236,.079,.087)
 oval(hood,recess,0,.036,.012,.219,.074,.054)
 const gauges=tex(1024,352,()=>{});gauges.generateMipmaps=false;gauges.minFilter=T.LinearFilter
 const display=panel(hood,gauges,0,.006,.091,.368,.1265)
 display.rotation.x=-.09
 // A recessed binnacle, stepped lips and real curved instrument covers.
 const lens=mesh(hood,new T.SphereGeometry(1,36,16,0,Math.PI),glint,0,.007,.103)
 lens.scale.set(.184,.072,.012)
 const glowStrip=un(0xffffff)
 for(const s of [-1,1]){
  const lip=group(hood,s*.117,.015,.069)
  hoop(lip,leather,0,0,0,.075,.011,pi)
  hoop(lip,trim,0,0,.009,.071,.003,pi)
  box(dash,glowStrip,s*.612,-.236,.058,.69,.0023,.003)
  for(let n=0;n<7;n++)box(dash,recess,s*(.297+.018*n),-.245,-.058,.01,.004,.094).rotation.y=-s*.18
 }
 const roundDials=group(hood)
 for(const s of [-1,1]){
  hoop(roundDials,metal,s*.114,.006,.103,.063,.0034)
  hoop(roundDials,edge,s*.114,.006,.107,.061,.00084)
  cyl(roundDials,metal,s*.114,.006,.108,.006,.008,20).rotation.x=pi/2
  hoop(roundDials,recess,s*.114,.006,.093,.06,.0024)
 }
 const trimStrip=group(dash)
 for(const s of [-1,1]){
  const rail=group(trimStrip,s*.581,-.294,.099)
  box(rail,trim,0,0,0,.683,.101,.016)
  box(rail,metal,0,.051,.003,.681,.004,.018)
  box(rail,thread,0,-.05,.004,.68,.002,.013)
  const weave=panel(rail,carbonTwill,0,0,.012,.677,.091)
  weave.material.color.set(0x9ca8b9)
 }
 const vents=group(dash),fan=group(dash),tablet=group(dash)
 for(const x of [-.333,.326,.47]){
  const v=group(vents,x,-.324,.118)
  oval(v,recess,0,0,0,.067,.067,.018)
  hoop(v,metal,0,0,.02,.064,.006)
  hoop(v,trim,0,0,.021,.054,.003)
  for(let n=-3;n<=3;n++)box(v,trim,0,n*.013,.023,2*Math.sqrt(.00278-(n*.013)**2),.004,.012).rotation.x=.32
  box(v,edge,0,0,.029,.03,.008,.01)
 }
 for(const x of [-.35,.395]){
  rounded(fan,metal,x,-.32,.115,.22,.102,.018,.012)
  rounded(fan,recess,x,-.32,.137,.209,.092,.004,.012)
  for(let n=-3;n<=3;n++)box(fan,trim,x,-.34+n*.011,.148,.194,.005,.01)
  box(fan,metal,x,-.32,.15,.009,.093,.01)
  box(fan,edge,x+.043,-.32,.153,.028,.008,.01)
 }
 const info=tex(512,256,g=>{
  g.fillStyle='#061421';g.fillRect(0,0,512,256)
  g.strokeStyle='#294050';g.lineWidth=3
  for(let k=0;k<32;k++){
   g.beginPath();g.moveTo(-50+k*21,0);g.lineTo(k*21-46,120);g.lineTo(k*21+68,256);g.stroke()
   g.beginPath();g.moveTo(0,k*17-80);g.lineTo(512,k*17+10);g.stroke()
  }
  g.strokeStyle='#53faea';g.lineWidth=10;g.beginPath();g.moveTo(60,220);g.lineTo(135,148);g.lineTo(247,167);g.lineTo(340,105);g.lineTo(475,55);g.stroke()
  g.font='bold 34px Arial';g.fillStyle='white';g.fillText('TOKYO     /     6.4 km',24,60)
 })
 rounded(tablet,recess,.386,-.352,.109,.346,.192,.03,.012)
 panel(tablet,info,.386,-.352,.142,.332,.166)
 const hoopGroup=group(body,0,-.338,-.685)
 const ring=group(hoopGroup);ring.rotation.x=-.24
 const grip=leather.clone()
 varnish(grip,.22)
 surfaceFinish(grip,'leather')
 hoop(ring,grip,0,0,.01,.17,.0187)
 hoop(ring,trim,0,0,.026,.162,.0015)
 const stitch=group(ring)
 const threadMesh=new T.InstancedMesh(cube,thread,124),stitchPose=new T.Object3D()
 for(let n=0;n<124;n++){
  const a=pi*n/62
  stitchPose.position.set(.16*cos(a),.16*sin(a),.027)
  stitchPose.rotation.z=a+.33;stitchPose.scale.set(.00115,.0048,.0016)
  stitchPose.updateMatrix();threadMesh.setMatrixAt(n,stitchPose.matrix)
 }
 stitch.add(threadMesh)
 const centerMark=hoop(ring,band,0,0,.01,.17,.0195,.09)
 centerMark.rotation.z=pi/2-.045
 for(const s of [-1,1]){
  oval(ring,leather,s*.151,.05,.009,.022,.049,.021).rotation.z=s*.42
  const arm=group(ring,s*.098,.01,.008)
  arm.rotation.z=s*.19
  rounded(arm,metal,0,0,0,.13,.057,.015,.016)
  rounded(arm,recess,0,0,.018,.092,.041,.005,.01)
  for(let n=-1;n<=1;n++)box(arm,n===1?band:trim,n*.022,0,.026,.016,.027,.004)
 }
 oval(ring,leather,0,.009,.019,.081,.069,.026)
 hoop(ring,metal,0,.012,.044,.032,.002)
 const badge=tex(128,128,g=>{g.fillStyle='#0a0b0d';g.fillRect(0,0,128,128);g.fillStyle='white';g.font='900 italic 68px Arial';g.fillText('A',37,80);g.fillRect(34,90,52,7)})
 mesh(ring,new T.CircleGeometry(.03,40),new T.MeshBasicMaterial({map:badge}),0,.012,.047)
 anchorArms(furryGrip(ring,.17,.01),1.44)
 const pillars=[]
 for(const s of [-1,1]){
  const p=group(body);pillars.push(p)
  for(const [x,r,m] of [[.023,.049,leather],[-.018,.011,trim],[-.025,.004,metal]]){
   stroke3(p,m,r,[s*(x-.163),.59,0],[s*(x-.131),.451,0],[s*(x+.021),-.166,.034],[s*(x+.04),-.36,.09])
  }
 }
 const rear=new T.PerspectiveCamera(23,4.32,.1,142)
 const reflection=new T.WebGLRenderTarget(384,88)
 const mount=group(body)
 const support=box(mount,recess,0,.084,-.014,.016,.15,.023)
 rounded(mount,leather,0,0,-.016,.246,.064,.016,.008)
 const glass=panel(mount,reflection.texture,0,0,.004,.237,.0548)
 glass.scale.x*=-1;glass.material.side=T.DoubleSide;glass.material.color.set(0xa6c0d0)
 const hanger=group(mount,-.04,-.032,0)
 hoop(hanger,edge,0,-.004,0,.006,.0011)
 stroke3(hanger,recess,.0011,[0,0,0],[0,-.032,0],[0,-.069,0])
 for(let n=0;n<12;n++)oval(hanger,n%2?edge:0xe7d5bc,0,-.01-n*.0047,0,.00175,.0022,.00175)
 const plush=group(hanger,0,-.102,.003),fur=matte(0xfa1820)
 plush.scale.setScalar(.091)
 oval(plush,fur,0,.01,0,.365,.4,.257)
 for(const s of [-1,1]){
  oval(plush,fur,s*.207,.32,0,.081,.114,.091).rotation.z=-s*.39
  oval(plush,fur,s*.339,-.048,.025,.089,.129,.094).rotation.z=s*.39
  oval(plush,fur,s*.15,-.326,0,.115,.104,.099)
  oval(plush,ivory,s*.1,.112,.246,.062,.047,.021)
  oval(plush,recess,s*.095,.115,.27,.028,.033,.014)
  oval(plush,0xffffff,s*.094+.009,.132,.284,.008,.008,.005)
 }
 stroke3(plush,recess,.011,[-.102,.029,.255],[-.02,-.005,.263],[.108,.045,.253])
 const monogram=tex(96,96,g=>{g.fillStyle='white';g.font='900 83px Arial';g.fillText('А',18,72);g.fillRect(18,77,60,8)})
 const icon=panel(plush,monogram,0,.232,.231,.148,.148)
 icon.material.transparent=true
 icon.rotation.x=-.36
 const furUniform=combFur(plush,fur);furUniform.gust.value=.06
 let lastDigits='',frame=0,lastD=-100,angle=0,vel=0,lean=0,rate=0,stamp=0
 function paint(){
  const {km,rpm,gear:gearText}=readCluster()
  const key=[choice,km,gearText,Math.round(rpm*50),Math.floor(fuel),Math.floor(damage*100),lapOf(d),laps,paintHex(hero,choice)].join()
  if(key===lastDigits)return
  lastDigits=key
  const g=gauges.image.getContext('2d'),electric=choice===4,lada=choice===3
  const hue=['#f8f8fc','#ffcc1a','#ff8045','#acff9b','#6ef5ff','#ffdf91','#ff7352'][choice]
  g.fillStyle='#05080b';g.fillRect(0,0,1024,352)
  g.textAlign='center'
  function text(str,x,y,size,color){
   g.font='bold '+size+'px Arial';g.fillStyle=color;g.fillText(str,x,y)
  }
  if(electric){
   // The Roadster has a nearly square centre screen.
   g.scale(1024/352,1)
   g.fillStyle='#0c1b21';g.fillRect(0,0,352,352)
   text('ROADSTER',176,47,21,hue)
   text(km,176,169,110,'#ffffff')
   text('KM/H',176,204,18,hue)
   text(gearText,176,259,36,'#ffffff')
   for(let i=0;i<30;i++){
    g.fillStyle=i<rpm*30?hue:'#213039';g.fillRect(29+i*10,293,7,17)
   }
   g.resetTransform();gauges.needsUpdate=true
   return
  }
  {
   for(const [x,read,label] of [[195,rpm,'×1000'],[829,km/320,'km/h']]){
    g.save();g.translate(x,176)
    const face=g.createRadialGradient(0,0,2,0,0,158)
    face.addColorStop(0,'#1c2430');face.addColorStop(.8,'#0c1015');face.addColorStop(1,'#21333a')
    g.fillStyle=face;g.beginPath();g.arc(0,0,163,0,2*pi);g.fill()
    for(let i=0;i<=40;i++){
     const a=pi*(.75+i*.0375)
     g.save();g.rotate(a);g.fillStyle=i>32&&x<512?'#ff3e37':hue
     g.fillRect(i%5?137:126,-2,i%5?14:25,i%5?2.5:5);g.restore()
     if(i%5===0)text(x<512?i/5:i*8,105*cos(a),105*sin(a)+10,27,'#ebf8ff')
    }
    text(label,0,69,21,hue)
    g.shadowColor='#ff4929';g.shadowBlur=10
    g.rotate(pi*(.75+1.5*read));g.fillStyle='#ff4026';g.fillRect(-18,-4,156,8);g.restore()
   }
  }
  if(choice===6)text('ANTONS CAR',512,35,22,hue)
  text(km,512,choice===5?236:202,134,'#ffffff');text('KM/H',512,choice===5?268:242,29,hue)
  text(gearText,512,86,43,hue)
  for(let i=0;i<fuelLimit(choice)/32;i++){
   g.fillStyle=fuel>=(i+1)*32?hue:'#394553';g.fillRect(517+(i-fuelLimit(choice)/64)*69,287,59,13)
  }
  text('LAP '+lapOf(d)+'/'+laps,404,334,24,'#b4d2ec')
  text(Math.round((1-damage)*100)+'%',614,334,24,damage>=.75?'#ff4929':hue)
  glowStrip.color.set(hue).multiplyScalar(.62)
  dim.color.set(hue)
  gauges.needsUpdate=true
  roundDials.visible=!electric;fan.visible=lada||choice===2
  tablet.visible=electric;vents.visible=!fan.visible&&!electric
  band.color.set(lada?0x283532:paintHex(hero,choice));thread.color.set(hue)
  trimStrip.visible=!lada;stitch.visible=!lada;centerMark.visible=!lada
  vinyl.color.set([0x22252c,0x26222a,0x343b45,0x24232a,0x202530,0x54283a,0x211d20][choice])
  ring.scale.y=electric?.9:1
 }
 const interiors=new Map()
 const looking=new T.PerspectiveCamera()
 function draw(edit){
  function cameraFor(base){
   if(edit?.shot!=='driver')return base
   looking.copy(base,false)
   edit.cabin(looking);looking.updateProjectionMatrix()
   return looking
  }
  following.intensity=drivingLights.glare*3.1
  following.position.x=drivingLights.side
  eye.aspect=C.aspect;eye.updateProjectionMatrix()
  const ratio=eye.aspect
  pillars.forEach((v,i)=>{v.position.set((i?1:-1)*ratio*.5,0,-1)})
  const compact=ratio<.87,k=compact?.65:.92
  mount.scale.setScalar(k);mount.position.set(.66*min(.42,ratio*(compact?.18:.237)),.66*(compact?.294:.338),-.66)
  hoopGroup.scale.setScalar(compact?.77:.93)
  hood.position.y=compact?-.259:-.278
  hoopGroup.position.y=compact?-.228:-.222
  lens.rotation.y=angle*.04
  dim.intensity=.012+.007*(nitro?1:.1)
  const dt=paused?0:clamp(clock-stamp,0,.06)
  if(stamp>clock){angle=vel=lean=rate=0;lastD=-100}
  stamp=clock
  const pull=clamp(-yaw*speed*.025-lateralSpeed*.024-rack*.13,-.74,.74)
  vel+=dt*(56*(pull-angle)-5*vel)
  angle+=dt*vel
  rate+=dt*(49*(clamp(roadAccel*.017,-.41,.4)-lean)-5.8*rate)
  lean+=dt*rate
  const ride=hero.rig?.ride12
  hanger.rotation.set(ride?.pendantX.p??lean,0,ride?.pendantZ.p??angle)
  plush.rotation.y=-.32-angle*.65+.16*sin(clock*2.7);furUniform.phase.value=clock
  // Keep both grips in frame at parking lock. Road wheels use full steering.
  hoopGroup.rotation.z=choice===3?-wheelAngle*3.16:-.43*Math.tanh(wheelAngle*3.16/.43)
  const shell=hero.rig?.shell
  body.rotation.z=-(shell?.rotation.z??bodyRoll)*.46
  body.position.y=ride?(ride.bodyY*.17+ride.bodyX*.077+ride.ripple*.16):bodyPitch*.077
  spill.color.copy(weather.tint)
  spill.intensity=.16+.18*(.5+.5*cos(d*pi/8));blue.intensity=zone(d)===3?1.12:2.12
  streetLight?.cabin(blue,spill)
  mount.visible=choice!==5||ratio<.58
  const imported=choice>=3&&choice<=5
  dash.visible=hoopGroup.visible=!imported
  for(const post of pillars)post.visible=!imported
  for(const item of interiors.values())item.root.visible=false
  let cabin
  paint()
  if(imported){
   if(!interiors.has(choice)){
    const item=blenderCabin(choice,reflection.texture,gauges)
    interiors.set(choice,item);scene.add(item.root)
   }
   cabin=interiors.get(choice)
   cabin.root.visible=true
   cabin.update(ratio,hoopGroup.rotation.z)
   cabin.eye.rotation.z=(shell?.rotation.z??0)*.32
   cabin.eye.position.y-=(shell?.position.y??0)*.18
   spill.intensity=.095
  }
  // Render behind the car on a reduced cadence. The cabin is in a separate
  // scene so the mirror can't sample itself.
  if((frame++%4===0&&abs(lastD-d)>.01)||abs(d-lastD)>12){
   lastD=d
   const dir=-hero.rotation.y
   rear.position.set(hero.position.x,hero.position.y+1.28,hero.position.z)
   rear.lookAt(rear.position.x-sin(dir)*12,rear.position.y-.59-12*grade(d),rear.position.z+12*cos(dir))
   streetRoad?.auxiliary(1)
   try{R.setRenderTarget(reflection);R.render(S,rear)}
   finally{R.setRenderTarget(null);streetRoad?.auxiliary(0)}
  }
  const clear=R.autoClear
  R.autoClear=false
  try{
   R.clearDepth()
   if(cabin){
    body.visible=false;R.render(scene,cameraFor(cabin.eye));body.visible=true
    R.clearDepth()
    cabin.root.visible=false
   }
   R.render(scene,cameraFor(eye))
  }finally{R.autoClear=clear}
 }
 return {draw,ring:hoopGroup,hanger,plush,dispose(){
  scene.remove(weather.irradiance.inside)
  FleetResources.release(scene)
  grain.dispose();brushed.dispose();reflection.dispose()
 }}
}
