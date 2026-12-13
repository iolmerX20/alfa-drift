// A file chosen on this device plays once. Only a temporary blob URL
// is created, and no part of the recording is uploaded or persisted.
function buildDeviceTrack(changed){
 const picker=document.getElementById('localSong'),status=document.getElementById('songStatus')
 const initial=status.textContent
 let audio=null,name='',playing=false,level=0
 function close(){
  if(!audio)return
  const url=audio.src
  audio.onended=audio.onerror=null
  audio.pause();audio.removeAttribute('src');audio.load()
  URL.revokeObjectURL(url)
  audio=null;name='';playing=false;level=0
  status.textContent=initial
 }
 function finish(current,error=false){
  if(current!==audio)return
  close()
  if(error){
   status.textContent='Не удалось открыть файл. Включили фонк.'
   note('Не удалось открыть файл · Включили фонк')
  }
  changed()
 }
 function sync(run,volume){
  if(!audio)return false
  if(hasPlayed||mode==='split'||mode==='end'){close();return false}
  if(level!==volume){level=volume;audio.volume=volume*.62}
  if(playing!==run){
   playing=run
   const current=audio
   if(run)current.play().catch(e=>{if(e.name!=='AbortError')finish(current,true)})
   else current.pause()
  }
  return true
 }
 document.getElementById('pickSong').onclick=()=>picker.click()
 picker.onchange=()=>{
  const file=picker.files[0];picker.value=''
  if(!file)return
  close()
  name=file.name.replace(/\.[^.]+$/,'')||'Мой трек'
  const current=audio=new Audio(URL.createObjectURL(file))
  current.onended=()=>finish(current)
  current.onerror=()=>finish(current,true)
  status.textContent=name+' · Только на этом устройстве до конца трека.'
  changed()
 }
 return {get title(){return name},close,sync}
}
