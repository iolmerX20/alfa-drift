const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync('public/motion.js','utf8')
const test=vm.runInNewContext(`
 const {PI:pi,min,max,abs,cos}=Math
 const clamp=(a,b,c)=>max(b,min(c,a)),hill=()=>0,grade=()=>0
 const shell={position:{y:0},rotation:{}}
 const wheels={wheel_fl:{position:{z:-1.2}},wheel_rl:{position:{z:1.4}}}
 const hero={rig:{shell,wheels,index:4}},rules={servicing:false}
 let paused=false,clock=0,speed=24,flight=0,bodyRoll=.04,bodyPitch=-.03,d=30
 ${source}
 ;fps=>{
  const spring=suspension42()
  const tick=()=>{shell.position.y=0;spring.step(1/fps)}
  for(let i=0;i<fps/2;i++)tick()
  const angle=shell.rotation.x,roll=shell.rotation.z
  flight=.5
  for(let i=0;i<fps/2;i++)tick()
  const free=shell.rotation.x
  flight=0;tick()
  const landing=shell.position.y
  spring.reset();bodyRoll=bodyPitch=0;d=14.8
  for(let i=0;i<fps/2;i++)tick()
  const joint=shell.rotation.x
  bodyRoll=.04;bodyPitch=-.03;d=30
  return {angle,roll,free,landing,joint}
 }`,{})
for(const fps of [30,60,120]){
 const {angle,roll,free,landing,joint}=test(fps)
 assert.ok(Math.abs(angle+.03)<.001&&Math.abs(roll-.04)<.001)
 assert.ok(Math.abs(free)<.001&&landing<0&&landing>=-.021)
 assert.ok(joint<-.001)
}
console.log('PASS suspension response at 30/60/120 Hz, airborne, landing, road joint')
