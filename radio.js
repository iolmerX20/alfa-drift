// Local, pre-rendered instrumentals. Music owns its decoder and level.
// A failed request skips one cue and never disconnects the effects bus.
const radio=(()=>{
 const tracks=['Neon sign Circuit','Hot Roadway','Darkness Road','Sky Blue Street','Strange Factory']
 const files=['circuit','hot-roadway','darkness-road','sky-blue-street','strange-factory']
 const el=id=>document.getElementById(id)
 let enabled=true,last=-1,order=[],id=-1,epoch=0,ctx,gain,source,active=false
 let offset=0,started=0,duckUntil=-1,previousGain=-1,buffer=null,pending=null
 try{
  enabled=localStorage.getItem('drift-music')!=='off'
  last=Number(localStorage.getItem('drift-last')??-1)
 }catch{}
 function pick(){
  if(!order.length){
   order=tracks.map((_,i)=>i)
   for(let j=order.length-1;j>0;j--){
    const k=Math.floor(Math.random()*(j+1))
    ;[order[j],order[k]]=[order[k],order[j]]
   }
  }
  if(order[0]===last&&order.length>1)[order[0],order[1]]=[order[1],order[0]]
  return order.shift()
 }
 function label(){
  el('radioBtn').textContent=enabled?'♫ Музыка':'♫ Выкл.'
  el('radioBtn').setAttribute('aria-pressed',String(enabled))
  el('skipSong').hidden=!enabled||!active
  el('skipSong').title=(tracks[id]||'Музыка')+' · Следующий трек (N)'
  el('tune').textContent=enabled&&source?tracks[id]:''
 }
 function stop(){
  if(!source)return
  offset=(ctx.currentTime-started)%buffer.duration
  source.onended=null
  source.stop();source.disconnect();source=null
 }
 function play(){
  if(!active||!buffer||source)return
  const src=ctx.createBufferSource()
  src.buffer=buffer;src.connect(gain);source=src
  src.onended=()=>{if(source===src){source=null;next()}}
  started=ctx.currentTime-offset;src.start(0,offset)
  last=id
  try{localStorage.setItem('drift-last',String(id))}catch{}
  label()
 }
 async function load(){
  const token=++epoch
  pending=new AbortController()
  // Fall through to the other four local recordings if loading fails.
  const tried=new Set()
  while(tried.size<files.length){
   id=pick()
   if(tried.has(id)||id===last&&tried.size<files.length-1)continue
   tried.add(id)
   const timer=setTimeout(()=>{if(token===epoch)pending.abort()},14000)
   try{
    const path=files[id]
    const response=await fetch('./sound/'+path+'.mp3',{signal:pending.signal})
    if(!response.ok)throw Error('Missing audio')
    const decoded=await ctx.decodeAudioData(await response.arrayBuffer())
    if(token!==epoch)return
    buffer=decoded;pending=null;play();return
   }catch{
    if(token!==epoch)return
    pending=new AbortController()
   }finally{clearTimeout(timer)}
  }
  pending=null;id=-1;label()
 }
 function restart(){
  epoch++;pending?.abort();pending=null;stop()
  offset=0;id=-1;buffer=null;active=false;duckUntil=-1;label()
 }
 function next(){
  if(!active)return
  restart();sync()
 }
 function toggle(){
  enabled=!enabled
  try{localStorage.setItem('drift-music',enabled?'local':'off')}catch{}
  sync();label()
 }
 // A single, non-looping cue follows scene time, independently of
 // the shuffled race queue. Muting must not restart it from bar one.
 let score,scoreGain,scoreSource,sceneStart=-1
 function syncEnding(){
  const show=mode==='split'
  if(!show||sceneStart!==storyStart){
   if(scoreSource){scoreSource.stop();scoreSource.disconnect();scoreSource=null}
   sceneStart=show?storyStart:-1
  }
  if(!show||!score)return
  const at=Math.max(0,performance.now()/1000-sceneStart)
  if(!scoreSource&&at<score.duration){
   scoreSource=ctx.createBufferSource();scoreSource.buffer=score
   scoreSource.connect(scoreGain);scoreSource.start(0,at)
  }
  const value=enabled&&sfx&&!document.hidden?.78:0
  if(scoreGain.level!==value){
   scoreGain.gain.setTargetAtTime(value,ctx.currentTime,.033);scoreGain.level=value
  }
 }
 function createLocal(context,destination){
  scoreGain=context.createGain();scoreGain.gain.value=0;scoreGain.connect(destination)
  fetch('./sound/daybreak.mp3').then(r=>r.arrayBuffer()).then(b=>context.decodeAudioData(b))
   .then(b=>{score=b}).catch(()=>console.warn('Daybreak unavailable'))
  ctx=context;gain=ctx.createGain();gain.gain.value=0;gain.connect(destination)
 }
 function duck(seconds){
  if(ctx)duckUntil=Math.max(duckUntil,ctx.currentTime+seconds)
 }
 function sync(){
  if(!ctx)return
  syncEnding()
  const run=enabled&&(mode==='play'||mode==='home')&&!paused&&sfx&&!hasPlayed&&!document.hidden
  if(active!==run){
   active=run
   if(!run)stop()
   else if(buffer)play()
   else if(!pending)load()
   label()
  }
  const level=active?(mode==='home'?.45:ctx.currentTime<duckUntil?.29:.82):0
  if(level!==previousGain){
   gain.gain.setTargetAtTime(level,ctx.currentTime,level<previousGain?.014:.13)
   previousGain=level
  }
 }
 el('radioBtn').onclick=toggle
 el('skipSong').onclick=next
 document.addEventListener('visibilitychange',sync)
 label()
 return {createLocal,sync,toggle,next,restart,duck}
})()
