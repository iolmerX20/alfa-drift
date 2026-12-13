const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/game.js','utf8')
const drive=vm.runInNewContext(code.slice(code.indexOf('function driveWheels('),code.indexOf('function dynamics('))+'\ndriveWheels',{
 hero:{},clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),pi:Math.PI
})
for(const [index,y] of [.358,.358,.384,.306,.355,.333,.3476].entries()){
 const wheels={}
 for(const side of ['fl','fr','rl','rr']){
  wheels['wheel_'+side]={position:{x:side.endsWith('l')?-.82:.82,y},rotation:{x:0,y:0},userData:{hub:{rotation:{x:0}}}}
 }
 const o={spinAt:0,rig:{wheels,index,shell:{rotation:{},position:{},userData:{steering:{rotation:{}}}}}}
 const roll=key=>wheels['wheel_'+key].userData.hub.rotation.x
 drive(o,y,0)
 for(const name of ['fl','fr','rl','rr'])assert.equal(roll(name),-1)
 drive(o,y,.35)
 assert.equal(roll('fl'),-1)
 assert.ok(wheels.wheel_fr.rotation.y<wheels.wheel_fl.rotation.y)
 assert.equal(wheels.wheel_rr.rotation.y,0)
 if(index===5){assert.equal(o.rig.shell.userData.steering.rotation.z,.35*3.16);drive(o,y,.35,.18);assert.equal(o.rig.shell.position.y,.18);assert.equal(wheels.wheel_fl.position.y,y)}
 drive(o,y*2,.35)
 assert.ok(roll('fl')<roll('fr'))
 assert.ok(roll('rl')<roll('rr'))
 for(const w of Object.values(wheels))assert.equal(w.rotation.x,0)
}
console.log('PASS independent steering and rolling, zero speed, inner and outer paths on all 7 cars')
