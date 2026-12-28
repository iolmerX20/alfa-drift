const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync('public/'+name+'.js','utf8')
const game=read('game')
const part=(start,end)=>game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)))
assert.doesNotMatch(part('function camera(t)','function note('),/nitro/)
const camera=part('const cameraNames=',"$('cam').onclick")
for(const [query,id] of [['',0],['rear',0],['driver',1],['chase',2],['unknown',0]]){
 const cam={}
 const value=vm.runInNewContext('const max=Math.max;'+camera+';view',{
  URLSearchParams,location:{search:'?camera='+query},$:()=>cam
 })
 assert.equal(value,id)
 assert.equal(cam.textContent,['Сзади','Из салона','Погоня'][id]+' · V')
}
vm.runInNewContext(`
const {min,max,abs,cos,sin,PI:pi}=Math
${read("motion")}
const elements={},$=id=>elements[id]??={blur(){},querySelector:()=>({})}
const document={body:{classList:{toggle(){}}}},art={clearSmoke(){}},bootMenu={},fleet=[],bot=[],hero={}
let mode='play',net=false,paused=false,hasPlayed=false,keys={},garageOpen=false
${camera}
${game.match(/^\$\('cam'\).onclick.*$/m)[0]}
${part('function pause()', "$('stop').onclick")}
${part('onkeydown=e=>{\nif(bootMenu',';onblur=')}
function press(code,repeat=false){onkeydown({code,repeat,preventDefault(){}})}
const boostDuration=1.65
${part('function boost()', "$('boost').onclick")}
let speed=0,clock=1,nitro=0,fuel=128,impactDelay=0
${read('circuit')}
const rules=buildRaceRules(()=>{})
for(const online of [false,true]){
 net=online
 for(const target of [1,2,0]){
  if(target===2)$('cam').onclick()
  else{press('KeyV');press('KeyV',true);press('KeyV');onkeyup({code:'KeyV'})}
  for(const code of ['KeyW','KeyA','KeyS','KeyD','Space']){
   press(code);press(code,true);assert.equal(view,target);onkeyup({code})
  }
  press('KeyW')
  for(const code of ['ShiftLeft','ShiftRight']){
   fuel=64;nitro=0;press(code);press('KeyD');press(code,true)
   assert.equal(view,target);assert.equal(fuel,32);assert.equal(nitro,boostDuration)
   onkeyup({code});onkeyup({code:'KeyD'})
  }
  press('Escape');press('Escape',true);press('KeyV');press('KeyW')
  assert.ok(paused&&!keys.KeyW);press('Escape');assert.ok(!paused)
  assert.equal(mode,'play');assert.equal(view,target)
 }
}
net=false
${part('const clamp=(v,lo,hi)','function resetChassis')}
${part('function dynamics','function crash')}
${part('function handleCars','let ac,vol')}
let d,x,angle,move,damage,knock,roadAccel,roadVX,wallCooldown,impactFlash
const shiftedAt=-10,choice=0,slowedUntil=-1,rivalAt=-50,contacts=[0,0],slope=()=>0,encounter=()=>{},fuelLimit=()=>128
${read('handling')}
const weatherAt=()=>({wet:0,rain:0}),localDist=s=>s,X=()=>0
const drivers=[],approaching=new Map(),FINISH=6400
${read('outlines')}
${read('footprint')}
${read('shoulder')}
${read('contacts')}
const transient=()=>{},setup={limit:72,turn:1,acc:11,drift:1,handling:tune48(choice,0,0)}
function crash(){throw Error('wall at '+d+' x='+x)}
for(const start of pitStarts)for(const v of [22,49,71])for(const side of [0,5,7.8]){
 contact492.reset();chassis48.reset();roadAccel=loadTransfer=0;rules.reset();speed=v;d=start-8;x=side;damage=.15;clock=12
 angle=move=knock=wallCooldown=impactFlash=impactDelay=fuel=nitro=rack=slip=yaw=lateralSpeed=0
 for(let j=0;j<600&&!rules.servicing&&d<start+107;j++){
  const steer=x<12.5?1:0
  contact492.begin();clock+=1/60;dynamics(1/60,steer,false,true,false);handleCars(1/60,steer);rules.service()
 }
 assert.ok(rules.servicing,[start,v,side,d,x].join(','))
}
`,{assert,URLSearchParams,location:{search:''}})
console.log('PASS camera, pause and 36 pit approaches without traffic')
