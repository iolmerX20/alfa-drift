// A vehicle's order in the existing traffic simulation determines the
// physical shell. Livery, roof lamps and rubber wipers never add a body.
// Archive the response with the car, not with its recyclable draw slot.
function trafficTag50(o){
 const v=incomingCar(o.num),wreck=v?.crashAt>=0
 const move=v&&(abs(v.vx)>.334?v.vx:abs(v.goal-v.x)>.18?v.goal-v.x:0)
 const turn=wreck?3:move>0?1:move<0?2:0
 return (o.num+1)*8+turn+(wreck||v?.brake>clock?4:0)
}
function buildOncoming50(scene){
 const {kit}=scene,{model}=kit
 const plates=[
  // Lamp positions and the rake of the three glass surfaces, in body metres.
  {front:[.701,.545,-2.066],rear:[.713,.638,2.033],glass:[.972,-.946,.497,.279,.63]},
  {front:[.716,.602,-1.903],rear:[.759,.902,2.115],glass:[.862,-1.116,.571,.287,.62]},
  {front:[.73,.503,-2.261],rear:[.803,.633,2.267],glass:[.821,-1.107,.604,.292,.66]}
 ]
 const coats=[
  [0x899faf,0xf5ece2,0x53263a,0x2a4e52,0xa7aea5],
  [0xd22216,0xefaf14,0x26458d,0xc8d4e5,0x176659],
  [0x273b57,0x9b2723,0xe3e5e9,0x195066,0x7d8776]
 ]
 const lamps=[0xffe6b1,0xc9f0ff,0xd7e9ff,0xffeee6,0xc2ceff]
 // A black cab with a low roof light, double gold line and checker band.
 // Its narrow rubber mounts sit inside the measured outline of the roof.
 const cab=model(),navy=0x142232,amber=0xffb335,dark=0x0e1016
 cab.block(dark,0,1.336,.076,.664,.066,.274)
 cab.block(amber,0,1.423,.074,.561,.154,.207,1.66)
 for(const s of [-1,1]){
  const y=1.425,z=.074+.109*s
  // TAXI on both faces, drawn as strokes in a single mesh.
  const word=(a,b,c,d)=>cab.beam(dark,[a*s,y+b,z],[c*s,y+d,z],.013,.014,1)
  word(-.205,.045,-.114,.045);word(-.159,.045,-.159,-.048)
  word(-.096,-.045,-.057,.05);word(-.057,.05,-.016,-.045);word(-.08,-.007,-.035,-.007)
  word(.014,.046,.09,-.046);word(.09,.046,.014,-.046);word(.148,.046,.148,-.046)
  for(const z of [-.118,1.061]){
   cab.block(0xcd9a4a,.862*s,.698,z,.014,.025,.66,.774)
   cab.block(0xf8d789,.862*s,.652,z,.014,.012,.661,.712)
  }
  for(let k=0;k<8;k++)cab.block(k%2===0?0xffd989:navy,.866*s,.677,.196+.067*k,.009,.067,.067,1.09)
 }
 const taxi=cab.place(scene.root,'Taxi roof light')
 taxi.visible=false
 const fittings=plates.map(({front,rear,glass},index)=>{
  const carrier=group(scene.root),sides=[]
  carrier.visible=false;carrier.name='V50/Oncoming '+index
  const blade=model()
  blade.block(dark,0,.177,0,.021,.363,.016)
  blade.block(0x263344,.013,.412,.009,.022,.446,.016)
  blade.block(0x546475,.017,.399,.018,.011,.217,.015)
  const [h,z,dz,dy,w]=glass
  for(const side of [-1,1]){
   const indicator=model()
   for(const [x,y,a] of [front,rear])indicator.block(amber,x*side,y,a,.109,.063,.039,4.7,a<0?side*-.472:side*.501)
   const light=indicator.place(carrier,'Direction indicators')
   const halo50=halo(carrier,0xff8c17,side*front[0],front[1],front[2]-.079,.894,.536)
   const pivot=group(carrier,side*.294+.279,h-.033*side,z+.031*side)
   pivot.rotation.x=Math.atan2(dz,dy)
   const wipe=blade.place(pivot,'Wiper')
   sides.push({side,light,halo50,pivot,wipe})
  }
  return {carrier,sides,index}
 })
 const visible=[]
 function update(){
  visible.length=0;taxi.visible=false
  for(const f of fittings){
   const {carrier,index,sides}=f,o=traffic[index],shell=o?.rig?.shell
   carrier.visible=!!(trafficRoot.visible&&o?.visible&&shell)
   if(!carrier.visible)continue
   if(carrier.parent!==o)o.add(carrier)
   if(index===0&&taxi.parent!==carrier)carrier.add(taxi)
   const tag=scene.replay?o.userData.tag50:trafficTag50(o)
   const num=Math.floor(tag/8)-1,serial=Math.floor(num/3)
   const turn=tag&3,braking=!!(tag&4)
   const s=-o.position.z
   const seed=scene.line.sample(920+num)
   const id=(Math.floor(3*seed)+serial)%5
   const isCab=index===0&&serial%3===0
   if(index===0){taxi.visible=isCab;o.rig.registration50?.(serial)}
   const paint=isCab?0x0b121a:coats[index][id]
   const lamp=isCab?0xffdb94:lamps[(id+index)%5]
   if(o.rig.paint)o.rig.paint.color.setHex(paint)
   const brake=shell.userData.stop5||shell.userData.stop6
   if(brake)brake.value=+braking
   if(o.rig.lamp)o.rig.lamp.emissiveIntensity=braking?3.732:1.324
   carrier.position.copy(shell.position);carrier.quaternion.copy(shell.quaternion)
   const phase=scene.line.wrap(scene.time*(index===2?1.64:1.43)+seed,1)
   const outside=zone(s)!==3&&!weather.surface.shelter(o.position.x,s)
   const wiping=!!(scene.rain>.033&&outside&&turn!==3)
   const age=scene.line.wrap(scene.time*(.647+.342*scene.rain)+seed*4.29,1)
   const sweep=wiping?.5-.5*cos(2*pi*Math.min(1,age/(.56+.432*scene.rain))):0
   for(const {side,light,halo50,pivot,wipe} of sides){
    const j=+(side>0)
    const head=o.userData.beams49?.[j]?.[0]
    if(head)head.color.setHex(lamp)
    o.userData.lightPools?.[j]?.color.setHex(lamp)
    const show=!!((turn&(1<<j))&&phase<.493&&(!head||head.opacity>.021))
    light.visible=halo50.visible=show
    if(show)halo50.material.opacity=.93
    wipe.visible=scene.q>0||Math.abs(s-scene.station)<46
    wipe.rotation.z=1.459-1.383*sweep
   }
   visible.push({num,index,paint,lamp,isCab,wiping,sweep,turn,braking,s})
  }
 }
 return {update,inspect:()=>({oncoming:visible.slice()})}
}

// Traffic should never carry the driver's personalised plate. Add one
// flexible decal in the R5 shell's own axes before the V49 damage pass.
// Both ends then follow the existing bumper joints, even in a replay.
function trafficRegistration50(rig){
 const body=rig.shell.getObjectByName('Shell')
 if(!body)return
 const positions=[],faces=[],uv=[]
 for(const s of [-1,1]){
  const base=positions.length/3
  for(let i=0;i<2;i++)for(let j=0;j<=8;j++){
   const k=base+j
   if(!i&&j<8)faces.push(k,k+1,k+10,k,k+10,k+9)
   positions.push(s<0?-2.278:2.149,(s<0?.294:.543)+(i-.5)*.117,-s*(j/8-.5)*.526)
   uv.push(j/8,i)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(faces);geo.computeVertexNormals()
 const numbers=['23-50','26-18','73-05','58-62','10-37','19-89']
 const labels=['品川','足立','練馬','多摩','横浜','杉並']
 const map=tex(512,128*numbers.length,(g,w,h)=>{
  for(let i=0;i<numbers.length;i++){
   const taxi=i===0||i===3,green='#074539',paper='#f2f6e5'
   g.save();g.translate(0,128*i)
   g.fillStyle=taxi?green:paper;g.fillRect(0,0,w,128)
   g.fillStyle=g.strokeStyle=taxi?paper:green
   g.lineWidth=6;g.strokeRect(6,6,w-12,116)
   g.textAlign='center';g.textBaseline='middle'
   g.font='900 41px "Hiragino Kaku Gothic ProN",sans-serif'
   g.fillText(labels[i],87,46,99)
   g.font='bold 33px Arial'
   g.fillText(taxi?'500':'300',87,89)
   g.font='900 98px Arial'
   g.fillText(numbers[i],309,70,297)
   g.restore()
  }
 })
 map.repeat.y=1/numbers.length;map.anisotropy=4
 const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x848786,roughness:.49})
 const o=mesh(body,geo,mat,0,0,0)
 o.name='V50/City permit'
 rig.registration50=serial=>map.offset.y=(numbers.length-1-serial%numbers.length)/numbers.length
}
