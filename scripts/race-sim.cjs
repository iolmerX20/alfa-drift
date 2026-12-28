// Run the shipped solo physics and ability code without rendering or a DOM.
// Track sections are taken from game.js on every run, including in comparisons
// against an exported copy of an older build.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=function simulation(experiment,{root=path.join(__dirname,'../public'),params,track=false}={}){
 const read=name=>fs.readFileSync(path.join(root,name+'.js'),'utf8')
 const game=read('game')
 const part=(start,end,source=game)=>{
  const a=source.indexOf(start),b=source.indexOf(end,a+1)
  assert(a>=0&&b>a,'Missing section '+start+' ... '+end)
  return source.slice(a,b)
 }
 const optional=name=>fs.existsSync(path.join(root,name+'.js'))?read(name):''
 const main=new Function('assert','Math','params',`
 'use strict'
 const {min,max,cos,sin,abs,PI:pi}=Math,LAP=3200
 const localStorage={getItem(){}},hero={},red={},gold={},fleet=[hero,red,gold]
 const controls={steer:()=>0,auto:false},staging={signal(){}},art={impact(){}},sprung={impact(){},rival(){}}
 const transient=()=>{},impactSound=()=>{},driveWheels=()=>{},put=()=>{},wear=(o,value)=>{o.damage=value}
 const group=()=>({}),city={},night14=false
 let mode='play',net=false,paused=false,done=0,choice,setup,laps,FINISH
 let speed=0,d=0,x=0,angle=0,move=0,points=0,fuel=0,nitro=0,clock=0,combo=0,bot,keys={},flight=0,cooldown=0
 let lastPass=-1,impactDelay=0,roadAccel=0,roadVX=0,radio={},collection=null
 ${game.match(/^const clamp=.*$/m)[0]}
 ${game.match(/^let damage=.+$/m)[0]}
 ${game.match(/^let rack=.+$/m)[0]}
 ${part('const localDist=', 'let city=').replace('const slope=',track?'let slope=':'const slope=')}
 ${part('function weatherAt(', 'function buildWater(',read('weather'))}
 ${part('const specs=[','let setup,')}
 ${optional('handling')}
 ${part('function stock(', 'function measures(',read('tuning'))}
 ${part('let burstAt=', 'function resetBurst(')}
 ${part('function launch()', 'function fly(')}
 ${part('function activate()', "$('attack').onclick")}
 ${part('const boostDuration=', "$('boost').onclick")}
 ${game.match(/^function botSlowed.*$/m)?.[0]||''}
 ${optional('traffic')}
 ${optional('racecraft')}
 ${read('drivers')}
 ${read('circuit')}
 ${optional('outlines')}
 ${optional('footprint')}
 ${optional('shoulder')}
 ${optional('contacts')}
 const rules=buildRaceRules()
 ${part('function dynamics(', 'let ac,vol')}
 ${part('function race(dt)', 'for(let u of smoke)')}
 }
 const originalWeather=weatherAt
 function start(id=3,opponents=duelSlots[id],seed=1,count=2){
  let s=seed
  Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
  choice=id;laps=count;FINISH=LAP*laps;setup=performanceKit(id,stock(id))
  red.choice=opponents[0];gold.choice=opponents[1];hero.choice=choice
  rules.reset();weatherAt=originalWeather
  if(!traffic.length)for(let i=0;i<3;i++)traffic.push({rotation:{},rig:{}})
  resetTraffic()
  bot=[0,0];botHit=[0,0];contacts=[0,0];if(typeof botShift!=='undefined')botShift=[0,0]
  keys={};raised=sliding=net=false
  damage=impactDelay=impactFlash=wallCooldown=knock=angle=move=d=x=speed=flight=cooldown=nitro=clock=points=combo=roadVX=roadAccel=0
  rack=slip=yaw=wheelAngle=lateralSpeed=travel=bodyRoll=bodyPitch=chase=loadTransfer=0
  soloPush.rolled=soloPush.charged=burstAt=rivalAt=evadedAt=missedAt=-50;tagged=0;slowedUntil=-1;shiftedAt=-10
  if(typeof burstRange!=='undefined'){burstRange=0;incomingPower=1}
  if(typeof chassis48!=='undefined')chassis48.reset()
  fuel=fuelLimit(id);resetDrivers()
 }
 return (${experiment})(params)
 `)
 return main(assert,Object.create(Math),params)
}
