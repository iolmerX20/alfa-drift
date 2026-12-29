// One short rolling history and one winning clip. No image readback during
// play, no MediaRecorder, network packets or second physics simulation.
function buildHighlight43(){
 // At most 251 frames land in the 4.17 s film at the 60 Hz cap.
 // Keep the 350-frame rolling history and the total under 400 kB.
 const header=6,stride=26,slots=6,size=header+stride*slots,capacity=350,clipCapacity=256
 const ring=new Float32Array(size*capacity),film=new Float32Array(size*clipCapacity)
 const finish=new Float32Array(size),frame=new Float32Array(size)
 const wheelNames=['wheel_fl','wheel_fr','wheel_rl','wheel_rr']
 let cursor,length,next,clip,count,before,lead,staged,side,prior,delta
 function reset(){
  cursor=length=count=next=0;clip=staged=prior=null;before=lead=0;side=1
  delta=[null,null];finish.fill(0)
 }
 function candidate(label,at,weight){
  if(weight<=0||clip&&weight<=clip.weight||staged&&weight<=staged.weight)return
  if(clip&&clip.at===at&&clip.label===label){
   clip.weight=weight;staged=null;return
  }
  staged={label,at,weight}
 }
 function writePose(a,k,o,slot){
  const show=slot===0||o?.visible
  a[k]=Number(!!show)
  if(!show)return
  const p=o.position,r=o.rotation,s=o.rig?.shell
  a[k+1]=p.x;a[k+2]=p.y;a[k+3]=p.z
  a[k+4]=r.x;a[k+5]=r.y;a[k+6]=r.z
  a[k+7]=s?.position.y||0;a[k+8]=s?.rotation.x||0;a[k+9]=s?.rotation.z||0
  a[k+10]=o.fire?.visible?1:0
  // Sample at simulation time. A car can brake between rendered frames,
  // and a different road user may own its display slot by replay time.
  const velocity=slot===0?speed:slot>=3?trafficSpeed(o.num):
   net?rivals[slot-1]?.pose.speed:drivers[slot-1]?.velocity
  a[k+11]=velocity??o.userData.wetSpeed??0
  for(let i=0;i<4;i++){
   const wheel=o.rig?.wheels[wheelNames[i]]
   // Signed height carries the air flag without another four floats.
   a[k+12+i]=wheel?.userData.roll493??wheel?.userData.hub.rotation.x??0
   a[k+22+i]=wheel?wheel.position.y*(wheel.userData.load12.value===0?-1:1):0
  }
  a[k+16]=o.rig?.wheels.wheel_fl.rotation.y||0
  a[k+17]=o.rig?.wheels.wheel_fr.rotation.y||0
  a[k+18]=s?.userData.stop6?.value||0
  a[k+19]=o===hero?wheelAngle:o.rig?.displayLock||0
  a[k+20]=s?.rotation.y||0
  // Slot 21 is wear only on racers. Oncoming traffic needs a stepped
  // identity and lamp state when the pool has since been reused.
  a[k+21]=slot===0?damage:slot>=3&&typeof trafficTag50==='function'?trafficTag50(o):o.damage||0
 }
 function sample(a,j){
  a[j]=clock;a[j+1]=d;a[j+2]=speed;a[j+3]=slip;a[j+4]=sliding&&!rules.servicing?combo:0;a[j+5]=move
  for(let i=0;i<slots;i++){
   const o=i<3?fleet[i]:traffic[i-3]
   writePose(a,j+header+i*stride,o,i)
  }
 }
 function take(t){
  if(staged){
   clip=staged;staged=null;count=0
   const first=(cursor+capacity-length)%capacity
   for(let i=0;i<length&&count<clipCapacity;i++){
    const j=(first+i)%capacity*size
    if(ring[j]<clip.at-2.85||ring[j]>clip.at+1.32)continue
    film.set(ring.subarray(j,j+size),count++*size)
   }
  }else if(clip&&t<=clip.at+1.32&&count<clipCapacity){
   const j=(cursor+capacity-1)%capacity*size
   film.set(ring.subarray(j,j+size),count++*size)
  }
 }
 function step(dt,stats){
  if(dt<=0||clock<=0||!R.isWebGLRenderer)return
  // Only actual finish observations carry a time. Never predict a rival's
  // arrival or reorder a tie from the solo rules.
  const continuous=prior&&Math.abs(clock-prior[2]-dt)<.001&&Math.abs(d-prior[3])<10
  if(!net&&continuous){
   for(let i=0;i<2;i++){
    if(delta[i]===null&&prior[i]<FINISH&&bot[i]>=FINISH&&bot[i]-prior[i]<9)
     delta[i]=clock-dt*(bot[i]-FINISH)/(bot[i]-prior[i])
   }
  }
  if(!prior)prior=[0,0,0,0]
  prior[0]=bot[0];prior[1]=bot[1];prior[2]=clock;prior[3]=d
  const rank=positionNow()
  if(continuous&&before>rank&&d>75&&!flight&&clock-stats.broken>.32){
   const closing=rank===1&&FINISH-d<225
   if(!net||rivals.some(r=>!r.out&&!r.finish&&!r.pose.stale&&abs(r.pose.d-d)<7))
    candidate(closing?'ОБГОН НА ФИНИШЕ':'ОБГОН',clock,closing?1024:85)
  }
  before=rank
  if(clock+1e-6<next)return
  next=clock+1/60
  sample(ring,cursor*size)
  cursor=(cursor+1)%capacity;length=min(length+1,capacity)
  take(clock)
 }
 function lock(){
  sample(finish,0)
  if(!clip&&!staged&&length>1)candidate('ФИНИШ',clock,1)
  if(staged)take(clock)
  // A pose from the cockpit still contains the real exterior.
  side=x>0?-1:1
  if(count>1){
   const mid=header+size*Math.floor(count*.56)
   lead=film[mid+1]-X(-film[mid+3])>0?-1:1
  }
 }
 // Rebuild upright tilt and the contact patch from each captured wheel
 // centre. Never advance springs, impacts or track seams during a seek.
 function replayHub493(o,w,y,spin){
  const m=w.userData,p=w.position,r=o.rig.ride12
  p.y=abs(y)
  m.hub.rotation.x=spin%(2*pi)
  m.roll493=spin
  if(y<0||!r){
   m.lip492=0
   m.load12.value=y<0?0:1
   m.patch12.value.set(0,1,0,0)
   w.rotation.x=w.rotation.z=0
   return
  }
  const a=o.rotation.x,b=-o.rotation.y,sa=sin(a),ca=cos(a),sb=sin(b),cb=cos(b)
  const s=-o.position.z-sb*p.x-cb*(ca*p.z+sa*p.y),j=Math.floor(s)
  const h=hill(j),k=hill(j+1)-h,norm=Math.hypot(1,k)
  const gap=o.position.y+ca*p.y-sa*p.z-h-(s-j)*k
  // The stored hub already includes the bridge lip. Remove its height
  // from the tyre deflection calculation without moving the wheel twice.
  const u=o.position.x+cb*p.x-sb*(ca*p.z+sa*p.y)
  m.lip492=shoulder492.lip(u,s)
  const flex=clamp(m.restRadius-(gap-m.lip492)/norm,-.0024,.008)
  w.rotation.x=Math.atan2(k*cb*ca-sa,ca+k*cb*sa)
  w.rotation.z=-Math.asin(clamp(k*sb/norm,-1,1))
  m.patch12.value.set(0,1/norm,k/norm,flex)
  m.load12.value=clamp(1+flex/r.flex,.26,1.94)
 }
 function apply(a,k,o){
  if(!o)return
  o.visible=!!a[k]
  if(!o.visible)return
  o.position.set(a[k+1],a[k+2],a[k+3]);o.rotation.set(a[k+4],a[k+5],a[k+6],'YXZ')
  const s=o.rig?.shell
  if(!s)return
  s.position.y=a[k+7];s.rotation.set(a[k+8],a[k+20],a[k+9])
  if(o.fire)o.fire.visible=!!a[k+10]
  o.userData.wetSpeed=a[k+11]
  if(o.parent===trafficRoot)o.userData.tag50=a[k+21]
  if((!net||o===hero)&&o.parent!==trafficRoot&&o.damage!==a[k+21])wear(o,a[k+21])
  for(let i=0;i<4;i++)replayHub493(o,o.rig.wheels[wheelNames[i]],a[k+22+i],a[k+12+i])
  o.rig.wheels.wheel_fl.rotation.y=a[k+16];o.rig.wheels.wheel_fr.rotation.y=a[k+17]
  if(s.userData.stop6)s.userData.stop6.value=a[k+18]
  const turn=o.rig.displayLock=a[k+19],ring=s.userData.steering
  if(s.userData.seat7)s.userData.seat7.steer(turn)
  else if(ring)ring.rotation.z=turn*3.16*(ring.userData?.facesDriver?-1:1)
 }
 function pose(a){
  for(let i=0;i<slots;i++){
   const car=i<3?fleet[i]:traffic[i-3],k=header+i*stride
   apply(a,k,car)
   if(car?.visible)car.rig?.damage49?.playback(a[0],i?a[k+11]:a[2])
  }
 }
 function seek(t){
  const at=film[0]+t
  let lo=0,hi=count-1
  while(lo+1<hi){
   const mid=(lo+hi)>>1
   if(film[mid*size]<=at)lo=mid
   else hi=mid
  }
  const i=lo*size,j=hi*size,k=clamp((at-film[i])/max(.000001,film[j]-film[i]),0,1)
  for(let n=0;n<size;n++){
   const u=film[i+n],v=film[j+n],a=n<header?-1:(n-header)%stride
   // A render slot may swap vehicles during a long frame. Keep the two
   // poses discrete so an unrelated car cannot slide across the shot.
   if(a===0&&n>=header+3*stride&&(film[i+n+21]>>3)!==(film[j+n+21]>>3)){
    const start=(k<.5?i:j)+n
    frame.set(film.subarray(start,start+stride),n)
    n+=stride-1
    continue
   }
   let gap=v-u
   if(a===0||a===10||a===18||a===21||a>=0&&(!film[i+n-a]||!film[j+n-a])){
    frame[n]=k<.5?u:v;continue
   }
   if(a>=4&&a<=6&&abs(gap)>pi)gap-=Math.sign(gap)*2*pi
   if(a>=12&&a<=15)gap-=Math.round(gap/(64*pi))*64*pi
   if(a>=22&&u*v<0){
    frame[n]=Math.sign(k<.5?u:v)*(abs(u)+(abs(v)-abs(u))*k)
    continue
   }
   frame[n]=u+gap*k
  }
  pose(frame)
  return frame
 }
 reset()
 return {reset,candidate,step,lock,seek,pose,finish,get clip(){return clip},get count(){return count},
  get duration(){return count>1?film[(count-1)*size]-film[0]:0},get side(){return side},get lead(){return lead},
  get times(){return delta},get bytes(){return ring.byteLength+film.byteLength+frame.byteLength+finish.byteLength}}
}

// Optional vertical render. Capture only this canvas, without audio, a tab
// capture prompt, an upload, or a request for camera/microphone access.
function vertical43(report){
 const formats=['video/mp4;codecs=avc1.42E01F','video/mp4;codecs=avc1.4D401F','video/webm;codecs=vp8']
 const mime=window.MediaRecorder?.isTypeSupported&&HTMLCanvasElement.prototype.captureStream&&
  formats.find(s=>MediaRecorder.isTypeSupported(s))
 let job=null
 function stop(save=false){
  if(!job)return
  const j=job;job=null;j.save=save
  if(j.recorder?.state==='recording')j.recorder.stop()
  for(const track of j.stream?.getTracks()||[])track.stop()
  j.canvas.remove()
  document.body.classList.remove('printing43')
  fitViewport()
  weather.temporal.reset()
 }
 function start(){
  if(!mime||job)return false
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{alpha:false})
  canvas.width=720;canvas.height=1280;canvas.id='print43'
  const j=job={canvas,g,save:false,parts:[],name:'Alfa-Drift-'+choice+'-'+Math.round(done*1000)}
  try{
   j.stream=canvas.captureStream(30)
   const recorder=j.recorder=new MediaRecorder(j.stream,{mimeType:mime,videoBitsPerSecond:8500000})
   recorder.ondataavailable=e=>{if(e.data.size)j.parts.push(e.data)}
   recorder.onerror=()=>{if(job===j)stop();report('Ошибка записи видео')}
   recorder.onstop=()=>{
    if(!j.save)return
    if(!j.parts.length){report('Видео не записано');return}
    const ext=mime.includes('mp4')?'mp4':'webm'
    const blob=new Blob(j.parts,{type:'video/'+ext})
    download43(blob,j.name+'.'+ext)
    report('ВИДЕО 9:16  /  '+ext.toUpperCase())
   }
   document.body.append(canvas);document.body.classList.add('printing43')
   R.setPixelRatio(1);R.setSize(720,1280,false)
   C.aspect=9/16;C.updateProjectionMatrix();weather.temporal.reset()
   return true
  }catch{stop();report('Запись видео недоступна');return false}
 }
 function capture(progress,label){
  if(!job)return
  try{
   const {g,recorder}=job
   g.drawImage(R.domElement,0,0,720,1280)
   const fill=g.createLinearGradient(0,0,0,1280)
   fill.addColorStop(0,'#030915dc');fill.addColorStop(.28,'#03091500')
   fill.addColorStop(.65,'#03091500');fill.addColorStop(1,'#030915ea')
   g.fillStyle=fill;g.fillRect(0,0,720,1280)
   g.save();g.translate(48,104);g.transform(1,0,-.15,1,0,0)
   g.fillStyle='#fffcf2';g.font='400 41px Race, Impact';g.fillText('ALFA DRIFT',0,0)
   g.fillStyle='#e7ff32';g.fillRect(471,-43,159,55)
   g.fillStyle='#090c15';g.font='700 28px Pits, Arial';g.fillText('ТОКИО  /  '+document.documentElement.dataset.build,488,-5,130)
   g.restore();g.save();g.translate(50,1083);g.transform(1,0,-.17,1,0,0)
   g.fillStyle='#e7ff32';g.font='700 73px Pits, Arial';g.fillText(label,0,0,590)
   g.fillStyle='#ffffff';g.font='400 42px Race, Impact';g.fillText(specs[choice].name.toUpperCase(),0,65,620)
   g.restore();g.fillStyle='#ffffff66';g.fillRect(46,1197,628,6)
   g.fillStyle='#e7ff32';g.fillRect(46,1197,628*progress,6)
   if(recorder.state==='inactive')recorder.start()
  }catch{stop();report('Не удалось записать повтор')}
 }
 return {get supported(){return !!mime},get active(){return !!job},start,stop,capture}
}
function download43(blob,name){
 const link=document.createElement('a'),url=URL.createObjectURL(blob)
 link.href=url;link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
