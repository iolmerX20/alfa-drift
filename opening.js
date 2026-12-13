// The demo plays the supplied video through a visible YouTube player. No
// third-party requests on the ordinary Pages URL or before the first gesture.
function buildOpeningTrack(changed){
 const el=id=>document.getElementById(id)
 const box=el('videoRadio'),picker=el('localSong'),status=el('songStatus')
 const room=matchMedia('(min-width: 900px) and (min-height: 640px) and (orientation: landscape)')
 const demo=new URLSearchParams(location.search).get('radio')==='tokyo'
 const title='Teriyaki Boyz — Tokyo Drift'
 let selected=demo&&room.matches,player,ready=false,playing=false,level=0,timer,fileURL,audio,requested=false,started=false
 let name=title
 const cue=el('playTokyo')
 cue.hidden=!selected
 if(demo&&!selected)status.textContent='Для видеоплеера нужен большой экран. Можно выбрать запись с устройства.'
 function close(){
  selected=false;clearTimeout(timer)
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
 function fail(){
  if(!selected)return
  const reason=audio?'Не удалось открыть файл':'YouTube недоступен'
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
     onReady:e=>{if(e.target===player){ready=true;listen()}},
     onStateChange:e=>{
      if(e.target!==player)return
      if(e.data===1){
       started=true;clearTimeout(timer)
       if(!playing)player.pauseVideo()
      }
      if(e.data===0)finish()
     },
     onAutoplayBlocked:e=>{
      if(e.target===player)note('Для Tokyo Drift нажми ▶ в плеере YouTube')
     },
     onError:e=>{if(e.target===player)fail()}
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
    clearTimeout(timer)
    if(run&&!started)timer=setTimeout(fail,14000)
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
  audio.onerror=fail
  status.textContent=name+' · Только на этом устройстве до конца трека.'
  selected=ready=true
  changed()
 }
 return {get title(){return selected?name:''},close,sync}
}
