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

function makeStudio(){
 const room=group(S)
 room.name='Midnight service'
 const iron=lit(0x1d2532),rubber=matte(0x10141b),red=lit(0x981822),chrome43=lit(0x777e84)
 const cyan=un(0xa6edff),white=un(0xfff3e5),accent=un(0xff3320)
 for(const s of [-1,1]){
  box(room,iron,s*6.55,2.45,-1,.16,5.1,14)
  for(let j=0;j<6;j++){
   const z=4-j*2
   box(room,rubber,s*6.4,2.5,z,.2,5,.18)
   box(room,j%3===0?accent:cyan,s*6.28,2.68,z,.06,3.8,.11)
  }
  for(const z of [-5,-2,1,4]){
   box(room,iron,0,4.7,z,13,.24,.31)
   box(room,white,s*2.85,4.55,z,4.5,.04,.13)
  }
  for(const z of [-4.6,-4.05,-3.5]){
   mesh(room,new T.TorusGeometry(.36,.14,10,36),rubber,s*4.85,.5,z).rotation.y=.22
  }
  box(room,red,s*3.18,.63,-5.22,1.76,1.18,.79)
  box(room,iron,s*3.18,1.25,-5.22,1.9,.09,.91)
  for(let i=0;i<5;i++){
   box(room,rubber,s*3.18,.21+i*.208,-4.815,1.65,.018,.02)
   box(room,chrome43,s*3.18,.36+i*.208,-4.8,1.26,.033,.036)
  }
  box(room,cyan,s*3.13,2.14,-5.3,2.05,.049,.067)
  box(room,iron,s*3.13,2.2,-5.41,2.15,.095,.34)
  for(let i=0;i<8;i++)box(room,i%3?chrome43:red,s*3.13-.61+i*.17,1.78,-5.65,.057,.25+i%3*.08,.05)
 }
 box(room,iron,0,2.52,-6,13,5.1,.19)
 box(room,rubber,0,5,-1,14,.2,14)
 for(let i=0;i<15;i++)box(room,rubber,0,.1+i*.21,-5.87,4,.183,.095)
 for(const x of [-2.08,2.08])box(room,accent,x,1.59,-5.81,.06,3.2,.06)
 const logo=tex(1024,180,g=>{
  g.fillStyle='#10141d';g.fillRect(0,0,1024,180)
  g.fillStyle='#fe3b30';for(let j=0;j<3;j++)g.fillRect(42+j*30,42,19,96)
  g.fillStyle='#e2f1ff';g.font='italic 900 95px Arial';g.fillText('ALFA   /   SERVICE',165,124,810)
 })
 panel(room,logo,0,3.67,-5.79,4.8,.84)
 batchArchitecture(room)
 add(room,new T.PointLight(0xffeed9,18,8),2.6,3.6,2.5)
 add(room,new T.PointLight(0x7ad4ff,15,7),-2.8,2.5,-2.2)
 const haze=halo(room,0x468ccf,0,1.9,-4.75,11,4);haze.material.opacity=.13
 room.visible=false
 return {room,haze}
}

function buildInspector(){
 const body=document.body,turn=$('turnCar')
 let room,open=false,mode43='body',zoom=1,tilt=.2,detail='',until=0,from=0,raised43=false
 let door=0,hood=0,doors=false,bonnet=false,vertical=0,request=false,pose=null
 let rig,lastStamp=0,blend=0
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const focus=new T.Vector3(),target=new T.Vector3(),place=new T.Vector3()
 const footScene=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.005,3)
 footScene.background=new T.Color(0x10151c)
 footScene.add(new T.HemisphereLight(0xe5edff,0x697588,2))
 add(footScene,new T.DirectionalLight(0xffffff,3),2,3,4)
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
  raised43=doors=bonnet=false;door=hood=0
  for(const id of ['doors43','hood43','lift43'])$(id).setAttribute('aria-pressed','false')
  detail='';until=0;tilt=.2;zoom=1;blend=0;from=performance.now();mode43='body'
  $('zoom43').value=100;$('focus43').value=0
  for(const b of document.querySelectorAll('[data-inspect]'))b.setAttribute('aria-pressed',String(b.dataset.inspect===mode43))
 }
 function toggle(on){
  open=on;body.classList.toggle('inspect43',open);body.classList.remove('inside43');body.classList.remove('clean43')
  reset()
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
  if(!reduced.matches)room.haze.material.opacity=.13+.016*sin(t*.71)
  const entry=reduced.matches||open?0:Math.pow(max(0,1-age/.78),3)
  const close=detail&&now<until
  blend=ease(blend,close?1:0)
  const angle=detail==='rim'?2.04:-.53
  hero.rotation.y=yaw+entry*.46+Math.atan2(sin(angle-yaw),cos(angle-yaw))*blend
  if(rig){
   door=ease(door,doors?1:0);hood=ease(hood,bonnet?1:0)
   rig.panels?.(door,hood)
   rig.pushPose(t,hero.rotation.y,!reduced.matches)
   if(rig.index===5){
    const show=!open&&!reduced.matches&&age<2.1?.18*sin(pi*age/2.1)**2:0
    rig.shell.position.y=raised43?.18:show
   }
  }
  const inside=open&&mode43==='cabin'
  const dist=open?(portrait?9.8:6.25)/zoom:z*(1+entry*.18)
  focus.set(0,open?.44:.66,0)
  if(rig&&blend>.001){
   if(detail==='rim')target.copy(rig.wheels.wheel_fl.position)
   else target.set(0,rig.wing.visible?1.09:.78,2)
   target.applyQuaternion(hero.quaternion);focus.lerp(target,blend)
  }
  const pitch=open?tilt:.125+.068*blend
  const range=dist*(1-blend)+blend*max(1.85,z*.27)
  place.set(0,range*sin(pitch)+(open?0:.35),range*cos(pitch)).add(focus)
  C.position.copy(place);C.lookAt(focus)
  if(open&&C.view?.enabled)C.clearViewOffset()
  if($('workshop').open&&portrait)C.setViewOffset(innerWidth,innerHeight,0,innerHeight*.30,innerWidth,innerHeight)
  if(inside){
   hero.rotation.y=0;C.position.set(-.37,1,.32);C.lookAt(-.37,.68,-3)
  }
  return inside?73:40
 }
 function overlay(){
  if(!open)return
  if(mode43==='cabin'){
   cockpit??=buildCockpit();cockpit.draw()
  }else if(mode43==='feet'&&rig){
   if(!pedal){
    pedal=rig.shell.getObjectByName('Pedal box').clone();footScene.add(pedal);pedal.position.set(0,.19,0)
    box(pedal,matte(0x25282c),0,-.077,-.075,.62,.48,.03)
    box(pedal,matte(0x171b23),0,-.304,.09,.62,.023,.47)
   }
   for(const [i,name] of ['Brake','Accelerator'].entries()){
    const down=!reduced.matches&&sin(lastStamp*2.5+i*pi)>.3
    pedal.getObjectByName(name).rotation.x=down?-.08:-.31
   }
   eye.aspect=C.aspect;eye.updateProjectionMatrix();eye.position.set(.03,-.01,(portrait?.72:.49)/zoom);eye.lookAt(0,0,0)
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
  frame,overlay,reset,toggle,focus,detail(value){detail=value;until=value?performance.now()+2800:0},
  hide(){toggle(false);if(room)room.room.visible=false}}
}
