// Feed the production sampler real PCM banks and exercise its event gates.
// No browser, device or network is required for this part of the audio suite.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {createHash}=require('node:crypto')
const root=path.resolve(__dirname,'../public')
const read=file=>fs.readFileSync(path.join(root,file))
const catalog=JSON.parse(read('sound/motors/banks.json'))
const names=['gt','italia','concept','priora','roadster','lowrider','antons']
const ids=new Set([0,2,6])
const requests=[]
const context={setTimeout,clearTimeout,performance,AbortController,TextDecoder,console,
 fetch:async url=>{
  requests.push(url)
  const data=read(url.split('?')[0])
  return {ok:true,json:async()=>JSON.parse(data),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}
 }}
const motor=vm.runInNewContext(read('motors.js')+';Motor494',context)
const param=()=>({value:0,setTargetAtTime(v,t,k){assert.ok(Number.isFinite(v)&&t>=0&&k>0);this.value=v}})
const starts=[]
const node={connect(){},disconnect(){}}
const ctx={
 currentTime:0,
 createBuffer(channels,n,rate){
  assert.equal(rate,24000)
  const data=Array.from({length:channels},()=>new Float32Array(n))
  return {getChannelData:i=>data[i]}
 },
 createGain:()=>({...node,gain:param()}),
 createBiquadFilter:()=>({...node,frequency:param(),Q:param()}),
 createBufferSource:()=>({...node,playbackRate:param(),start(){if(!this.loop)starts.push(this.buffer)},stop(){this.onended()}})
}
async function check(id){
 const name=names[id],row=catalog[name],wav=read('sound/motors/'+name+'.wav')
 assert.equal(createHash('sha256').update(wav).digest('hex'),row.sha256)
 const bank=motor.sampler(ctx,node,node,new Set())
 const clips=await bank.warm(id,true)
 assert.ok(clips&&bank.ready(id),name)
 assert.equal(!!clips.blip,ids.has(id))
 if(clips.blip){
  const samples=clips.blip.buf.getChannelData(0)
  assert.equal(samples[0],0);assert.equal(samples.at(-1),0)
  assert.ok(samples.some(x=>Math.abs(x)>.2))
 }
 const dash=motor.presentation()
 let old,downs=0,blips=0
 for(let i=0;i<24*60;i++){
  const t=ctx.currentTime=i/60,v=t<12?t*6:t<21?72-8*(t-12):0,gas=t<12
  const rec=dash.step(id,t,v,gas,!gas,0,0,0)
  const s={car:id,t,cockpit:0,closed:0,v,speed:v,gas,accel:gas?6:-8,gear:rec.index,scale:1,rpm:rec.rpm}
  starts.length=0
  assert.ok(bank.self(s,old||s,1/60,rec))
  const down=!!old&&s.gear<old.gear
  const count=starts.filter(b=>b===clips.blip?.buf).length
  assert.equal(count,Number(down&&ids.has(id)),name+' / '+t)
  downs+=Number(down);blips+=count
  old=s
 }
 assert.equal(downs,[5,6,5,4,0,1,4][id])
 bank.reset()
 assert.equal(bank.count,0)
 return blips
}
;(async()=>{
 let total=0
 for(let id=0;id<names.length;id++)total+=await check(id)
 assert.equal(total,14)
 assert.equal(requests.length,14)
 console.log('PASS 7 bank hashes, PCM slices, 14 downshift accents and 7 sampler resets')
})().catch(err=>{console.error(err);process.exitCode=1})
