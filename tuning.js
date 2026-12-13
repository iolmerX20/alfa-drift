// The same compact selection is stored locally per model and sent in the lobby.
// 0 is factory paint / factory wheels. Aero is independent of performance.
const palette=[null,0xf52920,0xffbb1d,0x04c9c4,0xe8ecf1,0x161921]
const paintNames=['Заводской','Алый','Янтарный','Бирюзовый','Жемчужный','Графит']
const rimNames=['Оригинал','Турбина','Звезда']
function stock(id){return [0,0,Number(id===0)]}
function validKit(kit){
 return Array.isArray(kit)&&kit.length===3&&
  [palette.length,rimNames.length,2].every((n,i)=>Number.isInteger(kit[i])&&kit[i]>=0&&kit[i]<n)
}
const builds=Array.from({length:5},(_,id)=>{
 try{
  const kit=JSON.parse(localStorage.getItem('drift-kit-'+id))
  if(validKit(kit))return kit
 }catch{}
 return stock(id)
})
function carKit(o,id){
 if(o===hero)return builds[id]
 if(o===red&&net&&session?.otherCar===id&&session.kit)return session.kit
 return stock(id)
}
function paintHex(o,id){return palette[carKit(o,id)[0]]??vehicleColors[id]}
function buildTuner(){
 const paletteView=$('paints')
 const swatches=paintNames.map((name,i)=>{
  const b=document.createElement('button')
  b.title=name;b.setAttribute('aria-label',name)
  b.onclick=()=>update(0,i)
  paletteView.append(b);return b
 })
 function display(){
  const [color,wheel,wing]=builds[choice]
  swatches[0].style.setProperty('--paint','#'+vehicleColors[choice].toString(16).padStart(6,'0'))
  swatches.forEach((b,i)=>{
   if(i)b.style.setProperty('--paint','#'+palette[i].toString(16).padStart(6,'0'))
   b.setAttribute('aria-pressed',String(color===i))
  })
  $('rimName').textContent=rimNames[wheel]
  $('wheelsBtn').setAttribute('aria-label','Диски — '+rimNames[wheel]+'. Следующий вариант')
  $('spoilerBtn').setAttribute('aria-pressed',String(!!wing))
 }
 function update(key,value){
  builds[choice][key]=value
  try{localStorage.setItem('drift-kit-'+choice,JSON.stringify(builds[choice]))}catch{}
  display()
  if(hero.rig?.index===choice)wear(hero,hero.damage||0)
 }
 $('wheelsBtn').onclick=()=>update(1,(builds[choice][1]+1)%rimNames.length)
 $('spoilerBtn').onclick=()=>update(2,1-builds[choice][2])
 return display
}

// Build the spoke faces once. Wheel assemblies keep the original tyre,
// calliper, steering pivot and rolling hub when a different rim is selected.
function customRim(w,id,style){
 const side=Math.sign(w.position.x),r=w.position.y
 const face=group(w.userData.hub,side*[.129,.129,.15,.106,.12][id],0,0)
 face.scale.setScalar(r*(id===3?.745:.772))
 face.rotation.y=side*pi/2
 const alloy=lit(style===2?0xd4a15b:0xc2d6e5),hub=lit(0x282e36)
 alloy.metalness=.73;alloy.roughness=.21
 cyl(face,hub,0,0,-.074,.985,.085,48).rotation.x=pi/2
 mesh(face,new T.TorusGeometry(.943,.047,8,48),alloy,0,0,0)
 const count=style===1?12:5
 const spokes=new T.InstancedMesh(cube,alloy,count)
 const temp=new T.Object3D()
 for(let n=0;n<count;n++){
  const a=2*pi*n/count
  temp.position.set(-sin(a)*.533,cos(a)*.533,.006)
  temp.scale.set(style===1?.085:.216,.818,.069)
  temp.rotation.set(.028,style===1?.43:.16,a+(style===1?.187*side:0),'ZXY')
  temp.updateMatrix();spokes.setMatrixAt(n,temp.matrix)
 }
 face.add(spokes)
 cyl(face,alloy,0,0,.03,.225,.083,16).rotation.x=pi/2
 cyl(face,hub,0,0,.08,.105,.034,12).rotation.x=pi/2
 return face
}
function fitKit(o,rig){
 const {wheels,wing,index}=rig
 const [,rim,aero]=carKit(o,index)
 wing.visible=!!aero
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
