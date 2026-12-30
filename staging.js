// Cast atlas for the fallback starter and the finish toast.
function buildStaging(){
 const cast=loadStartTexture('./art/cast.webp')
 cast.colorSpace=T.SRGBColorSpace;cast.anisotropy=4
 function cutout(parent,right,height){
  const g=new T.PlaneGeometry(height/2,height)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+Number(right))*.5)
  return mesh(parent,g,new T.MeshBasicMaterial({map:cast,transparent:true,alphaTest:.07,depthWrite:false,fog:!right}),0,0,0)
 }
 const starter=group(city,-2.14,0,-6.45)
 // The face is a sculpted surface. Keep the original atlas for the skin,
 // but project only from the front so the cheeks do not wrap onto the hair.
 const spareModel=group(starter)
 const V=T.Vector3,body=group(spareModel),head=group(body,0,.57,.047)
 const cargo=matte(0x1d1c24),boots=matte(0x131823),hair=matte(0x16131e),stripe=lit(0xc0e7f2)
 const leather=matte(0x262633),thread=matte(0x80131c)
 const skin=new T.MeshStandardMaterial({map:cast,roughness:.7,emissiveMap:cast,emissive:0xffffff,emissiveIntensity:.39,side:T.DoubleSide})
 const fabric=skin.clone();fabric.emissiveIntensity=.19
 const fallbacks=[]
 function textured(parent,g,mat,base){
  const o=mesh(parent,g,mat,0,0,0)
  fallbacks.push({o,base,mat})
  return o
 }
 function profile(parent,levels,face=false){
  const pos=[],uv=[],idx=[],steps=face?48:32
  levels.forEach(([y,w,r,cz,py,span],j)=>{
   for(let i=0;i<=steps;i++){
    const a=pi*(2*i/steps-1),k=pos.length/3,dx=sin(a),z=cos(a)
    let depth=cz+r*z
    if(face&&z>0){
     const x=dx*w
     const bump=(u,v,h,b)=>Math.exp(-(((abs(x)-u)/h)**2+((y-v)/b)**2))
     depth+=z*(.018*bump(0,.084,.013,.025)+.009*bump(0,.072,.016,.009)
      +.007*bump(.033,.128,.03,.013)-.008*bump(.033,.108,.021,.013)
      +.006*bump(.048,.076,.028,.022)+.009*bump(0,.043,.028,.014)+.005*bump(0,.015,.022,.012))
    }
    pos.push(w*dx,y,depth)
    uv.push((112+dx*span)/550,1-py/550)
    if(i&&j)idx.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
   }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return textured(parent,g,face?skin:fabric,matte(face?0xb88163:0xbc1523))
 }
 profile(body,[[-.032,.147,.105,0,244,43],[.06,.15,.108,.006,225,42],
  [.085,.145,.111,.008,215,41],[.19,.124,.092,.017,191,37],[.26,.136,.102,.017,175,38],
  [.34,.157,.115,.024,151,43],[.39,.159,.119,.024,138,43],[.45,.177,.105,.026,122,48],
  [.493,.167,.085,.025,110,48],[.52,.111,.073,.025,103,30],[.53,.083,.061,.035,98,22],
  [.568,.081,.064,.035,94,20],[.57,.048,.045,.045,93,13]])
 const complexion=matte(0xba866c)
 cyl(body,complexion,0,.568,.047,.05,.109,24)
 profile(head,[[0,.016,.031,.048,93,5],[.009,.039,.05,.032,90,10],
  [.024,.055,.064,.025,86,14],[.04,.067,.073,.018,82,17],[.051,.071,.077,.014,79,18],
  [.063,.076,.081,.012,76,19],[.072,.079,.084,.01,73,20],[.081,.081,.088,.007,70,21],
  [.096,.084,.093,.003,66,21],[.108,.085,.096,.001,62,21],[.119,.086,.097,.001,59,21],
  [.13,.087,.098,0,55,22],[.145,.088,.099,-.003,51,22],[.164,.087,.094,-.004,45,22],
  [.19,.081,.087,-.009,39,20],[.213,.068,.071,-.011,32,17],[.23,.046,.048,-.011,27,11],
  [.24,.01,.01,-.01,23,3]],true)
 oval(head,hair,0,.136,-.041,.097,.114,.095)
 oval(head,hair,0,.217,-.085,.054,.052,.065)
 const pony=group(head,0,.23,-.098)
 for(let i=0;i<8;i++){
  const u=(i-3.5)/7,flow=matte(i%2?0x211c25:0x10121a)
  stroke3(pony,flow,.017+.005*cos(i),[u*.049,0,0],[-.061+u*.068,.017,-.09],
   [-.115+u*.11,-.048,-.16],[-.198+u*.128,-.127+u*.09,-.228],[-.26+u*.136,-.189+u*.12,-.277])
 }
 for(const s of [-1,1]){
  oval(head,complexion,s*.082,.089,-.001,.012,.026,.014)
  oval(head,stripe,s*.084,.07,.009,.005,.006,.005)
  stroke3(head,hair,.011,[s*.03,.232,.015],[s*.08,.176,.038],[s*.084,.131,.036],[s*.078,.081,.028])
  stroke3(body,thread,.008,[0,.506,.109],[s*.073,.51,.094],[s*.09,.559,.067])
 }
 oval(body,cargo,0,.008,0,.157,.111,.105)
 cyl(body,cargo,0,.048,0,.149,.044,32).scale.z=.76
 box(body,leather,0,.051,.121,.052,.036,.012)
 const shadow=halo(starter,0,0,.022,-.085,1.15,.86,true)
 // Pair the tight sole contact with the two soft pools cast away from
 // the headlamps. They lie on the road in the same space as the feet.
 const pools=[-1,1].map(s=>{
  const pool=halo(starter,0,s*.105,.017,-.37,.64,1.46,true)
  pool.rotateZ(s*.246);pool.material.opacity=.36
  return pool
 })

 // Continuous swept surfaces run over elbows and knees. Tangents are
 // averaged at the bend so no cap or separate joint can show through.
 function garment(parent,s,sleeve){
  const widths=sleeve?[.026,.061,.069,.061,.057,.055,.053,.056,.051,.048,.047,.043,.038,.034,.033]:
   [.068,.09,.095,.092,.082,.075,.069,.07,.065,.069,.068,.063,.056,.053,.05]
  const steps=24,n=widths.length-1
  const g=new T.PlaneGeometry(1,1,steps,n),{position,uv}=g.attributes
  const o=textured(parent,g,fabric,sleeve?thread:cargo)
  o.frustumCulled=false
  const points=widths.map(()=>new V()),side=new V(),front=new V(),tangent=new V()
  for(let i=0;i<=n;i++)for(let j=0;j<=steps;j++){
   const t=i/n,u=sin(2*pi*j/steps)
   const px=sleeve?65-23*t+u*11:112+s*(23+20*t)+u*16
   uv.setXY(i*(steps+1)+j,px/550,1-(sleeve?112+142*t:236+239*t)/550)
  }
  return (a,b,c)=>{
   for(let i=0;i<=n;i++){
    const t=i/n*2
    if(t<=1)points[i].lerpVectors(a,b,t)
    else points[i].lerpVectors(b,c,t-1)
   }
   points[n/2].multiplyScalar(.7).addScaledVector(points[n/2-1],.15).addScaledVector(points[n/2+1],.15)
   for(let i=0;i<=n;i++){
    tangent.subVectors(points[min(n,i+1)],points[max(0,i-1)]).normalize()
    side.set(-tangent.y,tangent.x,0)
    if(side.lengthSq()<.01)side.set(1,0,0)
    side.normalize();front.crossVectors(tangent,side).normalize()
    const p=points[i]
    for(let j=0;j<=steps;j++){
     const a=2*pi*j/steps,k=i*(steps+1)+j
     const w=widths[i]*(1+.045*cos(3*a+1.6*i)+.028*sin(5*a-2.6*i))
     const x=w*sin(a),z=w*(sleeve?1:1.115)*cos(a)
     position.setXYZ(k,p.x+x*side.x+z*front.x,p.y+x*side.y+z*front.y,p.z+z*front.z)
    }
   }
   position.needsUpdate=true;g.computeVertexNormals()
  }
 }
 const limbs=[-1,1].map(s=>{
  const leg=garment(spareModel,s,false),sleeve=garment(body,s,true)
  const shoe=group(spareModel)
  oval(shoe,boots,0,-.022,.042,.062,.059,.134)
  oval(shoe,leather,0,-.059,.047,.061,.018,.127)
  oval(shoe,boots,0,.01,0,.059,.068,.07)
  for(let i=0;i<3;i++)box(shoe,stripe,0,.027-i*.006,.072+.019*i,.069,.005,.006)
  const shoulder=new V(s*.139,.453,.024),mid=new V(),fist=group(body)
  oval(fist,boots,0,0,0,.039,.054,.038)
  for(let j=0;j<4;j++)oval(fist,leather,.007*s,(j-1.5)*.018,.024,.033,.011,.022)
  oval(fist,boots,-.026*s,.01,.024,.017,.041,.018).rotation.z=-s*.51
  const contact=halo(starter,0,0,.019,0,.28,.4,true)
  return {s,leg,shoe,sleeve,shoulder,mid,fist,contact}
 })
 // The unskinned spare remains available without the optional GLB.
 const down=new V(0,-1,0),qUpper=new T.Quaternion(),qFore=new T.Quaternion()
 const shoulderR=new V(.153,.437,0),elbow=new V(),wrist=new V()
 const upperDir=new V(),foreDir=new V()
 const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
 const gust=t=>.52*sin(3.9*t)+.29*sin(7.1*t+.9)+.19*sin(11*t)
 let rig=null,wake=0
 const windHair=[],lids=[],gaze=[]
 const grip=new T.Matrix4(),unitScale=new V()
 let lastBlink=-1
 // Precompute the small rings surrounding the eyes. Lid vertices are
 // touched only on a blink. The bends are in head space, in metres.
 function eyelid(n){
  const skin=n.material.name==='Honey',a=n.geometry.attributes.position
  const loop=[]
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i),u=abs(abs(x)-.0304)
   if(skin&&(u>.018||z<.069||y<.086||y>.121))continue
   const line=.1016+u*.098
   const influence=(1-ease((u-.008)/.0105))*(1-ease((abs(y-.104)-.006)/.010))
   const delta=skin?(line-y)*influence:(line-y)*.94
   if(abs(delta)>.00001)loop.push({i,y,z,delta,bow:skin?.0016*influence:-.00032})
  }
  a.setUsage(T.DynamicDrawUsage);lids.push({a,loop})
 }
 function expression(t,look){
  const blinkAt=(time,duration)=>ease((t-time)/.061)*(1-ease((t-time-.07)/duration))
  const blink=max(blinkAt(-5.44,.115),blinkAt(-2.514,.116),blinkAt(.33,.1))
  if(lastBlink!==blink){
   for(const {a,loop} of lids){
    for(const {i,y,z,delta,bow} of loop)a.setXYZ(i,a.getX(i),y+delta*blink,z+bow*blink)
    a.needsUpdate=true
   }
   lastBlink=blink
  }
  for(const {n,iris} of gaze){
   const closed=1-.986*blink
   n.scale.y=closed
   n.position.y=.1024*(1-closed)
   n.position.z=-.004*blink
   n.position.x=iris?.00155*look:0
  }
 }
 // The maps carry colour and alpha. At close range add a filtered weave
 // in object space so the seams hold still as the camera travels past.
 function clothFinish(m,skin){
  m.customProgramCacheKey=()=>skin?'marshalSkin11':'marshalSuit11'
  m.onBeforeCompile=s=>{
   const intro='varying vec3 vertex11;\n'
   s.vertexShader=intro+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvertex11=position;')
   s.fragmentShader=intro+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 weave11=mat2(.91,.42,-.42,.91)*vec2(vertex11.x+.67*vertex11.z,vertex11.y-.41*vertex11.z);
    vec2 cell11=weave11*${skin?'525.':'391.'};
    vec2 width11=fwidth(cell11);
    float amount11=1.-smoothstep(.21,.76,max(width11.x,width11.y));
    float edge11=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    ${skin?`
     float pore11=fract(sin(dot(floor(cell11),vec2(13.13,71.81)))*137.6)-.5;
     float visor11=smoothstep(.094,.145,vertex11.y)*smoothstep(.032,.086,vertex11.z);
     outgoingLight*=1.-visor11*.26+amount11*pore11*.096;
     outgoingLight+=vec3(.044,.014,.009)*edge11;`:`
     float thread11=.62*cos(cell11.x*6.283)+.38*cos(cell11.y*6.283);
     outgoingLight*=1.+amount11*.132*thread11;
     outgoingLight+=edge11*vec3(.028,.046,.078)+diffuseColor.rgb*edge11*.086;`}
    #include <opaque_fragment>`)
  }
 }
 function prepareMarshal(file){
  const scene=file.scene,heroine=file.actors.Signal
  const parts={...heroine.nodes,scene,mixer:file.mixer,quality:file.quality}
  for(const k of ['Head','Pony','BootL','BootR','Torso']){
   parts[k]=scene.getObjectByName(k)
   if(!parts[k])throw Error('Missing marshal node '+k)
  }
  let face=false
  scene.traverse(n=>{if(n.material?.name==='Honey')face=!!n.material.map?.image?.width})
  if(!face)throw Error('Marshal texture')
  parts.feet=[-1,1].map(s=>({
   ankle:parts[s>0?'AnkleR':'AnkleL'],
   position:new V(.179*s,.077,-.109*s),
   rotation:new T.Quaternion().setFromAxisAngle(new V(0,1,0),.19*s)
  }))
  parts.ribbonPose=new T.Quaternion()
  file.parts=parts
 }
 function mountMarshal(){
  if(!wardrobe.pending)return
  const file=wardrobe.take(starter)
  windHair.length=lids.length=gaze.length=0
  lastBlink=-1
  const parts=rig=file.parts
  spareModel.visible=false
  file.scene.traverse(n=>{
   if(!n.isMesh)return
   const m=n.material
   if(m.map){
    m.map.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy())
    m.map.minFilter=T.LinearMipmapLinearFilter
    m.map.needsUpdate=true
    R.initTexture(m.map)
   }
   if(m.name==='Honey'){
    m.color.setRGB(.86,.64,.56)
    eyelid(n);clothFinish(m,true)
   }else if(m.name==='eyelashes01')eyelid(n)
   else if(m.name==='high-poly'||m.name==='R11 iris'){
    const iris=m.name==='R11 iris'
    gaze.push({n,iris})
    // The exported iris carries its own highlight colours. Leaving a
    // white emissive term here used to wash out the dark pupil.
    if(iris){
     n.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
     n.material.color.setScalar(1.38)
     return
    }
    m.roughness=.65;m.color.setRGB(.69,.61,.54)
   }else if(['Twill','Rosso','Carbon','Leather','Brushed cotton','Pearl'].includes(m.name)){
    clothFinish(m,false)
   }
   m.emissive.copy(m.color);m.emissiveMap=m.map
   m.emissiveIntensity=m.vertexColors?0:m.name==='Honey'?.065:.105
   if(m.name==='R11 hair')m.roughness=.74
   if(m.transparent){m.alphaTest=.28;m.transparent=false;m.depthWrite=true}
  })
  parts.Pony.traverse(n=>{
   if(!n.isMesh)return
   const a=n.geometry.attributes.position
   a.setUsage(T.DynamicDrawUsage)
   const tips=[]
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    const w=ease((.105-y)/.26)*ease((-z-.046)/.044)
    if(w>0)tips.push({i,x,y,z,w})
   }
   windHair.push({a,tips})
  })
 }
 const wardrobe=typeof wardrobe495==='function'?wardrobe495('signal',prepareMarshal):{load(){},ready:Promise.resolve(false)}
 // Register both cast files before the first byte count is painted.
 // A late pit request after installing the fleet would move the denominator.
 function loadCast(){
  wardrobe.load(metro.quality)
  if(typeof Damage49!=='undefined')Damage49.requestTeam?.()
 }
 loadCast()
 $('worldDetail').addEventListener('change',loadCast)
 const pivot=group(starter)
 for(const {s,leg,shoe,contact} of limbs){
  const ankle=new V(.179*s,.077,-.109*s)
  leg(new V(.087*s,.91,0),new V(.127*s,.48,.062-.065*s),ankle)
  shoe.position.copy(ankle);shoe.rotation.y=-s*.19
  contact.position.set(ankle.x,.021,ankle.z+.04)
  contact.material.opacity=.86
 }
 body.position.set(0,.91,0)
 shadow.material.opacity=.78

 function pose(t,k,reset){
  if(reset||t< -3.2)mountMarshal()
  if(rig){
   rig.Ribbon.quaternion.copy(rig.ribbonPose)
   rig.mixer.setTime(clamp(t+6.4,0,7.999999))
   // Even slerp between two planted poses describes a tiny arc at an
   // extremity. Keep both soles at their marks on fractional samples.
   for(const {ankle,position,rotation} of rig.feet){
    grip.identity()
    for(let p=ankle.parent;p&&p!==starter;p=p.parent){
     p.updateMatrix()
     grip.premultiply(p.matrix)
    }
    grip.invert()
    ankle.position.copy(position).applyMatrix4(grip)
    ankle.quaternion.setFromRotationMatrix(grip).multiply(rotation)
   }
   // The keyed gloved hand and the pole share a single attachment.
   // Accumulate in starter-local space, independent of the city origin.
   grip.identity()
   for(let p=rig.Staff;p&&p!==starter;p=p.parent){
    p.updateMatrix()
    grip.premultiply(p.matrix)
   }
   grip.decompose(pivot.position,pivot.quaternion,unitScale)
   const scan=-.96+1.93*ease((t+5.88)/1.83)-.89*ease((t+3.46)/1.54)
   expression(t,scan+.19*cos(4.1*t))
   const impulse=Math.exp(-(((t-.116)/.226)**2))
   rig.ribbonPose.copy(rig.Ribbon.quaternion)
   rig.Ribbon.rotateX(.22*wake)
   for(const {a,tips} of windHair){
    for(const {i,x,y,z,w} of tips){
     const u=t-.21*w
     a.setXYZ(i,x+w*(.038*gust(u)-.022*k+.042*wake-.077*impulse),
      y+w*(.009*sin(7*u)+.014*wake+.025*impulse),
      z-w*(.028+.017*gust(u-.09)+.09*wake+.047*impulse))
    }
    a.needsUpdate=true
   }
   return
  }
  const prep=ease((t+.72)/.39)*(1-ease((t+.33)/.27))
  const lead=ease((t+.34)/.44),follow=ease((t+.25)/.44)
  const settle=ease((t-.18)/.36),breath=.005*sin(3*t)
  upperDir.set(.19-.055*lead,.198-.425*lead+.022*prep+.018*settle+breath,.024+.057*lead).normalize()
  foreDir.set(.074+.051*follow,.244-.391*follow+.05*settle,.059+.13*follow).normalize()
  qUpper.setFromUnitVectors(down,upperDir)
  qFore.setFromUnitVectors(down,foreDir)
  elbow.copy(shoulderR).addScaledVector(upperDir,.277)
  wrist.copy(elbow).addScaledVector(foreDir,.262)
  pivot.position.copy(wrist);pivot.position.y+=.91
  const angle=.19-.14*prep+1.65*k-.14*settle+.022*gust(t)
  // Rotate the shaft down and along the gap, clear of the adjacent lane.
  pivot.rotation.set(0,.12+1.06*k,-angle,'YXZ')
  const nod=.014*sin(2.6*t)+.079*(lead-settle)-.021*prep
  {
   head.rotation.x=nod;pony.rotation.z=.14*gust(t)
   for(const {s,sleeve,shoulder,mid,fist} of limbs){
    if(s>0){mid.copy(elbow);fist.position.copy(wrist);fist.quaternion.copy(pivot.quaternion)}
    else{mid.set(-.24,.184,-.045);fist.position.set(-.157,-.008,.112)}
    sleeve(shoulder,mid,fist.position)
   }
   for(const {o,base,mat} of fallbacks)o.material=cast.image?mat:base
  }
 }
 cyl(pivot,lit(0x9ca5ae),0,.473,0,.015,1.085,12)
 const clothGeometry=new T.PlaneGeometry(1.09,.685,32,12)
 const checks=tex(512,320,g=>{
  for(let y=0;y<5;y++)for(let x=0;x<8;x++){
   g.fillStyle=(x+y)%2?'#f7faff':'#0a1119';g.fillRect(x*64,y*64,64,64)
  }
  g.strokeStyle='#606472';g.lineWidth=5;g.strokeRect(2,2,508,316)
  g.fillStyle='#cacbc8';g.fillRect(0,0,8,320)
  g.strokeStyle='#858796';g.lineWidth=1.3;g.setLineDash([4,3]);g.strokeRect(10,6,495,308)
  g.globalAlpha=.072
  for(let i=0;i<320;i+=3){g.fillStyle=i%2?'#ffffff':'#09141a';g.fillRect(0,i,512,1)}
 })
 checks.anisotropy=4
 const flag=mesh(pivot,clothGeometry,new T.MeshStandardMaterial({map:checks,side:T.DoubleSide,roughness:.83}),0,0,0)
 flag.frustumCulled=false
 clothFinish(flag.material,false)
 const collar=lit(0x534c49)
 for(const h of [.295,.999])cyl(pivot,collar,0,h,0,.018,.021,12)
 oval(pivot,collar,0,1.015,0,.021,.022,.021)
 const {position,uv}=clothGeometry.attributes
 position.setUsage(T.DynamicDrawUsage)
 const local=new V(),undo=new T.Quaternion()
 const stroke=t=>ease((t+.21)/.39)
 function signal(t,reset=false){
  starter.visible=d<32
  if(!starter.visible)return
  const k=stroke(t)
  wake=0
  if(t>0)for(const car of fleet){
   if(!car.visible&&car!==hero)continue
   const gap=-car.position.z+starter.position.z
   const breeze=ease((gap+5.25)/5.94)*(1-ease((gap-.5)/11))
   wake=max(wake,breeze*(1-ease((abs(car.position.x-starter.position.x)-2.5)/4)))
  }
  for(const [i,pool] of pools.entries())pool.material.opacity=(.28+.07*cos(t*1.6+i))*(1-ease((d-2)/6))
  pose(t,k,reset)
  undo.copy(pivot.quaternion).invert()
  // Each cross section trails the grip. The inner hem stays sewn to the
  // pole, the outer edge catches the wind and folds behind the shoulder.
  if(rig){
   // Exactly one transform of the sewn edge per row.
   wave495(t,wake,12,(column,row,x,y,z)=>{
    local.set(x,y,z).applyQuaternion(undo)
    position.setXYZ((12-row)*33+column,.009+local.x,.303+row*.685/12+local.y,local.z)
   })
  }else
  for(let i=0;i<position.count;i++){
   const u=uv.getX(i),v=uv.getY(i),lag=t-.22*u
   const turn=stroke(lag),wave=8.7*u-10*t+v*1.6+.6*gust(lag)
   const lift=(k-turn)*.72-u*turn*(.52+.08*gust(lag))
   const crease=.014*sin(21*u-2.6*v-12*lag)+.011*sin(15*v+6*u-5*lag)
   const billow=u*(.115*gust(lag)+.12*wake)*sin(pi*v)
   local.set(u*(.99-1.11*turn),lift+u*(.038*sin(wave+.9)-.072*u+.009*cos(16*u-v+8*lag)),
     u*(-.21-.53*turn+.107*sin(wave)+.038*sin(2*wave)+crease)-billow)
   local.applyQuaternion(undo)
   position.setXYZ(i,.009+local.x,.303+v*.685+local.y,local.z)
  }
  position.needsUpdate=true;clothGeometry.computeVertexNormals()
 }
 let hand
 function paintToast(g,w,h){
  if(!hand.visible||!cast.image)return
  const k=h/(2*Math.tan(18*pi/180)*-hand.position.z)
  const {width,height}=cast.image
  g.save();g.translate(w*.5+hand.position.x*k,h*.5-hand.position.y*k)
  g.rotate(-hand.rotation.z);g.scale(hand.scale.x,hand.scale.y)
  g.drawImage(cast.image,width/2,0,width/2,height,-.1225*k,-.245*k,.245*k,.49*k)
  g.restore()
 }
 function toast(parent){
  hand=cutout(parent,true,.49)
  let spare
  hand.renderOrder=5
  const lift={value:0},edge={value:-1}
  hand.material.onBeforeCompile=shader=>{
   shader.uniforms.lift=lift;shader.uniforms.edge=edge
   shader.vertexShader='varying float toastY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    toastY=gl_Position.y/gl_Position.w;
   `)
   shader.fragmentShader='uniform float lift;uniform float edge;varying float toastY;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    if(toastY<edge)discard;
    #include <map_fragment>
    vec2 st=vMapUv;
    float glint=exp(-abs(st.x-.73-.085*lift+.014*st.y)*180.);
    diffuseColor.rgb+=glint*vec3(.21,.149,.061)*smoothstep(.59,.71,st.y);
    diffuseColor.rgb*=.79+.2*lift;
   `)
  }
  return (raise,time,fit,centre,mobile)=>{
   lift.value=raise;edge.value=2*centre-fit
   hand.visible=raise>0&&!!cast.image
   // The 51.0 close-up keeps the lime beside the host in portrait.
   const phone=mobile?clamp((.97-C.aspect)/.52,0,1):0
   const scale=(.873-.108*phone)*fit
   hand.scale.setScalar(scale)
   const target=mobile?min(.252,.337*C.aspect):.252
   const right=target+.15*(1-raise)-.039*sin(pi*raise)
   hand.position.set(.65*right*fit,.647*centre+fit*(-.607+.496*raise+.0017*sin(time*3.7)),-.995)
   hand.rotation.z=.062+raise*(.128-.115*phone)+.009*sin(time*2.7)
   if(raise>0&&!cast.image&&!spare){
    spare=bottle(parent,0,0,0);spare.scale.setScalar(.91)
    spare.traverse(item=>{if(item.material)item.material.fog=false})
   }
   if(spare){
    spare.visible=raise>0&&!cast.image
    spare.scale.setScalar(.91*scale)
    spare.position.copy(hand.position);spare.position.y-=.116*scale
    spare.rotation.z=hand.rotation.z
   }
  }
 }
 return {starter,signal,toast,paintToast,get ready(){return wardrobe.ready},pivot,flag,get rig(){return rig},get toastMap(){return cast.image&&cast}}
}
