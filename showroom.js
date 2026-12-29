// Pointer capture keeps rotation independent of the two car selectors.
function buildShowroom(){
 const view=$('turnCar')
 const traits=[
  ['Чистая дуга','Уверенно держит траекторию в быстрых поворотах.', '#ddff43','M7 46a26 26 0 1 1 50 0M15 37l4-1M22 22l3 5M41 19l-2 5M25 47l22-20-15 24Z'],
  ['Быстрый старт','Резко ускоряется и легко входит в поворот.', '#ff6045','M9 49l16-18H13L37 9h16L32 27h15L16 54M4 23h10M4 39h5'],
  ['Усиленный кузов','Получает меньше урона при столкновении.', '#ffc84a','M32 6l23 9-4 22Q46 48 32 58 18 48 13 37L9 15ZM22 33l7 7 14-17'],
  ['Пуш','Замедли ближайшего соперника в радиусе 105 м. Вблизи сильнее.', '#ff5344',''],
  ['Бочка','Перелетает через машину и уходит от атаки.', '#39ffe4','M49 21C44 5 19 6 11 19 0 39 27 61 46 48c11-8 9-21-3-24-11-3-19 6-14 14m-7-5 8 7 5-10'],
  ['Гидравлика','Опусти кузов для скорости, подними для дрифта.', '#ffd68b','M32 6v52M19 19 32 6l13 13M19 45l13 13 13-13M8 32h48'],
  ['Точный поворот','Быстро набирает скорость и чётко реагирует на руль.', '#ff645a','M6 22h52v29H6ZM13 22V12h13v10m12 0V12h13v10M6 37h52']
 ]
 let yaw=-.92,pointer=null,prevX=0,last=0,omega=0,stamp=0,auto=true
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function release(){pointer=null;omega=0}
 function nudge(dir){auto=false;omega=0;yaw+=dir*pi/12}
 function display(id){
  studio.reset()
  const [name,description,tint,path]=traits[id]
  $('garagePanel').style.setProperty('--trait',tint)
  $('talentIcon').innerHTML=path?'<svg viewBox="0 0 64 64"><path d="'+path+'"/></svg>':'<img alt="" src="./push.webp">'
  $('talent').innerHTML=name+(id>=3&&id<=5?' <kbd>E</kbd>':'')
  if(id===3){
   const hint=document.createElement('small')
   hint.textContent='Повтор через '+pushRecovery.toLocaleString('ru-RU')+' с'
   $('talent').append(hint)
  }
  $('effect').textContent=description
  const n=fuelLimit(id)/32
  $('bottles').innerHTML='<i></i>'.repeat(n)+' ×'+n
  release();auto=true;yaw=id===3||id===6?2.31:id===5?2.79:-.92;last=0
 }
 view.onpointerdown=e=>{
  if(pointer!==null||e.button!==0)return
  prevX=e.clientX;stamp=e.timeStamp;pointer=e.pointerId
  view.setPointerCapture(pointer);auto=false;omega=0
 }
 view.onpointermove=e=>{
  if(e.pointerId!==pointer)return
  const dx=(e.clientX-prevX)*2*pi/max(240,view.clientWidth)
  yaw+=dx;omega=clamp(1000*dx/max(12,e.timeStamp-stamp),-3.1,3.1)
  prevX=e.clientX;stamp=e.timeStamp
 }
 view.onlostpointercapture=e=>{
  if(pointer!==e.pointerId)return
  if(e.timeStamp-stamp>75||reduced.matches)omega=0
  pointer=null
 }
 view.onpointercancel=release
 $('prevCar').onclick=()=>choose(choice-1)
 $('nextCar').onclick=()=>choose(choice+1)
 function frame(t){
  const dt=last?clamp(t-last,0,.1):0;last=t
  if(auto&&!studio.open&&!reduced.matches)yaw+=dt*.118
  if(pointer===null){yaw+=omega*dt;omega*=Math.exp(-dt*6.6)}
  hero.rotation.y=yaw
  view.setAttribute('aria-valuenow',String((Math.round(yaw*180/pi)%360+360)%360))
  // Shift the optical centre without stretching the bodywork at the edge.
  const rect=view.getBoundingClientRect(),width=innerWidth,height=innerHeight
  const size=min(rect.width*.94,height*(portrait?.61:1.04))
  const z=5.28*height/(size*2*Math.tan(20*pi/180))
  C.position.set(0,1.05+.125*z,z);C.lookAt(0,.64,0)
  C.setViewOffset(width,height,width/2-rect.x-rect.width*.5,height/2-rect.y-rect.height*.5,width,height)
  return studio.frame(t,yaw,z)
 }
 return {display,frame,release,nudge}
}
