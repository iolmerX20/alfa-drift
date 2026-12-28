// Railway clearance and timetable continuity, independent of browser and RAF.
// The tunnel portals hide the extremities only after all seven coaches leave.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const assert=require('node:assert/strict')
const code=['tokyo','rail'].map(f=>fs.readFileSync(path.join(__dirname,'../public',f+'.js'),'utf8')).join('\n')
const {tokyoSeed50,timetable50,elevatedLine50}=vm.runInNewContext(code+';({tokyoSeed50,timetable50,elevatedLine50})')
const track=elevatedLine50()
for(let i=115;i<=620;i+=.125)assert(Math.abs(track.station(track.arc(i))-i)<1e-8)
const lo=track.arc(176),hi=track.arc(546),length=7*19.84
const occupied=({dir,age,speed})=>{
 const nose=track.arc(dir>0?186:366)+age*speed*dir
 const tail=nose-dir*length
 return Math.max(nose,tail)>lo&&Math.min(nose,tail)<hi
}
let changes=0,reverse=0
const keys=new Set()
for(let n=0;n<2048;n++){
 const code=Array.from({length:6},(_,i)=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(n>>>(5*i))&31]).join('')
 const room={code,round:1},key=tokyoSeed50(room,54)
 keys.add(key)
 assert.equal(key,tokyoSeed50({...room,host:true},933))
 assert.notEqual(key,tokyoSeed50({...room,round:2},54))
 const scene=timetable50(key),other=timetable50(tokyoSeed50(room,1))
 assert.equal(scene.rail(6).dir,1)
 assert.equal(scene.rail(63).dir,-1)
 assert(occupied(scene.rail(6)))
 for(const t of [0,6,8.12,12,23,56.35,61,72,126,180,270]){
  assert.deepEqual(scene.rail(t),other.rail(t))
  assert.equal(scene.gust(t),other.gust(t))
  assert(scene.gust(t)>-.04&&scene.gust(t)<1.02)
 }
 let prior=scene.rail(-5)
 for(let t=-4.5;t<=231;t+=.5){
  const next=scene.rail(t)
  if(next.run!==prior.run){
   const last=scene.rail(t-.0001)
   assert(!occupied(last)&&!occupied(next),'Clipped express near '+t+', key '+key)
   assert.equal(next.run,prior.run+1)
   changes++;if(next.dir<0)reverse++
  }else{
   assert.equal(prior.start,next.start)
   assert(Math.abs(next.age-prior.age-.5)<1e-10)
  }
  prior=next
 }
}
assert.equal(keys.size,2048)
console.log('PASS 2048 rooms, two rounds, independent camera clocks,',changes,'clear railway transitions including',reverse,'reverse arrivals')
