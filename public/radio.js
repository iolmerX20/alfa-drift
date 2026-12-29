const radio=(()=>{
 const el=id=>document.getElementById(id)
 const tracks=Array.from(el('radioTracks').querySelectorAll('[data-track]'))
 const demo=el('demoTrack')
 let opener=demo,cursor=null,enabled=true,song=null,epoch=0,decoder,ctx,gain,source,active=false
 let standby=null,retryAfter=0,intro=null
 let offset=0,started=0,duckUntil=-1,previousGain=-1,buffer=null,pending=null
 try{
  enabled=localStorage.getItem('drift-music')!=='off'
 }catch{}
 const device=typeof buildDeviceTrack==='function'?buildDeviceTrack(()=>{
  opener=null;restart();sync()
 }):null
 // Pick one starting position per race, then follow the credits in order.
 function peek(){
  cursor??=Math.floor(Math.random()*tracks.length)
  return tracks[cursor]
 }
 function pick(){
  const track=peek()
  cursor=(cursor+1)%tracks.length
  return track
 }
 function startRace(){
  // Garage prefetch already chose this race's first track.
  const ready=!!demo&&song===demo&&!!standby
  if(!ready)cursor=null
  opener=null
  if(ctx&&!score&&!scorePending)prepareScore()
  restart(ready);sync()
 }
 function home(){
  cursor=null;opener=demo
  restart();sync()
 }
 function ended(src){
  if(source!==src)return
  source=null
  if(pending){offset=buffer.duration;buffer=null}
  else if(song===demo&&mode==='home'){offset=0;play()}
  else next()
 }
 function label(){
  el('radioLabel').textContent=enabled?'Музыка':'Выкл.'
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
 function stop(fade=false){
  function release(node){
   if(fade){
    // Let the existing 14 ms gain ramp finish before freeing the track.
    node.onended=()=>node.disconnect();node.stop(ctx.currentTime+.084)
   }else{node.onended=null;node.stop();node.disconnect()}
  }
  if(intro){release(intro);intro=null}
  if(!source)return
  offset=(ctx.currentTime-started)%buffer.duration
  release(source);source=null
 }
 function play(){
  if(!active||!buffer||source)return
  const src=ctx.createBufferSource()
  src.buffer=buffer;src.connect(gain);source=src
  src.onended=()=>ended(src)
  started=ctx.currentTime-offset;src.start(0,offset)
  label()
 }
 // Decode a short prefix of a cold MP3 while the same response is still
 // downloading. A decoder that requires the complete file can just decline it.
 const prefixSize=384*1024
 async function preview(response,controller){
  const reader=response.clone().body.getReader()
  const bytes=new Uint8Array(prefixSize)
  try{
   for(let at=0;at<bytes.length;){
    const {value,done}=await reader.read()
    if(done||pending!==controller)return
    bytes.set(value.subarray(0,bytes.length-at),at);at+=value.length
   }
  }finally{reader.cancel().catch(()=>{})}
  if(pending!==controller)return
  await usePrefix(bytes.buffer,controller)
 }
 async function usePrefix(bytes,controller){
  const head=await decoder.decodeAudioData(bytes)
  if(pending!==controller||source||head.duration<=3)return 0
  buffer=head;play()
  return head.duration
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
  rest.onended=()=>ended(rest)
  rest.start(at,at-started)
 }
 // Long transfers on a slow link must not keep restarting a different
 // song. Count only idle time, including on the two parts of the opener.
 async function recording(track,controller,priority){
  const idle=priority==='high'?45000:19000
  let timer
  function heartbeat(){
   clearTimeout(timer)
   timer=setTimeout(()=>controller.abort(),idle)
  }
  async function bytes(response){
   if(!response.body?.getReader)return response.arrayBuffer()
   const reader=response.body.getReader(),chunks=[]
   for(;;){
    const {value,done}=await reader.read()
    if(done)break
    chunks.push(value);heartbeat()
   }
   return new Blob(chunks).arrayBuffer()
  }
  heartbeat()
  try{return await readTrack(track,controller.signal,priority,bytes)}
  finally{clearTimeout(timer)}
 }
 async function readTrack(track,signal,priority,bytes){
  const path='./sound/'+track.dataset.track+'.mp3'
  const first=priority==='high'&&track===demo&&typeof bootMenu!=='undefined'&&bootMenu.loading
  const headers=first?{Range:'bytes=0-'+(prefixSize-1)}:undefined
  const requested=performance.now()
  const response=await fetch(path,{signal,priority,headers})
  // Pages supports byte ranges. Give the track assets the connection once
  // we have enough music, then reassemble the original MP3 without overlap.
  if(first&&response.status===206){
   if(signal.aborted)throw Error('Cancelled audio')
   const controller=pending
   const prefix=await bytes(response)
   const duration=await usePrefix(prefix.slice(0),controller).catch(()=>0)
   const slow=performance.now()-requested>=2400
   if(duration>15&&!slow&&!signal.aborted){
    // Leave most of the playable prefix for downloading over a slow link.
    await Promise.race([bootMenu.background||bootMenu.after,new Promise(resolve=>setTimeout(resolve,Math.min(11000,(duration-10)*1000)))])
   }
   const transfer=fetch(path,{signal,priority:'auto',headers:{Range:'bytes='+prefix.byteLength+'-'}}).then(async rest=>{
    if(!rest.ok)throw Error('Missing audio')
    return {rest,tail:await bytes(rest)}
   })
   const {rest,tail}=await transfer
   if(rest.status===200)return decoder.decodeAudioData(tail)
   if(!rest.headers.get('Content-Range')?.startsWith('bytes '+prefix.byteLength+'-'))throw Error('Unexpected audio range')
   const full=new Uint8Array(prefix.byteLength+tail.byteLength)
   full.set(new Uint8Array(prefix));full.set(new Uint8Array(tail),prefix.byteLength)
   return decoder.decodeAudioData(full.buffer)
  }
  if(!response.ok)throw Error('Missing audio')
  if(priority==='high'&&response.body?.getReader)preview(response,pending).catch(()=>{})
  return decoder.decodeAudioData(await bytes(response))
 }
 // Prepare one race track while choosing a car, or one successor near the end.
 function prepare(){
  if(standby||!source||!tracks.length)return
  if(song===demo){
   if(typeof garageOpen==='undefined'||!garageOpen||typeof collection!=='undefined'&&!collection)return
   // Avoid fetching an entire second song while the intro is still on
   // the wire. The request watchdog starts only when we can serve it.
   if(typeof gridReady51!=='undefined'&&!gridReady51)return
  }else if(pending||ctx.currentTime-started<buffer.duration-22)return
  const track=peek()
  const controller=new AbortController()
  standby={track,controller,task:recording(track,controller,'low').catch(()=>null)}
 }
 async function load(){
  const token=++epoch
  pending=new AbortController()
  let remaining=tracks.length
  while(opener||remaining>0){
   if(opener){
    song=opener;opener=null
   }else{
    song=pick()
    remaining--
   }
   try{
    const ahead=standby;standby=null
    let decoded
    if(ahead?.track===song){
     pending=ahead.controller
     decoded=await ahead.task
     if(token!==epoch)return
     if(!decoded){
      pending=new AbortController()
      decoded=await recording(song,pending,'high')
     }
    }else{
     ahead?.controller.abort()
     decoded=await recording(song,pending,'high')
    }
    if(token!==epoch)return
    complete(decoded);return
   }catch{
    if(token!==epoch)return
    stop();buffer=null;offset=0;pending=new AbortController()
   }
  }
  pending=null;song=null;retryAfter=(ctx?.currentTime||0)+3;label()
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
 // the race queue. Muting must not restart it from bar one.
 let score,scoreGain,scoreSource,scorePending=false,sceneStart=-1,missed=false
 function syncEnding(firstFrame){
  const show=mode==='split'&&storyStart!=null
  if(!show||sceneStart!==storyStart){
   if(scoreSource){scoreSource.stop();scoreSource.disconnect();scoreSource=null}
   sceneStart=show?storyStart:-1
   // Beyond the loading grace period keep the engine fade. A very late
   // download must not start midway through a bar. Retry on the next run.
   missed=show&&firstFrame&&!score&&enabled&&sfx
  }
  if(!show||!score||missed)return
  const at=firstFrame?0:Math.max(0,performance.now()/1000-sceneStart)
  if(!scoreSource&&at<score.duration){
   scoreSource=ctx.createBufferSource();scoreSource.buffer=score
   scoreSource.connect(scoreGain);scoreSource.start(0,at)
  }
  const value=enabled&&sfx&&!document.hidden?.78:0
  if(scoreGain.level!==value){
   scoreGain.gain.setTargetAtTime(value,ctx.currentTime,.033);scoreGain.level=value
  }
 }
 function prepareScore(afterModel=Promise.resolve()){
  scorePending=true
  afterModel.then(()=>fetch('./sound/daybreak.mp3',{priority:'low'}))
   .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
   .then(b=>{score=b}).catch(()=>console.warn('Daybreak unavailable'))
   .finally(()=>{scorePending=false})
 }
 function createLocal(context,destination,afterModel=Promise.resolve()){
  scoreGain=context.createGain();scoreGain.gain.value=0;scoreGain.connect(destination)
  decoder=ctx=context;gain=ctx.createGain();gain.gain.value=0;gain.connect(destination)
  prepareScore(afterModel)
 }
 function duck(seconds){
  if(ctx)duckUntil=Math.max(duckUntil,ctx.currentTime+seconds)
 }
 function sync(firstFrame){
  if(!ctx)return
  syncEnding(firstFrame===true)
  const waiting=active&&storyStart===null&&(mode==='split'||mode==='end')
  const run=enabled&&(mode==='play'||mode==='home'||waiting)&&!paused&&sfx&&!hasPlayed&&!document.hidden
  if(active!==run){
   active=run
   if(!run)stop(hasPlayed||mode==='split'||mode==='end')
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
 // A suspended context can decode the opener before playback is permitted.
 // Reuse the same pending request or decoded buffer when the game connects its mixer.
 if(enabled&&typeof bootMenu!=='undefined'){
  decoder=bootMenu.context()
  if(decoder)load()
 }
 return {createLocal,startRace,home,sync,toggle,next,restart,duck,get cuePending(){return scorePending&&enabled&&sfx}}
})()
