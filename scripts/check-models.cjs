const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync('public/game.js','utf8')
const loader=fs.readFileSync('public/loading.js','utf8')+'\n'+source.slice(source.indexOf('function restoreMesh('),source.indexOf('let initialData='))
function browser(fetch,mode){
 const samples=[]
 const bootMenu={loading:true,progress:(done,total,retry)=>samples.push([done,total,retry])}
 const api=vm.runInNewContext(loader+'\n({modelData,BootAssets})',{
  bootMenu,Blob,AbortController,setTimeout,clearTimeout,TextDecoder,Response,fetch,
  DecompressionStream:mode==='legacy'?undefined:DecompressionStream
 })
 return {...api,samples}
}
async function check(car,mode,expected){
 const requested=[]
 async function resource(path){
  const file=path.split('?')[0];requested.push(file)
  const data=fs.readFileSync('public/'+file)
  if(file.endsWith('.pack')){
   if(mode==='short')return new Response(data.subarray(0,data.length>>1))
   if(mode==='corrupt')data[0]^=255
  }
  return new Response(data)
 }
 const {modelData,BootAssets,samples}=browser(resource,mode)
 const decoded=await modelData(car,'high')
 await BootAssets.finish(true)
 const raw=fs.readFileSync('public/'+car+'.bin')
 assert.ok(Buffer.from(decoded).equals(raw),car+' must keep all vertices, normals and indices')
 assert.deepEqual(requested,expected)
 // A failed attempt or a bad gzip cannot count towards the final total.
 const size=fs.statSync('public/'+expected.at(-1)).size
 assert.deepEqual(samples.at(-1),[size,size,false])
}
async function queue(){
 const gates=[],attempts=[]
 let active=0,peak=0
 const {BootAssets,samples}=browser(async (url,{signal,cache})=>{
  attempts.push([url,cache])
  active++;peak=Math.max(active,peak)
  try{
   if(url==='stalled'&&cache!=='reload'){
    return await new Promise((ok,fail)=>signal.addEventListener('abort',()=>fail(signal.reason)))
   }
   if(url!=='stalled')await new Promise(resolve=>gates.push(resolve))
   return new Response('1234')
  }finally{active--}
 })
 const reads=Array.from({length:6},(_,i)=>BootAssets.read('held'+i,'high',2,4,3000))
 // This request has a deliberately shorter timeout than its time in the queue.
 const pending=BootAssets.read('stalled','high',2,4,35)
 await new Promise(resolve=>setTimeout(resolve,80))
 assert.equal(attempts.length,6)
 assert.deepEqual(samples.at(-1),[0,28,false])
 gates.forEach(release=>release())
 await Promise.all([...reads,pending])
 await BootAssets.finish(true)
 assert.equal(peak,6)
 assert.deepEqual(attempts.slice(6),[['stalled','force-cache'],['stalled','reload']])
 assert.deepEqual(samples.at(-1),[28,28,false])
}
async function run(){
 for(const car of ['italia','antons']){
  const pack='./'+car+'.pack',raw='./'+car+'.bin'
  await check(car,'normal',[pack])
  await check(car,'short',[pack,pack,raw])
  await check(car,'corrupt',[pack,raw])
  await check(car,'legacy',[raw])
 }
 await check('concept','normal',['./concept.bin'])
 await queue()
 console.log('PASS byte-exact meshes, fallback bytes, legacy browser, queued and stalled requests')
}
run().catch(err=>{console.error(err);process.exitCode=1})
