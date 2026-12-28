// The same ordering as positionNow(). A stopped simulation can measure a
// distance to a trailing bot, but cannot know its future finish time.
function margins43(finished,now,finish,soloTimes,places,online){
 const candidates=[]
 if(online){
  for(const r of places)if(!r.out&&r.finish)candidates.push({seconds:r.finish-finished})
 }else{
  for(let i=0;i<places.length;i++){
   const distance=now-places[i]
   const time=soloTimes[i]
   candidates.push({distance,seconds:time!=null&&places[i]>=finish?time-finished:null})
  }
 }
 const closest=candidates.sort((a,b)=>Math.abs(a.distance??a.seconds)-Math.abs(b.distance??b.seconds))[0]
 const close=!!closest&&(online?Math.abs(closest.seconds)<.09:Math.abs(closest.distance)<4.5)
 return {closest,close}
}
function stopwatch43(t){
 const ms=Math.round(1000*t)
 return Math.floor(ms/60000)+':'+(ms%60000/1000).toFixed(3).padStart(6,'0').replace('.',',')
}
function buildPodium43(tape,drift){
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 const get=id=>document.getElementById(id)
 const next=get('photoNext'),hold=get('photoHold'),play=get('photoClip'),again=get('photoRace'),save=get('photoSave')
 const dark='#080c15',acid='#e7ff32',white='#fffcf2'
 const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
 let age=0,playing=false,elapsed=0,pinned=false,oldTime=0,rank=0,waiting,near,gap,banner,announce='',ready=false
 const video=get('photoVideo')
 const output=vertical43(text=>{announce=text})
 const life=8
 const target=new T.Vector3(),off=new T.Vector3(),corner=new T.Vector3()
 // Use the projected footprint, including the opponent in a photo finish.
 // The safe rectangle reserves space for both the type and the controls.
 function compose(w,h,vertical){
  C.updateMatrixWorld()
  let x0=1e3,x1=-1e3,y0=1e3,y1=-1e3
  for(const car of fleet){
   if(!car.visible||car!==hero&&!near)continue
   const half=car.choice===5?2.78:car.choice===2?2.53:2.39
   for(let j=0;j<8;j++){
    corner.set(j&1?1.06:-1.06,j&2?1.5:0,j&4?half:-half)
     .applyQuaternion(car.quaternion).add(car.position).project(C)
    x0=min(x0,corner.x);x1=max(x1,corner.x);y0=min(y0,corner.y);y1=max(y1,corner.y)
   }
  }
  const scale=min(1,(vertical?1.81:1.198)/(x1-x0),(vertical?.469:.884)/(y1-y0))
  const shiftX=(x0+x1)*.25*scale-(vertical?0:.147)
  const shiftY=-(y0+y1)*.25*scale+(vertical?.025:-.092)
  C.fov=360/pi*Math.atan(Math.tan(C.fov*pi/360)/scale)
  C.setViewOffset(w,h,shiftX*w,shiftY*h,w,h)
 }
 const format=n=>n.toLocaleString('ru')
 const fraction=(v,digits)=>Math.abs(v).toFixed(digits).replace('.',',')
 function info(){
  const place=positionNow(),pending=net&&rivals.some(r=>!r.out&&!r.finish)
  const {closest,close}=margins43(done,d,FINISH,tape.times,net?rivals:bot,net)
  let detail=''
  if(closest){
   const {seconds,distance}=closest
   const timed=seconds!=null
   const value=timed?seconds:distance
   detail=(value<0?'−':value>0?'+':'')+(timed?fraction(value,3)+' с':fraction(value,Math.abs(value)<10?2:1)+' м')
  }
  if(rank!==place||pending!==waiting||gap!==detail){
   rank=place;waiting=pending;gap=detail;near=close
   get('photoResult').textContent=(pending?'Предварительное место ':'Место ')+rank+
    '. Время '+stopwatch43(done)+'. Очки '+format(Math.floor(points))+
    '. Лучший занос '+format(drift.stats.best)+(gap?'. Отрыв '+gap:'')
   if(banner)letter()
  }
 }
 // The number is a real plane behind the car, so the roof, windows and
 // body cut into it at any aspect ratio. Reuse its texture across races.
 function letter(){
  const canvas=banner.material.map.image,g=canvas.getContext('2d')
  g.clearRect(0,0,1024,640);g.save()
  g.transform(1,0,-.17,1,118,0)
  g.textAlign='center';g.font='400 686px Race, Impact, sans-serif'
  const value='0'+rank
  g.strokeStyle=dark;g.lineWidth=15;g.strokeText(value,456,600,860)
  g.fillStyle=waiting?'#fff8df':acid;g.fillText(value,456,600,860)
  g.globalCompositeOperation='destination-out'
  for(let i=0;i<36;i++)g.fillRect(0,468+i*5,1024,1+i*.086)
  g.restore();banner.material.map.needsUpdate=true
 }
 function number(k,w,h){
  if(!R.isWebGLRenderer)return
  if(!banner){
   const a=document.createElement('canvas');a.width=1024;a.height=640
   const texture=new T.CanvasTexture(a)
   texture.colorSpace=T.SRGBColorSpace
   const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,fog:false,toneMapped:false})
   banner=new T.Mesh(plane,material);banner.name='V43 / place';S.add(banner)
   banner.renderOrder=-12
   letter()
  }
  const vertical=w/h<1.1
  const depth=target.distanceTo(C.position)+3.6,height=depth*2*Math.tan(C.fov*pi/360),width=height*C.aspect
  const size=min(height*(vertical?.84:.967),width*(vertical?.79:.6))
  const y=vertical?.332:.416,u=C.projectionMatrix.elements
  banner.visible=!playing&&k>0
  banner.position.set(width*((vertical?0:.147)+u[8]*.5+(1-k)*.18),height*(.5-y+u[9]*.5),-depth)
   .applyQuaternion(C.quaternion).add(C.position)
  banner.quaternion.copy(C.quaternion)
  banner.scale.set(size,size*.625,1);banner.material.opacity=.96*k
 }
 function lock(){
  drift.stats.settle(clock,!flight&&!rules.servicing&&!drift.stats.series?.dirty)
  tape.lock()
  const key='time-'+choice+'-'+laps+'-'+(net?'room':'solo')
  oldTime=readRecord43(key)
  if(done>0&&(!oldTime||done<oldTime))saveRecord43(key,done)
 }
 function show(){
  if(mode==='photo'||!done)return
  resetFilm();state('photo')
  rubber12.reset();drift.ink?.reset();art.reset()
  for(const o of smoke)o.position.y=-10
  weather.temporal.reset()
  playing=pinned=ready=false;age=elapsed=rank=0;announce=''
  info()
  again.hidden=net
  play.hidden=!R.isWebGLRenderer||tape.duration<.55
  save.disabled=false;save.textContent='Сохранить кадр'
  sync()
 }
 function sync(){
  document.body.classList.toggle('highlight',playing)
  video.hidden=!playing||!output.supported||output.active
  hold.hidden=output.active
  next.textContent=output.active?'Отменить запись':playing?'К результатам':'Дальше'
  hold.textContent=pinned?'Продолжить':'Пауза'
  hold.setAttribute('aria-pressed',String(pinned))
  play.textContent='Лучший момент'
 }
 function close(){
  output.stop();drift.ink?.reset()
  if(banner)banner.visible=false
  if(playing&&done)layout(d)
  trafficRoot.visible=false;playing=false;ready=false
  if(C.view?.enabled)C.clearViewOffset()
 }
 function back(){
  output.stop();drift.ink?.reset()
  playing=false;pinned=false;age=1.65;elapsed=0
  tape.pose(tape.finish);layout(d);weather.temporal.reset();sync()
 }
 function proceed(){
  if(mode!=='photo')return
  if(playing)back()
  else conclude()
 }
 next.onclick=proceed
 hold.onclick=()=>{pinned=!pinned;sync()}
 play.onclick=()=>{
  if(playing||play.hidden||mode!=='photo')return
  playing=true;pinned=false;elapsed=0;announce=''
  weather.temporal.reset();sync()
 }
 again.onclick=()=>{if(mode==='photo'&&!net)begin()}
 video.onclick=()=>{
  if(!playing||output.active)return
  announce=''
  if(output.start()){
   elapsed=0;pinned=false;ready=false
  }
  sync()
 }
 function key(e){
  if(e.code==='Escape'){e.preventDefault();if(!e.repeat)proceed();return}
  if(e.target?.tagName==='BUTTON'&&(e.code==='Enter'||e.code==='Space')){
   e.preventDefault();if(!e.repeat)e.target.click();return
  }
  if(e.repeat)return
  if(e.code==='Enter'||e.code==='Space')proceed()
  if(e.code==='KeyR'&&!net)again.click()
  if(e.code==='KeyP'&&!output.active)hold.click()
 }
 function update(dt){
  if(output.active&&(document.hidden||R.domElement.width!==720||R.domElement.height!==1280)){
   output.stop();announce='Запись прервана';back();return
  }
  if(!ready||document.hidden||pinned)return
  if(playing){
   elapsed+=dt*.62
   if(elapsed>=tape.duration){output.stop(true);back()}
  }else if((age+=dt)>=life)proceed()
 }
 function draw(){
  info()
  const w=output.active?720:innerWidth,h=output.active?1280:innerHeight,vertical=w/h<1.1
  const stillFrame=still.matches||net
  const k=stillFrame?1:ease(age/1.53)
  let pos=tape.finish,theta,dist,level,f,time=done
  if(playing){
   pos=tape.seek(elapsed);time=pos[0];layout(pos[1])
   const phase=still.matches?.5:ease(elapsed/tape.duration)
   theta=tape.lead*(.32+.81*phase)
   dist=(vertical?9.8:7.8)+1.2*cos(phase*pi)
   level=1.54+1.6*(1-phase)
   f=vertical?54:47
   trafficRoot.visible=true
  }else{
   tape.pose(pos);trafficRoot.visible=false
   // Advance only the visible transforms. Positions, time and packets
   // stay exactly as recorded at the finish line.
   const slow=stillFrame?0:.106*(1-(1-min(1,age/1.75))**2)
   time+=slow
   for(let i=0;i<3;i++){
    const o=fleet[i]
    if(!o.visible)continue
    if(i&&((net&&(!rivals[i-1]||rivals[i-1].out||rivals[i-1].pose.stale))||abs(o.position.z+d)>(near?6.5:17))){
     o.visible=false;continue
    }
    const travel=slow*(i?drivers[i-1]?.velocity||0:speed)
    o.position.z-=travel
    if(o.rig)for(const wheel of Object.values(o.rig.wheels))wheel.userData.hub.rotation.x-=travel/(wheel.userData.restRadius||.33)
    if(o.fire)o.fire.visible=false
   }
   theta=(near?.25:.14)+k*(near?.27:.78)
   theta*=tape.side
   dist=(vertical?11.2:9.3)-(vertical?1.2:2.4)*k+(near?3:0)
   level=3.35-2.08*k+(near?1.78:0);f=vertical?43:42
  }
  gate.visible=playing&&pos[1]>FINISH-195
  if(portalEnabled)gate.visible=false
  const heading=slope(pos[1])
  target.copy(hero.position)
  target.y+=playing?.84:vertical?1.21:1.04
  if(near&&!playing){
   const other=[red,gold].filter(o=>o.visible).sort((a,b)=>abs(a.position.z-hero.position.z)-abs(b.position.z-hero.position.z))[0]
   if(other){
    target.x=(target.x+other.position.x)*.5
    target.z=(target.z+other.position.z)*.5
    dist=max(dist,(abs(hero.position.x-other.position.x)+4.2)/(.74*C.aspect))
   }
  }
  const span=vertical?clamp((playing?.78:.6)/C.aspect,1,2.1):1
  dist*=span
  off.set(sin(theta-heading)*dist,level,cos(theta-heading)*dist)
  C.position.copy(target).add(off)
  C.position.x=clamp(C.position.x,X(-C.position.z)-7.7,X(-C.position.z)+7.7)
  C.lookAt(target)
  if(C.view?.enabled)C.clearViewOffset()
  C.fov=lens.frame(f);C.updateProjectionMatrix()
  if(!playing&&R.isWebGLRenderer)compose(w,h,vertical)
  // Keep the billboard in the same part of the composed frame.
  if(!playing)number(stillFrame?1:ease((age-.12)/.58),w,h)
  else if(banner)banner.visible=false
  hero.rig?.shell.userData.seat7?.exterior()
  if(playing)drift.ink?.step(0,drift.stats,still.matches,pos)
  weather.update({time,at:pos[1],lane:hero.position.x-X(pos[1]),replay:playing?pos:null})
  drivingLights.update()
  if(typeof tokyo50!=='undefined')tokyo50?.update(time,pos[1],playing?pos:null)
  const visible=banner?.visible
  if(banner)banner.visible=false
  reflect()
  if(banner)banner.visible=visible
  weather.render();weather.display.present()
  if(output.active){
   output.capture(elapsed/tape.duration,tape.clip.label)
   if(!output.active)sync()
  }
  ready=true
 }
 function paint(g,w,h,exporting=false){
  if(output.active)return
  const vertical=w/h<1.1
  const size=vertical?min(w/405,h/670):min(w/1280,h/720)
  const visible=still.matches||net||exporting?1:ease((age-.62)/.54)
  const left=w*(vertical?.065:.048),top=h*.065
  function text(label,x,y,px,color,limit,face='Pits',tilt=0){
   g.save();g.translate(x,y);g.transform(1,0,tilt,1,0,0)
   g.font=(face==='Race'?'400 ':'700 ')+px+'px '+face+', Impact, Arial, sans-serif'
   g.fillStyle=color;g.textAlign='left';g.fillText(label,0,0,limit);g.restore()
  }
  function shade(x1,y1,x2,y2,alpha){
   const fill=g.createLinearGradient(x1,y1,x2,y2)
   fill.addColorStop(0,'rgba(3,8,18,'+alpha+')');fill.addColorStop(1,'rgba(3,8,18,0)')
   g.fillStyle=fill;g.fillRect(0,0,w,h)
  }
  g.save()
  shade(0,h,0,h*.68,.95)
  shade(0,0,0,h*.24,.65)
  if(!playing&&!vertical)shade(0,0,w*.45,0,.94)
  const fs=max(vertical?17:14,26*size)
  text('ALFA DRIFT',left,top+fs,fs,white,w*.42,'Race',-.17)
  const side=playing?'ПОВТОР  /  '+tape.clip.label:waiting?'ПРЕДВАРИТЕЛЬНО':near?'ФОТОФИНИШ':'ФИНИШ'
  const chip=vertical?min(w*.47,178*size):max(90,fs*(playing?10:waiting?7.8:near?5.8:4.7))
  g.save();g.translate(w-left-chip,top);g.transform(1,0,-.14,1,0,0)
  g.fillStyle=playing?'#74ffdf':acid;g.fillRect(0,0,chip,fs*1.35)
  text(side,fs*.45,fs,fs*.79,dark,chip-fs*.9)
  g.restore()
  if(playing){
   const y=h-(vertical?123:110)*size
   text(specs[choice].name.toUpperCase(),left,y,max(16,35*size),white,w*.7,'Race',-.15)
   g.fillStyle='#ffffff61';g.fillRect(left,y+13,w-left*2,3)
   g.fillStyle=acid;g.fillRect(left,y+13,(w-left*2)*elapsed/tape.duration,3)
   if(announce)text(announce,left,top+fs*2.15,fs*.74,white,w*.72)
   g.restore();return
  }
  g.globalAlpha=visible
  if(vertical)shade(0,h*.71,0,h*.54,.94)
  else shade(0,0,w*.38,0,.62)
  const a=vertical?h*.654:h*.226
  const label=vertical?max(11,14*size):max(11,19*size)
  const heading=vertical?max(24,32*size):max(24,53*size)
  text(rank+' МЕСТО',left,a,heading,acid,w*.36,'Pits',-.14)
  text(specs[choice].name.toUpperCase(),vertical?w*.52:left,vertical?a:a+36*size,
   vertical?max(16,20*size):max(14,26*size),white,vertical?w*.42:w*.29,'Race',-.14)
  const detail=[['ВРЕМЯ',stopwatch43(done)],['ОЧКИ',format(Math.floor(points))],['ЛУЧШИЙ ЗАНОС',format(drift.stats.best)],
   [gap?'ОТРЫВ':waiting?'СОПЕРНИКИ':'ДИСТАНЦИЯ',gap||(waiting?'На трассе':format(FINISH)+' м')]]
  for(let i=0;i<detail.length;i++){
   const [labelText,value]=detail[i],u=vertical?left+(i%2)*w*.45:left
   const y=vertical?a+h*(.042+.076*Math.floor(i/2)):a+(104+i*76)*size
   g.globalAlpha=visible
   if(vertical){
    text(labelText,u,y,label,'#c7d7e6',w*.4)
    text(value,u,y+24*size,max(15,23*size),white,w*.39,'Race')
   }else{
    const width=min(w*.276,353*size)
    g.fillStyle='#d3e2f161';g.fillRect(u,y+15*size,width,1)
    text(labelText,u,y-3*size,label,'#d7e3ed',width*.42)
    g.save();g.font='400 '+max(16,34*size)+'px Race, Impact, sans-serif'
    g.fillStyle=white;g.textAlign='right';g.fillText(value,u+width,y,width*.55);g.restore()
   }
  }
  const pb=!oldTime?'ПЕРВЫЙ ЗАЕЗД':abs(done-oldTime)<.0005?'ПОВТОР РЕКОРДА':
   (done<oldTime?'НОВЫЙ РЕКОРД  −':'К РЕКОРДУ  +')+fraction(oldTime-done,3)+' с'
  text(pb,left,vertical?a+h*.188:a+395*size,label,done<oldTime?acid:white,w*.55)
  if(!exporting&&!pinned){g.fillStyle=acid;g.fillRect(0,h-3,w*(1-age/life),3)}
  if(announce)text(announce,left,top+fs*2.15,label,white,w*.66)
  g.restore()
 }
 save.onclick=()=>{
  if(mode!=='photo'||playing)return
  pinned=true;age=max(age,1.72);sync();announce=''
  try{
   draw()
   const c=document.createElement('canvas'),s=R.domElement,g=c.getContext('2d')
   c.width=s.width;c.height=s.height;g.drawImage(s,0,0)
   g.scale(c.width/innerWidth,c.height/innerHeight);paint(g,innerWidth,innerHeight,true)
   const file='Alfa-Drift-'+choice+'-'+Math.round(done*1000)+'.png'
   c.toBlob(blob=>{
    if(!blob){announce='Не удалось сохранить кадр';return}
    download43(blob,file)
   },'image/png')
  }catch{announce='Не удалось сохранить кадр'}
 }
 return {show,close,update,draw,paint,lock,key,get pinned(){return pinned},get still(){return still.matches||net},get playing(){return playing},get age(){return age},
  get result(){return {rank,waiting,gap,near,oldTime}}}
}
