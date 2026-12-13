// Device orientation is relative to the natural screen orientation. A neutral
// reading is captured on activation, on rotation and on explicit recentring.
function buildControls(){
 const dialog=$('controls'),tilt=$('tilt'),throttle=$('autoGas')
 const saved=key=>{try{return localStorage.getItem('drift-'+key)==='1'}catch{return false}}
 const save=(key,on)=>{try{localStorage.setItem('drift-'+key,on?'1':'0')}catch{}}
 let zero=null,value=0,stamp=-Infinity,angle=null,watching=false,timer,attempt=0
 const sensor=window.DeviceOrientationEvent
 const message=s=>{$('sensorStatus').textContent=s}
 function reset(){
  zero=null;value=0;stamp=-Infinity
  message('Держи устройство ровно в удобном положении.')
 }
 function sample(e){
  if(!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return
  const turn=screen.orientation?.angle??window.orientation??0
  if(angle!==turn){reset();angle=turn}
  const a=turn*Math.PI/180
  // Use the axis across the short edge in portrait and long edge in landscape.
  const roll=e.gamma*Math.cos(a)+e.beta*Math.sin(a)
  if(zero===null){
   zero=roll;clearTimeout(timer)
   message('Наклоняй устройство влево и вправо. Кнопки тоже работают.')
  }
  const delta=(roll-zero+540)%360-180
  const next=Math.sign(delta)*Math.min(1,Math.max(0,Math.abs(delta)-2.5)/21)
  const now=performance.now()
  value+=(next-value)*(1-Math.exp(-Math.max(4,now-stamp)/65))
  stamp=now
 }
 function disable(reason='Можно поворачивать кнопками на экране.'){
  attempt++;clearTimeout(timer);removeEventListener('deviceorientation',sample)
  watching=tilt.checked=false;value=0;zero=null;save('tilt',false);message(reason)
  $('centre').disabled=true
 }
 async function enable(){
  const id=++attempt
  if(!sensor||!window.isSecureContext)return disable('Датчик недоступен. Используй кнопки поворота.')
  try{
   if(typeof sensor.requestPermission==='function'){
    const access=await sensor.requestPermission()
    if(id!==attempt)return
    if(access!=='granted')return disable('Доступ к датчику закрыт. Поворот кнопками доступен.')
   }
   reset();watching=true;save('tilt',true);$('centre').disabled=false
   addEventListener('deviceorientation',sample)
   timer=setTimeout(()=>{if(zero===null)disable('Нет сигнала датчика. Используй кнопки поворота.')},3200)
  }catch{if(id===attempt)disable('Нет доступа к датчику. Используй кнопки поворота.')}
 }
 throttle.checked=saved('auto')
 throttle.onchange=()=>save('auto',throttle.checked)
 tilt.onchange=()=>tilt.checked?enable():disable()
 $('centre').onclick=reset
 $('controlsBtn').onclick=()=>{keys={};dialog.showModal()}
 if(saved('tilt')){
  if(typeof sensor?.requestPermission==='function')message('Для доступа к датчику снова включи поворот наклоном.')
  else{tilt.checked=true;enable()}
 }
 return {
  get auto(){return throttle.checked},
  steer(){return watching&&performance.now()-stamp<800?value:0}
 }
}
