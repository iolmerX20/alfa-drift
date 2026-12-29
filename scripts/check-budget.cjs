// AD-001. Deterministic cadence, hysteresis, matrix traversal and dispatch.
// No WebGL required. The browser companion checks real touch events and loss.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const file=name=>fs.readFileSync('public/'+name+'.js','utf8')
const world=file('game'),zone=world.slice(world.indexOf('const localDist='),world.indexOf('function hill('))
const scope={
 T:{Vector3:class{
  constructor(){this.x=0;this.z=0}
  copy(v){this.x=v.x;this.z=v.z;return this}
  dot(v){return v.x*this.x+v.z*this.z}
 }},
 FINISH:6400,LAP:3200,mode:'play',metro:{quality:1},view:0,paused:false,inFilm:false,
 lens:{shot:'rear'},C:{position:{z:0},fov:67,getWorldDirection(v){v.z=-1}}
}
const {frameBudget51,districtPlan51,visibleMatrices51}=vm.runInNewContext(
 zone+'\n'+file('performance')+'\n({frameBudget51,districtPlan51,visibleMatrices51})',scope)
function cadence(){
 const b=frameBudget51()
 const sample=(n,ms)=>{for(let i=0;i<n;i++)b.sample(ms);return b.level}
 assert.equal(sample(120,16.67),0)
 assert.equal(b.sample(241),0)
 assert.equal(sample(120,16.67),0)
 b.reset()
 assert.equal(sample(43,33),0)
 assert.equal(b.sample(4500),0)
 assert.equal(sample(43,33),0)
 assert.equal(sample(43,33),1)
 assert.equal(sample(86,33),2)
 assert.equal(sample(3*84,16.67),2)
 assert.equal(sample(84,16.67),1)
 assert.equal(sample(4*84,16.67),0)
 assert.equal(sample(360,19),0)
 b.reset();assert.equal(sample(600,23),2)
 b.reset();assert.equal(b.level,0)
}
function sectors(){
 const p=districtPlan51()
 let t=10
 function frame(at,replay=null,level=2){
  scope.C.position.z=8-at
  p.update(t+=1/60,at,replay,level,true)
 }
 for(const base of [0,3200])for(const [i,edge] of [0,672,1376,2256,2736].entries()){
  const at=base+edge
  frame(at-1);frame(at)
  assert.equal(p.sector,i)
  assert.equal(p.level,0)
  assert(p.due(at+192))
  const due=[]
  for(let n=0;n<6;n++){
   frame(at+.8*n)
   assert(p.due(at+28)&&p.due(at+210,190))
   due.push(p.due(at+192))
  }
  assert.equal(due.filter(Boolean).length,2)
  scope.view=(scope.view+1)%3
  frame(at+6)
  assert.equal(p.level,0)
  frame(at+6.6,[1,2,3])
  assert.equal(p.level,0)
  frame(at+60);assert.equal(p.level,0)
 }
 frame(6271);frame(6272)
 assert.equal(p.level,0)
 assert.equal(scope.metro.quality,1)
}
function matrices(){
 const visits=[]
 const node=(name,visible=true,children=[])=>({visible,children,
  updateWorldMatrix(parents,kids){assert(!parents&&!kids);visits.push(name)}})
 const sleeve={visible:true,isSkinnedMesh:true,updateMatrixWorld(force){assert(force);visits.push('skin')}}
 const trunk=node('hidden',false,[node('item')]),s=node('scene',true,[trunk,sleeve])
 visibleMatrices51(s);assert.deepEqual(visits,['scene','skin'])
 trunk.visible=true;visits.length=0;visibleMatrices51(s)
 assert.deepEqual(visits,['scene','hidden','item','skin'])
}
async function schedule(){
 const order=[],gates=[],bootMenu={loading:true,progress(){}}
 const api=vm.runInNewContext(file('loading')+'\nBootAssets',{
  bootMenu,queueMicrotask,Blob,Response,AbortController,setTimeout,clearTimeout,
  fetch:async url=>{
   order.push(url)
   if(url.startsWith('blocked'))await new Promise(r=>gates.push(r))
   return new Response('1234')
  }
 })
 const read=url=>api.read(url,'high',2,4,3000)
 const loads=Array.from({length:6},(_,i)=>read('blocked'+i))
 await new Promise(resolve=>setImmediate(resolve))
 for(const path of ['./art/viaduct.glb.gz','./italia.pack','./fleet/Push-High.glb.pack','./fleet/Roadster-High.glb.pack','./fleet/PrioraDetail-Low.glb.gz'])loads.push(read(path))
 api.prioritize(3);api.prioritize(4)
 gates.forEach(fn=>fn())
 await Promise.all(loads)
 assert.deepEqual(order.slice(6),['./fleet/Roadster-High.glb.pack','./fleet/Push-High.glb.pack','./italia.pack','./fleet/PrioraDetail-Low.glb.gz','./art/viaduct.glb.gz'])
 let late=false,child=false,resolve
 api.prepare(()=>new Promise(r=>resolve=r).then(()=>{late=true}),true)
 api.prepare(async()=>{await Promise.resolve();api.prepare(async()=>{child=true})})
 await api.gridReady()
 assert(!late&&child)
 resolve()
 await api.finish(true)
 assert(late)
}
function trafficModels(){
 const trace=[],screen={}
 let active=screen,compiled,ready=false,fail=false
 const source=()=>({
  attributes:{position:{count:14000}},morphAttributes:{position:[{}]},
  computeBoundingSphere(){this.boundingSphere={};trace.push('bound')}
 })
 const shapes=(...nodes)=>({rig:{},children:[{traverseVisible(f){nodes.forEach(f)}}]})
 const part=(g,other)=>({isMesh:true,geometry:g,...other})
 const one=source(),two=source(),skip=source(),staticPart=source()
 staticPart.morphAttributes={}
 const car=shapes(part(staticPart),part(one),part(skip,{isInstancedMesh:true}),part(skip,{isSkinnedMesh:true}))
 const mock={
  capabilities:{isWebGL2:true},
  getRenderTarget:()=>active,setRenderTarget:t=>{active=t},
  properties:{get:()=>({currentProgram:compiled})},
  compile(sample){assert(!sample.frustumCulled&&active!==screen);compiled={isReady:()=>ready};trace.push('link')},
  render(sample){assert(ready&&active!==screen&&!sample.frustumCulled);if(fail)throw Error('rebind');trace.push(sample.geometry)}
 }
 const T={
  WebGLRenderTarget:class{constructor(w,h){assert.equal(w*h,1)}},
  MeshBasicMaterial:class{},
  Mesh:class{constructor(g){this.geometry=g}}
 }
 const warm=vm.runInNewContext(file('performance')+'\ntrafficWarmup51()',{T,R:mock,C:{}})
 warm([{},car]);warm([car])
 assert.deepEqual(trace,['link']);assert.equal(active,screen)
 ready=true;warm([car])
 assert.deepEqual(trace,['link',one,'bound']);assert.equal(active,screen)
 warm([car]);warm([car])
 assert.deepEqual(trace,['link',one,'bound','bound'])
 assert(!skip.boundingSphere)
 const swap=shapes(part(two))
 fail=true;assert.throws(()=>warm([swap]),/rebind/);assert.equal(active,screen)
 fail=false;warm([swap]);warm([swap])
 assert.deepEqual(trace.slice(-2),[two,'bound']);assert.equal(active,screen)
 mock.capabilities.isWebGL2=false
 const fallback=shapes(part(source()))
 warm([fallback]);assert.deepEqual(trace.slice(-2),['bound','bound'])
}

cadence();sectors();matrices();trafficModels()
schedule().then(()=>console.log('PASS hysteresis, 2 laps, 5 boundaries, replay, matrix reentry, traffic warm-up, priorities and nested readiness'))
 .catch(e=>{console.error(e);process.exitCode=1})
