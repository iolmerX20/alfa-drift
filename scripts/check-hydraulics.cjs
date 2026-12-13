// Compare the actual chassis equations on a straight road with fixed inputs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/game.js','utf8')
const section=(a,b)=>code.slice(code.indexOf(a),code.indexOf(b,code.indexOf(a)))
const run=vm.runInNewContext(`
const {min,max,abs,sin,cos,PI:pi}=Math
${code.match(/^const clamp=.*$/m)[0]}
${section('const specs=[','let setup,')}
${section('let raised=false','function ability(')}
${section('function dynamics(','function crash(')}
const choice=5,setup=specs[choice],mode='play',rules={servicing:false},slope=()=>0
let paused=false,done=0,clock=1,impactDelay=0,slowedUntil=-10,rivalAt=-10
let speed,nitro,knock,roadAccel,roadVX,lateralSpeed,slip,rack,move,angle,yaw,wheelAngle,chase,bodyRoll,bodyPitch,sliding,x,d,travel,damage
;high=>{
 raised=false;shiftedAt=-10;clock=1
 if(high){switchRide();switchRide()}
 speed=nitro=knock=roadAccel=roadVX=lateralSpeed=slip=rack=move=angle=yaw=wheelAngle=chase=bodyRoll=bodyPitch=x=d=travel=damage=0
 const height=t=>hydraulicHeight(raised,t)
 const heights=[height(0),height(.4),height(1)]
 for(let i=0;i<600;i++){clock+=1/60;dynamics(1/60,0,false,true,false)}
 const top=speed
 speed=32
 let entry=0
 for(let i=1;i<=24;i++){
  dynamics(1/60,.65,true,true,false)
  if(sliding&&!entry)entry=i
 }
 return {top,entry,slip,heights}
}`)
const low=run(false),high=run(true)
assert.equal(low.top-high.top,5)
assert.ok(high.entry>0&&high.entry<low.entry&&high.slip>low.slip)
assert.equal(high.heights[0],0)
assert.ok(high.heights[1]>high.heights[2]&&high.heights[2]===.18)
assert.equal(low.heights[2],0)
console.log('PASS hydraulic modes at 60 Hz',{low,high})
