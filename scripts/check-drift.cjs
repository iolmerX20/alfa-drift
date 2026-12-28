// Run from the repository root. Tests the real ledger and unchanged scoring
// equation over seven cars, plus boundary cases with explicit timestamps.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const sim=require('./race-sim.cjs')
const code=['drift','podium'].map(n=>fs.readFileSync('public/'+n+'.js','utf8')).join('\n')
const {driftSeries43,tier43,stopwatch43,margins43}=vm.runInNewContext(code+'\n;({driftSeries43,tier43,stopwatch43,margins43})')
const scores=[],events=[]
const s=driftSeries43(n=>scores.push(n),(...args)=>events.push(args))
const run=(t,p,n,sliding=true,angle=.4,edge=false,tandem=false,spin=false,fuel=64)=>
 s.step(.02,t,p,fuel,n,sliding,angle,edge,tandem,spin,true)
s.reset(0,64)
run(.02,.84,.02)
assert.equal(s.series.score,0)
assert(s.refill<0)
run(1,38.44,1,.9,.42,false,false,false,65)
assert.equal(s.refill,1)
assert.equal(s.series.mult,2)
run(1.05,38.44,.85,false)
run(1.14,41.23,.94,true,-.48)
assert.equal(s.skill.label,'СВЯЗКА')
assert.equal(s.series.score,41)
run(1.85,41.23,0,false)
assert.equal(s.last.clean,true)
assert.equal(s.last.pb,true)
assert.equal(s.best,41)
run(1.87,41.23,0,false)
run(2,42.01,.02)
assert.equal(s.series.score,1)
run(2.5,59.18,.52)
s.hit(2.51)
assert(!s.last.clean&&s.last.score===18&&!s.series)
assert.equal(s.broken,2.51)
run(2.52,60.17,.01)
run(2.57,60.17,0,false)
assert(!s.last.clean)
assert.equal(s.best,41)
assert.deepEqual(scores,[41])
s.reset(41,32)
for(let i=1;i<=16;i++){
 run(i,i*31,i)
 assert.equal(s.series.mult,i+1)
}
s.settle(16,true);s.settle(16,true)
assert.deepEqual(scores,[41,496])
assert.deepEqual([1,2,3,4,5,9,10,14,15,32].map(tier43),[0,0,1,1,2,2,3,3,4,4])
s.reset()
s.near(0,-1,'car1',true);assert.equal(s.skill.label,'БОКОМ МИМО')
s.near(.1,1,'car0',true);assert.equal(s.skill.label,'В ИГОЛКУ')
s.reset();s.near(0,-1,7,false);s.near(.3,-1,8,false);assert.equal(s.skill,null)
s.hit(.31);s.near(.34,1,9,true);assert.equal(s.skill,null)
s.reset()
for(let i=1;i<=25;i++)run(i/50,i,i/50,true,.6,true,true)
assert.equal(s.skill.label,'ТАНДЕМ')
assert(events.some(e=>e[0]==='НА ГРАНИ'))
s.reset()
run(1,36,1,true,.56,false,false,1)
run(2.2,68,1.3,true,.56,false,false,0)
assert.equal(s.skill.label,'360°')
s.reset()
run(1,36,1,true,.56,false,false,1);s.hit(1.1)
run(2,38,0,false,0,false,false,0)
assert.equal(s.skill,null)
assert.equal(stopwatch43(59.9998),'1:00,000')
assert.equal(stopwatch43(121.354),'2:01,354')
const near=margins43(75,3200.45,3200,[74.96,null],[3202.8,3150],false)
assert(near.close&&Math.abs(near.closest.seconds+.04)<1e-7)
const measured=margins43(75,3200.45,3200,[null,null],[3186.5,3198],false)
assert(measured.close&&measured.closest.seconds===null)
assert.equal(margins43(25,0,0,[],[{finish:0},{finish:25.04,out:true}],true).closest,undefined)
assert(margins43(25,0,0,[],[{finish:25.054},{finish:32}],true).close)
// At 60 Hz a 24-second slide takes eight seconds to settle. That is
// longer than the entire ring. Its best frame must still be in the film.
const highlight=fs.readFileSync('public/highlight.js','utf8')
const actor={position:{x:1,y:0,z:0},rotation:{x:0,y:0,z:0},userData:{}}
const scene={rules:{servicing:false},R:{isWebGLRenderer:true},hero:actor,fleet:[actor],traffic:[],x:1,
 net:false,flight:0,combo:0,bot:[0,0],FINISH:6400,positionNow:()=>3,
 speed:42,slip:.4,move:0,damage:0,wheelAngle:.05,X:()=>0,min:Math.min,abs:Math.abs}
const tape=vm.runInNewContext(highlight+'\n;buildHighlight43()',scene)
const long=driftSeries43(()=>{},tape.candidate)
for(let i=1;i<=2000;i++){
 const t=i/60,c=t<=24?t:Math.max(0,24-(t-24)*3)
 Object.assign(scene,{clock:t,d:t*42,combo:c,sliding:t<=24})
 actor.position.z=-scene.d
 long.step(1/60,t,Math.min(t,24)*139,75,c,t<=24,.41,false,false,false,true)
 tape.step(1/60,long)
}
tape.lock()
assert.equal(tape.clip.label,'ДРИФТ ×25')
assert.equal(tape.clip.at,24)
assert(tape.count>245&&tape.duration>4.1&&tape.duration<4.2)
assert.equal(long.last.clean,true)
assert.equal(long.best,3336)
assert(tape.bytes<400000)
tape.reset()
assert(!tape.clip&&!tape.count&&!tape.duration)
// At low frame rates an oncoming slot may be reassigned without a hidden
// frame. Seeking across it must never move a car through the player's lane.
function poseStub(){
 const vec=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}})
 return {visible:true,position:vec(),rotation:vec(),userData:{}}
}
const passed=poseStub(),player=poseStub()
const playback={...scene,fleet:[player],hero:player,traffic:[passed],sliding:false,
 pi:Math.PI,max:Math.max,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 trafficSpeed:n=>21+n,trafficTag50:o=>(o.num+1)*8+3}
const swap=vm.runInNewContext(highlight+'\n;buildHighlight43()',playback)
for(const [t,num,z] of [[5,0,9],[5.2,3,-185],[5.4,3,-181]]){
 Object.assign(playback,{clock:t,d:42*t})
 player.position.z=-playback.d
 passed.num=num;passed.position.z=z
 swap.step(.2,{broken:-10})
}
swap.lock()
const slot=6+26*3
for(const [t,expectedZ,expectedTag,expectedSpeed] of [[.06,9,11,21],[.14,-185,35,24],[.30,-183,35,24],[.04,9,11,21]]){
 const row=swap.seek(t)
 assert(Math.abs(row[slot+3]-expectedZ)<.0001)
 assert.equal(row[slot+21],expectedTag)
 assert.equal(row[slot+11],expectedSpeed)
}
const report=sim(function(ledgerCode){
 const observe=Function(ledgerCode+';return driftSeries43')()
 const rows=[]
 for(let id=0;id<7;id++){
  start(id,duelSlots[id],401,2)
  weatherAt=()=>originalWeather(34)
  clock=34;d=168;x=-4.4;speed=39;bot=[222,256];fuel=58
  const series=observe()
  series.reset(0,fuel)
  const hit=rules.hit
  rules.hit=()=>{series.hit(clock);hit()}
  let expected=0,maximum=0,tally=0,latest
  for(let i=0;i<355;i++){
   const j=i-12
   keys={KeyW:1,Space:j>=0&&j<180,KeyD:j>=0&&j<90,KeyA:j>=90&&j<180}
   race(1/60)
   if(sliding&&!rules.servicing)expected+=1/60*speed*(1+Math.floor(combo))
   assert.equal(points,expected)
   series.step(1/60,clock,points,fuel,combo,sliding,slip,false,false,0,true)
   if(series.last&&series.last!==latest){latest=series.last;tally+=latest.score}
   if(series.series)maximum=Math.max(maximum,series.series.mult)
  }
  assert(tally===Math.floor(points)&&maximum>=2&&series.best>0,'car '+id)
  rows.push([id,tally,maximum,series.best])
  rules.hit=hit
 }
 return rows
},{params:code})
console.log('PASS scoring totals, resets, records, grade thresholds, skill cues and margins',report)
