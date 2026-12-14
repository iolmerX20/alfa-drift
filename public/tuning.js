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
function performanceKit(id,[,rim,wing,gears,tyres]){
 const base=specs[id]
 // Limits in m/s, acceleration in m/s². Use the same values for UI and physics.
 return {...base,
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
function buildTuner(){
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
 const selectors=options.map(([name,...choices],i)=>{
  const label=document.createElement('label'),select=document.createElement('select')
  for(const [index,text] of choices.entries())select.add(new Option(text,index))
  select.onchange=()=>{
   previewKit[i+1]=select.selectedIndex
   studio.detail(['rim','wing'][i]||'')
   drawStats($('comparison'),previewKit,builds[choice]);refresh()
  }
  label.append(name,select);$('parts').append(label)
  return select
 })
 $('tuneCar').onclick=()=>{
  previewKit=builds[choice].slice()
  $('workTitle').textContent=specs[choice].name
  selectors[1].options[1].text=choice===6?'Заводское крыло':options[1][2]
  selectors.forEach((select,i)=>select.selectedIndex=previewKit[i+1])
  drawStats($('comparison'),previewKit,builds[choice]);dialog.showModal()
 }
 const compare=$('compare43')
 function revert(on){
  compare43=on;compare.textContent=on?'Исходная сборка':'Удерживай для сравнения';refresh()
 }
 compare.onpointerdown=e=>{compare.setPointerCapture(e.pointerId);revert(true)}
 compare.onlostpointercapture=()=>revert(false)
 compare.onkeydown=e=>{if(['Space','Enter'].includes(e.code))revert(true)}
 compare.onkeyup=compare.onblur=()=>revert(false)
 function close(){
  compare43=false;studio.detail('');compare.textContent='Удерживай для сравнения'
  previewKit=null;dialog.close();display();refresh()
 }
 $('install').onclick=()=>{builds[choice]=previewKit;save();close()}
 $('undo').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 return display
}

// Build the spoke faces once. Wheel assemblies keep the original tyre,
// calliper, steering pivot and rolling hub when a different rim is selected.
function customRim(w,id,style){
 const side=Math.sign(w.position.x),r=w.position.y
 const face=group(w.userData.hub,side*[.129,.129,.15,.106,.12,.111,.202][id],0,0)
 face.scale.setScalar(r*(id===3?.745:.772))
 face.rotation.y=side*pi/2
 const alloy=lit(style===2?0xd4a15b:style===3?0x657381:0xc2d6e5),hub=lit(0x282e36)
 alloy.metalness=.73;alloy.roughness=.21
 cyl(face,hub,0,0,-.074,.985,.085,48).rotation.x=pi/2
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
 const [,rim,aero]=carKit(o,index)
 wing.visible=!!aero;wing.scale.y=aero===2?1.38:1;wing.scale.z=aero===2?1.4:1
 if(index===6){
  wing.scale.y=aero===2?1.26:1
  wing.scale.z=aero===2?1.12:1
  wing.scale.x=aero===2?1.1:1
 }
 for(const w of Object.values(wheels)){
  const meta=w.userData,hub=meta.hub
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
