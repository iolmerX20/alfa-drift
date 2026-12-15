// Run from the repository root with node scripts/check-circuit.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync('public/'+file+'.js','utf8')
const ctx={assert,console,Math,transient(){},wear:(car,amount)=>{car.damage=amount}}
vm.runInNewContext(`
const {abs,min,max,sin,PI:pi}=Math
const clockStep=1/60,hero={}
let clock=0,flight=0,fuel=40,choice=4,speed=40,nitro=0,damage=0,x=0,d=0
let rivalAt=-50,slowedUntil=-1
${read('drivers')}
${read('game').match(/^function altitude\(q\).+$/m)[0]}
${read('circuit')}
const flashes=[]
const rules=buildRaceRules((side,amount)=>flashes.push([side,amount]))
function pass(gap,dirty=false,ground=true){
 for(let ahead=14;ahead>=-12;ahead--){
  rules.pass(5,ahead,gap,4.38,ground,-2)
  if(dirty&&ahead===-4)rules.hit()
 }
}
pass(.31)
assert.equal(fuel,46)
pass(-.1);pass(1);pass(.3,true);pass(.4,false,false)
assert.equal(fuel,46)
rules.takeoff();flight=.54;dodge();rules.finishJump()
flight=0;rules.finishJump();assert.equal(fuel,46)
function jump(dirty){
 rules.takeoff();rivalAt=clock;slowedUntil=clock+3.93
 clock+=1.51;flight=.45
 for(let i=0;i<15;i++){
  const prev=evadedAt;dodge()
  if(prev!==evadedAt)rules.evasion()
  clock+=clockStep
 }
 if(dirty)rules.hit()
 flight=0;rules.finishJump();rules.finishJump();clock+=7
}
jump(true);assert.equal(fuel,46)
jump(false);assert.equal(fuel,56)
fuel=94;jump(false);assert.equal(fuel,96)

assert.deepEqual(flashes,[[-1,6],[0,10],[0,10]])
damage=1;fuel=0
pass(.72);pass(.27);pass(.12,true);jump(false);jump(true)
assert.equal(fuel,19)
assert.deepEqual(flashes.slice(3),[[-1,3],[-1,6],[0,10]])
for(const at of pitStarts){
 assert.equal(pitSide(at),7.95);assert.equal(pitSide(at+176),7.95)
 assert.equal(pitSide(at+83),13.95)
 assert.ok(pitMedian(at+83));assert.ok(!pitMedian(at+115))
 rules.reset()
 damage=1;nitro=1;d=at-18;x=7
 rules.service();assert.equal(nitro,1)
 d=at+48;x=12;clock+=24;rules.service()
 d=at+84;clock+=3.99;rules.service()
 assert.ok(rules.servicing);assert.equal(speed,0);assert.equal(damage,1)
 clock+=1.99;rules.service();assert.equal(damage,1)
 clock+=.01;rules.service();assert.ok(!rules.servicing)
 assert.equal(damage,.5);assert.equal(hero.damage,.5)
 damage=.61
 for(let i=0;i<15;i++){clock+=.04;d++;rules.service()}
 assert.equal(damage,.61);assert.equal(rules.used.size,1)
 rules.reset();d=at+88;x=12;damage=.75
 rules.service();assert.equal(damage,.75,'cannot enter through the median')
 d=at+54;damage=.13;rules.service();d=at+85;rules.service()
 clock+=2;rules.service();assert.equal(damage,0)
 rules.reset();x=0;d=at+52;damage=1;rules.service()
 clock+=90;rules.service();assert.ok(!rules.servicing);assert.equal(damage,1)
}
for(choice=0;choice<duelSlots.length;choice++){
 const capacity=fuelLimit(choice)
 for(const at of pitStarts)for(const initial of [0,capacity/4,capacity*.875,capacity])for(const dent of [0,.9,1]){
  rules.reset();assert.equal(rules.pitJob,null);damage=dent;fuel=initial;d=at+43;x=12;rules.service()
  d=at+84;rules.service()
  assert.equal(rules.servicing,!!dent||initial<capacity)
  const job=rules.pitJob
  if(rules.servicing){
   assert.equal(job.at,at);assert.equal(job.start,clock)
   assert.equal(job.done,false)
  }else assert.equal(job,null)
  clock+=1.99;rules.service()
  assert.equal(fuel,initial);assert.equal(damage,dent)
  if(job)assert.equal(job.done,false)
  clock+=.01;rules.service()
  const expected=Math.min(capacity,initial+capacity/2)
  assert.equal(fuel,expected);assert.equal(damage,Math.max(0,dent-.5))
  assert.ok(rules.used.has(at));assert.ok(!rules.servicing)
  if(job)assert.equal(job.done,true)
  fuel=Math.max(0,expected-32)
  clock+=3;rules.service();assert.equal(fuel,expected-32,'no repeat while in the box')
  assert.equal(rules.pitJob,job)
 }
}
console.log('PASS clean passes, collisions, evasion, landing, four pit lanes, 0% integrity and half-tank refill on',duelSlots.length,'cars')
`,ctx)
