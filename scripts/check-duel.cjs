// Run with node scripts/check-duel.cjs. Exercise the same pose predictor as the game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/game.js','utf8')
const circuit=fs.readFileSync('public/circuit.js','utf8')
const kit=fs.readFileSync('public/tuning.js','utf8').split('const builds=')[0]
const predictor=circuit+'\n'+code.slice(code.indexOf('let roadAccel='),code.indexOf('// Peer transport'))
const helpers=code.match(/^const clamp=.*$/m)[0]
const test=vm.runInNewContext(`
const {min,max,abs}=Math,FINISH=6400
${helpers}
let clock=0;const r={}
${predictor}
;({start(){resetRival(r,-3)},step(time,dt,p){
 clock=time
 const accepted=p?acceptPose(r,p):false
 advanceRival(r,dt)
 return {...r.pose,accepted}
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

// Feed a relay with stale and out-of-order datagrams. The browser test
// covers the handshake, actual channels, retirement and rematch end to end.
const transport=fs.readFileSync('public/duel.js','utf8')
vm.runInNewContext(`
const {min,max,abs}=Math,FINISH=6400
${helpers}
${kit}
${predictor}
const specs=[{}, {}, {}],fuelLimit=()=>128,window={addEventListener(){}}
const performance={now:()=>1000},mode='play',slot=0,clock=22,contacts=[0,0]
let net=true,hits=0,d=993
const rules={servicing:false},wear=()=>{},incoming=()=>{},crash=()=>hits++
${transport}
const links=new Map(),players=[{car:0},null,null]
const s={host:true,size:3,links,round:1,ready:1,players}
rivals=[1,2].map(id=>{
 const r={id,car:id,object:{damage:0}}
 links.set(id,{id,seen:-1})
 resetRival(r,id*3);return r
})
function receive(id,seq,dist,extra={}){
 const me={car:id,round:1,ready:1,kit:stock(id),time:20+seq*.1,d:dist,x:0,speed:41,vz:41,vx:0,a:0,acc:0,
  yaw:0,steer:0,flight:0,damage:0,fuel:100,finish:0,hits:[{id:1,target:0,power:.4,kick:1}],dodges:[],...extra}
 readRace(s,links.get(id),{me,seq,tx:990})
}
receive(1,2,993);receive(2,2,988)
contacts.fill(0)
receive(1,1,995);receive(1,3,997);receive(2,2,994)
receive(2,3,996,{kit:[5]});receive(2,4,997,{fuel:500})
assert.ok(!validState(s,{...players[2],ride48:[-3,1]}))
assert.ok(!validState(s,{...players[2],pivot48:2}))
assert.ok(validState(s,{...players[2],ride48:[-2,1]}))
assert.ok(validState(s,{...players[2],d:1936,x:-7.95,edge492:-8.77}))
assert.ok(validState(s,{...players[2],d:1980,x:13.95,edge492:14.42}))
for(const [x,edge492] of [[0,.1],[-7.95,-7.5],[7.95,7.9],[7.95,9.1],[-7.95,NaN]]){
 assert.ok(!validState(s,{...players[2],x,edge492}))
}
assert.equal(hits,2)
assert.deepEqual(rivals.map(r=>r.latest.d),[997,988])
receive(2,5,998,{hits:[{id:2,target:1,power:1,kick:1}]})
assert.equal(hits,2)
receive(1,8,1000,{retired:true,damage:1})
receive(1,9,1001)
assert.ok(rivals[0].out&&!rivals[1].out)
assert.equal(rivals[1].latest.d,998)
receive(2,6,-6,{speed:-5,vz:-5,hits:[]})
receive(2,7,-13,{speed:-5,vz:-5,hits:[]})
receive(2,8,-8,{speed:-9,vz:-9,hits:[]})
assert.equal(rivals[1].latest.d,-6)
receive(2,9,993,{hits:[{id:3,target:0,power:.4,kick:1,at:20.8}]})
assert.equal(hits,2,'stale relay must not cause another crash')
console.log('PASS independent sequences, duplicate and targeted contacts, invalid packets, retirement')
`,{assert,console})

// The lobby must not reuse another roster's compilation, or a completion
// delivered after leaving. The extra field is absent in previous versions.
vm.runInNewContext(`
const window={addEventListener(){}},tasks=[],loads=[],sent=[]
const setTimeout=fn=>tasks.push(fn),specs=[{},{},{}],choice=0,builds=[[0,0,1,0,0]]
${kit}
${transport}
sendRace=s=>sent.push(s)
function prepareRoomGrid(s,current,finish){loads.push({current,finish})}
const player=car=>({car,round:0,ready:1,kit:stock(car),grid14:''})
const s=session={players:[player(0),player(1),player(2)],size:3,ready:1,round:0}
const pump=()=>{while(tasks.length)tasks.shift()()}
assert.ok(validState(s,s.players[1]))
assert.ok(!validState(s,{...s.players[2],grid14:13}))
assert.ok(!validState(s,{...s.players[2],grid14:'x'.repeat(65)}))
assert.ok(!gridReady14(s))
assert.ok(!gridReady14(s))
pump()
assert.equal(loads.length,1)
assert.ok(loads[0].current())
const first=s.grid.key
s.players[1].kit[1]=1
assert.ok(!gridReady14(s))
assert.notEqual(s.grid.key,first)
loads[0].finish()
assert.equal(sent.length,0)
pump()
loads[1].finish()
assert.equal(sent.length,1)
assert.equal(localState(s).grid14,s.grid.key)
s.players[0]=localState(s)
s.players[1].grid14=s.grid.key
s.players[2].grid14=first
assert.ok(!gridReady14(s))
s.players[2].grid14=s.grid.key
assert.ok(gridReady14(s))
s.players[2]=null
gridReady14(s)
assert.equal(s.grid,null)
s.players[2]=player(2)
delete s.players[2].grid14
assert.ok(validState(s,s.players[2]))
assert.ok(gridReady14(s))
assert.equal(s.grid,null)
s.players[2]=player(0)
assert.ok(!gridReady14(s))
pump()
session=null
assert.ok(!loads[2].current())
loads[2].finish()
assert.equal(sent.length,1)
console.log('PASS roster, changed kit, stale completion, departure, legacy handshake and cancellation')
`,{assert,console})
