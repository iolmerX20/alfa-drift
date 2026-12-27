// Per-car selections. Read the original three fields as a factory drivetrain
// and street tyres. Network packets must always use the full v25 format.
const palette=[null,0xf52920,0xffbb1d,0x04c9c4,0xe8ecf1,0x161921,0x745be9,0x285846,0x4b5872,0x632440,0xe2d2b2,0x101419]
const paintNames=['Заводской','Алый','Янтарный','Бирюзовый','Жемчужный','Графит','Ирис','Изумруд','Стальной синий','Бургунди','Слоновая кость','Ливрея']
const options=[
 ['Диски','Оригинал','Турбина','Звезда','Ковка'],
 ['Аэродинамика','Без крыла','Спойлер','Антикрыло GT'],
 ['Передачи','Стандарт','Короткие','Длинные'],
 ['Шины','Дорожные','Полуслик','Дрифт']
]
function stock(id){return [0,0,Number(id===0||id===6),0,0]}
function validKit(kit){
 return Array.isArray(kit)&&kit.length===5&&
  [palette.length,...options.map(row=>row.length-1)].every((n,i)=>Number.isInteger(kit[i])&&kit[i]>=0&&kit[i]<n)
}
const builds=Array.from({length:7},(_,id)=>{
 try{
  const kit=JSON.parse(localStorage.getItem('drift-kit-'+id))
  if(Array.isArray(kit)&&kit.length===3)kit.push(0,0)
  if(validKit(kit))return kit
 }catch{}
 return stock(id)
})
let previewKit=null,compare43=false
function carKit(o,id){
 if(o===hero)return compare43?builds[id]:previewKit||builds[id]
 if(net){const r=rivals.find(r=>r.object===o&&r.car===id);if(r)return r.kit}
 return stock(id)
}
function paintHex(o,id){
 const color=carKit(o,id)[0]
 if(color===11)return id===5?0x064454:0x090c11
 return palette[color]??vehicleColors[id]
}
function performanceKit(id,[,rim,wing,gears,tyres],values){
 const base=specs[id]
 // Limits in m/s, acceleration in m/s². Use the same values for UI and physics.
 return {...base,handling:tune48(id,tyres,wing,values),
  limit:base.limit+[0,.9,-.6,-1][rim]+[0,1.3,-1.7][wing]+[0,-3.6,3.2][gears]+[0,-.8,0][tyres],
  acc:base.acc+[0,-.45,.35,1.05][rim]+[0,.25,-.35][wing]+[0,2.4,-1.9][gears]+[0,.75,-.7][tyres],
  drift:base.drift+[0,0,.06,-.035][rim]+[0,-.09,-.14][wing]+[0,-.09,.18][tyres],
  turn:base.turn+[0,.02,.1][wing]+[0,.09,-.08][tyres]
 }
}
function measures(cfg){
 const a=cfg.acc-.55,k=.00185
 const seconds=Math.atanh((100/3.6)*Math.sqrt(k/a))/Math.sqrt(k*a)
 return [
  ['Скорость',cfg.limit/73,Math.round(cfg.limit*3.6)+' км/ч'],
  ['Разгон',cfg.acc/26,seconds.toFixed(2)+' с до 100'],
  ['Вход в дрифт',cfg.drift/1.53,Math.round(cfg.drift/1.53*100)+' / 100'],
  ['Управляемость',cfg.turn/1.42,Math.round(cfg.turn/1.42*100)+' / 100'],
  ['Защита',cfg.armor/1.75,Math.round(cfg.armor/1.75*100)+' / 100']
 ]
}
function drawStats(target,kit,previous){
 const before=previous&&measures(performanceKit(choice,previous))
 target.replaceChildren()
 measures(performanceKit(choice,kit)).forEach(([name,ratio,value],i)=>{
  if(!before&&i===3)return
  const row=document.createElement('div'),label=document.createElement('span')
  const rail=document.createElement('div'),bar=document.createElement('div')
  const old=before?.[i][1]??ratio
  label.textContent=before&&before[i][2]!==value?before[i][2]+' → '+value:value
  label.className=old<ratio?'gain':old>ratio?'loss':''
  rail.className='rail';bar.style.width=100*ratio+'%';rail.append(bar)
  if(old!==ratio){
   const delta=document.createElement('i')
   delta.style.left=100*Math.min(old,ratio)+'%';delta.style.width=100*Math.abs(old-ratio)+'%'
   delta.style.background=old<ratio?'#4af4da':'#ff6554';rail.append(delta)
  }
  row.append(label,name,rail);target.append(row)
 })
}
// Silhouettes mirror the actual spoke counts, aero profiles, gearing and treads.
function kitIcon(slot,k){
 let drawing=''
 const repeat=(n,part)=>Array.from({length:n},(_,i)=>part(i)).join('')
 if(slot===0){
  const n=[5,12,5,8][k]
  drawing='<circle r="23" stroke-width="5" stroke="#394452"/><circle r="20"/>'
  drawing+=repeat(n,i=>`<path transform="rotate(${i*360/n})" d="${['M-4 -19 L-1 -5 L1 -5 L4 -19','M-4 -19 L2 -4','M0 -19 V-5','M-2 -19 L0 -5 L2 -19'][k]}" stroke-width="${[2,3,5,2][k]}"/>`)
  drawing+='<circle r="5"/><circle r="1"/>'
 }else if(slot===1){
  drawing='<path d="M-34 -8 L-15 2 L23 6 L28 13 H-29" stroke="#8495a7" stroke-width="3"/>'
  drawing+=['M-1 4 L24 6','M-5 3 L21 1 L27 -4 L28 4 L21 6','M3 4 L9 -12 H-12 L28 -16 V-9 L9 -12 M14 -10 L11 4'][k]
   .replace(/^(.+)$/,'<path d="$1" stroke-width="3"/>')
 }else if(slot===2){
  drawing='<path d="M-29 -19 V18 H30" opacity=".45"/>'
  const dx=[12,9,16][k]
  drawing+=repeat(5,i=>`<path d="M${-28+i*dx} ${14-i*4} l${dx} -21 v17"/>`)
 }else{
  drawing='<rect x="-18" y="-23" width="36" height="46" rx="6"/>'
  drawing+=repeat(2,s=>`<g transform="scale(${s?-1:1} 1)"><path d="M6 -23V23"/>${repeat(5,i=>`<path transform="translate(0 ${i*8-16})" d="${['M17 3 L6 -2 L1 -2','M17 3 L11 -1','M17 4 L0 -4'][k]}"/>`)}</g>`)
 }
 return `<svg aria-hidden="true" viewBox="-38 -28 76 56" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${drawing}</svg>`
}

// The draft belongs to the same transaction as wheels, gears and tyres.
let preview48=null
function previewHeight48(id){
 const a=id===choice&&preview48&&!compare43?preview48:suspension48[id]
 return (a[1]-2)*.013
}
function chassisEditor48(){
 const panel=$('chassis48'),parts=$('parts'),buttons=Array.from($('modes48').children)
 const notes=[
  'Точная дуга. На скорости крыло сильнее прижимает машину.',
  'Задняя ось уходит в занос под газом. Лови её рулём.',
  'Держит удар. Начинай тормозить до входа в поворот.',
  'Разворот на 110–165 км/ч — зажми поворот, тормоз и дрифт.',
  'Сброс газа замедляет машину. Перед посадкой выровняй руль.',
  'На поднятой подвеске задняя ось срывается раньше.',
  'Быстро меняет направление и вытягивает из заноса под газом.'
 ]
 const fields=[
  ['Подвеска',['Мягкая','Мягче','Средняя','Жёстче','Жёсткая'],'Жёсткая подвеска уменьшает крен и ускоряет перекладку.'],
  ['Клиренс',['−26 мм','−13 мм','Штатный','+13 мм','+26 мм'],'Ниже кузов — меньше крен и быстрее отклик.'],
  ['Блокировка',['Минимум','Слабая','Средняя','Сильная','Жёсткая'],'Блокировка дифференциала помогает удержать угол заноса.'],
  ['Тормоза',['53% вперёд','56% вперёд','59% вперёд','62% вперёд','65% вперёд'],'Смести баланс назад, чтобы легче довернуть на торможении.'],
  ['Давление',['Низкое','Ниже','Норма','Выше','Высокое'],'Выше давление — меньше скольжение в лужах. На сухом лучше норма.'],
  ['Прижим',['Минимум','Меньше','Средний','Больше','Максимум'],'Больше прижим — лучше сцепление на скоростной дуге.']
 ]
 const presets=['Улица','Гонка','Дрифт'].map((label,i)=>{
  const b=document.createElement('button');b.textContent=label
  b.onclick=()=>{preview48=presets48[i].slice();paint();hint()}
  $('presets48').append(b);return b
 })
 function hint(i){$('hint48').textContent=i===undefined?notes[choice]:fields[i][2]}
 const sliders=fields.map(([name,values],i)=>{
  const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('span')
  input.setAttribute('aria-describedby','hint48');input.type='range';input.min=0;input.max=4;input.step=1
  input.setAttribute('aria-label',name)
  input.onfocus=()=>hint(i)
  input.oninput=()=>{preview48[i]=Number(input.value);paint();hint(i)}
  row.append(name,input,out);$('sliders48').append(row)
  return a=>{
   input.value=a[i];input.setAttribute('aria-valuetext',values[a[i]])
   input.style.setProperty('--position',a[i]*25+'%')
   out.textContent=values[a[i]]
   row.toggleAttribute('data-change',a[i]!==suspension48[choice][i])
  }
 })
 function paint(){
  if(!preview48)return
  const a=compare43?suspension48[choice]:preview48
  const h=handling48[choice],preset=presets48.findIndex(p=>p.every((v,i)=>v===a[i]))
  const drive=h.front===1?'Передний':h.front===0?'Задний':'Полный'
  $('type48').textContent=drive+' привод · '+h.mass.toLocaleString('ru')+' кг'
  $('state48').textContent=preset<0?'Вручную':presets[preset].textContent
  presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===preset)))
  sliders.forEach(show=>show(a))
  buttons[1].toggleAttribute('data-change',preview48.some((v,i)=>v!==suspension48[choice][i]))
 }
 function mode(chassis){
  parts.hidden=$('comparison').hidden=chassis
  panel.hidden=!chassis
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(chassis))))
  $('workshop').scrollTop=0
  if(chassis){studio.detail('');hint();paint()}
 }
 buttons.forEach((b,i)=>b.onclick=()=>mode(!!i))
 return {paint,open(){preview48=suspension48[choice].slice();paint();mode(false)}}
}

function buildTuner(){
 const editor=chassisEditor48()
 const paletteView=$('paints'),dialog=$('workshop')
 function save(){
  try{localStorage.setItem('drift-kit-'+choice,JSON.stringify(builds[choice]))}catch{}
 }
 function refresh(){if(hero.rig?.index===choice)wear(hero,hero.damage||0)}
 const swatches=paintNames.map((name,i)=>{
  const b=document.createElement('button')
  b.title=name;b.setAttribute('aria-label',name)
  b.onclick=()=>{builds[choice][0]=i;save();display();refresh()}
  paletteView.append(b);return b
 })
 function display(){
  swatches.forEach((b,i)=>{
   if(i===11){
    b.hidden=choice!==3&&choice!==5
    b.title=choice===3?'Ливрея «Красная линия»':'Ливрея «Лагуна»';b.setAttribute('aria-label',b.title)
    b.style.backgroundImage=choice===3?'linear-gradient(132deg,#101318 44%,#ff3434 45% 56%,#101318 57%)':'linear-gradient(132deg,#064454 34%,#f7d8a2 35% 64%,#064454 65%)'
   }
   b.style.setProperty('--paint','#'+(palette[i]??vehicleColors[choice]).toString(16).padStart(6,'0'))
   b.setAttribute('aria-pressed',String(builds[choice][0]===i))
  })
  drawStats($('carSpec'),builds[choice])
 }
 const tray=$('parts'),tabs=document.createElement('div'),cards=document.createElement('div')
 tray.append(tabs,cards)
 let category=0
 function highlight(){
  for(const [i,b] of [...tabs.children].entries()){
   b.setAttribute('aria-pressed',String(i===category))
   b.toggleAttribute('data-changed',previewKit[i+1]!==builds[choice][i+1])
  }
  for(const [i,b] of [...cards.children].entries())b.setAttribute('aria-pressed',String(i===previewKit[category+1]))
 }
 function browse(slot){
  category=slot
  cards.replaceChildren()
  for(const [i,title] of options[slot].slice(1).entries()){
   const b=document.createElement('button')
   b.dataset.part=i
   b.innerHTML=kitIcon(slot,i)
   b.append(slot===1&&choice===6&&i===1?'Заводское крыло':title)
   b.onclick=()=>{
    previewKit[slot+1]=i
    studio.detail(['rim','wing','','tyre'][slot]||'')
    highlight();drawStats($('comparison'),previewKit,builds[choice]);refresh()
   }
   cards.append(b)
  }
  highlight()
 }
 options.forEach(([name],i)=>{
  const b=document.createElement('button')
  b.dataset.slot=i;b.textContent=name
  b.onclick=()=>{studio.detail(i===3?'tyre':'');browse(i)}
  tabs.append(b)
 })
 tray.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return
  const row=e.target.parentNode.children
  const next=([...row].indexOf(e.target)+(e.key==='ArrowRight'?1:-1)+row.length)%row.length
  row[next].focus();row[next].click();e.preventDefault()
 }
 $('tuneCar').onclick=()=>{
  previewKit=builds[choice].slice();editor.open()
  $('workTitle').textContent=specs[choice].name
  browse(0)
  drawStats($('comparison'),previewKit,builds[choice]);dialog.showModal()
 }
 const compare=$('compare43')
 function revert(on){
  compare43=on;editor.paint();compare.textContent=on?'Исходная сборка':'Удерживай для сравнения';refresh()
 }
 compare.onpointerdown=e=>{compare.setPointerCapture(e.pointerId);revert(true)}
 compare.onlostpointercapture=()=>revert(false)
 compare.onkeydown=e=>{if(['Space','Enter'].includes(e.code))revert(true)}
 compare.onkeyup=compare.onblur=()=>revert(false)
 function close(){
  compare43=false;studio.detail('');compare.textContent='Удерживай для сравнения'
  preview48=previewKit=null;dialog.close();display();refresh()
 }
 $('install').onclick=()=>{
  builds[choice]=previewKit;suspension48[choice]=preview48
  try{localStorage.setItem('drift-chassis-'+choice,JSON.stringify(preview48))}catch{}
  save();close()
 }
 $('undo').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 return display
}

// Build the spoke faces once. Wheel assemblies keep the original tyre,
// calliper, steering pivot and rolling hub when a different rim is selected.
function customRim(w,id,style){
 const side=Math.sign(w.position.x),r=w.position.y
 const fit=w.userData.fit6
 const face=group(w.userData.hub,side*(fit?fit[2]:[.129,.129,.15,.106,.12,.111,.202][id]),0,0)
 face.scale.setScalar(fit?fit[3]:r*(w.userData.priora?.645:id===3?.745:.772))
 face.rotation.y=side*pi/2
 const alloy=lit(style===2?0xd4a15b:style===3?0x657381:0xc2d6e5),hub=lit(0x282e36)
 alloy.metalness=.73;alloy.roughness=.21
 if(w.userData.priora||fit){
  // Leave the brake assembly visible behind an open aftermarket rim.
  const barrel=new T.MeshStandardMaterial({color:0x242830,metalness:.61,roughness:.31,side:T.DoubleSide})
  mesh(face,new T.CylinderGeometry(.913,.928,.83,40,1,true),barrel,0,0,-.48).rotation.x=pi/2
 }else cyl(face,hub,0,0,-.074,.985,.085,48).rotation.x=pi/2
 mesh(face,new T.TorusGeometry(.943,.047,8,48),alloy,0,0,0)
 const count=style===1?12:style===3?8:5
 const spokes=new T.InstancedMesh(cube,alloy,count)
 const temp=new T.Object3D()
 for(let n=0;n<count;n++){
  const a=2*pi*n/count
  temp.position.set(-sin(a)*.533,cos(a)*.533,.006)
  temp.scale.set(style===1?.085:style===3?.122:.216,.818,.069)
  temp.rotation.set(.028,style===1?.43:.16,a+(style===1?.187*side:0),'ZXY')
  temp.updateMatrix();spokes.setMatrixAt(n,temp.matrix)
 }
 face.add(spokes)
 cyl(face,alloy,0,0,.03,.225,.083,16).rotation.x=pi/2
 cyl(face,hub,0,0,.08,.105,.034,12).rotation.x=pi/2
 // Recessed hex hardware and valve follow the hub, never the upright.
 const hardware=new T.InstancedMesh(new T.CylinderGeometry(.029,.035,.047,6),alloy,6)
 for(let n=0;n<6;n++){
  const a=2*pi*n/5,r=n===5?.893:.159
  temp.position.set(-sin(a)*r,cos(a)*r,n===5?.038:.08)
  temp.scale.setScalar(n===5?.68:1)
  temp.rotation.set(pi/2,a,0)
  temp.updateMatrix();hardware.setMatrixAt(n,temp.matrix)
 }
 face.add(hardware)
 return face
}
function fitKit(o,rig){
 const {wheels,wing,index}=rig
 const [,rim,aero,,tyres]=carKit(o,index)
 wing.visible=!!aero;wing.scale.y=aero===2?1.38:1;wing.scale.z=aero===2?1.4:1
 if(index===6){
  wing.scale.y=aero===2?1.26:1
  wing.scale.z=aero===2?1.12:1
  wing.scale.x=aero===2?1.1:1
 }
 for(const w of Object.values(wheels)){
  const meta=w.userData,hub=meta.hub
  if(meta.compound&&meta.compound.value!==tyres){
   meta.compound.value=tyres
   meta.compound.stamp.value=sidewallStamp[tyres]
  }
  if(meta.rim===rim)continue
  meta.rim=rim
  if(!meta.options)meta.options=[]
  if(rim&&!meta.options[rim])meta.options[rim]=customRim(w,index,rim)
  for(const part of hub.children){
   if(part.userData.keep)continue
   const key=meta.options.indexOf(part)
   part.visible=key<0?!rim:key===rim
  }
 }
}
