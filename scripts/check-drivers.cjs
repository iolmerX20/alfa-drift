// Run from the repository root with node scripts/check-drivers.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/drivers.js','utf8')
const altitude=fs.readFileSync('public/game.js','utf8').match(/^function altitude\(q\).+$/m)[0]
const context={
 assert,red:{choice:3},gold:{choice:4},bot:[40,75],d:42,x:0,speed:30,clock:3.3,choice:4,
 sliding:false,keys:{},damage:0,botHit:[0,0],wear:()=>{},hero:{},flight:0,slowedUntil:-1,rivalAt:-50,tagged:0,burstAt:-50,FINISH:6400,cooldown:0,
 botX:i=>i?4:-4,cruising:21,trafficLane:[4],inTraffic:()=>true,trafficIndex:()=>-1,trafficAt:()=>-100,slope:()=>0
}
vm.runInNewContext(`
const {abs,min,max,sin,PI:pi}=Math,burstAge=()=>clock-burstAt
${altitude}
${code}
const dt=1/60
resetDrivers()
const charges=[4,4,4,3,3,4,4]
assert.equal(duelSlots.length,charges.length)
for(const [id,n] of charges.entries())assert.equal(Math.floor(fuelLimit(id)/32),n)
actBots(dt)
assert.equal(drivers[0].target,0)
assert.equal(rivalAt,clock)
assert.match(incomingStatus(),/ПРЫГАЙ/)
clock+=1.36;dodge()
assert.ok(slowedUntil>clock)
assert.match(incomingStatus(),/ЗАМЕДЛЕНИЕ/)
flight=.4;dodge()
assert.equal(slowedUntil,-1)
assert.equal(evadedAt,rivalAt)
assert.ok(airGap(.4,0))
assert.ok(!airGap(.5,.4))
flight=0;clock=12;d=180;actBots(dt)
assert.equal(drivers[0].target,2)
assert.equal(drivers[0].fuel,64)
for(let i=0;i<95;i++){clock+=dt;actBots(dt)}
assert.equal(drivers[1].jumps,1)
assert.ok(drivers[0].dodged)
assert.equal(drivers[1].slow,-1)
clock+=1;tagged=2;burstAt=clock
for(let i=0;i<102;i++){clock+=dt;actBots(dt)}
assert.equal(drivers[1].jumps,1) // ability on cooldown
assert.equal(tagged,2)
clock+=4;burstAt=clock
for(let i=0;i<102;i++){clock+=dt;actBots(dt)}
assert.equal(drivers[1].jumps,2)
assert.equal(missedAt,burstAt)
assert.equal(tagged,0)
assert.equal(botAim(0),2)
bot[1]=FINISH;assert.equal(botAim(0),-1)
resetDrivers()
assert.equal(drivers[1].jumps,0)
const roadster=drivers[1]
roadster.velocity=50;clock=100;bot[1]=75;bot[0]=FINISH;d=500
trafficIndex=()=>0;trafficAt=()=>bot[1]+47
trafficLane[0]=6.3;actBots(dt)
assert.equal(roadster.jumps,0)
trafficLane[0]=4;actBots(dt)
assert.equal(roadster.jumps,1)
for(let i=0;i<60*20;i++){clock+=dt;actBots(dt)}
assert.equal(roadster.jumps,1,'no repeat leaps every cooldown')
trafficIndex=()=>-1;clock+=3;d=bot[1]+15;x=4;speed=46;actBots(dt)
assert.equal(roadster.jumps,1,'too slow to clear rival')
speed=30;actBots(dt);assert.equal(roadster.jumps,2)
resetDrivers();d=500
for(let i=0;i<60*180;i++){clock+=dt;actBots(dt)}
assert.equal(drivers[1].jumps,0,'clear road')
const realRandom=Math.random
let calls=0
keys.Space=sliding=true;flight=0;choice=2;damage=0
for(const result of [.49,.5]){
 Math.random=()=>{calls++;return result}
 rivalAt=clock;slowedUntil=clock+3.93;clock+=1.31
 for(let j=0;j<120;j++){dodge();clock+=.016}
 assert.equal(evadedAt===rivalAt,result<.5)
 assert.equal(damage,result<.5?0:.04)
}
assert.equal(calls,2)
Math.random=realRandom
`,context)
console.log('PASS nitro, targeting, Roadster clearance, dodging, cooldown, reset')
