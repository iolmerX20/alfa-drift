// The source stays on YouTube. Use its visible player and segment API.
// A bundled CC0 loop keeps offline races independent of the iframe.
const radio=(()=>{
 const segments=[
  ['c152 · Psycho',0,124],
  ['d3stra · Ouch!',246,439],
  ['Rxm リム · LOOK AT ME!',743,925]
 ]
 const el=id=>document.getElementById(id)
 let preference='phonk',player=null,ready=false,timeout,local,gain,requested=false
 let resumeAt=null,order=[],current=-1,phase='idle',lastState='',switching=false
 const fits=()=>innerWidth>=760&&innerHeight>=510
 try{
  const saved=localStorage.getItem('drift-music')
  if(['off','local','phonk'].includes(saved))preference=saved
  requested=saved==='phonk'
  current=Number(localStorage.getItem('drift-last')??-1)
 }catch{}
 function pick(){
  if(!order.length){
   order=[0,1,2]
   for(let j=2;j>0;j--){const k=Math.floor(Math.random()*(j+1));[order[j],order[k]]=[order[k],order[j]]}
   if(order[0]===current)[order[0],order[1]]=[order[1],order[0]]
  }
  current=order.shift()
  try{localStorage.setItem('drift-last',String(current))}catch{}
  return segments[current]
 }
 function createLocal(context,destination){
  gain=context.createGain();gain.gain.value=0;gain.connect(destination)
  fetch('./sound/circuit.mp3').then(r=>r.arrayBuffer()).then(buf=>context.decodeAudioData(buf)).then(buffer=>{
   local=context.createBufferSource();local.buffer=buffer;local.loop=true;local.connect(gain);local.start()
  }).catch(()=>console.warn('Music unavailable'))
 }
 function label(){
  const state=preference==='off'?'Выкл.':phase==='local'||preference==='local'?'Электро':'Фонк'
  el('radioBtn').textContent='♫ '+state
  el('radioBtn').title='Музыка · M — Фонк / Электро / Выкл.'
 }
 function stop(){
  clearTimeout(timeout);switching=false;ready=false
  if(player){try{player.destroy()}catch{}player=null}
  el('screenSlot').replaceChildren()
  el('station').hidden=true
  phase='idle'
 }
 function fallback(){
  if(phase==='idle')return
  stop();phase='local';label()
 }
 function guard(){
  clearTimeout(timeout);timeout=setTimeout(fallback,12500)
 }
 function next(){
  if(!ready||phase!=='youtube'||switching)return
  switching=true
  const [name,startSeconds,endSeconds]=pick()
  el('trackName').textContent=name
  player.loadVideoById({videoId:'E1liplOHB3Q',startSeconds,endSeconds})
  guard()
 }
 function mount(){
  if(phase!=='youtube'||player||!window.YT?.Player)return
  const slot=document.createElement('div')
  el('screenSlot').replaceChildren(slot)
  const [name,start,end]=resumeAt||pick()
  resumeAt=null
  el('trackName').textContent=name
  player=new YT.Player(slot,{
   width:'100%',height:200,videoId:'E1liplOHB3Q',
   playerVars:{start,end,origin:location.origin,playsinline:1,controls:1,autoplay:0,rel:0},
   events:{
    onReady:e=>{if(e.target!==player)return;ready=true;player.setVolume(35);player.playVideo()},
    onStateChange:e=>{
     if(e.target!==player)return
     if(e.data===1){switching=false;clearTimeout(timeout);el('trackName').textContent=segments[current][0]}
     if(e.data===0||e.data===2&&player.getCurrentTime()>=segments[current][2]-.25)next()
    },
    onAutoplayBlocked:e=>{if(e.target===player){clearTimeout(timeout);switching=false;el('trackName').textContent='Нажми ▶ в плеере'}},
    onError:e=>{if(e.target===player)fallback()}
   }
  })
 }
 window.onYouTubeIframeAPIReady=mount
 function start(){
  stop()
  if(preference==='phonk'&&(fits()||requested)&&innerHeight>330&&innerWidth>260){
   phase='youtube';el('station').hidden=false;guard()
   if(window.YT?.Player)mount()
   else if(!el('ytApi')){
    const api=document.createElement('script');api.id='ytApi';api.src='https://www.youtube.com/iframe_api'
    api.onerror=()=>{api.remove();fallback()};document.head.append(api)
   }
  }else if(preference!=='off')phase='local'
  label()
 }
 function toggle(){
  preference=preference==='off'?'phonk':phase==='local'||preference==='local'?'off':'local'
  requested=preference==='phonk'
  try{localStorage.setItem('drift-music',preference)}catch{}
  lastState='';sync();label()
 }
 function sync(){
  const active=mode==='play'&&!paused&&sfx&&!hasPlayed&&!document.hidden
  const state=[active,preference,fits(),mode].join('/')
  if(lastState!==state){
   lastState=state
   if(active)start()
   else{
    if(ready&&mode==='play'&&!hasPlayed&&preference==='phonk'){
     const [name,start,end]=segments[current],at=Math.floor(player.getCurrentTime())
     if(at>=start&&at<end-1)resumeAt=[name,at,end]
    }
    stop();label()
   }
  }
  if(gain){
   const target=active&&phase==='local' ? .68 : 0
   if(gain.target!==target){gain.target=target;gain.gain.setTargetAtTime(target,ac.currentTime,.12)}
  }
 }
 el('radioBtn').onclick=toggle
 el('skipSong').onclick=next
 el('closeRadio').onclick=toggle
 document.addEventListener('visibilitychange',sync)
 label()
 return {createLocal,sync,toggle,pick,restart(){stop();lastState='';resumeAt=null}}
})()
