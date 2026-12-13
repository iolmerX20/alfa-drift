const radio=(()=>{
 const el=id=>document.getElementById(id)
 const tracks=Array.from(el('radioTracks').querySelectorAll('[data-track]'))
 // The demo opener uses the same local loader, but never enters the shuffle.
 const demo=el('demoTrack')
 let opener=demo&&new URLSearchParams(location.search).get('radio')==='tokyo'?demo:null
 let enabled=true,last=null,order=[],song=null,epoch=0,ctx,gain,source,active=false
 let standby=null,retryAfter=0,intro=null
 let offset=0,started=0,duckUntil=-1,previousGain=-1,buffer=null,pending=null
 try{
  enabled=localStorage.getItem('drift-music')!=='off'
  const previous=localStorage.getItem('drift-last')
  last=tracks.find(t=>t.dataset.track===previous)
 }catch{}
 const device=typeof buildDeviceTrack==='function'?buildDeviceTrack(()=>{
  opener=null;restart();sync()
 }):null
 function pick(){
  if(!order.length){
   order=tracks.slice()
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
  const current=enabled&&source?song:null
  const title=active&&device?.title||current?.textContent||''
  const description=title?title+' · Следующий трек (N)':'Следующий трек (N)'
  el('skipSong').title=description
  el('skipSong').setAttribute('aria-label',description)
  el('tune').textContent=title
  for(const track of tracks)track.setAttribute('aria-current',String(track===current))
  demo?.setAttribute('aria-current',String(demo===current))
 }
 function stop(){
  if(intro){intro.stop();intro.disconnect();intro=null}
  if(!source)return
  offset=(ctx.currentTime-started)%buffer.duration
  source.onended=null
  source.stop();source.disconnect();source=null
 }
 function play(){
  if(!active||!buffer||source)return
  const src=ctx.createBufferSource()
  src.buffer=buffer;src.connect(gain);source=src
  src.onended=()=>{
   if(source!==src)return
   source=null
   if(pending){offset=buffer.duration;buffer=null}
   else next()
  }
  started=ctx.currentTime-offset;src.start(0,offset)
  last=song
  try{localStorage.setItem('drift-last',song.dataset.track)}catch{}
  label()
 }
 // Decode a short prefix of a cold MP3 while the same response is still
 // downloading. A decoder that requires the complete file can just decline it.
 async function preview(response,controller){
  const reader=response.clone().body.getReader()
  const bytes=new Uint8Array(384*1024)
  try{
   for(let at=0;at<bytes.length;){
    const {value,done}=await reader.read()
    if(done||pending!==controller)return
    bytes.set(value.subarray(0,bytes.length-at),at);at+=value.length
   }
  }finally{reader.cancel().catch(()=>{})}
  if(pending!==controller)return
  const head=await ctx.decodeAudioData(bytes.buffer)
  if(pending===controller&&active&&!source&&head.duration>3){buffer=head;play()}
 }
 function complete(decoded){
  pending=null;buffer=decoded
  if(!source){play();return}
  // Use one audio clock for both halves. Schedule the handoff well inside
  // the partial recording, away from a possibly incomplete final MP3 frame.
  const at=Math.min(ctx.currentTime+.12,started+source.buffer.duration)
  const first=intro=source;first.onended=()=>{if(intro===first)intro=null}
  intro.stop(at)
  const rest=source=ctx.createBufferSource()
  rest.buffer=decoded;rest.connect(gain)
  rest.onended=()=>{if(source===rest){source=null;next()}}
  rest.start(at,at-started)
 }
 async function recording(track,signal,priority){
  const path=track.dataset.track
  const response=await fetch('./sound/'+path+'.mp3',{signal,priority})
  if(!response.ok)throw Error('Missing audio')
  if(priority==='high'&&response.body?.getReader)preview(response,pending).catch(()=>{})
  return ctx.decodeAudioData(await response.arrayBuffer())
 }
 // Limit decoded audio to the current track plus one successor near the end.
 function prepare(){
  if(standby||pending||!source||ctx.currentTime-started<buffer.duration-22)return
  const track=pick()
  order.unshift(track)
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),19000)
  standby={track,controller,task:recording(track,controller.signal,'low').catch(()=>null).finally(()=>clearTimeout(timer))}
 }
 async function load(){
  const token=++epoch
  pending=new AbortController()
  // Try each recording once, leaving the last one played as a final fallback.
  const tried=new Set()
  while(tried.size<tracks.length){
   if(opener){
    song=opener;opener=null
   }else{
    song=pick()
    if(song===last&&tried.size<tracks.length-1)continue
    if(tried.has(song))continue
    tried.add(song)
   }
   const timer=setTimeout(()=>{if(token===epoch)pending.abort()},45000)
   try{
    const ahead=standby;standby=null
    let decoded
    if(ahead?.track===song){
     pending=ahead.controller
     decoded=await ahead.task
     if(!decoded)throw Error('Prefetch failed')
    }else{
     ahead?.controller.abort()
     decoded=await recording(song,pending.signal,'high')
    }
    if(token!==epoch)return
    complete(decoded);return
   }catch{
    if(token!==epoch)return
    stop();buffer=null;offset=0;pending=new AbortController()
   }finally{clearTimeout(timer)}
  }
  pending=null;song=null;retryAfter=ctx.currentTime+3;label()
 }
 function restart(keepNext=false){
  if(!keepNext){standby?.controller.abort();standby=null}
  epoch++;pending?.abort();pending=null;stop()
  offset=retryAfter=0;song=null;buffer=null;active=false;duckUntil=-1;label()
 }
 function next(){
  if(!active)return
  if(device?.title)device.close()
  restart(true);sync()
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
 function createLocal(context,destination,afterModel=Promise.resolve()){
  scoreGain=context.createGain();scoreGain.gain.value=0;scoreGain.connect(destination)
  afterModel.then(()=>fetch('./sound/daybreak.mp3',{priority:'low'}))
   .then(r=>r.arrayBuffer()).then(b=>context.decodeAudioData(b))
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
   label()
  }
  const level=active?(mode==='home'?.45:ctx.currentTime<duckUntil?.45:.95):0
  if(device?.sync(run,level))return
  if(active){
   if(!source&&!pending&&!buffer&&ctx.currentTime>=retryAfter)load()
   prepare()
  }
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
