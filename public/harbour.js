// Port operations use the R9 instanced meshes. The marker lamps follow the
// very same transforms as the bridge, masts and coloured cargo in the mirror.
function buildHarbour50(scene){
 if(!route9)return {update(){}}
 const {kit}=scene,{model,matrix}=kit
 const quay=group(route9.bay);quay.name='V50/Working harbour'
 const cranes=[],ships=[],navigation=[],rig=new T.Matrix4(),tilt=new T.Euler(),spot=new T.Vector3()
 const inverseScale=new T.Vector3().setScalar(1/1.023)
 const grey=0x465964,black=0x172b3b,silver=0xccdbdd,light=0xfbffe1,amber=0xffac38,red=0xff3519,teal=0x35edd1
 const paint=[0xf05e2a,0x138aa0,0x1772aa,0xecc443,0xef4218,0x6ab7bd,0x357474,0xb44936]
 const cargo=model(),tool=model(),lighters=model()
 for(const s of [-1,1]){
  const x=s*1.23
  cargo.block(0x1698ad,x,1.235,0,2.4,2.47,6.04,-1)
  for(const z of [-2.956,2.956]){
   for(const a of [-1,1]){
    cargo.block(0x334557,x+1.1*a,1.23,z,.106,2.452,.19)
    cargo.block(silver,x+.52*a,1.23,z,.057,2.294,.211)
   }
   cargo.block(0xe4ccb1,x+.61,1.926,z,.634,.218,.221,.9)
  }
  for(let i=0;i<15;i++)cargo.block(0x354956,2.432*s,1.2,i*.398-2.8,.044,2.198,.068)
  for(const y of [.072,2.392])cargo.block(0x354956,x,y,0,2.438,.122,6.18)
  tool.block(0xf9a33b,0,0,s*3.721,5.48,.46,.413)
  tool.block(0xffd675,0,-.238,s*3.879,2.58,.075,.108,2.48)
 }
 const boxes=cargo.pool(quay,'Twin spreader loads',8),trolleys=tool.pool(quay,'Gantry trolleys',8)
 // The bridge hides the waterline from a low seat. Give the wheelhouse
 // a clear maritime silhouette above the parapet. One batch follows the
 // original mast, using the same heave and roll as the hull and lamps.
 const gear=model()
 for(const s of [-1,1]){
  gear.beam(silver,[s*4.84,21.36,-26.91],[0,28.01,-26.91],.129,.129)
  gear.beam(silver,[0,27.56,-27],[s*5.96,27.56,-27],.148,.163)
  gear.beam(grey,[s*4.13,27.52,-27],[0,25.68,-27],.148)
  gear.block(black,s*4.66,22.64,-30.8,.52,2.52,.52)
  gear.round(0xfff9df,s*4.66,24.46,-30.8,1.08,1.15,1.08,.12,8,4)
  gear.block(black,s*4.66,23.75,-30.8,1.6,.24,1.6)
  // Two short halyards, stretched under the spreader.
  gear.beam(silver,[s*5.67,27.56,-27],[s*6.82,21.31,-27],.074)
  // Both panels fly the same way, fixed to their sloping lines.
  const cloth=(j,u)=>{
   const y=26.87-j*.82,x=s*(5.67+(27.56-y)*1.15/6.25)
   return [x+3.16*u,y-.21*u+.14*sin(4*u),-27-.94*u+.27*sin(5*u)]
  }
  for(const [j,c]of [s>0?0xff4b22:0xffb620,0xfef5d6].entries())for(const k of [0,.5])
   gear.face(c,[cloth(j,k),cloth(j+1,k),cloth(j+1,k+.5),cloth(j,k+.5)],.29)
 }
 const aerials=gear.pool(quay,'Bridge signal yards',4)
 function connect(){
  for(const {o,key} of route9.batches){
   if(!['Portainer','Feeder','Derrick'].includes(key))continue
   for(let i=0;i<o.count;i++){
    const m=new T.Matrix4()
    o.getMatrixAt(i,m)
    const a=-m.elements[14]
    if(key==='Portainer'){
     const x=m.elements[12],s=Math.sign(x)
     cranes.push({o,i,a,x,s,travel:o.geometry.attributes.trolley50})
     if(a!==1069){
      // Low floating pontoons at the remaining seven moorings.
      lighters.block(0x275360,x-s*24,-1.207,-a,9.43,1.79,18.13)
      lighters.block(0xb65129,x-s*24,-.262,-a,9.633,.282,18.21)
      for(const d of [-1,1]){
       lighters.block(black,x-s*24,.124,-a+d*8,9.77,.67,1.41)
       lighters.block(amber,x-s*24,.58,-a+d*8,.285,.248,.273,1.94)
      }
     }
    }else if(key==='Feeder'){
     const id=Math.round(o.geometry.attributes.spec9.getX(i)-15)
     ships[id]={o,i,a,m,now:m.clone(),power:0}
    }else{
     const ship=ships.find(b=>b&&b.a===a)
     if(ship)ship.boom={o,i}
    }
   }
  }
  cranes.sort((a,b)=>a.a-b.a)
  lighters.place(quay,'Loading pontoons')
  for(const row of route9.glints)if(row.anchor)navigation.push(row)
 }
 function work(t,line,q){
  aerials.start()
  for(const [id,b] of ships.entries()){
   const phase=1.69*id+line.sample(34+id)*5.71
   const force=.69+.51*scene.wet
   const heave=.147*sin(.987*t+phase)+.051*cos(1.69*t+phase)
   const pitch=.0042*sin(.936*t+phase),roll=.021*cos(.763*t+phase)
   b.now.copy(b.m).multiply(rig.makeRotationFromEuler(tilt.set(pitch*force,0,roll*force)))
   b.now.elements[13]+=heave*force
   b.now.elements[12]+=.126*cos(.679*t+phase)
   b.o.setMatrixAt(b.i,b.now);b.o.instanceMatrix.needsUpdate=true
   if(b.boom){
    b.boom.o.setMatrixAt(b.boom.i,b.now);b.boom.o.instanceMatrix.needsUpdate=true
   }
   b.heave=heave*force;b.roll=roll*force
   if(q)aerials.push(b.now)
  }
  aerials.end()
  for(const {anchor,o,berth} of navigation)o.position.copy(anchor).applyMatrix4(ships[berth].now)
  boxes.start();trolleys.start()
  for(const [index,c] of cranes.entries()){
   const primary=c.a===1069
   const delay=(primary?8.21:3.74+index*2.083)+line.sample(40+index)*1.59
   // The primary bundle is left on the deck. Other lifts alternate pickup
   // and return. A room restart, respawn or replay needs no local history.
   const cycle=primary?Math.max(0,t-delay):Math.abs(line.wrap(t-delay+31,62)-31)
   c.cycle=cycle;c.delay=delay
   const up=line.ramp(.17,4.23,cycle)
   const reach=line.ramp(4.31,11.02,cycle)
   const down=line.ramp(11.13,primary?13.66:16.05,cycle)
   const release=line.ramp(primary?14.1:16.62,primary?16.8:21.5,cycle)
   const clear=line.ramp(22.13,29.3,cycle)
   const ship=ships[2]
   const dest=primary?spot.set(0,12.635,12.782).applyMatrix4(ship.now):spot.set(c.x-24*c.s,-.115,-c.a)
   const dx=(dest.x-c.x)*c.s
   const side=dx*reach
   const lift=.405+(13.15-.405)*up+(dest.y-13.15)*down
   const y=lift+(13.39-dest.y)*release
   const hook=c.x+c.s*side*(1-clear)
   const offset=(hook-c.x)*c.s+19.5
   c.travel.setXY(c.i,offset,y+2.449-9.07);c.travel.needsUpdate=true
   trolleys.push(matrix(hook,20.05,-c.a))
   const sway=.13*sin(cycle*2.23+index)*reach*(1-reach)*4
   const loaded=primary&&down===1
   const angle=primary?.093*reach:0
   const z=-c.a+down*(dest.z+c.a)
   const pose=matrix(c.x+c.s*side,lift,z,angle,0,sway*.11)
   if(loaded){
    // Once unhooked the load is constrained in the vessel's frame.
    pose.copy(ship.now).scale(inverseScale)
    pose.setPosition(dest)
   }
   boxes.push(pose,paint[index])
   c.phase=loaded?'deck':clear>0?'return':down>0?'lower':reach>0?'travel':up>0?'lift':'pickup'
   c.speed=up*(1-up)+reach*(1-reach)+down*(1-down)+release*(1-release)+clear*(1-clear)
   c.hook=hook;c.y=y;c.pos=pose.elements[12];c.height=lift
  }
  boxes.end();trolleys.end()
 }
 // Harbour tug. Two articulated ribbons and white prop wash widen behind
 // the stern; a distinct moving bow wave follows the waterline.
 const tug=model(),tow=group(quay)
 tow.name='V50/Tug'
 const contours=[[-8,.49,2.39],[-6.2,2.26,2.06],[-4.3,3.01,1.86],[4.9,3.03,1.77],[7.2,2.74,1.78]]
 tug.skin(0xb33119,contours.map(([z,w,h])=>[[-w*.83,-.76,z],[w*.83,-.76,z],[w,h-.212,z],[.94*w,h,z],[-.94*w,h,z],[-w,h-.212,z]]))
 for(const s of [-1,1]){
  for(let i=1;i<contours.length;i++){
   const a=contours[i-1],b=contours[i]
   tug.beam(black,[s*a[1],a[2]-.26,a[0]],[s*b[1],b[2]-.26,b[0]],.51,.44)
   tug.beam(silver,[s*a[1]*.83,a[2]+.82,a[0]],[s*b[1]*.83,b[2]+.82,b[0]],.062)
   tug.block(silver,s*b[1]*.83,b[2]+.404,b[0],.066,.87,.061)
  }
  for(let i=-1;i<3;i++)tug.round(0x101b23,s*3.04,1.19,i*2.17,.27,.603,.611)
  tug.block(amber,s*1.832,4.73,.311,.57,4.49,.6)
  tug.block(black,s*1.832,7.01,.311,.641,.474,.71)
  tug.block(s===1?teal:red,s*2.118,6.09,-2.14,.308,.32,.396,3.52)
 }
 tug.block(silver,0,2.913,-1.32,4.54,2.175,6.298)
 tug.block(amber,0,4.361,-1.516,4.19,.88,4.29)
 tug.block(black,0,5.27,-1.516,3.96,1.166,4.04)
 for(let i=-2;i<=2;i++){
  tug.block(0xffcd83,i*.722,5.27,-3.55,.59,.78,.062,1.36)
  for(const s of [-1,1])tug.block(0xffdf96,s*2,5.27,-1.517+i*.725,.1,.76,.53,1.268)
 }
 tug.block(silver,0,5.948,-1.51,4.464,.22,4.63)
 tug.block(0xf48322,0,8.243,-1.76,.161,4.691,.158)
 tug.block(0xf6fff9,0,8.712,-1.76,2.72,.143,.146)
 tug.block(light,0,10.503,-1.76,.346,.34,.33,4.14)
 // Pilothouse aft windows, deck winch, tow bitt, isolators and life rings.
 tug.block(0x243241,0,1.846,4.355,5.75,.067,5.46)
 tug.block(silver,0,2.638,2.022,4.571,.109,.133)
 tug.block(0x374950,0,2.13,3.713,2.69,.55,1.13)
 tug.block(0x182531,0,2.58,3.713,2.49,.38,.578)
 tug.block(grey,0,2.211,6.127,.329,.761,.384)
 tug.block(black,0,2.62,6.126,1.19,.203,.391)
 tug.block(silver,0,6.46,-1.571,1.036,.794,.543)
 tug.block(silver,0,7.743,-1.765,3.03,.095,.134)
 for(let i=-2;i<=2;i++){
  tug.block(0x92bfd9,i*.722,5.27,.516,.59,.78,.062,.36)
  tug.block(0x21394b,i*.725,3.305,1.866,.511,.497,.071)
  tug.block(amber,i*.318,2.542,4.017,.263,.69,.195)
 }
 for(const s of [-1,1]){
  tug.block(0x1e3543,s*1.72,2.392,6.611,.16,1.11,.16)
  tug.block(0x65727a,s*1.72,2.816,6.616,.352,.108,.352)
  tug.block(0x82919b,s*2.176,4.018,-1.377,.246,.13,4.974)
  tug.block(black,s*1.291,2.467,3.713,.156,1.191,.96)
  tug.beam(grey,[s*1.76,6.06,-.316],[0,9.391,-1.747],.034)
  tug.block(silver,s*1.455,8.059,-1.745,.043,.776,.042)
  for(let i=0;i<4;i++){
   tug.block(black,s*2.283,3.304,-3.518+1.33*i,.087,.584,.718)
   tug.block(silver,s*2.29,4.115,-4.075+1.4*i,.052,.733,.049)
  }
  tug.block(silver,s*2.29,4.45,-1.847,.048,.048,4.756)
  const ring=a=>[s*1.618+.371*cos(a),2.784+.371*sin(a),1.977]
  for(let i=0;i<16;i++)tug.beam(i%4===0?0xffffeb:0xff4712,ring(pi*i/8),ring(pi*(i+1)/8),.152,.152,.895)
 }
 // The first cargo instance creates the colour attribute needed by the
 // shader. Keep its count at zero until the quay actually becomes visible.
 boxes.o.setColorAt(0,new T.Color(paint[0]))
 const pilot=tug.place(tow,'Pilot launch')
 route9.harbourSamples.push(boxes.o,trolleys.o,pilot,aerials.o)
 const wake=tugWake50(quay,path,route9.harbourSamples)
 const bow=halo(tow,0xffdb9c,0,10.503,-1.76,4.7,4.7)
 // Rounded turns at each end of the channel avoid resetting the tug
 // in sight of a driver waiting on the bridge. The foam samples the path
 // already travelled, so the wake trails the stern even on a turn.
 const channel={x:0,a:0,yaw:0}
 function path(t){
  const n=367,r=5.24,length=n+r*pi
  let k=scene.line.wrap(t*3.93+scene.line.sample(119)*17,2*length)
  const dir=k<length?1:-1
  if(dir<0)k-=length
  const phi=Math.max(0,k-n)/r
  channel.x=-33.08+dir*r*cos(phi)
  channel.a=754+(dir>0?0:n)+dir*(Math.min(k,n)+r*sin(phi))
  channel.yaw=phi+(dir>0?0:pi)
  return channel
 }
 tow.scale.set(1.104,1.21,1.106)
 function runTug(t,line,q){
  const {x,a,yaw}=path(t)
  tow.position.set(x,-2+.12*sin(2*t),-a)
  tow.rotation.set(.022*sin(t*1.49),yaw,.044*cos(t*1.138),'YXZ')
  bow.material.opacity=.86
  wake(t,q)
  scene.tug={x,s:a,y:2.81}
 }
 const sky=airTraffic50(scene,quay)
 let sampled=false
 function update(){
  const {time:t,q,line}=scene
  quay.visible=!!(route9.ready&&route9.root.visible&&route9.bay.visible)
  if(!quay.visible){sampled=false;scene.air=scene.tug=null;return}
  if(!cranes.length)connect()
  // Berths are distant at the approaches. Sample absolute time next
  // frame, never step a second clock or delay a moving sound source.
  if(!sampled||scene.plan.due(LAP*scene.lap+1032,253)){
   work(t,line,q);sampled=true
  }
  runTug(t,line,q);sky.update()
 }
 scene.docks={cranes,ships,navigation,boxes}
 function inspect(){
  if(!quay.visible)return {port:null}
  return {port:{ships:ships.map(b=>[b.heave,b.roll]),lights:navigation.length,cranes:cranes.map(b=>[b.a,b.hook,b.y,b.phase,b.pos,b.height]),tug:scene.tug,air:scene.air}}
 }
 return {update,inspect}
}

function airTraffic50(scene,quay){
 const {model}=scene.kit,jet=group(quay),rescue=group(quay)
 jet.name='V50/Approach';rescue.name='V50/Patrol'
 const hull=model(),body=model(),rotor=model()
 const white=0xe6f4f7,navy=0x123444,metal=0x7897ad,red=0xff4326,ice=0xd4faff
 const ring=(x,y,z,rx,ry)=>Array.from({length:14},(_,j)=>[x+rx*cos(j*.448799),y+ry*sin(j*.448799),z])
 const fuselage=[[-15.17,.071,-.414],[-15.061,.42,-.403],[-14.64,.844,-.289],[-13.53,1.119,-.22],
  [-12.42,1.486,-.033],[-10,1.62,0],[8.93,1.61,0],[13,.911,.33],[16,.244,.876]]
 hull.skin(white,fuselage.map(([z,r,y])=>ring(0,y,z,r,r)),-4,true,true)
 hull.face(red,[[0,1.059,8.514],[0,6.11,14.18],[0,6.11,16],[0,.46,15.59]],.91)
 hull.tube(metal,[0,-1.053,-11.302],[0,-2.841,-11.01],.103,.122,-4)
 hull.tube(0x192a3b,[-.334,-2.823,-11.01],[.334,-2.823,-11.01],.084)
 hull.beam(metal,[0,-1.53,-10.07],[0,-2.629,-11.024],.089)
 hull.block(ice,0,-2.123,-11.332,.277,.243,.37,4.7)
 hull.round(red,0,-1.607,-1.853,.163,.143,.171,3.8)
 hull.round(red,0,6.153,15.668,.16,.13,.142,3.87)
 const pulse=halo(jet,red,0,-1.704,-1.852,4.79,4.79)
 const beacons=[]
 for(const s of [-1,1]){
  const c=s===1?0x69ffd5:red
  const wing=(x,y,n,f,h)=>[[s*x,y,n],[s*x,y+h*.51,n+.213],[s*x,y+.26*h,f],
   [s*x,y-.13*h,f],[s*x,y-.57*h,n+.61],[s*x,y-.36*h,n+.106]]
  hull.skin(white,[wing(1.11,-.649,-4.51,2.411,.907),wing(5.15,-.393,-2.476,2.557,.635),
   wing(15.94,.701,3.791,5.096,.223),wing(16.48,.76,4.014,5.192,.124)],-4)
  hull.face(white,[[s*.21,.76,10.69],[s*5.73,1.18,13.07],[s*5.68,1.18,14.36],[0,.655,13.92]],-4)
  hull.beam(red,[s*16.37,.694,4.321],[s*16.8,1.663,4.621],.17,1.26)
  hull.block(c,s*16.461,.91,4.24,.34,.31,.33,6.29)
  beacons.push(halo(jet,c,s*16.41,.917,4.23,5.47,5.47))
  for(let i=0;i<4;i++){
   const k=i/4,x=5.43+10.41*k,y=-.39+1.106*k,z=2.548+2.446*k
   hull.beam(metal,[s*x,y-.213,z-.95],[s*x,y-.126,z+.64],.14,.161)
  }
  hull.face(0xffe6bc,[[s*.072,2.687,11.548],[s*.071,4.786,14.13],[s*.071,4.786,15.13],[s*.072,2.687,12.554]],1.02)
  hull.face(0xffe6bc,[[s*.074,2.687,13.245],[s*.074,3.82,14.716],[s*.074,3.82,15.351],[s*.074,2.687,13.933]],1.02)
  // Underwing pylons, nacelle lips, fan blades and exhaust nozzles.
  const ex=s*5.13,ey=-1.829
  hull.beam(metal,[ex,-1.48,-3.489],[ex,-.31,-.834],.355,.617)
  hull.block(white,ex,-.787,-1.732,.371,1.299,2.079,-4,0,.134)
  hull.skin(white,[[-4.53,.842],[-4.219,.944],[-2.8,.949],[-1.331,.761],[-1.081,.663]].map(([z,r])=>ring(ex,ey,z,r,r)),-4,true,true)
  hull.tube(metal,[ex,ey,-1.035],[ex,ey,-.241],.64,.451,-4,16)
  hull.tube(navy,[ex,ey,-4.531],[ex,ey,-4.585],.782,.782,0,20)
  for(let i=0;i<13;i++){
   const b=i*2*pi/13
   hull.face(0x364956,[[ex,ey,-4.59],[ex+.748*cos(b),ey+.748*sin(b),-4.59],[ex+.75*cos(b+.239),ey+.75*sin(b+.239),-4.59]])
  }
  hull.round(metal,ex,ey,-4.617,.164,.164,.23,-4)
  for(const [x,u,z,w] of [[.217,.46,-13.738,.237],[.694,.451,-13.52,.392],[1.018,.325,-13.008,.604]]){
   hull.block(navy,s*x,.326,z,u,.368,w,-5,-s*.511)
  }
  for(let j=3;j<7;j++){
   const rim=(i,a)=>{
    const [z,r,y]=fuselage[i]
    return [s*(r+.033)*cos(a),y+(r+.033)*sin(a),z]
   }
   for(const [c,a,b] of [[red,-.244,-.137],[navy,-.353,-.254]]){
    hull.face(c,[rim(j,a),rim(j,b),rim(j+1,b),rim(j+1,a)],.93)
   }
  }
  for(let i=0;i<27;i++){
   const z=-9.93+i*.699,exit=i===1||i===25
   hull.block(exit?metal:navy,s*1.603,.221,z,.102,exit?1.13:.325,exit?.551:.263)
   hull.block(0xffe6aa,s*1.643,.221,z,.059,.243,.194,i%7?1.253:.523)
  }
  hull.tube(0x141c21,[s*.102,-2.823,-11.01],[s*.316,-2.823,-11.01],.327,.327,0,12)
  hull.block(ice,s*3.733,-.594,-3.261,.48,.447,.42,7)
  const beam=halo(jet,ice,s*3.731,-.607,-3.592,7.165,6.593)
  beam.material.opacity=.76
  hull.block(metal,s*2.045,-1.926,.563,.191,2.1,.139)
  hull.beam(metal,[s*.95,-1.219,.747],[s*2.045,-2.775,.601],.147)
  for(const d of [-1,1]){
   const x=s*2.045+d*.261
   hull.tube(0x141e2b,[x-.113,-2.881,.563],[x+.113,-2.881,.563],.426,.426,0,12)
   hull.tube(metal,[x-.119,-2.881,.563],[x+.119,-2.881,.563],.174)
  }
 }
 hull.place(jet,'Landing flight')
 const disc=group(rescue),tail=group(rescue)
 body.round(0xddd8cd,0,.148,-.48,1.181,1.213,2.665,-4,16,10)
 body.round(0x133543,0,.365,-1.861,1.077,.943,1.326,-5,16,10)
 body.tube(0xee5c21,[0,.111,1.435],[0,1.612,6.914],.537,.18,-4,12)
 body.tube(0xffe7ac,[0,1.371,6.0],[0,1.435,6.234],.266,.253,.86)
 body.round(0x4c5560,0,-.897,-2.052,.262,.248,.322,-4)
 body.round(ice,0,-1.079,-2.155,.188,.161,.191,5)
 body.round(red,0,2.856,7.344,.119,.162,.126,4.7)
 body.round(navy,0,1.241,.222,.795,.376,1.194,-4)
 for(const s of [-1,1]){
  body.tube(0x3c4651,[s*.466,1.227,.374],[s*.466,1.348,1.611],.23,.172,-4)
  body.tube(0x141927,[s*.466,1.348,1.61],[s*.466,1.351,1.629],.128)
  body.beam(white,[s*.946,.01,-2.577],[s*.636,1.014,-2.46],.064)
  body.beam(white,[s*1.065,.017,-1.76],[s*.851,1.064,-1.586],.07)
  body.block(0x71879a,s*1.124,.627,-.647,.122,.601,.689,-5)
  body.tube(navy,[s*1.11,-1.418,-1.981],[s*1.11,-1.288,-2.293],.076)
  body.round(s>0?0x47ff99:0xff3120,s*1.47,1.694,6.631,.107,.099,.108,3.21)
 }
 body.beam(white,[0,1.261,6.492],[0,2.914,7.394],.199,.604)
 body.block(0xee6321,0,1.613,6.641,3.032,.137,.474)
 body.block(navy,0,1.393,0,.129,1.19,.13)
 for(const s of [-1,1]){
  body.block(red,s*1.104,.198,-.23,.111,.256,1.99,.921)
  body.block(navy,s*1.128,.552,.158,.094,.444,.826,-5)
  body.beam(metal,[s*.587,-.61,-1],[s*1.113,-1.42,-.948],.133)
  body.beam(metal,[s*.59,-.593,1],[s*1.113,-1.42,.97],.133)
  body.block(navy,s*1.112,-1.415,-.12,.107,.117,3.763)
 }
 for(let i=0;i<4;i++){
  const a=i*pi/2
  rotor.block(0x345169,cos(a)*3.04,0,-sin(a)*3.04,5.95,.067,.261,0,a)
  rotor.block(white,cos(a)*5.966,0,-sin(a)*5.966,.268,.081,.27,1,a)
 }
 rotor.place(disc,'Main rotor');disc.position.y=1.938
 const anti=model()
 anti.block(0xd19a3a,0,0,0,.069,2.113,.124,.89)
 anti.block(navy,0,0,0,.08,.096,2.165)
 anti.place(tail,'Tail rotor');tail.position.set(.248,1.94,6.735)
 body.place(rescue,'Search helicopter')
 const lamp=halo(rescue,0xe6faff,0,-.96,-2.102,3.75,3.75)
 const geo=new T.ConeGeometry(.137,1,16,1,true)
 geo.translate(0,-.5,0)
 const shaft=mesh(rescue,geo,new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.FrontSide,
  vertexShader:`
   varying vec3 eye,axis;
   varying float along;
   void main(){
    along=uv.y;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;
    axis=normalMatrix*normal;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 eye,axis;
   varying float along;
   void main(){
    float f=clamp(dot(normalize(axis),normalize(eye)),0.,1.);
    float a=smoothstep(.04,.946,f)*(.063+.178*along*along)*smoothstep(0.,.39,along);
    gl_FragColor=vec4(.55,.78,.99,a);
   }`
 }),0,-.964,-2.076)
 const spot=halo(quay,0xc0e4ff,0,-1.938,0,19,19,true)
 spot.material.opacity=.35
 const aim=new T.Vector3(),down=new T.Vector3(0,-1,0)
 function update(){
  const {time:t,line,q}=scene
  const loop=Math.floor((t+8)/114),local=t-loop*114
  const second=local>=47,patrol=second&&line.sample(65+loop)<.342
  const start=(second?76.65:19.31)+(line.sample(second?90:71)-.5)*3.47
  const age=local-start
  jet.visible=!patrol&&Math.abs(age)<5.9
  rescue.visible=spot.visible=patrol&&Math.abs(age)<13.7
  scene.air=null
  if(jet.visible){
   pulse.material.opacity=line.wrap(t,.862)<.116?.92:.066
   jet.position.set(33+age*61,65-age*3.38,-1092-age*11)
   jet.rotation.set(.013,-1.392,-.052*sin(age*.546),'YXZ')
   for(const lamp of beacons)lamp.material.opacity=line.wrap(t,1.134)<.112?.85:.19
   scene.air={kind:'plane',x:jet.position.x,y:jet.position.y,s:-jet.position.z,age,id:loop*2+Number(second)}
  }
  if(rescue.visible){
   rescue.position.set(46+9.22*age,42.4+3.46*sin(age*.51),-1024-6.948*age)
   rescue.rotation.set(-.11,-.86-.21*sin(age*.49),-.113,'YXZ')
   disc.rotation.y=t*27.4;tail.rotation.x=-t*77.63
   lamp.material.opacity=.783
   spot.position.set(rescue.position.x+22+14*cos(t*.81),-1.947,rescue.position.z-13+9*sin(t*.71))
   aim.copy(spot.position).sub(rescue.position).applyQuaternion(rigInverse.copy(rescue.quaternion).invert()).sub(shaft.position)
   shaft.scale.setScalar(aim.length());shaft.quaternion.setFromUnitVectors(down,aim.normalize())
   shaft.visible=q>0
   scene.air={kind:'helicopter',x:rescue.position.x,y:rescue.position.y,s:-rescue.position.z,age,id:loop*2+Number(second)}
  }
 }
 const rigInverse=new T.Quaternion()
 return {update}
}

// The wake follows the tug at the waterline and narrows in the turns.
// Its upward faces are absent from the underwater reflection camera.
function tugWake50(root,path,samples){
 const slices=56,geo=new T.BufferGeometry(),indices=[]
 const p=new T.Float32BufferAttribute(new Float32Array(6*(slices+1)),3)
 const uv=new T.Float32BufferAttribute(new Float32Array(4*(slices+1)),2)
 for(let i=0;i<2*slices;i+=2)indices.push(i,i+2,i+1,i+1,i+2,i+3)
 geo.setAttribute('position',p);geo.setAttribute('uv',uv);geo.setIndex(indices)
 const prop=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{clock50:{value:0}},
  vertexShader:`
   varying vec2 trail;
   varying float fade;
   void main(){
    trail=uv;
    vec4 pos=modelViewMatrix*vec4(position,1.);
    fade=1.-smoothstep(45.,156.,-pos.z);
    gl_Position=projectionMatrix*pos;
   }`,
  fragmentShader:`
   varying vec2 trail;
   varying float fade;
   uniform float clock50;
   float random50(vec2 p){
    vec3 n=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float froth(vec2 p){
    vec2 k=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(random50(k),random50(k+vec2(1.,0.)),u.x),
               mix(random50(k+vec2(0.,1.)),random50(k+1.),u.x),u.y);
   }
   void main(){
    float x=abs(trail.x),z=trail.y;
    vec2 p=vec2(trail.x,z-3.93*clock50);
    float broad=froth(p*vec2(.71,.55)+vec2(0.,-.68*clock50));
    float foam=.55*froth(p*2.7+broad)+.31*froth(6.6*p+clock50*.24)+.14*froth(18.5*p);
    float v=x+(broad-.5)*1.13+(foam-.5)*.81;
    float along=smoothstep(-7.3,-1.7,z)*(1.-smoothstep(13.,42.,z));
    float edge=v-2.962-.235*z;
    float fan=exp(-abs(edge)*1.83)+.39*exp(-abs(edge+1.12)*2.11);
    float center=smoothstep(6.1,8.2,z)*(1.-smoothstep(8.,32.,z));
    float twin=abs(v-1.42)/(1.+max(0.,z-8.)*.078);
    float bubbles=smoothstep(.22,.74,foam+.19*(broad-.5));
    float wake=along*fan+.91*exp(-twin*1.123)*center;
    float a=clamp(wake*(.39+1.173*bubbles),0.,.94)*fade;
    vec3 tint=mix(vec3(.096,.313,.381),vec3(.806,.954,1.),bubbles);
    gl_FragColor=vec4(tint,a);
    #include <colorspace_fragment>
   }`
 })
 const o=mesh(root,geo,prop,0,0,0)
 o.name='V50/Tidal wake';o.frustumCulled=false
 samples.push(o)
 return function(t,q){
  prop.uniforms.clock50.value=t
  const n=q?slices:18
  for(let i=0;i<=n;i++){
   const z=-8.2+51*i/n,dt=t-z/3.93
   const {x,a,yaw}=path(dt)
   const curve=Math.abs(sin(path(dt-.82).yaw-path(dt+.82).yaw))
   const w=Math.min(5.944+.232*z,13.8-9.61*curve)
   for(let j=0;j<2;j++){
    const u=j?w:-w,k=i*2+j
    p.setXYZ(k,x+u*cos(yaw),-1.939,-a-u*sin(yaw))
    uv.setXY(k,u,z)
   }
  }
  geo.setDrawRange(0,6*n)
  p.needsUpdate=uv.needsUpdate=true
 }
}
