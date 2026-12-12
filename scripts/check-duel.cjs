// Run with node scripts/check-duel.cjs. Exercise the same pose predictor as the game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/game.js','utf8')
const predictor=code.slice(code.indexOf('let latestPose='),code.indexOf('let session=null'))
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
