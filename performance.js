// The budget only sees wall-clock intervals from the real RAF loop. Replay
// clocks, steering, the weather simulation and the selected preset never enter it.
function frameBudget51(){
 let level=0,count=0,total=0,late=0,pressure=0,stable=0
 function clear(){count=total=late=0}
 function reset(){level=pressure=stable=0;clear()}
 function sample(ms){
  if(!(ms>0&&ms<=250)){clear();pressure=stable=0;return level}
  total+=ms;count++
  if(ms>23)late++
  if(total<1400||count<12)return level
  const avg=total/count,slow=avg>20||late>count*.16
  pressure=slow?pressure+1:0
  stable=avg<17.8&&late<=count*.04?stable+1:0
  // Two bad windows to shed work, four good ones to add it back. A
  // single expensive compilation or a background tab never changes scale.
  if(pressure>=2&&level<2){level++;pressure=0}
  if(stable>=4&&level>0){level--;stable=0}
  clear()
  return level
 }
 return {get level(){return level},sample,reset}
}

// One set of world-space transforms for the cube, road mirror and main eye.
// Invisible subtrees rejoin on the first frame in which they are visible.
// Three's skinned meshes also update their inverse bind matrices.
function visibleMatrices51(o){
 if(!o.visible)return
 if(o.isSkinnedMesh){o.updateMatrixWorld(true);return}
 o.updateWorldMatrix(false,false)
 for(let i=0;i<o.children.length;i++)visibleMatrices51(o.children[i])
}

// Secondary visual work only. Use the same five boundaries as physics, and
// always measure from the current camera on the current lap. A cut, scrub,
// restart or fast turn refreshes the frame before any rate limiting resumes.
function districtPlan51(){
 const look=new T.Vector3(),prior=new T.Vector3()
 let stamp=-1,previous=Infinity,shot,serial=0,stage=0,sector=-1,q=-1
 let full=true,bias=0,eye=0,front=0
 function update(time,station,replay,level,mobile){
  const next=zone(station),angle=C.fov,quality=metro.quality
  C.getWorldDirection(look)
  const pose=view+'/'+lens.shot
  full=mode!=='play'||!!replay||paused||time<1||time<=stamp||time-stamp>.12||
   Math.abs(previous-station)>9||prior.dot(look)<.993||pose!==shot||next!==sector||
   q!==quality||level!==stage||inFilm||station>=FINISH-160
  stage=level;sector=next;prior.copy(look);eye=-C.position.z;front=-look.z
  stamp=time;previous=station;shot=pose;q=quality;serial++
  // A narrower field shows more detail. Leave the nearby band, turns and
  // both sides of a boundary at their authored quality.
  bias=full?0:Math.max(stage,mobile&&quality<2?1:0)
  plan.near=Math.max(68,Math.min(140,90*65/Math.max(1,angle)))
 }
 function due(at,margin=0){
  if(!bias||Math.abs(front)<.65)return true
  const gap=at-eye,distance=Math.abs(gap)-margin
  if(distance<plan.near||zone(at)!==sector&&distance<144)return true
  const cadence=bias===2&&(gap*front<0||distance>153)?3:2
  return serial%cadence===0
 }
 const plan={update,due,near:100,get level(){return bias},get sector(){return sector},
  get forward(){return front>.8},get eye(){return eye}}
 return plan
}

// A car entering the frame can allocate an array texture for every dent
// mesh in one go. Let Three prepare its own morph data and static bounds
// over several countdown frames. The original objects stay off the track.
function trafficWarmup51(){
 const pending=new WeakMap()
 let target,plain
 function prepareMorph(g){
  target??=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  plain??=new T.MeshBasicMaterial({depthWrite:false,colorWrite:false})
  const dest=R.getRenderTarget(),shader=R.properties.get(plain).currentProgram
  if(shader&&!shader.isReady())return false
  try{
   const sample=new T.Mesh(g,plain)
   sample.frustumCulled=false
   R.setRenderTarget(target)
   if(!shader){R.compile(sample,C);return false}
   R.render(sample,C)
   return true
  }finally{R.setRenderTarget(dest)}
 }
 return cars=>{
  for(const car of cars){
   if(!car.rig)continue
   let queue=pending.get(car.rig)
   if(!queue){
    queue=[]
    for(const node of car.children)node.traverseVisible(o=>{
     const g=o.geometry
     if(o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&g&&!g.boundingSphere&&g.attributes.position)queue.push(g)
    })
    pending.set(car.rig,queue)
   }
   let vertices=0
   while(queue.length){
    const g=queue.at(-1)
    if(g.morphAttributes.position&&R.capabilities.isWebGL2&&!prepareMorph(g))return
    if(!g.boundingSphere)g.computeBoundingSphere()
    queue.pop()
    vertices+=g.attributes.position.count
    if(vertices>=12000)return
   }
   if(vertices)return
  }
 }
}

function createPerformance51(){
 const query=new URLSearchParams(location.search)
 const mobile=matchMedia('(pointer:coarse)').matches
 const automatic=query.get('adaptive')!=='0'&&R.isWebGLRenderer
 const log=['1','log'].includes(query.get('stats'))?diagnostics51(query.get('stats')==='1'):null
 const budget=frameBudget51(),district=districtPlan51()
 let stage=0,serial=0,previous=-1,lost=false,profile=-1,viewId=-1
 let lastCube=-1,lastShot='',wasLive=false
 const marker=name=>log?.mark(name)
 function pixelRatio(){
  // The HUD remains at native UI density. Full High keeps its original
  // sampling on fast phones. Extra headroom only on sustained overload.
  const ceiling=mobile&&R.isWebGLRenderer?[1.20,1.42,1.60][metro.quality]:1.60
  const ratio=Math.min(devicePixelRatio,ceiling)
  return mobile&&stage===2&&devicePixelRatio>1?Math.max(1,ratio*.88):ratio
 }
 function apply(level){
  const before=pixelRatio()
  stage=level
  if(pixelRatio()!==before&&!document.body.classList.contains('printing43'))resize()
  const w=[768,960,1280][metro.quality]
  const scale=level===2?.75:level===1?.875:1
  reflection.setSize(w*scale,w*scale*9/16)
 }
 function reset(){
  budget.reset();previous=lastCube=-1;wasLive=false
  if(stage)apply(0)
  log?.reset()
 }
 function begin(now){
  const delta=now-previous
  serial++
  if(profile!==metro.quality){
   profile=metro.quality;reset()
  }
  const live=mode==='play'&&!paused&&!document.hidden&&!lost&&clock>1&&!inFilm
  if(live&&wasLive&&automatic&&previous>=0){
   const value=budget.sample(delta)
   if(value!==stage)apply(value)
  }
  if(!live&&wasLive)reset()
  wasLive=live
  log?.begin(now,previous<0?0:delta)
  previous=now
 }
 function cube(turning,ready){
  const shot=lens.shot
  const force=!ready||turning||viewId!==view||lastShot!==shot||mode!=='play'||clock<0
  viewId=view;lastShot=shot
  // The bay and the tunnel have moving, high-contrast light sources.
  // Never wait three frames between faces there, or on a sharp turn.
  const dense=district.sector===1||district.sector===3
  const cadence=stage===2&&!dense?3:stage||mobile&&metro.quality===0?2:1
  if(!force&&lastCube>=0&&serial!==lastCube&&serial-lastCube<cadence)return false
  lastCube=serial
  return true
 }
 function finish(){
  log?.end(stage)
 }
 if(R.isWebGLRenderer){
  R.domElement.addEventListener('webglcontextlost',event=>{
   event.preventDefault()
   lost=true;marker('contextLost')
   if(mode==='play'&&!paused&&!net)pause()
   keys={}
  })
  R.domElement.addEventListener('webglcontextrestored',()=>{
   // Three has recreated its GL objects by the time this listener runs.
   lost=false;reset();probeReady=false;probeFace=0
   weather.temporal.reset();weather.screen.invalidate()
   fitViewport()
   marker('contextRestored')
  })
 }
 document.addEventListener('visibilitychange',()=>{
  keys={};reset()
  if(document.hidden&&mode==='play'&&!paused&&!net)pause()
  if(!document.hidden){last=performance.now();weather.temporal.reset()}
  marker(document.hidden?'hidden':'visible')
 })
 return {begin,finish,reset,marker,cube,pixelRatio,mobile,district,primeTraffic:trafficWarmup51(),get stage(){return stage},get lost(){return lost}}
}

// Opt-in only. Sum calls across the entire frame (the last pass is usually a
// full-screen triangle). Bound both histories even if left on for hours.
function diagnostics51(visible){
 const samples=[],events=[],times=[],marks=new Set()
 let sum=0,last=0,rendered=false,previous='',panel,lastHDR=false
 const compact=matchMedia('(max-height:520px), (max-width:560px)')
 if(visible){
  panel=document.createElement('button')
  panel.id='stats51'
  panel.title='Скачать замеры в JSON'
  panel.setAttribute('aria-label','Скачать замеры в JSON')
  panel.onclick=()=>download43(new Blob([JSON.stringify(report())],{type:'application/json'}),'Alfa-Drift-51.json')
  document.body.append(panel)
 }
 function mark(name){
  events.push({name,ms:performance.now(),car:choice,profile:metro.quality})
  if(events.length>512)events.shift()
 }
 function once(name){
  if(marks.has(name))return
  marks.add(name);mark(name)
 }
 function reset(){times.length=0;sum=0;last=0}
 function begin(now,delta){
  if(R.info){R.info.autoReset=false;R.info.reset()}
  const scene=mode==='home'&&garageOpen?'garage':mode==='play'&&clock<0?'grid':mode
  if(previous!==scene){previous=scene;reset();delta=0;mark(scene)}
  // Do not mix SDR timing samples with the extended presentation path.
  if(lastHDR!==weather.display.active){
   lastHDR=weather.display.active;reset();delta=0;mark(lastHDR?'hdr':'sdr')
  }
  if(delta>0&&!document.hidden&&!perf51.lost){
   times.push(delta);sum+=delta
   if(times.length>240)sum-=times.shift()
  }
  rendered=now-last>=500
  if(rendered)last=now
 }
 function end(stage){
  if(perf51.lost||document.hidden)return
  if(garageOpen&&garageModelReady())once('garageFrame')
  if(mode==='play'){
   once('gridFrame')
   if(clock>=0)once('control')
   if(clock>=0&&speed>0)once('moving')
  }
  if(!rendered||!times.length)return
  const sorted=times.slice().sort((a,b)=>a-b),n=sorted.length
  const tail=sorted.slice(-Math.ceil(n*.01))
  let objects=0,active=0
  S.traverse(()=>objects++);S.traverseVisible(()=>active++)
  const info=R.info,round=x=>Math.round(x*10)/10
  const row={ms:Math.round(last),scene:previous,metres:Math.round(d),sector:zone(d),car:choice,profile:metro.quality,view,stage,
   width:R.domElement.width,height:R.domElement.height,
   fps:round(n*1000/sum),frame:round(sum/n),p95:round(sorted[Math.ceil(n*.95)-1]),
   p99:round(sorted[Math.ceil(n*.99)-1]),hdr:weather.display.status(),
   low:round(tail.length*1000/tail.reduce((s,x)=>s+x,0)),objects,active,
   calls:info?.render.calls??null,triangles:info?.render.triangles??null,
   geometries:info?.memory.geometries??null,textures:info?.memory.textures??null,programs:info?.programs?.length??null,
   heap:performance.memory?.usedJSHeapSize??null}
  if(samples.length>=7200)samples.shift()
  samples.push(row)
  if(panel)panel.textContent=(compact.matches?[
   row.fps+' FPS  '+row.frame+' мс',
   'p95 '+row.p95+'  1% '+row.low,
   'Выз. '+(row.calls??'—')+'  Об. '+active,
   'Геом. '+(row.geometries??'—')+'  Т. '+(row.textures??'—')
  ]:[
   row.fps+' FPS  ·  '+row.frame+' мс',
   'p95 '+row.p95+'  ·  1% '+row.low,
   'Вызовы '+(row.calls??'—')+'  ·  '+row.stage,
   'Объекты '+active+' / '+objects,
   'Геом. '+(row.geometries??'—')+'  Текс. '+(row.textures??'—'),
   row.width+' × '+row.height+'  ↓ JSON']).join('\n')
 }
 const report=()=>({build:document.documentElement.dataset.build,agent:navigator.userAgent,ratio:devicePixelRatio,
  windowFrames:240,events:events.slice(),samples:samples.slice()})
 window.driftStats=report
 return {begin,end,mark,reset}
}
