// Exercise the production wheel solver with the same transforms as the game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync('public/'+name+'.js','utf8')
const ctx=vm.createContext({})
vm.runInContext(read('engine'),ctx)
assert.equal(typeof ctx.THREE.Group,'function')
const game=read('game')
const part=(first,last)=>game.slice(game.indexOf(first),game.indexOf(last,game.indexOf(first)+1))
const test=vm.runInContext(`
 const T=THREE,{PI:pi,min,max,abs,cos,sin}=Math,LAP=3200
 ${part('const localDist=v=>','let city=group(S)')}
 ${part('const clamp=(v,lo,hi)','let rack=0')}
 ${part('function altitude(q)','function dashboard(')}
 ${part('function put(o,s,l,a)','function race(dt)')}
 const rules={servicing:false},paused=false,net=false,mode='play'
 let yaw=0,lateralSpeed=0,roadAccel=0,roadVX=0,d=12,speed=0,clock=1,flight=0,nitro=0,slip=0,sliding=false
 let hero,fleet
 ${read('motion')}
 ;(id,fps)=>{
  const dt=1/fps
  const build=()=>{
   const car=new T.Group(),shell=new T.Group(),wheels={}
   car.add(shell)
   for(const name of ['fl','fr','rl','rr']){
    const w=new T.Group()
    w.position.set(name[1]==='l'?-.8:.8,.335,name[0]==='f'?-1.26:1.42)
    fitWheel12(w)
    w.userData.hub=new T.Group()
    car.add(w);wheels['wheel_'+name]=w
   }
   car.rig={index:id,shell,wheels};car.cache={[id]:{rig:car.rig}}
   return car
  }
  hero=build()
  const rival=build()
  fleet=[hero,rival];d=12;speed=32;roadVX=clock=0;flight=0;clock=1
  const sprung=suspension42()
  const tick=(accel,corner,air=0,lift=0)=>{
   roadAccel=accel;roadVX+=corner*dt;flight=air;clock+=dt
   put(hero,d,0,0);fly(hero,air);hero.rig.shell.position.y=lift
   sprung.step(dt)
   return hero.rig.ride12
  }
  const wheels=Object.values(hero.rig.wheels),loads=()=>wheels.map(w=>w.userData.load12.value)
  let r
  for(let i=0;i<fps;i++)r=tick(20,0)
  const acc=r.bodyX,gas=loads()
  const error=Math.max(...wheels.map(w=>abs(w.position.y+w.userData.patch12.value.w-w.userData.restRadius)))
  for(let i=0;i<fps;i++)r=tick(-20,17)
  const brake=r.bodyX,roll=r.bodyZ,combined=loads()
  const lag=tick(0,-17).bodyZ
  for(let i=1;i<fps;i++)r=tick(0,-17)
  const opp=r.bodyZ
  for(let i=0;i<fps*2;i++)r=tick(0,0)
  const rest=Math.max(...[r.bodyX,r.bodyY,r.bodyZ].map(abs))
  const through=mid=>{
   sprung.reset()
   for(let i=0;i<=fps/3;i++){d=mid-4+i*24*dt;r=tick(0,0)}
   return [r.seams,r.bodyY]
  }
  const joint=through(736),plain=through(752),town=through(224)
  d=22;const extraLift=id===5?.18:0
  sprung.reset()
  for(let i=0;i<fps;i++)r=tick(0,0,0,extraLift)
  const height=hero.rig.shell.position.y
  let flightData=null
  if(id===4){
   for(let i=0;i<fps;i++)r=tick(0,0,.5)
   const suspended=loads(),gap=wheels[0].position.y-.335
   tick(0,0,.986);r=tick(0,0)
   const actual=r.bodyY,loaded=loads()
   for(let i=0;i<fps;i++)r=tick(0,0)
   flightData={suspended,gap,actual,loaded,landing:r.landings,settled:r.bodyY}
  }
  // Recover a stale peer over a road joint. A discontinuity is not a landing.
  for(const [z,air,park] of [[733,0,false],[734,.8,true],[736,.99,true],[750,0,true],[752,0,false]]){
   put(rival,z,0,0);fly(rival,air)
   sprung.rival(rival,dt,32,0,air,0,park,false,0)
  }
  const peer=rival.rig.ride12
  sprung.reset()
  const clean=fleet.every(o=>!o.rig.ride12&&Object.values(o.rig.wheels).every(w=>
   w.position.y===w.userData.restRadius&&w.userData.patch12.value.w===0&&w.userData.load12.value===1))
  return {acc,gas,error,brake,roll,combined,lag,opp,rest,joint,plain,town,height,flightData,
   recovery:peer.landings+peer.strikes+peer.seams+peer.scrapes,clean}
 }`,ctx)
const first=[]
for(const fps of [30,60,120])for(let id=0;id<7;id++){
 const v=test(id,fps)
 const ok=(x,msg)=>assert.ok(x,msg+' id='+id+' Hz='+fps+' '+JSON.stringify(v))
 ok(v.acc>.018&&v.brake<-.018&&v.gas[0]<1&&v.gas[2]>1,'squat, dive')
 ok(v.combined[0]>v.combined[1]&&v.combined[0]>v.combined[2]&&v.combined[3]>0,'outside front')
 ok(v.roll>.022&&v.lag>0&&v.opp<-.022,'delayed roll reversal')
 ok(v.rest<.00015&&v.error<1e-8,'settle and loaded radius')
 ok(v.joint[0]===4&&v.joint[1]!==0&&v.plain[0]===0&&v.town[0]===0,'swept seams')
 ok(v.height===(id===5?.18:0),'hydraulics')
 if(v.flightData){
  const f=v.flightData
  ok(f.suspended.every(v=>v===0)&&f.gap<-.04&&f.loaded.every(v=>v>1.3),'air and touchdown')
  ok(f.actual<-.003&&f.actual>=-.04&&f.landing===1&&Math.abs(f.settled)<.0002,'landing')
 }
 ok(v.clean&&!v.recovery,'reset, network correction')
 if(fps===30)first.push(v.acc)
 else ok(Math.abs(v.acc-first[id])<1e-7,'response at equal time')
}
assert.equal(new Set(first).size,7)
console.log('PASS 7 suspension profiles x 30/60/120 Hz, rolling contact, braking, roll reversal, 32 m seams, landing, hydraulics, peer recovery')
