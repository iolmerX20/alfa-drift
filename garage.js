// Own the seven model slots, swaps and the launch barrier in one place.
// The simulation still calls grid() only when it selects opponents.
// Reverse scripts/pack-cars.cjs in place. Each component is a stream of
// signed 16-bit deltas. One reusable scratch block keeps peak memory low.
function restoreMesh(data){
 const n=new DataView(data).getUint32(0,true)
 const parts=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,n)))
 const bytes=new Uint8Array(data)
 let at=4+n+(n&1),scratch=new Uint8Array(0)
 function restore(count,stride){
  const words=new Int16Array(data,at,count*stride)
  if(scratch.length<words.byteLength)scratch=new Uint8Array(words.byteLength)
  scratch.set(bytes.subarray(at,at+words.byteLength))
  for(let col=0;col<stride;col++){
   let last=0,start=col*count*2
   for(let i=0;i<count;i++){
    const code=scratch[start+i]|scratch[start+count+i]<<8
    last+=(code>>>1)^-(code&1)
    words[i*stride+col]=last
   }
  }
  at+=words.byteLength
 }
 for(const [,,,vertices,indices] of parts){restore(vertices,6);restore(indices,1)}
 if(at!==data.byteLength)throw Error('Incomplete model')
 return data
}
async function modelData(name,priority){
 if((name==='italia'||name==='antons'||name==='concept')&&typeof DecompressionStream==='function'){
  try{
   const packed=await modelBytes('./'+name+'.pack?v=42',priority)
   const unpacked=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
   return restoreMesh(await new Response(unpacked).arrayBuffer())
  }catch{ /* Corrupt or unsupported transfer. Use the original mesh. */ }
 }
 return modelBytes('./'+name+'.bin?v=42',priority).catch(()=>null)
}
function retireCars(o,priOnly,retain){
 if(!o.cache)return
 for(const {car,rig} of Object.values(o.cache)){
  if(priOnly&&rig.index!==3)continue
  car.removeFromParent()
  FleetResources.release(car,rig.accents,retain)
  delete o.cache[rig.index]
  if(o.rig===rig)o.rig=null
 }
}
function mountCollection(next,priOnly=false){
 const retain=priOnly?null:FleetResources.replace(collection?.level)
 collection=next
 cockpit?.dispose();cockpit=null
 for(const id of [3,4,5])models[id]=next
 for(const o of [...fleet,...traffic]){
  const requested=o.choice,old=o.rig
  // Keep the displayed car while a newly selected binary is still loading.
  const id=models[requested]?requested:old?.index??requested
  const color=old?.paint.color.clone(),fire=o.fire?.visible
  retireCars(o,priOnly,retain)
  if(priOnly&&id!==3)continue
  selectCar(o,id)
  o.choice=requested
  if(!o.rig)continue
  if(!fleet.includes(o)&&color)o.rig.paint.color.copy(color)
  if(old&&old.index===id){
   const lock=o.rig.displayLock=o===hero?wheelAngle:old.displayLock||0
   const seated=o.rig.shell.userData.seat7,ring=o.rig.shell.userData.steering
   if(seated)seated.steer(lock)
   else if(ring)ring.rotation.z=lock*3.16*(ring.userData?.facesDriver?-1:1)
   if(o===hero){
    // Keep an in-progress pedal stroke when an optional pack arrives.
    for(const name of ['Brake','Accelerator']){
     const prior=old.shell.getObjectByName(name),pad=o.rig.shell.getObjectByName(name)
     if(prior&&pad)pad.rotation.x=prior.rotation.x
    }
   }
   if(old.ride12){
    // Retain spring energy across profile changes, without keeping the old meshes.
    o.rig.ride12={...old.ride12,wheels:rideState12(o.rig).wheels}
    const prior=old.shell.userData.flex12
    if(prior)o.rig.shell.userData.flex12?.value.copy(prior.value)
   }
   o.rig.shell.rotation.copy(old.shell.rotation)
   o.rig.shell.position.copy(old.shell.position)
   for(const [name,w] of Object.entries(o.rig.wheels)){
    const prev=old.wheels[name]
    if(prev){
     w.rotation.copy(prev.rotation);w.userData.hub.rotation.copy(prev.userData.hub.rotation)
     w.position.y+=prev.position.y-prev.userData.restRadius
     w.userData.patch12.value.copy(prev.userData.patch12.value)
     w.userData.load12.value=prev.userData.load12.value
     w.userData.lastRoad12=prev.userData.lastRoad12
     w.userData.roadX12=prev.userData.roadX12;w.userData.roadZ12=prev.userData.roadZ12
     w.userData.roll493=prev.userData.roll493
    }
   }
   if(old.shell.userData.age5)o.rig.shell.userData.pose?.(old.shell.userData.age5)
   if(o.rig.shell.userData.stop6)
    o.rig.shell.userData.stop6.value=old.shell.userData.stop6?.value??Number(o===hero&&brakeLightsOn())
   if(o.rig.shell.userData.stop5&&old.shell.userData.stop5)
    o.rig.shell.userData.stop5.value=old.shell.userData.stop5.value
   o.fire.visible=!!fire
  }
 }
 if(models[0]&&!traffic.length)populate()
 showFleetStatus()
 // A late download may complete after a quality change or the other
 // layer's installation. An earlier file can never replace the active set.
 if(!next.previewBase)for(const [slot,name]of [['trimPending','coach'],['cabinPending','cabins']]){
  const pending=next[slot]
  pending?.then(parts=>{
   if(collection?.[slot]!==pending||collection.previewBase)return
   if(!parts){delete collection[slot];return}
   const installed={...collection,[name]:parts}
   delete installed[slot]
   mountCollection(installed)
  })
 }
}
// A partial first collection uses the actual selected profile and has no
// placeholder cars. Only expose slots whose dependencies have all decoded.
function previewFleet(parts){
 if(!collection)collection={streaming:true}
 Object.assign(collection,parts)
 if(parts.detail)models[3]=collection
 if(parts.sport)models[4]=collection
 if(parts.classic)models[5]=collection
 selectCar(hero,choice)
 showFleetStatus()
}
async function applyFleet(){
 const level=metro.quality,epoch=++fleetEpoch
 if(collection?.streaming&&collection.level!==level){
  const retain=FleetResources.replace(collection.level)
  for(const o of fleet)retireCars(o,false,retain)
  cockpit?.dispose();cockpit=null
  models[3]=models[4]=models[5]=collection=null
 }
 // A partial upgrade still reports the base fleet level. Restore that base
 // before checking the requested level, including a return to Low.
 if(collection?.previewBase)mountCollection(collection.previewBase,true)
 fleetFailed=false
 showFleetStatus()
 const current=()=>epoch===fleetEpoch
 async function install(q){
  // A manual upgrade after entering the game can reuse the Low shell.
  const early=r5Enabled&&q===2&&collection?.level===0&&!collection.streaming
  // Don't rebuild twice when the full group follows from the local cache.
  // Never combine a High driver with a Low shell or a legacy car.
  let settled=false,partial
  function ready(lada,detail){
   if(settled||!lada.userData?.r5||!detail.userData?.r5)return
   partial=setTimeout(()=>{
    if(!current()||choice!==3||collection?.level!==0)return
    mountCollection({...collection,lada,detail,previewBase:collection},true)
   },80)
  }
  const preview=!collection||collection.streaming?parts=>{
   if(current()&&!settled)previewFleet(parts)
  }:null
  const next=await loadFleet(q,early?ready:null,preview).finally(()=>{settled=true;clearTimeout(partial)})
  if(!current())return
  if(collection?.streaming){
   // No need to dispose or reconstruct the just-mounted garage car.
   Object.assign(collection,next)
   delete collection.streaming
   for(const id of [3,4,5])models[id]=collection
   grid();populate();showFleetStatus()
  }else if(collection?.level!==level)mountCollection(next)
 }
 // A cold launch requests exactly the selected profile. On a manual
 // quality change, the installed collection stays live until replacement.
 if(collection?.level===level&&!collection.streaming)return
 try{await install(level)}
 catch(e){
  if(!current())return
  console.warn('Fleet',e)
  fleetFailed=true
  showFleetStatus()
 }
}
let gridReady51=false,queued51=false,latestFleet51,endingTimer
// After two minutes in the start queue a short race may end before
// both backgrounds can load. Leave them room among the remaining jobs.
// No transfer is cancelled or added to the grid readiness check.
function prepareSlowRace(){
 if(!queued51||!garageOpen||gridReady51||selectedLaps!==1||wantsOnline||patioRequested)return
 loadPatio();crossing.prepare()
 BootAssets.shareWhile(()=>queued51&&(!patioFailed&&!plateScene.image||!crossing.ready||
  portalEnabled&&movie.networkState===movie.NETWORK_LOADING))
}
function garageModelReady(){
 return !R.isWebGLRenderer||hero.rig?.index===choice
}
function showFleetStatus(){
 if(!garageOpen)return
 const changing=collection&&collection.level!==metro.quality
 const pending=!garageModelReady()
 document.body.classList.toggle('awaitingCar',pending)
 $('inspect43').disabled=pending
 const status=!gridReady51?
  (pending?'Машина':'Старт')+' · '+BootAssets.portion(pending):
  changing?(fleetFailed?'Сохранена прежняя детализация':'Меняем детализацию…'):''
 if($('modelTransfer').textContent!==status)$('modelTransfer').textContent=status
 const go=$('raceGo'),queue=$('queue51'),focused=document.activeElement===queue
 go.disabled=go.hidden=!gridReady51||pending
 queue.hidden=!go.hidden
 const label=queued51?'Отменить':wantsOnline?'Войти по готовности':'Старт по готовности'
 if(queue.textContent!==label)queue.textContent=label
 if(queue.getAttribute('aria-pressed')!==String(queued51))queue.setAttribute('aria-pressed',String(queued51))
 if(queue.hidden&&focused)go.focus({preventScroll:true})
}
function selectCar(o,id){
 if(!specs[id])id=0
 o.choice=id
 const parts=models[id]
 if(!parts||!collection||collection.streaming&&o!==hero||o.rig?.index===id)return
 // Only the first installation replaces the procedural placeholder.
 // Later changes must leave the traffic headlights attached to the vehicle.
 if(!o.cache){
  FleetResources.release(o)
  o.clear()
  o.cache={}
 }else if(o.rig)o.remove(o.cache[o.rig.index].car)
 if(o.cache[id]){
  let c=o.cache[id];o.add(c.car);o.rig=c.rig;o.fire=c.flames;wear(o,o.damage||0)
 }else equip(o,id,parts)
 o.fire.visible=false
}
function grid(start=false){
 selectCar(hero,choice)
 if(net){for(const r of rivals)selectCar(r.object,r.car)}
 else{
  const pair=start?nextOpponents(choice):duelSlots[choice]
  selectCar(red,pair[0]);selectCar(gold,pair[1])
 }
}
function choose(id,remember=true){
 const next=(id+specs.length)%specs.length
 if(next!==choice)queued51=false
 choice=next
 BootAssets.prioritize(choice)
 if(remember)try{localStorage.setItem('midnight-model',String(choice))}catch{}
 prepareCar494(choice)
 selectCar(hero,choice)
 $('selection').textContent=(wantsOnline?'СЕТЬ':'ГАРАЖ')+'   /   0'+(choice+1)+'  —  0'+specs.length
 $('modelTitle').textContent=specs[choice].name
 showroom.display(choice);displayKit();showFleetStatus()
}
function garageView(online){
 if(bootMenu.locked)return
 if(!garageOpen){
  probeReady=false;probeFace=0
 }
 wantsOnline=online;garageOpen=true;document.body.classList.add('garage')
 $('raceGo').textContent=online?'В комнату':'На старт'
 // A comparison link leaves the saved car alone until the user picks one.
 choose(choice,requestedIndex<0)
 $(gridReady51?'raceGo':'queue51').focus({preventScroll:true})
}
function closeGarage(){
 clearTimeout(endingTimer)
 queued51=false
 document.body.classList.remove('awaitingCar')
 if(garageOpen){probeReady=false;probeFace=0}
 studio.hide()
 garageOpen=false;document.body.classList.remove('garage')
 hero.visible=true;showroom.release();hero.rotation.y=-.55;hero.position.set(0,0,0)
}
// Report the complete selected profile, including layers which can arrive
// after the drivable fleet. Do not put the pit crew on the launch path.
async function reportProfile51(epoch){
 if(!window.driftStats||collection?.level!==metro.quality||collection.streaming)return
 const crew=typeof Damage49==='undefined'?null:Damage49.crew
 await Promise.all([staging.ready,crew?.ready,collection.trimPending,collection.cabinPending])
 if(epoch===fleetEpoch&&collection?.level===metro.quality&&!collection.previewBase&&
    !collection.trimPending&&!collection.cabinPending)perf51.marker('profileReady')
}
function bindGarage(){
 $('worldDetail').addEventListener('change',()=>{
  queued51=false
  perf51.marker('profileRequest')
  perf51.reset()
  fitViewport()
  const stage=applyFleet(),epoch=fleetEpoch
  latestFleet51=Promise.all([stage,...wetTiles51.map(load=>load())]).then(()=>{
   if(gridReady51&&epoch===fleetEpoch)reportProfile51(epoch)
  })
 })
 $('raceGo').onclick=()=>{
  if(bootMenu.locked||!gridReady51||!garageOpen||!garageModelReady())return
  perf51.marker(wantsOnline?'room':'launch')
  closeGarage()
  if(wantsOnline)openLobby()
  else begin()
 }
 $('queue51').onclick=()=>{
  if(!garageOpen||gridReady51)return
  queued51=!queued51
  clearTimeout(endingTimer)
  if(queued51){
   prepareFilm()
   endingTimer=setTimeout(prepareSlowRace,120000)
  }
  perf51.marker(queued51?'queued':'cancelled')
  showFleetStatus()
 }
 $('garageBack').onclick=closeGarage
 grid()
}
const binaryFlights=new Map()
async function requestModel(id){
 if(!R.isWebGLRenderer||models[id]||id>=3&&id<=5)return
 const [name,ids]=id===6?['antons',[6]]:id===2?['concept',[2]]:['italia',[0,1]]
 if(binaryFlights.has(name))return binaryFlights.get(name)
 const task=(async()=>{try{
  const bytes=await modelData(name,'high')
  if(!bytes)throw Error('Missing model: '+name)
  const parts=unpackCar(bytes)
  for(const {g} of parts)FleetResources.keep(g)
  for(const index of ids)models[index]=parts
  for(const o of collection?.streaming?[hero]:fleet)if(ids.includes(o.choice))selectCar(o,o.choice)
  if(collection&&!collection.streaming&&ids.includes(0))populate()
  showFleetStatus()
 }catch(e){console.warn('Car model',name,e)}
 finally{binaryFlights.delete(name)}})()
 binaryFlights.set(name,task)
 return task
}
// If the player changes quality during transfer, wait for the newest cast
// and fleet, even when a previous generation resolves after it.
async function prepareGame(){
 if(R.isWebGLRenderer){
  latestFleet51=applyFleet()
  await Promise.all([requestModel(1),requestModel(2),requestModel(6),BootAssets.gridReady()])
  let epoch
  do{
   epoch=fleetEpoch
   await Promise.all([latestFleet51,staging.ready])
  }while(epoch!==fleetEpoch)
  if(!collection||collection.streaming||!models.every(Boolean)){
   await BootAssets.finish(false)
   throw Error('Missing garage models')
  }
 }
 bootMenu.releaseBackground()
 perf51.marker('gridReady')
 gridReady51=true
 reportProfile51(fleetEpoch)
 showFleetStatus()
 if(queued51&&garageOpen&&!studio.open&&!document.querySelector('dialog[open]')&&!document.hidden)$('raceGo').click()
 queued51=false
 await BootAssets.finish(true)
 perf51.marker('sceneReady')
 // Upload the rock map before the first distant slope on Low.
 if(route9?.ready&&metro.quality===0&&stoneMap.image?.width>1)R.initTexture?.(stoneMap)
}
