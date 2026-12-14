// Self-contained Blender exports. Keep animation state per car, share immutable geometry.
const fleetFiles=new Map()
// Do not queue nine large HTTP transfers against the same origin at once.
// In particular, waiting in the browser queue must not trip the idle watchdog.
let streaming=0
const waiting=[]
async function fleetPart(url){
 if(!collection)return modelBytes(url,'high')
 if(streaming>=3)await new Promise(resolve=>waiting.push(resolve))
 streaming++
 try{return await modelBytes(url,'low')}
 finally{streaming--;waiting.shift()?.()}
}
// ALFA 64 is extruded into the shared Bone mesh. Reflect only the front
// lettering and reverse its triangle winding once, before cloning the car.
function orientLowriderPlate(geometry){
 const {position,normal}=geometry.attributes,index=geometry.index
 // The rear recess is 26 cm higher. Reuse the same raised letters in
 // the same draw call, reflecting Z for the rear and X for the front.
 const rear=new Map(),vertices=[],normals=[],faces=[]
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  if(z>=-2.366||Math.abs(x)>=.16||y<=.27||y>=.33)continue
  rear.set(i,position.count+rear.size)
  vertices.push(x,y+.26,-z)
  normals.push(normal.getX(i),normal.getY(i),-normal.getZ(i))
  position.setX(i,-x)
  normal.setX(i,-normal.getX(i))
 }
 if(!rear.size)return
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
  if(!rear.has(a)||!rear.has(b)||!rear.has(c))continue
  index.setX(i+1,c);index.setX(i+2,b)
  faces.push(rear.get(a),rear.get(c),rear.get(b))
 }
 // Low and Medium use interleaved attributes.
 for(const [name,attr,extra] of [['position',position,vertices],['normal',normal,normals]]){
  const merged=new T.BufferAttribute(new Float32Array(attr.count*3+extra.length),3)
  for(let i=0;i<attr.count;i++)merged.setXYZ(i,attr.getX(i),attr.getY(i),attr.getZ(i))
  merged.array.set(extra,attr.count*3)
  geometry.setAttribute(name,merged)
 }
 geometry.setIndex([...index.array,...faces])
 geometry.computeBoundingBox();geometry.computeBoundingSphere()
}
function readFleet(name,level){
 const key=name+'-'+['Low','Medium','High'][level]
 if(!fleetFiles.has(key))fleetFiles.set(key,(async()=>{
  const packed=['Lowrider64','PrioraDetail'].includes(name)
  // The full-resolution Priora is one losslessly packed GLB. Join its
  // four transport parts in order before passing it to the gzip decoder.
  const path='./fleet/'+key+'.glb'+(packed?'.gz':'')
  const urls=key==='PrioraDetail-High'?[0,1,2,3].map(i=>path+'.part'+i):[path]
  const parts=await Promise.all(urls.map(fleetPart))
  let data=parts.length===1?parts[0]:await new Blob(parts).arrayBuffer()
  if(packed&&new Uint8Array(data)[0]===31)data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const file=await new FleetGLTF.GLTFLoader().parseAsync(data,'')
  file.scene.name=key
  file.scene.traverse(n=>{
   if(!n.isMesh)return
   const m=n.material
   if(name==='Lowrider64'&&m.name==='Bone')orientLowriderPlate(n.geometry)
   if(name==='Roadster'&&n.name!=='Wing'&&(m.name==='Trim'||m.name==='Glass'))openCanopy(n.geometry,m.name)
   if(m.map)m.map.anisotropy=4
   if(/^(Headlight|Taillight|Glass reflector|Tail lens|Red glass|Outer lens|Optical polycarbonate)/.test(m.name))surfaceFinish(m,'lens')
   if(/^(Leather|Oxblood|Soft touch)$/.test(m.name))surfaceFinish(m,'leather')
   if(/^(Charcoal vinyl|Interior|EPDM|Seams)$/.test(m.name))surfaceFinish(m,'vinyl')
   if(m.name==='Eyes'){m.roughness=.105;m.envMapIntensity=1.48}
   if(/^(Rim|Forged silver|Alloy|Polished chrome)$/.test(m.name)){
    m.metalness=.94;m.roughness=m.name==='Polished chrome'?.115:.26
   }
   if(/^(Glass|Smoke|Outer lens|Tail lens|Glass reflector)/.test(m.name))m.roughness=.115
   if(/^(Fleece|Fur)$/.test(m.name)){
    m.metalness=0;m.roughness=.97
    m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     float fringe=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
     outgoingLight+=diffuseColor.rgb*(.18+.48*fringe);
     #include <opaque_fragment>`)}
   }
   if((/^(Smoke|Glass)$/.test(m.name)&&name!=='Priora-E')||/^(Optical polycarbonate|Outer lens)/.test(m.name)){
    m.transparent=true;m.opacity=.17;m.depthWrite=false
   }
   if(m.name==='Carbon tint'||name==='Priora-E'&&m.name==='Glass'){
    m.transparent=false;m.opacity=1;m.depthWrite=true;m.side=T.DoubleSide
   }
   if(/^(Headlight|Glass reflector|Instrument lettering|Signal red)/.test(m.name))m.emissive.copy(m.color).multiplyScalar(.85)
   if(/^(Polished chrome|Obsidian|Hand-lined flames|Carbon tint|Brightwork|Alloy)$/.test(m.name))varnish(m,.8)
  })
  return file
 })().catch(e=>{fleetFiles.delete(key);throw e}))
 return fleetFiles.get(key)
}
async function loadFleet(level){
 const [push,paws,lada,detail,sport,classic]=await Promise.all(['Push','Paws','Priora-E','PrioraDetail','Roadster','Lowrider64'].map(k=>readFleet(k,level)))
 return {level,push,paws,lada,detail,sport,classic}
}
// The grip follows the rim. Ease the far end of each forearm down
// in camera space so that the shoulder stays below the frame in a turn.
function anchorArms(hands,extent){
 hands.traverse(n=>{
  if(!n.isMesh)return
  const base=n.material,mat=n.material=base.clone()
  mat.onBeforeCompile=shader=>{
   base.onBeforeCompile(shader)
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    float shoulder=smoothstep(.22,1.,position.z/${extent.toFixed(3)});
    mvPosition.y-=shoulder*.56;
    gl_Position=projectionMatrix*mvPosition;
   `)
  }
  mat.customProgramCacheKey=()=> 'cockpit-fleece-'+extent
 })
 return hands
}
function furryGrip(parent,radius,z=0){
 const hands=collection.paws.scene.clone()
 hands.scale.setScalar(radius);hands.position.z=z
 parent.add(hands)
 return hands
}
function seatDriver(shell,index){
 const [x,y,z,k]=index===6?[-.271,.49,-.086,.199]:index===2?[-.38,.615,.16,.224]:[-.377,.543,.11,.21]
 const driver=collection.push.scene.clone()
 for(const side of ['L','R'])driver.getObjectByName('Shoulder'+side).visible=false
 driver.name='Push driver';driver.position.set(x,y,z);driver.rotation.y=pi;driver.scale.setScalar(k)
 shell.add(driver)
 const pivot=group(shell,x,y+k*.96,z-k*1.11)
 pivot.rotation.x=-.24
 const wheel=shell.userData.steering=group(pivot),radius=k*.7
 mesh(wheel,new T.TorusGeometry(radius,.015,8,36),black,0,0,0)
 oval(wheel,chrome,0,0,0,.045,.045,.015)
 box(wheel,black,0,0,0,radius*2,.021,.014)
 furryGrip(wheel,radius)
}
function mountFleet(index,car,shell,wheels,paint,wing){
 const lada=index===3,classic=index===5
 const file=lada?collection.lada:classic?collection.classic:collection.sport
 const root=file.scene.clone(),node=k=>root.getObjectByName(k)
 shell.add(root)
 const full=lada&&collection.level===2
 let detail
 if(lada){
  detail=collection.detail.scene.clone()
  detail.rotation.y=-pi/2
  shell.add(detail)
  const vehicle=node('Priora')
  if(full)for(const part of vehicle.children)if(part.isMesh&&!part.userData.name)part.visible=false
  // The tinted body and the close-up cabin are rendered in separate passes.
  for(const item of detail.children)if(item.name.startsWith('Cabin'))item.visible=false
  const rim=detail.getObjectByName('Rim')
  const pivot=group(shell,-.367,.685,-.32)
  pivot.attach(rim)
  shell.userData.steering=pivot
  node('Steering').visible=false
  const mixer=new T.AnimationMixer(root),action=mixer.clipAction(file.animations[0])
  action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
  const driver=node('Push')
  // Keep the baked driver rig, face and animation. The E export flattened
  // its coat to vertex colour. Restore the matching textured torso on High.
  if(full){
   const torso=driver.children.find(n=>n.material?.name==='Fur')
   let fleece
   collection.push.scene.getObjectByName('Origin').traverse(n=>{
    if(n.material?.name==='Fleece'&&(!fleece||n.geometry.attributes.position.count>fleece.geometry.attributes.position.count))fleece=n
   })
   torso.geometry=fleece.geometry;torso.material=fleece.material
   torso.rotation.x=pi/2
  }
  let previous=-1,turned=false
  const bakedPose=new T.Quaternion(),bakedCueFront=new T.Vector3(0,-1,0)
  shell.userData.faceCue=(x,z,weight)=>{
   if(!driver.visible||weight<=0)return
   if(turned)driver.quaternion.copy(bakedPose)
   else bakedPose.copy(driver.quaternion)
   faceVisualCue(driver,bakedCueFront,x,z,weight)
   turned=true
  }
  shell.userData.pose=t=>{
   if(turned){driver.quaternion.copy(bakedPose);turned=false}
   const live=t>0&&t<3.64
   if(!live&&previous===0)return
   previous=live?t:0
   driver.visible=live
   mixer.setTime(live?t*4/3.64:0)
  }
  shell.userData.pose(0)
  car.userData.brakes=[-1,1].map(s=>halo(shell,0xff111a,.65*s,.61,2.17,.54,.36).material)
  if(!full)for(const s of [-1,1]){
   const plate=panel(shell,registration(),0,s>0?.541:.303,s>0?2.16:-2.275,.52,.112)
   if(s<0)plate.rotation.y=pi
  }
 }else if(classic){
  car.attach(node('Static'))
  const spin=group(node('Steering').parent,-.39,.71,-.28)
  spin.rotation.x=-.49
  const wheel=shell.userData.steering=group(spin)
  wheel.attach(node('Steering'));wheel.attach(node('Hands'))
  if(collection.level!==1){
   node('Driver').visible=node('Hands').visible=false
   const driver=collection.push.scene.clone()
   for(const side of ['L','R'])driver.getObjectByName('Shoulder'+side).visible=false
   driver.position.set(-.39,.444,.073);driver.scale.setScalar(.276);driver.rotation.y=pi
   root.add(driver);furryGrip(wheel,.185)
  }
 }else{
  shell.userData.steering=node('Yoke')
  wing.attach(node('Wing'))
  if(collection.level===0)panel(shell,japanPlate(3),0,.502,2.308,.461,.174)
 }
 for(const id of ['fl','fr','rl','rr']){
  const part=node(lada?'Wheel_'+id.toUpperCase():'wheel_'+id)
  const w=wheels['wheel_'+id]=group(car)
  car.updateWorldMatrix(true,true)
  w.position.copy(car.worldToLocal(part.getWorldPosition(new T.Vector3())))
  if(full){
   part.visible=false
   w.attach(detail.getObjectByName('Axle'+id.toUpperCase()))
  }else w.attach(part)
  for(const item of w.children)item.userData.keep=true
 }
 shell.traverse(n=>{
  if(!n.isMesh)return
  if(['Black pearl','Paint','Body_Color','Candy • vermilion'].includes(n.material.name))n.material=paint
 })
}

// Render the approved cabin at a fixed field of view, independent of chase-camera shake.
function blenderCabin(id,reflection,gauges){
 const root=new T.Group(),lada=id===3,classic=id===5
 const source=code=>collection[code].scene.clone()
 const cabin=source(lada?'detail':classic?'classic':'sport')
 root.add(cabin)
 const node=k=>cabin.getObjectByName(k)
 let spin
 if(lada){
  cabin.rotation.y=-pi/2
  for(const part of cabin.children)part.visible=/Cabin|Rim/.test(part.name)
  spin=group(root,-.367,.685,-.32)
  spin.attach(node('Rim'))
 }else if(classic){
  for(const n of cabin.children)n.visible=['Body','Steering'].includes(n.name)
  const pivot=group(root,-.39,.71,-.28)
  pivot.rotation.x=-.49
  spin=group(pivot);spin.attach(node('Steering'));anchorArms(furryGrip(spin,.185),1.44)
  const mirror=panel(root,reflection,0,1.17,-.321,.209,.052)
  mirror.scale.x*=-1;mirror.material.side=T.DoubleSide
 }else{
  node('Push').visible=false
  spin=node('Yoke');anchorArms(node('Paws'),.264)
  for(const side of ['fl','fr','rl','rr'])node('wheel_'+side).visible=false
 }
 const eye=new T.PerspectiveCamera(68,1,.045,4)
 const [x,y,z]=lada?[-.367,1.003,.323]:classic?[-.39,1.021,.354]:[-.373,.965,.389]
 if(gauges){
  // The cockpit LCD contains baked "086" geometry. Leave the yoke icons intact.
  if(!lada&&!classic)cabin.traverse(n=>{
   if(n.material?.name==='LCD'){
    n.geometry.computeBoundingBox()
    if(n.geometry.boundingBox.max.y>.3)n.visible=false
   }
  })
  const [cx,cy,cz,w]=lada?[x,.773,-.461,.307]:classic?[x,.776,-.397,.254]:[.051,.646,-.216,.208]
  const live=panel(root,gauges,cx,cy,cz,w,w*352/1024)
  live.name='Live cluster';live.rotation.x=-.15
  if(!lada&&!classic){live.scale.y=.191;live.rotation.x=-.14}
  live.material.toneMapped=false
 }
 return {root,eye,update(ratio,angle){
  const tall=ratio<.87
  eye.position.set(x,y,z+(tall?.09:0))
  eye.fov=tall?87:74;eye.rotation.x=tall?0:-.088
  eye.aspect=ratio;eye.updateProjectionMatrix()
  spin.rotation.z=angle
 }}
}

// v3 packs the removable panoramic panel into Trim and the side windows
// into Glass. Keep the windshield, rear glass, pillars and seals intact.
function openCanopy(g,material){
 const p=g.attributes.position,indices=g.index.array,kept=[]
 const links=Array.from({length:p.count},(_,i)=>i)
 function find(i){while(i!==links[i])i=links[i];return i}
 for(let k=0;k<indices.length;k+=3){
  const a=find(indices[k])
  links[find(indices[k+1])]=a;links[find(indices[k+2])]=a
 }
 const boxes=new Map(),point=new T.Vector3()
 for(let i=0;i<p.count;i++){
  const id=find(i)
  if(!boxes.has(id))boxes.set(id,new T.Box3())
  boxes.get(id).expandByPoint(point.fromBufferAttribute(p,i))
 }
 const removed=new Set()
 for(const [id,{min:lo,max:hi}] of boxes){
  const roof=lo.y>1.04&&hi.y>1.15&&hi.x-lo.x>1.3
  const side=hi.x-lo.x<.16&&hi.z-lo.z>1.7
  if(material==='Trim'?roof:side)removed.add(id)
 }
 if(removed.size!==(material==='Trim'?1:2))throw Error('Unexpected Roadster canopy')
 for(let k=0;k<indices.length;k+=3)if(!removed.has(find(indices[k])))kept.push(indices[k],indices[k+1],indices[k+2])
 g.setIndex(kept)
}
