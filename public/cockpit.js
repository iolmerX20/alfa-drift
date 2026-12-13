// The cockpit has a fixed lens independent of the racing camera's speed FOV.
// In these local coordinates one unit spans the screen height at z = -1.
function buildCockpit(){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(53.13,1,.04,5)
 const body=group(scene),dash=group(body,0,0,-1),metal=lit(0x696d75)
 const leather=matte(0x151820),vinyl=matte(0x292c34),trim=lit(0x353c44)
 const recess=matte(0x06080c),edge=lit(0xb9c0c6),band=lit(0xcf2e24),thread=un(0xeca014)
 const blue=add(scene,new T.DirectionalLight(0xb7dcff,2.4),-2,4,1)
 const spill=add(scene,new T.PointLight(0x00ceff,1,2),.5,.1,-.8)
 add(scene,new T.HemisphereLight(0xbcdcff,0xe48587,1.14))
 add(scene,new T.DirectionalLight(0xff3e1a,1.1),1,-1,.3)
 const grain=metallicGrain.clone()
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(5,2);grain.needsUpdate=true
 for(const m of [leather,vinyl]){m.bumpMap=grain;m.bumpScale=.0021;m.roughness=.69}
 metal.metalness=.72;trim.roughness=.23
 // Reuse the paint probe. Only the polished edges see a sharp reflection.
 for(const [m,strength] of [[metal,.84],[edge,.71],[trim,.48],[leather,.16],[vinyl,.24]])varnish(m,strength)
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
 hoop(ring,leather,0,0,.01,.17,.0187)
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
  const km=Math.round(speed*3.6),rpm=speed<.1?.08:.29+(speed%12)/17
  const key=[choice,km,Math.round(rpm*50),Math.floor(fuel),Math.floor(damage*100),lapOf(d),laps,paintHex(hero,choice)].join()
  if(key===lastDigits)return
  lastDigits=key
  const g=gauges.image.getContext('2d'),electric=choice===4,lada=choice===3
  const hue=['#f8f8fc','#ffcc1a','#ff8045','#acff9b','#6ef5ff','#ffdf91','#ff7352'][choice]
  g.fillStyle='#05080b';g.fillRect(0,0,1024,352)
  g.textAlign='center'
  function text(str,x,y,size,color){
   g.font='bold '+size+'px Arial';g.fillStyle=color;g.fillText(str,x,y)
  }
  if(!electric){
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
  }else{
   text('POWER',166,178,38,hue);text('ORBIT',856,178,38,hue)
   for(let i=0;i<55;i++){g.fillStyle=i<km/5?hue:'#293441';g.fillRect(72+i*16,265,12,16)}
  }
  if(choice===6)text('ANTONS CAR',512,35,22,hue)
  text(km,512,202,134,'#ffffff');text('KM/H',512,242,29,hue)
  text(electric?'D':('D'+Math.min(6,1+Math.floor(speed/12))),512,86,43,hue)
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
 // The convertible has no roof. Its narrow chrome frame, wheel and ivory
 // upholstery match the exterior. Build this only on first use.
 let classic
 function buildClassic(){
  const root=group(body),fascia=group(root,0,0,-1)
  const wine=lit(0x651532),cream=lit(0xffe6bc),gold=lit(0xffbc62),fur=matte(0xef111c)
  wine.bumpMap=grain;wine.bumpScale=.0014
  for(const m of [wine,cream,gold])varnish(m,.46)
  const rail=group(body)
  for(const [m,y,h,z] of [[wine,-.39,.32,-1.06],[cream,-.39,.19,-1.01],[metal,-.28,.074,-1],[edge,-.236,.006,-.993],[gold,-.322,.004,-.992]]){
   box(rail,m,0,y,z,4,h,.018)
  }
  oval(rail,wine,0,-.268,-1.05,2,.055,.091)
  // Wide, backlit sweep dial. Only the needle moves during the race.
  rounded(fascia,wine,0,-.294,.014,.512,.17,.029,.048)
  rounded(fascia,edge,0,-.292,.045,.484,.133,.008,.031)
  rounded(fascia,recess,0,-.292,.055,.474,.123,.006,.028)
  const scale=tex(1024,240,g=>{
   const grad=g.createLinearGradient(0,0,0,240)
   grad.addColorStop(0,'#101722');grad.addColorStop(.6,'#233034');grad.addColorStop(1,'#080c0f')
   g.fillStyle=grad;g.fillRect(0,0,1024,240)
   g.textAlign='center';g.fillStyle='#ffedc5';g.font='bold 34px Arial'
   for(let i=0;i<=60;i++){
    const x=42+i*940/60,y=24+26*((i-30)/30)**2
    g.fillRect(x-2,y,i%5?2:5,i%5?14:28)
    if(i%5===0)g.fillText(i*4,x,y+65)
   }
   g.fillStyle='#ffc882';g.font='bold 28px Arial';g.fillText('K M / H',512,144)
   g.fillStyle='#0c1012';g.fillRect(340,162,344,68)
   g.fillStyle='#ffdbab';g.font='bold 40px monospace';g.fillText('6 4   S S',512,209)
  })
  panel(fascia,scale,0,-.292,.063,.346,.102)
  const needle=box(fascia,un(0xff4728),0,-.274,.067,.004,.046,.002)
  const light=un(0x8df5d0)
  for(const s of [-1,1]){
   box(fascia,s===1?light:gold,s*.126,-.32,.066,.044,.004,.002)
   hoop(fascia,edge,s*.295,-.278,.036,.034,.004)
   oval(fascia,recess,s*.295,-.278,.031,.033,.033,.004)
   for(let i=-2;i<=2;i++)box(fascia,metal,s*.295,-.278+i*.01,.038,.049,.003,.004)
  }
  for(const s of [-1,1]){
   const lower=group(rail,s*.58,-.407,-.97)
   rounded(lower,wine,0,0,0,.57,.112,.014,.026)
   rounded(lower,metal,0,0,.014,.548,.094,.005,.019)
   rounded(lower,cream,0,0,.02,.539,.085,.003,.016)
   oval(lower,edge,0,.015,.025,.038,.009,.006)
  }
  const radioFace=tex(512,96,g=>{
   g.fillStyle='#171715';g.fillRect(0,0,512,96)
   g.fillStyle='#ffdfa1';g.font='bold 32px Arial';g.fillText('88   92   96   100   104   108',17,79)
   for(let i=0;i<49;i++)g.fillRect(16+i*10,8,2,i%4?13:24)
   g.fillStyle='#ff4728';g.fillRect(177,4,5,86)
  })
  rounded(fascia,edge,.49,-.29,.015,.263,.093,.017)
  panel(fascia,radioFace,.49,-.272,.037,.164,.031)
  for(const x of [.385,.595])oval(fascia,metal,x,-.277,.046,.016,.016,.015)
  for(let i=-2;i<=2;i++)box(fascia,recess,.49+i*.031,-.312,.046,.027,.014,.022)
  const wheel=group(root,0,-.292,-.72),spin=group(wheel)
  wheel.rotation.x=-.19
  hoop(spin,cream,0,0,0,.155,.01)
  hoop(spin,gold,0,0,.01,.155,.0013)
  hoop(spin,edge,0,0,.014,.094,.0032)
  for(const a of [0,pi,-pi/2]){
   const arm=group(spin);arm.rotation.z=a
   box(arm,metal,.083,0,.006,.137,.018,.012)
   box(arm,gold,.083,0,.013,.126,.003,.002)
  }
  oval(spin,edge,0,0,.017,.041,.041,.016)
  hoop(spin,gold,0,0,.031,.029,.002)
  mesh(spin,new T.CircleGeometry(.027,40),new T.MeshBasicMaterial({map:badge}),0,0,.034)
  const grip=group(wheel)
  for(const s of [-1,1]){
   oval(grip,fur,s*.164,-.055,.052,.034,.076,.033).rotation.z=s*.16
   oval(grip,fur,s*.15,.016,.013,.033,.041,.035)
   oval(grip,fur,s*.126,.006,.035,.017,.024,.016).rotation.z=s*.49
  }
  const posts=[-1,1].map(s=>{
   const post=group(body)
   for(const [m,x,r] of [[metal,0,.018],[edge,-.016,.005],[recess,.02,.004]])
    stroke3(post,m,r,[s*(x-.113),.42,0],[s*(x-.084),.31,0],[s*x,-.228,0])
   return post
  })
  const frame=box(body,edge,0,.412,-1,1,.014,.02)
  return {root,rail,posts,frame,spin,grip,needle,light}
 }
 function driveClassic(ratio){
  classic??=buildClassic()
  const {root,rail,posts,frame,spin,grip,needle,light}=classic
  const k=clamp(ratio/.81,.48,1)
  root.scale.set(k,k,1);root.position.y=-.23*(1-k)
  frame.scale.x=ratio-.074
  posts.forEach((v,i)=>v.position.set((i?1:-1)*(.5*ratio+.075),0,-1))
  spin.rotation.z=-wheelAngle*3.16
  grip.rotation.z=clamp(spin.rotation.z,-.54,.54)
  needle.position.x=.318*(clamp(speed*3.6/240,0,1)-.5)
  needle.position.y=-.272-.011*(needle.position.x/.159)**2
  light.color.set(raised?0xd383ff:0x8df5d0)
 }
 function draw(){
  eye.aspect=C.aspect;eye.updateProjectionMatrix()
  const ratio=eye.aspect
  pillars.forEach((v,i)=>{v.position.set((i?1:-1)*ratio*.5,0,-1)})
  const compact=ratio<.87,k=compact?.65:.92
  mount.scale.setScalar(k);mount.position.set(.66*min(.42,ratio*(compact?.255:.237)),.66*(compact?.294:.338),-.66)
  hoopGroup.scale.setScalar(compact?.865:1)
  hood.position.y=compact?-.259:-.278
  hoopGroup.position.y=compact?-.329:-.35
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
  hanger.rotation.set(lean,0,angle+.012*sin(clock*11)+.13*impactFlash*sin(clock*51))
  plush.rotation.y=-.32-angle*.65+.16*sin(clock*2.7);furUniform.phase.value=clock
  hoopGroup.rotation.z=-wheelAngle*3.16
  body.rotation.z=-bodyRoll*.46;body.position.y=bodyPitch*.077+.0017*sin(d*1.72)
  spill.color.set(zone(d)===3?0xffab5d:sin(d*.063)>0?0xff345a:0x50caff)
  spill.intensity=.16+.18*(.5+.5*cos(d*pi/8));blue.intensity=zone(d)===3?1.12:2.12
  const convertible=choice===5
  dash.visible=hoopGroup.visible=!convertible
  for(const post of pillars)post.visible=!convertible
  support.position.y=.084;support.scale.y=.15
  if(convertible){
   driveClassic(ratio)
   const size=min(.83,ratio*1.04)
   const stem=(.412-(compact?.265:.314))*.66/size
   support.position.y=stem*.5;support.scale.y=stem
   mount.scale.setScalar(size)
   mount.position.set(.66*min(.42,ratio*.205),.66*(compact?.265:.314),-.66)
  }else paint()
  if(classic){
   const {root,rail,posts,frame}=classic
   root.visible=rail.visible=frame.visible=convertible
   for(const post of posts)post.visible=convertible
  }
  // Render behind the car on a reduced cadence. The cabin is in a separate
  // scene so the mirror can't sample itself.
  if((frame++%4===0&&abs(lastD-d)>.01)||abs(d-lastD)>12){
   lastD=d
   const dir=-hero.rotation.y
   rear.position.set(hero.position.x,hero.position.y+1.28,hero.position.z)
   rear.lookAt(rear.position.x-sin(dir)*12,rear.position.y-.59-12*grade(d),rear.position.z+12*cos(dir))
   R.setRenderTarget(reflection);R.render(S,rear);R.setRenderTarget(null)
  }
  const clear=R.autoClear
  R.autoClear=false
  try{R.clearDepth();R.render(scene,eye)}finally{R.autoClear=clear}
 }
 return {draw,ring:hoopGroup,hanger,plush}
}
