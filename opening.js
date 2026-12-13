// The demo plays the supplied video through a visible YouTube player. No
// third-party requests on the ordinary Pages URL or before the first gesture.
function buildOpeningTrack(changed){
 const el=id=>document.getElementById(id)
 const box=el('videoRadio'),picker=el('localSong'),status=el('songStatus')
 const room=matchMedia('(min-width: 900px) and (min-height: 640px) and (orientation: landscape)')
 const demo=new URLSearchParams(location.search).get('radio')==='tokyo'
 const title='Teriyaki Boyz — Tokyo Drift'
 let selected=demo&&room.matches,player,ready=false,playing=false,level=0,timer,hint,fileURL,audio,requested=false,started=false
 let name=title
 const cue=el('playTokyo')
 cue.hidden=!selected
 if(demo&&!selected)status.textContent='Для видеоплеера нужен большой экран. Можно выбрать запись с устройства.'
 function stopWaiting(){
  clearTimeout(timer);clearTimeout(hint)
 }
 // Loading the API and buffering the actual video have different deadlines.
 // When the player connects, give it a full buffer window, even on a cold load.
 function waitForVideo(){
  stopWaiting()
  if(!playing||started)return
  if(ready)hint=setTimeout(()=>note('Загрузка Tokyo Drift · N — перейти к фонку'),9000)
  timer=setTimeout(()=>fail(ready?'Видео не загрузилось':'YouTube недоступен'),ready?50000:18000)
 }
 function close(){
  selected=false;stopWaiting()
  cue.hidden=box.hidden=true
  if(player){player.destroy();player=null}
  if(audio){
   audio.onerror=audio.onended=null
   audio.pause();audio.removeAttribute('src');audio.load();audio=null
   URL.revokeObjectURL(fileURL);fileURL=null
  }
  ready=playing=false
 }
 function finish(message){
  if(!selected)return
  close()
  status.textContent=message||'Дальше играет фонк.'
  changed()
 }
 function fail(message){
  if(!selected)return
  const reason=audio?'Не удалось открыть файл':message||'YouTube недоступен'
  finish(reason+'. Включили фонк.')
  note(reason+' · Включили фонк')
 }
 function listen(){
  if(!selected||!ready)return
  if(audio){
   audio.volume=level*.62
   const current=audio
   if(playing)audio.play().catch(e=>{if(e.name!=='AbortError'&&audio===current)fail()})
   else audio.pause()
  }else if(player){
   player.setVolume(Math.round(level*61))
   if(playing)player.playVideo()
   else player.pauseVideo()
  }
 }
 function attach(){
  if(!selected||audio||player)return
  try{
   player=new YT.Player('tokyoPlayer',{
    videoId:'iuJDhFRDx9M',width:'100%',height:'100%',
    playerVars:{playsinline:1,origin:location.origin,rel:0},
    events:{
     onReady:e=>{if(e.target===player){ready=true;waitForVideo();listen()}},
     onStateChange:e=>{
      if(e.target!==player)return
      if(e.data===1){
       started=true;stopWaiting()
       if(!playing)player.pauseVideo()
      }
      if(e.data===0)finish()
     },
     onAutoplayBlocked:e=>{
      if(e.target===player){clearTimeout(hint);note('Для Tokyo Drift нажми ▶ в плеере YouTube')}
     },
     onError:e=>{if(e.target===player)fail('Ошибка YouTube '+e.data)}
    }
   })
  }catch{fail()}
 }
 function embed(){
  requested=true;cue.hidden=true;box.hidden=false
  if(window.YT?.Player){attach();return}
  window.onYouTubeIframeAPIReady=attach
  const api=document.createElement('script')
  api.src='https://www.youtube.com/iframe_api'
  api.onerror=()=>{if(!audio)fail()}
  document.head.appendChild(api)
 }
 function sync(run,volume){
  if(!selected)return false
  if(hasPlayed||mode==='split'||mode==='end'||!audio&&!room.matches){
   close();return false
  }
  if(playing!==run){
   playing=run;level=volume
   if(!audio){
    waitForVideo()
    if(run&&!requested)embed()
    box.hidden=!run
   }
   listen()
  }else if(level!==volume){
   level=volume
   if(audio)audio.volume=volume*.62
   else if(ready)player.setVolume(Math.round(volume*61))
  }
  return selected
 }
 picker.onchange=()=>{
  const file=picker.files[0];picker.value=''
  if(!file)return
  close()
  name=file.name.replace(/\.[^.]+$/,'')||'Мой трек'
  fileURL=URL.createObjectURL(file)
  audio=new Audio(fileURL)
  audio.onended=()=>finish()
  audio.onerror=()=>fail()
  status.textContent=name+' · Только на этом устройстве до конца трека.'
  selected=ready=true
  changed()
 }
 return {get title(){return selected?name:''},close,sync}
}
