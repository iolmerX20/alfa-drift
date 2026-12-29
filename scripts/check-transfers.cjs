// Accelerated watchdog unit tests. Synthetic byte arrays, no media downloads.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..','public')
const read=name=>fs.readFileSync(path.join(root,name+'.js'),'utf8')
// Timings in the artificial URLs are [header latency, gap per chunk, chunks].
function realm(files={}){
 let at=0,n=0
 const pending=new Map(),reports=[]
 const schedule=(fn,ms)=>{pending.set(++n,{fn,until:at+ms});return n}
 const wait=(ms,signal)=>new Promise((resolve,reject)=>{
  const id=schedule(()=>{signal.removeEventListener('abort',cancel);resolve()},ms)
  function cancel(){pending.delete(id);reject(Error('aborted at '+at))}
  if(signal.aborted)cancel()
  else signal.addEventListener('abort',cancel,{once:true})
 })
 const context={
  queueMicrotask,TextDecoder,Blob,AbortController,Uint8Array,URL,
  console,performance:{now:()=>at},setTimeout:schedule,clearTimeout:i=>pending.delete(i),
  async fetch(name,{signal,priority}){
   const key=path.basename(name).split('?')[0],file=files[key]
   const [label,headers,each,count]=file?[key,file.headers,file.each,file.chunks.length]:key.split('.')[0].split('-')
   const info={label,priority,start:at};reports.push(info)
   signal.addEventListener('abort',()=>{info.aborted=at})
   await wait(+headers,signal);info.headers=at
   const reader=()=>{let index=0;return {
    async read(){
     if(index===+count){info.end=at;return {done:true}}
     await wait(+each,signal)
     return {value:file?file.chunks[index++]:Uint8Array.of(++index),done:false}
    },
    cancel:async()=>{}
   }}
   return {ok:true,status:200,body:{getReader:reader},clone(){return this}}
  }
 }
 async function advance(){
  for(let i=0;i<200;i++){
   await new Promise(f=>setImmediate(f))
   if(!pending.size)return
   const [id,{fn,until}]=[...pending].sort((a,b)=>a[1].until-b[1].until)[0]
   pending.delete(id);at=until;fn()
  }
  throw Error('unbounded timer')
 }
 return {context,reports,advance}
}
async function assets(){
 const {context,reports,advance}=realm()
 context.bootMenu={loading:false}
 const boot=vm.runInNewContext(read('loading').split('const modelBytes=')[0]+'\nBootAssets',context)
 const tasks=[
  // One model is downloading continuously during the other header waits.
  boot.read('moving-0-9000-8.test','high',1,8),
  boot.read('queued-40200-100-4.test','high',1,4),
  boot.read('timeout-0-18600-1.test','high',1,1),
  boot.read('fixed-16000-100-1.test','high',1,1,7000),
  boot.read('stuck-97500-100-1.test','high',1,1)
 ]
 const done=Promise.allSettled(tasks)
 await advance()
 const rows=await done
 assert.deepEqual(rows.map(t=>t.status),['fulfilled','fulfilled','rejected','rejected','rejected'])
 assert.deepEqual([...new Uint8Array(rows[1].value)],[1,2,3,4])
 assert.equal(reports.find(r=>r.label==='timeout').aborted,15000)
 assert.equal(reports.find(r=>r.label==='fixed').aborted,7000)
 assert.equal(reports.find(r=>r.label==='stuck').aborted,90000)
 const alone=Promise.allSettled([boot.read('alone-40000-100-1.test','low',1,1)])
 await advance()
 assert.equal((await alone)[0].status,'rejected')
 const last=reports.at(-1);assert.equal(last.aborted-last.start,15000)
 return reports
}
async function radioBytes(){
 const {context,reports,advance}=realm()
 // Expose the actual request routine inside a test-only VM.
 const src=read('radio'),start=src.indexOf(' async function recording('),end=src.indexOf(' function prepare(){',start)
 const run=vm.runInNewContext('(()=>{ const demo=null,pending=null,decoder={decodeAudioData:data=>data};async function preview(){};'+src.slice(start,end)+';return recording})()',context)
 const call=(track,priority)=>run({dataset:{track}},new AbortController(),priority)
 const done=Promise.allSettled([call('long-80-13000-6','high'),call('next-200-12000-3','low'),call('silent-100-50000-1','high'),call('blocked-26000-100-2','low')])
 await advance()
 const rows=await done
 assert.deepEqual(rows.map(t=>t.status),['fulfilled','fulfilled','rejected','rejected'])
 assert.deepEqual([...new Uint8Array(rows[0].value)],[1,2,3,4,5,6])
 assert.deepEqual([...new Uint8Array(rows[1].value)],[1,2,3])
 assert.equal(reports[2].aborted,45000);assert.equal(reports[3].aborted,19000)
 return reports
}
// An empty PCM frame per clip keeps this independent of the recorded library.
// Exercise the same parser, cache, deadlines and priority choices as a race.
function bank(){
 const words='drive axle creep roll spin fan surge gas start'.split(' ')
 const clips=Object.fromEntries(words.map((key,i)=>[key,{start:i,count:1,trim:1,root:i<6?440:null}]))
 const pcm=words.length,buf=Buffer.alloc(44+2*pcm)
 buf.write('RIFF',0);buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8)
 buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22)
 buf.writeUInt32LE(24000,24);buf.writeUInt32LE(48000,28);buf.writeUInt16LE(2,32)
 buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(2*pcm,40)
 const meta=Buffer.from(JSON.stringify({roadster:{clips,pcm,rate:24000,bytes:buf.length}}))
 return {
  'banks.json':{headers:100,each:200,chunks:[meta.subarray(0,20),meta.subarray(20)]},
  'roadster.wav':{headers:42000,each:14000,chunks:[buf.subarray(0,24),buf.subarray(24,44),buf.subarray(44)]}
 }
}
function sampler(files){
 const {context,reports,advance}=realm(files)
 const errors=[]
 context.console={warn:(...args)=>errors.push(args)}
 const ctx={
  createBiquadFilter:()=>({frequency:{},Q:{},connect(){}}),
  createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)})
 }
 const s=vm.runInNewContext(read('motors')+'\nMotor494.sampler',context)(ctx)
 return {s,errors,reports,advance}
}
async function motors(){
 const {s,errors,reports,advance}=sampler(bank())
 s.deferOthers(()=>true)
 assert.equal(await s.warm(4),null)
 assert.equal(reports.length,0)
 const chosen=s.warm(4,true)
 assert.equal(s.warm(4,true),chosen)
 assert.ok(s.pending(4)&&!s.ready(4))
 await advance()
 const clips=await chosen
 assert.ok(clips&&s.ready(4)&&!s.pending(4))
 assert.equal(await s.warm(4),clips)
 assert.deepEqual(reports.map(r=>r.priority),['high','high'])
 assert.equal(reports[1].end,84000)
 assert.deepEqual(errors,[])
 for(const [headers,each,deadline] of [[64000,10,60000],[400,19000,18400]]){
  const files=bank(),trial=sampler(files)
  Object.assign(files['roadster.wav'],{headers,each})
  const wait=trial.s.warm(4)
  await trial.advance()
  assert.equal(await wait,null)
  assert.equal(trial.reports[1].priority,'low')
  assert.equal(trial.reports[1].aborted,deadline)
  assert.ok(!trial.s.pending(4)&&!trial.s.ready(4))
  assert.equal(trial.errors.length,1)
  assert.equal(await trial.s.warm(4),null) // no automatic retry within cooldown
  assert.equal(trial.reports.length,2)
  files['roadster.wav']=bank()['roadster.wav']
  const retry=trial.s.warm(4,true)
  await trial.advance()
  assert.ok(await retry)
  assert.equal(trial.reports[2].priority,'high')
  assert.equal(trial.s.buffers,1)
 }
}
// Hold the playback head at zero while changing the buffered range.
// Keep waiting as data arrives, bound total wait, and drop the message
// on the first frame that actually advances.
function cinema(){
 const src=read('game')
 function block(from,to){
  const first=src.indexOf(from),last=src.indexOf(to,first+from.length)
  assert.ok(first>=0&&last>first,from)
  return src.slice(first,last)
 }
 const request=block('function prepareFilm()','function releaseFilm()')
 const step=block('function filmStep(dt)','movie.onended=')
 function trial(){
  const status={hidden:true}
  let buffered=0,ended=0
  const movie={readyState:2,currentTime:0,buffered:{length:1,end:()=>buffered},classList:{contains:()=>true}}
  const state={movie,portalEnabled:false,filmRequested:false,hasPlayed:true,portalElapsed:0,
   filmIdle:0,filmBuffer:0,filmStall:0,filmTime:-1,
   startFilm(){},photo43:{show(){ended++}},$:()=>status,sceneWait:label=>{status.hidden=!label}}
  const {prepareFilm,filmStep}=vm.runInNewContext(request+step+'\n;({prepareFilm,filmStep})',state)
  prepareFilm();assert.ok(!movie.src)
  state.portalEnabled=true;prepareFilm()
  assert.equal(movie.src,'./portal.mp4')
  assert.equal(movie.preload,'auto')
  assert.equal(movie.currentTime,0)
  return {movie,status,get ended(){return ended},tick(seconds,progress=false){
   for(let i=0;i<seconds*20&&!ended;i++){
    if(progress&&i%20===0)buffered+=.2
    filmStep(.05)
   }
  }}
 }
 const working=trial()
 working.tick(11,true)
 assert.equal(working.ended,0)
 assert.equal(working.status.hidden,false)
 working.movie.currentTime=.1;working.tick(.05)
 assert.equal(working.status.hidden,true)
 assert.equal(working.ended,0)
 const broken=trial()
 broken.tick(7);assert.equal(broken.ended,0)
 broken.tick(2);assert.equal(broken.ended,1)
 const trickle=trial()
 trickle.tick(29,true);assert.equal(trickle.ended,0)
 trickle.tick(2,true);assert.equal(trickle.ended,1)
}
// A pending promise without real timers would otherwise exit Node successfully.
const guard=setTimeout(()=>{throw Error('Timed out waiting for a simulated transfer')},10000)
;(async()=>{
 const models=await assets(),radio=await radioBytes()
 await motors()
 cinema()
 console.log('PASS',models.length,'model queues,',radio.length,'radio transfers, motor priority, streaming, cache, retry and video stalls')
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>clearTimeout(guard))
