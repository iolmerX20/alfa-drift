// The credits are the playlist. Only local MP3 files are fetched for playback.
// The external release and license links open on explicit user clicks.
const radio=(()=>{
 const el=id=>document.getElementById(id)
 const tracks=Array.from(el('radioTracks').querySelectorAll('[data-track]'))
 let enabled=true,last=-1,order=[],id=-1,epoch=0,ctx,gain,source,active=false
 let offset=0,started=0,duckUntil=-1,previousGain=-1,buffer=null,pending=null
 try{
  enabled=localStorage.getItem('drift-music')!=='off'
  const previous=localStorage.getItem('drift-last')
  last=tracks.findIndex(t=>t.dataset.track===previous)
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
  const current=enabled&&source?tracks[id]:null
  const description=current?current.textContent+' · Следующий трек (N)':'Следующий трек (N)'
  el('skipSong').title=description
  el('skipSong').setAttribute('aria-label',description)
  el('tune').textContent=current?.textContent||''
  for(const track of tracks)track.setAttribute('aria-current',String(track===current))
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
  try{localStorage.setItem('drift-last',tracks[id].dataset.track)}catch{}
  label()
 }
 async function load(){
  const token=++epoch
  pending=new AbortController()
  // Try each recording once, leaving the last one played as a final fallback.
  const tried=new Set()
  while(tried.size<tracks.length){
   id=pick()
   if(id===last&&tried.size<tracks.length-1)continue
   if(tried.has(id))continue
   tried.add(id)
   const timer=setTimeout(()=>{if(token===epoch)pending.abort()},14000)
   try{
    const path=tracks[id].dataset.track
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
