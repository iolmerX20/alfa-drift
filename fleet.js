// Self-contained Blender exports. Keep animation state per car, share immutable geometry.
const fleetFiles=new Map()
// A detached car in the garage cache can be driven again. Only release a
// retired entry, never its source mesh, pooled trim or dashboard templates.
const FleetResources=(()=>{
 const shared=new WeakSet()
 function keep(...assets){
  for(const asset of assets)if(asset)shared.add(asset)
 }
 function derived(source,geometry){
  if(shared.has(source))keep(geometry)
 }
 // Three releases a shader with its last material. Keep just one owner per
 // compiled variant from the last set at each quality, never meshes or buffers.
 // On the next replacement the active set already owns the programs it uses.
 const warm=new Map()
 function replace(level){
  if(level==null)return
  for(const material of warm.get(level)||[])material.dispose()
  const owners=[],seen=new Set()
  warm.set(level,owners)
  return material=>{
   const programs=R.properties?.get(material)?.programs
   if(!programs?.size)return false
   const count=seen.size
   for(const program of programs.values())seen.add(program)
   if(seen.size===count)return false
   // This material will never be drawn again. In the legacy wheel shader
   // the compilation callbacks also close over the wheel and its parents.
   delete material.onBeforeCompile
   delete material.customProgramCacheKey
   owners.push(material)
   return true
  }
 }
 function release(root,accents,retain){
  const resources=new Set()
  function collect(asset){
   if(asset&&!shared.has(asset))resources.add(asset)
  }
  function material(m){
   if(!m||shared.has(m))return
   collect(m)
   // Number plates, badges and the fallback instruments are local canvases.
   // Imported maps and render target textures have their own owners.
   if(m.map?.isCanvasTexture)collect(m.map)
  }
  root.traverse(n=>{
   if(n.isInstancedMesh)collect(n) // instanceMatrix / instanceColor
   // The fallback plush also owns a LineSegments geometry. Only sprites
   // use a quad owned by Three itself.
   if(!n.isSprite)collect(n.geometry)
   if(Array.isArray(n.material))n.material.forEach(material)
   else material(n.material)
  })
  // A resprayed Lowrider can have detached original finishes.
  if(accents)for(const [,original] of accents)material(original)
  for(const resource of resources){
   if(resource.isMaterial&&retain?.(resource))continue
   resource.dispose()
  }
 }
 return {keep,derived,replace,release}
})()
// Do not queue nine large HTTP transfers against the same origin at once.
// In particular, waiting in the browser queue must not trip the idle watchdog.
let streaming=0
const waiting=[]
async function fleetPart(url,bytes=0,selected=false){
 if(!collection)return modelBytes(url,'high',2,bytes)
 // The selected pair has four body chunks and one driver. Keep the
 // background queue capped at three, including when a group finishes.
 while(streaming>=(selected?5:3))await new Promise(resolve=>waiting.push(resolve))
 streaming++
 try{return await modelBytes(url,selected?'high':'low',2,bytes,30000)}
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
// R14 uses the same reversible filter as the R5 bodies. The embedded
// texture, normals and all geometry bytes survive the round trip.
async function roadster14(path){
 if(typeof PrioraR5!=='undefined'&&typeof DecompressionStream==='function'){
  try{
   const src=await fleetPart(path+'.pack')
   const stream=new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'))
   const data=PrioraR5.unpack(await new Response(stream).arrayBuffer())
   const head=new DataView(data)
   if(head.getUint32(0,true)===0x46546c67&&head.getUint32(8,true)===data.byteLength)return data
  }catch{ /* Missing or incomplete pack. Read the original GLB. */ }
 }
 return fleetPart(path)
}
async function legacyFleet(name,key){
 const packed=['Lowrider64','PrioraDetail','Push','Paws'].includes(name)
 // The full-resolution Priora is one losslessly packed GLB. Join its
 // four transport parts in order before passing it to the gzip decoder.
 const path='./fleet/'+key+'.glb'+(packed?'.gz':'')
 const urls=key==='PrioraDetail-High'?[0,1,2,3].map(i=>path+'.part'+i):[path]
 const parts=await Promise.all(urls.map(url=>name==='Roadster'?roadster14(url):fleetPart(url)))
 let data=parts.length===1?parts[0]:await new Blob(parts).arrayBuffer()
 if(packed&&new Uint8Array(data)[0]===31)data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return new FleetGLTF.GLTFLoader().parseAsync(data,'')
}
function readFleet(name,level,fallback=false){
 const key=name+'-'+['Low','Medium','High'][level]
 const cache=fallback?'stock-'+key:key
 if(!fleetFiles.has(cache))fleetFiles.set(cache,(async()=>{
  const r5=!fallback&&typeof PrioraR5!=='undefined'&&PrioraR5.active(name)
  const file=await (r5?PrioraR5.read(name,level):legacyFleet(name,key))
  file.scene.name=key
  file.scene.traverse(n=>{
   if(!n.isMesh)return
   FleetResources.keep(n.geometry,n.material,n.material.map)
   if(n.userData.r5)return
   const m=n.material
   if(!r5&&name==='PrioraDetail'&&level===2&&m.name==='Black pearl'&&n.geometry.attributes.position.count>10000)finishQuarter(n.geometry)
   if(name==='Lowrider64'&&m.name==='Hand-lined flames')quarterNormals(n.geometry)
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
    m.onBeforeCompile=s=>{
     // Filter the fine nap separately from the long Blender fibres at
     // the silhouette. No alpha layers or per-frame geometry allocations.
     s.uniforms.air11=weather.u.airflow
     s.vertexShader='varying vec3 fibre11; uniform float air11;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fibre11=position;
      #ifdef USE_COLOR_ALPHA
       float tip11=1.-color.a;
       transformed.z-=.018*tip11*(.57+.43*sin(air11*14.+position.x*11.+position.y*7.));
      #endif`)
     s.fragmentShader='varying vec3 fibre11;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float fringe=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.48);
      vec2 uv11=fibre11.xy+vec2(.82,.34)*fibre11.z;
      uv11.x+=.053*sin(uv11.y*5.2+uv11.x*2.3);
      vec2 fine11=uv11*vec2(278.,114.);
      float lod11=1.-smoothstep(.55,1.93,length(fwidth(fine11)));
      vec3 seed11=fract(floor(fine11).xyx*vec3(.1031,.103,.0973));
      seed11+=dot(seed11,seed11.yzx+33.33);
      float grain11=fract((seed11.x+seed11.y)*seed11.z)-.5;
      outgoingLight*=.95+grain11*.34*lod11;
      outgoingLight+=diffuseColor.rgb*(.163+.68*fringe)+vec3(.067,.017,.021)*fringe;
      #include <opaque_fragment>`)
    }
   }
   if((/^(Smoke|Glass)$/.test(m.name)&&name!=='Priora-E')||/^(Optical polycarbonate|Outer lens)/.test(m.name)){
    m.transparent=true;m.opacity=.17;m.depthWrite=false
   }
   if(m.name==='Carbon tint'||name==='Priora-E'&&m.name==='Glass'){
    m.transparent=false;m.opacity=1;m.depthWrite=true;m.side=T.DoubleSide
   }
   if(/^(Headlight|Glass reflector|Instrument lettering|Signal red)/.test(m.name))m.emissive.copy(m.color).multiplyScalar(.85)
   if(/^(Polished chrome|Obsidian|Hand-lined flames|Carbon tint|Brightwork|Alloy)$/.test(m.name))varnish(m,.8)
   if((name==='Priora-E'||name==='PrioraDetail')&&/^(Rubber|Moulded rubber|Steel|EPDM|Seams|Forged silver)$/.test(m.name))streetLight?.finish(m)
   if(name==='Priora-E'&&/^(Solid|Glass|Metal)$/.test(m.name))streetLight?.optics(m,true)
   if(name==='PrioraDetail'&&/^(Outer lens|Garnet|Red glass|Ruby|Prism|Reflector alloy|Optical polycarbonate)/.test(m.name))streetLight?.optics(m,false)
  })
  return file
 })().catch(e=>{fleetFiles.delete(cache);throw e}))
 return fleetFiles.get(cache)
}
async function loadFleet(level,early){
 // A new shell must never be combined with the compact legacy wheels.
 // If either half fails, fall back atomically at the requested level.
 const pair=fallback=>Promise.all(['Priora-E','PrioraDetail'].map(k=>readFleet(k,level,fallback)))
 const pri=pair(false).catch(e=>{
  if(typeof PrioraR5==='undefined'||!PrioraR5.active('PrioraDetail'))throw e
  console.warn('Priora R5 unavailable',e)
  return pair(true)
 })
 const vehicle=early?pri.then(parts=>{early(...parts);return parts}):pri
 const core=Promise.all([vehicle,...['Push','Paws','Roadster','Lowrider64'].map(k=>readFleet(k,level))])
 const trim=typeof Coachwork==='undefined'?null:Coachwork.read(level)
 const seats=typeof Cabins==='undefined'?null:Cabins.read(level)
 const [[lada,detail],push,paws,sport,classic]=await core
 const base={level,push,paws,lada,detail,sport,classic}
 // The two optional layers can complete in either order. Keep ready parts
 // when the other file is missing or still queued on a slow connection.
 const waiting=[]
 for(const [name,slot,file]of [['coach','trimPending',trim],['cabins','cabinPending',seats]]){
  if(!file)continue
  base[slot]=file
  waiting.push(file.then(parts=>{delete base[slot];base[name]=parts}))
 }
 // No late swaps of trim or seats on the first garage visit. During a
 // manual quality change the current car can still be driven as before.
 if(bootMenu.loading){await Promise.all(waiting);return base}
 let timer
 try{
  await Promise.race([Promise.all(waiting),new Promise(resolve=>{timer=setTimeout(resolve,900)})])
  return {...base}
 }finally{clearTimeout(timer)}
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
// The same eye, ear and brow meshes are shared by the seated and window
// versions. The transforms remain local to each driver. Never touch the
// outer animation root, which also owns the driver's position at the sill.
function animatePush(origin){
 const eyes=['BlinkL','BlinkR'].map(name=>origin.getObjectByName(name))
 const ears=['EarL','EarR'].map(name=>origin.getObjectByName(name))
 const base=origin.position.clone(),neutral=origin.quaternion.clone()
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
 const resting=matchMedia('(prefers-reduced-motion: reduce)')
 const q=new T.Quaternion(),e=new T.Euler()
 function apply(t,turn,pitch,roll,air,awake,blink){
  if(resting.matches)awake=false
  if(!awake){turn=pitch=roll=air=0;blink=1}
  // Rotate about the waist. The little counter-shift keeps the hip planted.
  origin.quaternion.copy(neutral).multiply(q.setFromEuler(e.set(pitch,turn,roll,'YXZ')))
  origin.position.copy(base)
  origin.position.z-=.71*sin(pitch)
  origin.position.x+=.68*sin(roll)
  const flick=awake?Math.pow(max(0,cos(t*3.1)),12)*sin(t*22):0
  for(let i=0;i<2;i++){
   const k=i===0?1:-1
   eyes[i].scale.y=blink
   ears[i].rotation.set(-air*(.18+.051*sin(t*21+i)),
    -.073*turn,k*(.074*flick+.036*air*sin(16*t+i)+.12*roll))
  }
 }
 function racePose(t,near,steer,accel,wind,ride){
  const checking=t<0?ease((t+6.03)/1.32)*(1-ease((t+4.32)/1.94)):0
  const glance=near*.215*checking
  const roll=.033*steer+.009*sin(t*2.7)+.031*checking*near+(ride?.neckZ.p??0)
  const pitch=(ride?ride.neckX.p:clamp(-accel*.003,-.049,.067))+.011*sin(t*3.16)
  const blink=max(.075,ease(abs((t+13.81)%3.16-1.6)/.112))
  apply(t,glance-.073*steer,pitch,roll,clamp(wind+.29*(ride?.kick??0)+.16*abs(ride?.neckZ.v??0),0,1),true,blink)
 }
 function show(t,yaw,active){
  apply(t,.39*sin(yaw),0,0,0,active,max(.055,min(1,abs((t+1.4)%3.6-1.8)*10)))
 }
 function windowPose(age,ride){
  const air=ease((age-.54)/.45)*(1-ease((age-2.84)/.34))
  const blink=max(.07,ease(abs(age-1.136)/.112))
  apply(age,0,(ride?.neckX.p??0)*air*.55,(ride?.neckZ.p??0)*air*.58,air,age>0,blink)
 }
 return {racePose,show,windowPose}
}
function seatedPush(shell,parent,x,y,z,k){
 const driver=collection.push.scene.clone()
 for(const side of ['L','R'])driver.getObjectByName('Shoulder'+side).visible=false
 driver.name='Push driver';driver.position.set(x,y,z);driver.rotation.y=pi;driver.scale.setScalar(k)
 parent.add(driver)
 shell.userData.driver11=animatePush(driver.getObjectByName('Origin'))
 return driver
}
function seatDriver(shell,index,customWheel=false){
 const [x,y,z,k]=index===6?[-.271,.49,-.086,.199]:index===2?[0,.506,-.29,.221]:[-.377,.543,.11,.21]
 const driver=seatedPush(shell,shell,x,y,z,k)
 const concept=index===2
 if(concept){
  // The front bucket is on the car centreline. Support Push above
  // the deep stock cushion, between the side bolsters and below the glass.
  const pad=surfaceFinish(matte(0x1c2028),'leather')
  oval(shell,pad,x,.284,-.338,.193,.143,.241)
  oval(shell,pad,x,.449,-.31,.199,.082,.226)
  for(const s of [-1,1])oval(shell,pad,s*.183,.48,-.305,.035,.064,.186)
 }
 if(customWheel)return
 const pivot=group(shell,x,concept?.647:y+k*.96,concept?-.64:z-k*1.11)
 pivot.rotation.x=-.24
 const wheel=shell.userData.steering=group(pivot),radius=k*.7
 mesh(wheel,new T.TorusGeometry(radius,.015,8,36),black,0,0,0)
 oval(wheel,chrome,0,0,0,.045,.045,.015)
 box(wheel,black,0,0,0,radius*2,.021,.014)
 furryGrip(wheel,radius)
 if(concept){
  const coat=driver.getObjectByName('Origin').children.find(o=>o.material?.name==='Fleece')?.material||matte(0xbf171d)
  for(const s of [-1,1])stroke3(shell,coat,.037,[s*.132,.728,-.306],[s*.17,.65,-.45],[s*.145,.668,-.577])
  stroke3(shell,black,.038,[0,.647,-.64],[0,.625,-.81],[0,.60,-1.03])
 }
}
// The exported side skin shares its corner normals with the narrow end caps.
// Keep its UVs, but light the long triangles as one continuous curved panel.
function quarterNormals(g){
 const {position:p}=g.attributes,idx=g.index
 const normal=new T.BufferAttribute(new Float32Array(p.count*3),3)
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  a.set(Math.sign(x),.58*(y-.46)+1.55*max(0,y-.57),.22*Math.sign(z)*max(0,abs(z)-1.75)).normalize()
  normal.setXYZ(i,a.x,a.y,a.z)
 }
 for(let i=0;i<idx.count;i+=3){
  const u=idx.getX(i),v=idx.getX(i+1),w=idx.getX(i+2)
  a.fromBufferAttribute(p,u)
  b.fromBufferAttribute(p,v).sub(a)
  c.fromBufferAttribute(p,w).sub(a)
  if(b.cross(c).x*a.x<0){idx.setX(i+1,w);idx.setX(i+2,v)}
 }
 g.setAttribute('normal',normal)
}

// The decal mesh ends diagonally between each bumper and wheel opening.
// Build return flanges in body space so they move with the sprung shell.
function closeQuarters(root,paint){
 const body=root.getObjectByName('Body')
 const dark=body.children.find(o=>o.material?.name==='Obsidian')?.material||paint
 const skin=body.children.find(o=>o.material?.name==='Hand-lined flames')
 if(!skin)return
 const {position:p,normal:n}=skin.geometry.attributes
 const lining=matte(0x101117)
 for(const side of [-1,1]){
  for(const rear of [false,true]){
   const sign=rear?1:-1
   // Left and right corners are asymmetric in all three exports.
   let high,low
   for(let i=0;i<p.count;i++){
    if(p.getX(i)*side<0||p.getZ(i)*sign<1.92)continue
    if(p.getY(i)>.5)high=i
    else low=i
   }
   if(high===undefined||low===undefined)continue
   const top=[abs(p.getX(high)),p.getY(high),abs(p.getZ(high))]
   const foot=[abs(p.getX(low)),p.getY(low),abs(p.getZ(low))]
   const positions=[],faces=[]
   const steps=10
   for(let j=0;j<=steps;j++){
    const t=j/steps
    const y=foot[1]+(top[1]-foot[1])*t
    const x=foot[0]+(top[0]-foot[0])*t
    const z=foot[2]+(top[2]-foot[2])*t
    const lip=.917-.048*Math.pow(abs(t*2-1),8)
    const row=[[x-.009,z-.035],[x,z],[lip,2.218],[lip-.048,2.258],[.81,2.24]]
    for(const [k,[u,v]] of row.entries()){
     positions.push(side*u,k<2?y:.213+t*(rear?.579:.515),sign*v)
     if(j&&k){
      const a=j*5+k
      faces.push(a-6,a-5,a,a-6,a,a-1)
     }
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   if(side*sign>0)faces.reverse()
   g.setIndex(faces);g.computeVertexNormals()
   const lower=new T.Vector3().fromBufferAttribute(n,low)
   const upper=new T.Vector3().fromBufferAttribute(n,high)
   const v=new T.Vector3()
   for(let j=0;j<=steps;j++){
    v.lerpVectors(lower,upper,j/steps).normalize()
    for(let k=0;k<3;k++)g.attributes.normal.setXYZ(5*j+k,v.x,v.y,v.z)
   }
   const part=mesh(root,g,rear?dark:paint,0,0,0)
   part.name=rear?'Rear return':'Front return'
   // Recessed tub behind the wheel, clear of the whitewall and steering.
   const tub=mesh(root,new T.CircleGeometry(.399,48,-.39,pi+.78),lining,side*.674,.332,sign*1.44)
   tub.rotation.y=side*pi/2
  }
 }
}
function mountFleet(index,car,shell,wheels,paint,wing){
 const lada=index===3,classic=index===5
 const file=lada?collection.lada:classic?collection.classic:collection.sport
 const root=file.scene.clone(),node=k=>root.getObjectByName(k)
 shell.add(root)
 const full=lada&&collection.level===2,r5=lada&&!!collection.detail.userData?.r5
 let detail
 if(lada){
  detail=collection.detail.scene.clone()
  detail.rotation.y=-pi/2
  shell.add(detail)
  const vehicle=node('Priora')
  if(r5)PrioraR5.mount(detail,shell,paint)
  if(full&&!r5)for(const part of vehicle.children)if(part.isMesh&&!part.userData.name)part.visible=false
  // The tinted body and the close-up cabin are rendered in separate passes.
  for(const item of detail.children)if(item.name.startsWith('Cabin'))item.visible=false
  const rim=detail.getObjectByName('Rim')
  const pivot=group(shell,-.367,.685,-.32)
  pivot.attach(rim)
  shell.userData.steering=pivot
  if(r5){
   // The exterior has opaque tint. The first-person cabin is rendered
   // separately. Only expose the interior of this rig through the open pane.
   const inside=shell.userData.inside5=group(shell)
   inside.name='Through the open window'
   inside.add(pivot)
   inside.attach(detail.getObjectByName('WindowTrim'))
   inside.visible=false
  }
  node('Steering').visible=false
  const mixer=new T.AnimationMixer(root),action=mixer.clipAction(file.animations[0])
  action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
  const driver=node('Push'),gesture=node('E_Prop'),glow=gesture?.getObjectByName('E_Flash')
  // The R5 clip drives the window, feet and body transform. Attach the
  // same trimmed coat and expression as in the other cars in Blender axes.
  const character=collection.push.scene.getObjectByName('Origin').clone()
  for(const side of ['L','R'])character.getObjectByName('Shoulder'+side).visible=false
  for(const child of driver.children){
   if(child.material?.name==='Fur'||child.material?.name==='Solid'||/^(Ear|Blink)_/.test(child.name))child.visible=false
  }
  character.position.set(.031,0,0)
  character.rotation.x=pi/2
  driver.add(character)
  const performance11=animatePush(character)
  if(r5)PrioraR5.shadeDriver(shell,driver)
  const opening=r5&&PrioraR5.animator(node('DriverWindow'),driver)
  let previous=-1,turned=false
  // The clip animates two siblings: Push and the entire gesture (both
  // paws together). Restore them before sampling, even on a repeated key.
  const bakedPose=new T.Quaternion(),bodyAt=new T.Vector3(),bakedCueFront=new T.Vector3(0,-1,0)
  const gesturePose=new T.Quaternion(),gestureAt=new T.Vector3(),shoulder=new T.Vector3()
  function restorePose(){
   if(!turned)return
   driver.quaternion.copy(bakedPose)
   driver.position.copy(bodyAt)
   if(gesture){
    gesture.quaternion.copy(gesturePose)
    gesture.position.copy(gestureAt)
   }
   turned=false
  }
  const chest=new T.Vector3(),grip=new T.Vector3()
  shell.userData.faceCue=(end,cross,weight,near,light)=>{
   restorePose()
   if(!driver.visible||weight<=0)return 0
   bakedPose.copy(driver.quaternion);bodyAt.copy(driver.position)
   // In the authored Priora clip +Z is up, +Y points across the car.
   // Brace against the opening and lift the forearms for a cross-roof shot.
   const rise=min(1,weight*1.8)
   const reach=cross*rise*rise*(3-2*rise)
   const extend=min(1,weight*2)
   driver.position.y+=(-1.015-driver.position.y)*extend+.18*reach*reach
   driver.position.z+=(.82-driver.position.z)*weight+.40*reach
   driver.getWorldPosition(chest)
   const dx=end.x-chest.x,dz=end.z-chest.z
   const turn=faceVisualCue(driver,bakedCueFront,dx,dz,weight,near)
   if(gesture&&glow){
    gesturePose.copy(gesture.quaternion);gestureAt.copy(gesture.position)
    gesture.position.y+=driver.position.y-bodyAt.y
    gesture.position.z+=(1.565-gesture.position.z)*reach
    shoulder.copy(driver.position);shoulder.z=gesture.position.z
    faceVisualCue(gesture,gestureFront,dx,dz,weight,turn,shoulder)
    // Keep the two baked arm roots on the upper body through the entire
    // turn, including the smaller scale of the prop on its first key.
    grip.set(.235,.123,.025).multiply(gesture.scale).applyQuaternion(gesture.quaternion)
    grip.add(gesture.position)
    gesture.position.x+=(driver.position.x-grip.x)*weight
    gesture.position.y+=(driver.position.y-grip.y)*weight
    const phase=((previous-1.3)*7)%1
    sightAlong(gesture,glow,end,weight,light,glow.visible?.029*sin(phase*pi/.335):0)
   }
   turned=true
   return turn
  }
  shell.userData.pose=(t,firing=true)=>{
   restorePose()
   const live=t>0&&t<3.64
   if(!live&&previous===0)return
   previous=live?t:0
   driver.visible=live
   if(opening)opening.before()
   mixer.setTime(live?t*4/3.64:0)
   shell.userData.age5=previous
   if(glow){
    const beat=(previous-1.3)*7
    glow.visible=firing&&previous>=1.3&&previous<2.61&&beat%1<.335
    if(glow.visible)glow.scale.setScalar(.85*(1-beat%1))
   }
   performance11.windowPose(previous,car.parent?.rig?.ride12)
   if(opening){
    opening.after(previous)
    shell.userData.inside5.visible=live&&previous>.055&&previous<3.586
   }
  }
  shell.userData.pose(0)
  car.userData.brakes=[-1,1].map(s=>halo(shell,0xff111a,.65*s,.61,2.17,.54,.36).material)
  if(!full&&!r5)for(const s of [-1,1]){
   const plate=panel(shell,registration(),0,s>0?.541:.303,s>0?2.16:-2.275,.52,.112)
   if(s<0)plate.rotation.y=pi
  }
 }else if(classic){
  car.attach(node('Static'))
  closeQuarters(root,paint)
  const spin=group(node('Steering').parent,-.39,.71,-.28)
  spin.rotation.x=-.49
  const wheel=shell.userData.steering=group(spin)
  wheel.attach(node('Steering'));wheel.attach(node('Hands'))
  if(collection.level!==1||car.parent===hero){
   node('Driver').visible=node('Hands').visible=false
   seatedPush(shell,root,-.39,.446,.073,.276)
   furryGrip(wheel,.185)
  }
 }else{
  const flat=node('Push')
  flat.visible=false
  seatedPush(shell,flat.parent,-.377,.431,.211,.255)
  shell.userData.steering=node('Yoke')
  wing.attach(node('Wing'))
  if(collection.level===0&&!(collection.coach&&fleet.includes(car.parent)))panel(shell,japanPlate(3),0,.502,2.308,.461,.174)
 }
 for(const id of ['fl','fr','rl','rr']){
  const part=node(lada?'Wheel_'+id.toUpperCase():'wheel_'+id)
  const w=wheels['wheel_'+id]=group(car)
  car.updateWorldMatrix(true,true)
  w.position.copy(car.worldToLocal(part.getWorldPosition(new T.Vector3())))
  if(r5){
   PrioraR5.wheel(w,detail,id)
   continue
  }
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
function blenderCabin(id,reflection,gauges,custom=false){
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
  spin=group(pivot);spin.attach(node('Steering'))
  if(!custom){
   anchorArms(furryGrip(spin,.185),1.44)
   insetGlass(root,reflection,0,1.17,-.3205,.199,.047,.004,[0,0,1,1],true)
  }
  const rim=spin.getObjectByName('Steering')
  let ivory
  rim.traverse(n=>{if(n.material?.name==='Bone'){ivory=n.material;n.visible=false}})
  if(ivory)mesh(spin,new T.TorusGeometry(.185,.014,16,112),ivory,0,0,0).name='Ivory steering rim'
 }else{
  node('Push').visible=false
  spin=node('Yoke')
  if(custom)node('Paws').visible=false
  else anchorArms(node('Paws'),.264)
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
  if(lada)analogCluster(root,gauges,x,.766,-.485,1)
  else if(classic)analogCluster(root,gauges,x,.78,-.409,.85)
  else insetGlass(root,gauges,.051,.640,-.248,.197,.187,.009).rotation.x=.14
 }
 return {root,eye,spin,update(ratio,angle){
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

// Trim both the physical surface and the sampled texture at the bezel.
function insetGlass(parent,map,x,y,z,w,h,r,region=[0,0,1,1],reverse=false){
 const a=w/2,b=h/2,path=new T.Shape()
 path.moveTo(-a+r,-b)
 path.lineTo(a-r,-b);path.quadraticCurveTo(a,-b,a,-b+r)
 path.lineTo(a,b-r);path.quadraticCurveTo(a,b,a-r,b)
 path.lineTo(-a+r,b);path.quadraticCurveTo(-a,b,-a,b-r)
 path.lineTo(-a,-b+r);path.quadraticCurveTo(-a,-b,-a+r,-b)
 const g=new T.ShapeGeometry(path,10),uv=g.attributes.uv
 for(let i=0;i<uv.count;i++){
  const u=uv.getX(i)/w+.5,v=uv.getY(i)/h+.5
  uv.setXY(i,region[0]+(reverse?1-u:u)*region[2],region[1]+v*region[3])
 }
 const surface=mesh(parent,g,new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z)
 surface.name=reverse?'Rear mirror glass':'Live cluster'
 return surface
}
function analogCluster(root,texture,x,y,z,scale){
 const base=group(root,x,y,z)
 base.scale.setScalar(scale)
 const bevel=lit(0x687480);bevel.metalness=.8
 for(const s of [-1,1]){
  const cx=s*.089,r=.064
  const face=mesh(base,new T.CircleGeometry(r,64),new T.MeshBasicMaterial({map:texture,toneMapped:false}),cx,0,0)
  const uv=face.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(s<0?195:829)/1024+(uv.getX(i)-.5)*.321,.5+(uv.getY(i)-.5)*.941)
  mesh(base,new T.TorusGeometry(r,.0025,8,64),bevel,cx,0,.001)
 }
 insetGlass(base,texture,0,-.004,.003,.055,.071,.006,[.37,.205,.26,.693])
}

// Blend only compatible normals over the rear quarter and boot. Original
// geometry, creases, lamp surrounds and the moving windows stay intact.
function finishQuarter(g){
 if(g.userData.finishedQuarter)return
 g.userData.finishedQuarter=true
 const p=g.attributes.position,n=g.attributes.normal
 const bins=new Map(),cell=.065
 const key=(x,y,z)=>Math.floor(x/cell)*65536+Math.floor(y/cell)*256+Math.floor(z/cell)
 const a=new T.Vector3(),v=new T.Vector3(),sum=new T.Vector3()
 const copy=n.clone()
 for(let i=0;i<p.count;i++){
  a.fromBufferAttribute(p,i)
  if(a.x<1.17||a.y>1.03)continue
  const k=key(a.x,a.y,a.z),bin=bins.get(k)||[]
  bin.push(i);bins.set(k,bin)
 }
 const other=new T.Vector3()
 for(const bin of bins.values())for(const i of bin){
  a.fromBufferAttribute(p,i);v.fromBufferAttribute(copy,i);sum.copy(v)
  const k=key(a.x,a.y,a.z)
  for(let u=-1;u<=1;u++)for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){
   const near=bins.get(k+u*65536+j*256+l)
   if(!near)continue
   for(const q of near){
    const dist=a.distanceToSquared(other.fromBufferAttribute(p,q))/(cell*cell)
    if(dist>=1||q===i)continue
    other.fromBufferAttribute(copy,q)
    const dot=v.dot(other)
    if(dot>.87)sum.addScaledVector(other,(1-dist)*(dot-.87)*10)
   }
  }
  v.lerp(sum.normalize(),Math.min(1,(a.x-1.17)*8)).normalize()
  n.setXYZ(i,v.x,v.y,v.z)
 }
 n.needsUpdate=true
}

// R14. Only the small, filtered road reflections of other cars need
// a silhouette. The player's image, body probes, glass, cabin displays,
// moving lights on the street and the nearby vehicles use the full rigs.
function roadFleet14(){
 const layer=group(S)
 layer.name='R14/Mirror';layer.visible=false
 const swaps=[],pool=[]
 let shapes
 const disabled=new URLSearchParams(location.search).get('roadfleet')==='0'
 if(!disabled)prepareScene(async()=>{
  try{
   let bytes=await modelBytes('./art/motors/Reflection-R14.bin.gz','low',1)
   if(new Uint8Array(bytes)[0]===31)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   const data=new DataView(bytes)
   if(data.getUint32(0)!==0x5231344d)throw Error('Mirror header')
   let p=4
   const models=[]
   for(let id=0;id<7;id++){
    const v=data.getUint16(p,true),t=data.getUint16(p+2,true)
    if(!v||v>4096||!t||t>8192)throw Error('Mirror count')
    const g=new T.BufferGeometry()
    const pos=new Float32Array(v*3),kind=new Uint8Array(v)
    p+=4
    for(let i=0;i<v;i++,p+=8){
     for(let k=0;k<3;k++)pos[i*3+k]=data.getInt16(p+k*2,true)/2048
     kind[i]=data.getUint16(p+6,true)
    }
    const index=new Uint16Array(bytes,p,t*3)
    if(index.some(i=>i>=v))throw Error('Mirror index')
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('finish14',new T.BufferAttribute(kind,1))
    g.setIndex(new T.BufferAttribute(index,1));p+=t*6
    g.computeVertexNormals();g.computeBoundingSphere()
    g.name='R14/Footprint/'+id
    models.push(g)
   }
   if(p!==bytes.byteLength)throw Error('Mirror size')
   shapes=models
   for(let j=0;j<5;j++){
    const m=new T.ShaderMaterial({
     side:T.DoubleSide,uniforms:{body:{value:new T.Color()},brake:{value:0},air14:{value:S.fog.color}},
     vertexShader:`
      attribute float finish14;
      varying float part;
      varying vec3 p,n;
      void main(){
       p=(modelMatrix*vec4(position,1.)).xyz;
       n=mat3(modelMatrix)*normal;part=finish14;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
     fragmentShader:`
      uniform vec3 body,air14;
      uniform float brake;
      varying float part;
      varying vec3 p,n;
      void main(){
       vec3 normal=normalize(n);
       vec3 ray=cameraPosition-p;
       float rim=pow(1.-min(1.,abs(dot(normal,normalize(ray)))),3.);
       float edge=max(0.,normal.y);
       vec3 enamel=body*(.34+.63*edge)+vec3(.049,.12,.162)*rim;
       vec3 colour=part<.5?enamel:part<1.5?vec3(.029,.031,.043):
          part<2.5?vec3(.013,.015,.019):part<3.5?vec3(.122,.148,.159)+rim*.22:
          part<4.5?vec3(.041,.075,.108)+rim*.103:part<5.5?vec3(.811,.017,.007)*(1.+brake):
          part<6.5?vec3(1.15,1.59,1.97):vec3(.37,.023,.01);
       if(part<4.5)colour*=.56+.44*smoothstep(-.61,.12,normal.y);
       gl_FragColor=vec4(mix(air14,colour,exp(-dot(ray,ray)*.00005)),1.);
      }`
    })
    const o=mesh(layer,shapes[0],m,0,0,0)
    o.visible=false;o.matrixAutoUpdate=false
    pool.push(o)
   }
  }catch(error){shapes=null;console.warn('Full vehicle reflections',error)}
 })
 function adopt(actor){
  if(!actor?.visible||!actor.rig||actor.fire?.visible||swaps.length>=pool.length)return
  const car=actor.cache[actor.rig.index].car
  // Preserve all details at the grid, alongside the player and in flight.
  if(!car.visible||actor.position.distanceToSquared(mirror.position)<196||actor.position.y-hill(-actor.position.z)>.48)return
  const o=pool[swaps.length],rig=actor.rig
  actor.updateWorldMatrix(true,false)
  o.matrix.copy(actor.matrixWorld);o.matrixWorldNeedsUpdate=true
  o.material.uniforms.body.value.copy(rig.paint.color)
  o.material.uniforms.brake.value=rig.shell.userData.stop5?.value||rig.shell.userData.stop6?.value||0
  o.geometry=shapes[rig.index];o.visible=true
  swaps.push(car)
  car.visible=false
 }
 function enter(){
  if(!shapes||mode!=='play'||!city.visible||!R.isWebGLRenderer)return
  adopt(red);adopt(gold)
  for(const o of traffic)adopt(o)
  layer.visible=!!swaps.length
 }
 function leave(){
  layer.visible=false
  for(let i=0;i<swaps.length;i++){
   swaps[i].visible=true;pool[i].visible=false
  }
  swaps.length=0
 }
 return {enter,leave,layer,get ready(){return !!shapes}}
}
