// All moving parts have a neutral pose. Reset them before handing the rig to a race.
function conceptPanels(shell){
 const panels=[group(shell,-.91,.73,-.69),group(shell,.91,.73,-.69),group(shell,0,.33,-2.14)]
 for(const part of [...shell.children]){
  const tag=['Projector lenses','Lens bezels'].includes(part.name)?2:part.userData.panel
  if(tag!==undefined)panels[tag].attach(part)
 }
 return (door,hood)=>{
  panels[0].rotation.y=-door*.88
  panels[1].rotation.y=door*.88
  panels[2].rotation.x=-hood*.69
 }
}

function posePush(shell){
 const origin=shell.getObjectByName('Origin')
 if(!origin)return ()=>{}
 const eyes=['BlinkL','BlinkR'].map(n=>origin.getObjectByName(n)).filter(Boolean)
 const turn={value:0},ear={value:0}
 for(const n of origin.children){
  if(!n.isMesh||!['Fleece','Face'].includes(n.material.name))continue
  const src=n.material,m=n.material=src.clone()
  m.customProgramCacheKey=()=> 'garagePush43-'+src.name
  m.onBeforeCompile=(s,r)=>{
   src.onBeforeCompile.call(src,s,r)
   s.uniforms.turn43=turn;s.uniforms.ear43=ear
   s.vertexShader='uniform float turn43,ear43;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float a43=turn43*smoothstep(.86,1.34,position.y);
    transformed.xz=mat2(cos(a43),-sin(a43),sin(a43),cos(a43))*transformed.xz;
    transformed.z+=ear43*smoothstep(1.95,2.34,position.y)*smoothstep(.2,.52,abs(position.x));`)
  }
 }
 const rest=eyes.map(n=>n.position.clone())
 return (t,yaw,active)=>{
  turn.value=active?.49*Math.sin(yaw):0
  ear.value=active?.11*Math.pow(max(0,cos(t*3.1)),14)*sin(t*22):0
  const blink=active?max(.055,Math.min(1,abs((t+1.4)%3.6-1.8)*10)):1
  eyes.forEach((n,i)=>{
   n.scale.y=blink;n.rotation.y=turn.value
   n.position.copy(rest[i]).applyAxisAngle(origin.up,turn.value)
  })
 }
}

// Object coordinates are in metres. Only the concrete uses the extra texture.
function finishConcrete(material){
 const size=256,bytes=new Uint8Array(size*size)
 let seed=2170
 for(let i=0;i<bytes.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  bytes[i]=seed>>>24
 }
 const grit=new T.DataTexture(bytes,size,size,T.RedFormat)
 grit.wrapS=grit.wrapT=T.RepeatWrapping
 grit.minFilter=T.LinearMipmapLinearFilter;grit.magFilter=T.LinearFilter
 grit.generateMipmaps=true;grit.needsUpdate=true
 material.customProgramCacheKey=()=> 'works-concrete-1'
 material.onBeforeCompile=shader=>{
  shader.uniforms.castGrain={value:grit}
  shader.vertexShader='varying vec3 castPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   castPos=position;`)
  shader.fragmentShader='varying vec3 castPos;uniform sampler2D castGrain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 wallUV=vec2(castPos.x+castPos.z,castPos.y);
   float forms=texture2D(castGrain,wallUV*vec2(.064,.002)).r;
   float pores=texture2D(castGrain,wallUV*.5).r;
   float stain=texture2D(castGrain,wallUV*.009).r;
   diffuseColor.rgb*=.55+.24*forms+.42*pores+.24*stain;
   diffuseColor.rgb*=.48+.52*smoothstep(.15,2.1,castPos.y);`)
 }
}

function makeStudio(){
 const room=group(S)
 room.name='Midnight service'
 const canopy=group(room)
 canopy.name='Overhead structure'
 async function install(){
  // A cold station preload can queue the garage behind the grid textures.
  let data=await modelBytes('./art/works.glb.gz?v=42.6.5','high',2,0,prioritizeStreet?30000:0)
  if(new Uint8Array(data)[0]===31){
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
   data=await new Response(stream).arrayBuffer()
  }
  const file=await new FleetGLTF.GLTFLoader().parseAsync(data,'')
  for(const node of [...file.scene.children]){
   const parent=node.name.startsWith('Canopy_')?canopy:room
   if(node.name==='Works_Concrete')finishConcrete(node.material)
   parent.add(node)
  }
  room.userData.loaded=true;probeReady=false;probeFace=0
 }
 install().catch(e=>console.warn('Garage model',e))
 add(room,new T.PointLight(0xffe6ce,16,8),2.6,3.6,2.5)
 add(room,new T.PointLight(0x79cfff,12,7),-2.8,2.5,-2.2)
 add(room,new T.PointLight(0xffedd6,5,3.7),0,3,-5.22)
 add(room,new T.PointLight(0xfff0de,2,2.25),3.75,2.14,-4.95)
 add(room,new T.PointLight(0xc9dfff,5,3.5),-4.7,3.2,-4.95)
 const haze=halo(room,0x468ccf,0,1.9,-4.75,11,4)
 haze.material.opacity=.015
 room.visible=false
 return {room,haze,canopy}
}

// Exact critically damped step. Keep velocity when the switch reverses mid-stroke.
function inspectionLift(){
 let height=0,speed=0
 return {
  reset(){height=speed=0},
  step(target,dt,reduced){
   if(reduced){height=target;speed=0;return height}
   const rate=9,decay=Math.exp(-rate*dt)
   const gap=height-target,slope=speed+rate*gap
   height=target+(gap+slope*dt)*decay
   speed=(speed-rate*slope*dt)*decay
   return height
  }
 }
}

function buildInspector(){
 const lift=inspectionLift()
 const body=document.body,turn=$('turnCar')
 let room,open=false,mode43='body',zoom=1,tilt=.2,detail='',until=0,from=0,raised43=false
 let door=0,hood=0,doors=false,bonnet=false,vertical=0,request=false,pose=null
 let rig,lastStamp=0,blend=0
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const focus=new T.Vector3(),target=new T.Vector3(),place=new T.Vector3()
 const footScene=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.005,3)
 footScene.background=new T.Color(0x10151c)
 footScene.add(new T.HemisphereLight(0xe5edff,0x697588,.54))
 add(footScene,new T.PointLight(0xffedcd,.31,.67),.17,.09,.26)
 add(footScene,new T.PointLight(0x85c7ff,.19,.54),-.19,.06,.19)
 add(footScene,new T.DirectionalLight(0xc9d8ed,.56),1,2,4)
 const wells=new Map()
 let pedal
 function neutral(){
  if(!rig)return
  rig.panels?.(0,0);rig.pushPose?.(0,0,false)
  rig.shell.position.y=0
  if(pedal){footScene.remove(pedal);pedal=null}
  rig=null
 }
 function reset(){
  neutral()
  lift.reset()
  raised43=doors=bonnet=false;door=hood=0
  for(const id of ['doors43','hood43','lift43'])$(id).setAttribute('aria-pressed','false')
  detail='';until=0;tilt=.2;zoom=1;blend=0;from=performance.now();mode43='body'
  $('zoom43').value=100;$('focus43').value=0
  for(const b of document.querySelectorAll('[data-inspect]'))b.setAttribute('aria-pressed',String(b.dataset.inspect===mode43))
 }
 function toggle(on){
  open=on;body.classList.toggle('inspect43',open);body.classList.remove('inside43');body.classList.remove('clean43')
  const previous=rig?.index===5?rig.shell.position.y:0
  reset()
  if(previous)lift.step(previous,0,true)
  $('doors43').hidden=$('hood43').hidden=choice!==2
  $('lift43').hidden=choice!==5
  if(on)$('exit43').focus({preventScroll:true})
  else if(garageOpen)$('inspect43').focus({preventScroll:true})
 }
 $('inspect43').onclick=()=>toggle(true)
 $('exit43').onclick=()=>toggle(false)
 $('save43').onclick=()=>{request=true}
 $('clean43').onclick=()=>body.classList.add('clean43')
 $('restore43').onclick=()=>body.classList.remove('clean43')
 $('zoom43').oninput=e=>zoom=Number(e.target.value)/100
 for(const b of document.querySelectorAll('[data-inspect]'))b.onclick=()=>{
  mode43=b.dataset.inspect
  body.classList.toggle('inside43',mode43!=='body')
  for(const item of document.querySelectorAll('[data-inspect]'))item.setAttribute('aria-pressed',String(b===item))
 }
 for(const id of ['doors43','hood43','lift43'])$(id).onclick=e=>{
  const on=e.currentTarget.getAttribute('aria-pressed')!=='true'
  e.currentTarget.setAttribute('aria-pressed',String(on))
  if(id==='doors43')doors=on
  if(id==='hood43')bonnet=on
  if(id==='lift43')raised43=on
 }
 turn.addEventListener('pointerdown',e=>vertical=e.clientY)
 turn.addEventListener('pointermove',e=>{
  if(!open||!turn.hasPointerCapture(e.pointerId))return
  tilt=clamp(tilt+(e.clientY-vertical)*.006,.03,1.25);vertical=e.clientY
 })
 turn.addEventListener('wheel',e=>{
  if(!open)return
  e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.75,2.5);$('zoom43').value=Math.round(100*zoom)
 },{passive:false})
 function frame(t,yaw,z){
  room??=makeStudio();room.room.visible=true
  const dt=clamp(t-lastStamp,0,.08);lastStamp=t
  const now=performance.now(),age=(now-from)/1000
  const ease=(v,w)=>reduced.matches?w:damp(v,w,9,dt)
  if(hero.rig!==rig){
   neutral();rig=hero.rig
   if(rig){
    rig.pushPose??=posePush(rig.shell)
    if(rig.index===2)rig.panels??=conceptPanels(rig.shell)
   }
  }
  if(!reduced.matches)room.haze.material.opacity=.015+.004*sin(t*.71)
  const entry=reduced.matches||open||$('workshop').open?0:Math.pow(max(0,1-age/.78),3)
  const close=detail&&now<until
  blend=ease(blend,close?1:0)
  const angle=detail==='tyre'?2.28:detail==='rim'?2.04:-.53
  hero.rotation.y=yaw+entry*.46+Math.atan2(sin(angle-yaw),cos(angle-yaw))*blend
  if(rig){
   door=ease(door,doors?1:0);hood=ease(hood,bonnet?1:0)
   rig.panels?.(door,hood)
   rig.pushPose(t,hero.rotation.y,!reduced.matches)
   if(rig.index===5){
    const show=!open&&!reduced.matches&&age<2.1?.18*sin(pi*age/2.1)**2:0
    rig.shell.position.y=lift.step(raised43?.18:show,dt,reduced.matches)
   }
  }
  const inside=open&&mode43==='cabin'
  const dist=open?(portrait?9.8:6.25)/zoom:z*(1+entry*.18)
  focus.set(0,open?.58:.66,0)
  if(rig&&blend>.001){
   if(detail==='rim'||detail==='tyre')target.copy(rig.wheels.wheel_fl.position)
   else target.set(0,rig.wing.visible?1.09:.78,2)
   target.applyQuaternion(hero.quaternion);focus.lerp(target,blend)
  }
  const pitch=open?tilt:.125+.068*blend
  const range=dist*(1+.14*door)*(1-blend)+blend*(detail==='tyre'?max(1.40,z*.19):max(1.85,z*.27))
  place.set(0,range*sin(pitch)+(open?0:.35),range*cos(pitch)).add(focus)
  C.position.copy(place);C.lookAt(focus)
  if(open&&C.view?.enabled)C.clearViewOffset()
  if($('workshop').open&&portrait)C.setViewOffset(innerWidth,innerHeight,0,innerHeight*.30,innerWidth,innerHeight)
  if(inside){
   hero.rotation.y=0
   const seat=hero.rig?.shell.userData.seat7?.eye
   if(seat){C.position.copy(seat);C.lookAt(seat.x,seat.y-.16,seat.z-3)}
   else if(choice===2){C.position.set(0,.91,-.26);C.lookAt(0,.67,-3)}
   else{C.position.set(-.37,1,.32);C.lookAt(-.37,.68,-3)}
  }
  // Cull the entire roof before the eye can cross a suspended fixture.
  room.canopy.visible=C.position.y<3.54
  return inside?73:40
 }
 function overlay(){
  if(!open)return
  if(mode43==='cabin'){
   cockpit??=buildCockpit();cockpit.draw()
  }else if(mode43==='feet'&&rig){
   const key=rig.index+'-'+(collection?.cabins?.level??'stock')
   if(!pedal||pedal!==wells.get(key)){
    if(pedal)footScene.remove(pedal)
    if(!wells.has(key)){
     const assembly=new T.Group()
     pedalAssembly(assembly,rig.index,true)
     wells.set(key,assembly)
    }
    pedal=wells.get(key);footScene.add(pedal);pedal.position.set(0,.18,0)
   }
   for(const [i,name] of ['Brake','Accelerator'].entries()){
    const press=reduced.matches?0:max(0,sin(lastStamp*2.35+i*pi))**2
    pedal.getObjectByName(name).rotation.x=-.31+(collection?.cabins?(i?.225:.27):.235)*press
   }
   eye.aspect=C.aspect;eye.updateProjectionMatrix()
   const range=max(.48,.594/C.aspect)/zoom
   eye.position.set(-.04+.21*range,.18*range,.06+range);eye.lookAt(-.04,.014,.06)
   R.setRenderTarget(null);R.render(footScene,eye)
  }
  if(request){
   request=false
   R.domElement.toBlob(blob=>{
    if(!blob)return
    const a=document.createElement('a');a.download='Alfa-Drift-'+choice+'.png';a.href=URL.createObjectURL(blob);a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   })
  }
 }
 return {get open(){return open},get cabin(){return open&&mode43==='cabin'},
  frame,overlay,reset,toggle,focus,detail(value){if(value)detail=value;until=value==='tyre'?Infinity:value?performance.now()+2800:0},
  hide(){toggle(false);if(room)room.room.visible=false}}
}
