// Run with node scripts/check-duel.cjs. Exercise the same pose predictor as the game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/game.js','utf8')
const circuit=fs.readFileSync('public/circuit.js','utf8')
const kit=fs.readFileSync('public/tuning.js','utf8').split('const builds=')[0]
const predictor=circuit+'\n'+code.slice(code.indexOf('let latestPose='),code.indexOf('// Peer transport'))
const helpers=code.match(/^const clamp=.*$/m)[0]
const test=vm.runInNewContext(`
const {min,max,abs}=Math,FINISH=6400
${helpers}
let clock=0,remote,lastRemote
${predictor}
;({start(){resetRival(-3)},step(time,dt,p){
 clock=time
 const accepted=p?acceptPose(p):false
 advanceRival(dt)
 return {...remote,accepted}
}})
`)
function sample(t){
 const s=Math.min(4,t)
 return {time:t,d:6*s*s+48*(t-s),speed:12*s,vz:12*s,acc:t<4?12:0,
  x:-3+2*Math.sin(1.6*t),vx:3.2*Math.cos(1.6*t),a:.1*Math.sin(t),yaw:.1*Math.cos(t),car:4}
}
for(const fps of [30,60,120]){
 test.start()
 let prev=0,last=0,old=0,peak=0,peakOld=0,lane=0,stops=0,stopsOld=0,idx=0
 const packets=[]
 for(let i=0;i<200;i++){
  if(i%13===7)continue
  packets.push({at:i*.1+[.06,.14,.08,.23,.095][i%5],p:sample(i*.1)})
 }
 packets.sort((a,b)=>a.at-b.at)
 for(let frame=1;frame<19*fps;frame++){
  const t=frame/fps
  let packet
  while(idx<packets.length&&packets[idx].at<=t)packet=packets[idx++].p
  if(packet)old=packet.d
  const pose=test.step(t,1/fps,packet)
  if(t>6){
   peak=Math.max(peak,Math.abs(pose.d-prev));peakOld=Math.max(peakOld,Math.abs(old-last))
   stops+=Number(pose.d===prev);stopsOld+=Number(old===last)
   lane=Math.max(lane,Math.abs(pose.x-sample(t).x))
   assert.ok(pose.d>=prev&&Math.abs(pose.d-sample(t).d)<.4)
  }
  prev=pose.d;last=old
 }
 console.log({fps,peak,peakOld,lane,stops,stopsOld})
 assert.ok(peak<50/fps&&lane<.45&&stops===0)
}
test.start()
assert.ok(test.step(1,.016,sample(1)).accepted)
assert.ok(!test.step(1.01,.01,sample(1)).accepted)
assert.ok(!test.step(1.02,.01,sample(.9)).accepted)
assert.ok(test.step(2,.016).recovering)
assert.ok(test.step(2.1,.016,sample(2.1)).recovering)
let pose
for(let f=1;f<=120;f++){
 const t=2.1+f/60
 pose=test.step(t,1/60,f%6===0?sample(t):null)
}
assert.ok(!pose.recovering)
test.start()
assert.equal(test.step(-1,.016).d,0)
assert.ok(test.step(0,.01,sample(0)).accepted)
assert.ok(test.step(.1,.01,{...sample(.1),flight:.31}).flight>0)
console.log('PASS')

// Exercise the actual transport handlers with independent clocks and an
// unordered channel. No PeerServer or browser is involved in this unit test.
const transport=fs.readFileSync('public/duel.js','utf8')
function client(host,offset){
 const context={window:{addEventListener(){}},host,offset,now:0,packets:[],console}
 const api=vm.runInNewContext(`
 const {abs,min,max,cos}=Math,FINISH=6400,specs=[{name:"test"}],choice=0
 const performance={now:()=>now+offset},$=()=>({close(){}})
 ${kit}
 const builds=[stock(0)],fuelLimit=()=>128
 let retired=false,rivalOut=false,fuel=128,points=0
 let mode='home',clock=0,d=0,x=0,net=false,red={damage:0},contacts=[0],received=0,
     evadedAt=-50,remote,lastRemote,startTime,done=0,burstAt=-1,flight=0,speed=0,move=0,
     yaw=0,wheelAngle=0,damage=0,outHit=null,angle=0,nitro=0,otherTime=0,hits=0
 function crash(){hits++}
 ${code.slice(code.indexOf('function summary()'),code.indexOf('let view=0,flight='))}
 function begin(delay){retired=rivalOut=false;startTime=now+1000*delay;mode='play';clock=-delay;resetRival(0);done=d=received=otherTime=0}
 ${helpers}
 ${predictor}
 ${transport}
 const s=session={host,conn:{open:true,dataChannel:{bufferedAmount:0},send:p=>packets.push(p)},round:0,ready:1,best:Infinity,samples:0,next:0,seq:0,seen:-1}
 ;({send(t){now=t;sendRace(s);return packets.splice(0)},recv(t,v){now=t;readRace(s,v)},
 state(){return {startTime,round:s.round,hits,otherTime,pos:latestPose?.d}},
 retire(){retired=true;damage=1;d=6400.25;clock=done=150},
 finish(){d=6400;clock=done=153;return summary()},
 play(){clock=145},again(){s.ready=2;mode='end'}})
 `,context)
 return api
}
const a=client(true,14000),b=client(false,300)
function handshake(start){
 for(let t=start;t<start+1300;t+=100){
  const pa=a.send(t),pb=b.send(t)
  for(const p of pa)b.recv(t+24,p)
  for(const p of pb)a.recv(t+24,p)
 }
 assert.ok(Math.abs(a.state().startTime-b.state().startTime)<1)
}
handshake(0)
assert.equal(b.state().round,1)
b.play()
const packet={...a.send(149000)[0],time:144,hit:{id:1,power:.4,kick:1}}
b.recv(149024,packet)
b.recv(149025,packet)
b.recv(149100,{...packet,seq:packet.seq+1,time:144.1})
assert.equal(b.state().hits,1)
for(const [i,d] of [3201,6001,6400].entries()){
 b.recv(149200+i*50,{...packet,seq:packet.seq+2+i,time:144.2+i*.1,hit:null,d,finish:d===6400?144.2+i*.1:0})
 assert.equal(b.state().pos,d)
}
assert.ok(b.state().otherTime>0)
a.again();b.again()
handshake(150000)
assert.equal(b.state().round,2)
assert.equal(b.state().otherTime,0)
assert.equal(b.state().pos,0)
a.retire()
const retired=a.send(310000)[0]
assert.equal(retired.d,6400)
assert.equal(retired.finish,0)
b.recv(310024,retired)
assert.match(b.finish(),/^1 МЕСТО.*СОПЕРНИК СОШЁЛ/)
console.log('PASS clock sync, duplicate hit, second lap, finish, rematch and retirement at the line')
