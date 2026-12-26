// Compare two public/ trees on matching inputs. The 42.19 drivers are
// deterministic in the fixed grid so repeated trials repeat those decisions.
// BEFORE=/path/to/old/public node scripts/compare-rivals.cjs before after
const sim=require('./race-sim.cjs'),fs=require('node:fs'),path=require('node:path')
const run=({type,runs})=>{
 const result={type,runs,dt:1/60,attacks:{},crossings:[],races:[]},dt=1/60
 // A ready Roadster, same starting pace, free space to land. One visible
 // attacker alongside or leading, with the other car outside the encounter.
 for(const [name,t] of [['clear',95],['rain',34]]){
  let evaded=0,delayed=0,stayed=0,hit=0,jumpAt=[]
  for(let i=1;i<=runs;i++){
   start(3,[4,0],(i*17398313)>>>0)
   weatherAt=()=>originalWeather(t)
   clock=12;speed=47;d=590;x=-.9;bot=[580,260];drivers[0].velocity=48
   activate();assert.equal(tagged,1)
   for(let j=0;j<205;j++){
    const prev=drivers[0].jumps
    clock+=dt;actBots(dt)
    if(drivers[0].jumps>prev)jumpAt.push(+(clock-burstAt).toFixed(3))
   }
   if(missedAt===burstAt)evaded++
   if(botHit[0]===.04)hit++
   if(!drivers[0].jumps)stayed++
   else if(missedAt!==burstAt)delayed++
  }
  result.attacks[name]={evaded,hit,delayed,stayed,jumpAt}
 }
 // Driver holds a constant lane. No lateral help or input is injected.
 for(const level of [0,1])for(const gap of [0,.65,1.25,2.55,3.4])for(let n=2;n<10;n++){
  start(0,[1,6],(146951*n)>>>0)
  weatherAt=()=>originalWeather(level?34:95)
  clock=10;speed=54;d=trafficAt(n)-126;x=trafficLane[n%8]+(trafficLane[n%8]>0?-gap:gap)
  bot=[FINISH,FINISH];let minGap=Infinity,minSpeed=21,out=0
  for(let j=0;j<166;j++){
   clock+=dt;d+=speed*dt
   if(typeof advanceTraffic==='function')advanceTraffic(dt)
   const v=typeof incomingCar==='function'?incomingCar(n):null
   const delta=trafficAt(n)-d
   if(abs(delta)<4.38)minGap=min(minGap,abs((v?.x??trafficLane[n%8])-x))
   if(v){minSpeed=min(minSpeed,v.speed);out=max(out,abs(v.x))}
   encounter(dt)
   if(damage)break
  }
  result.crossings.push({level,n,gap,damage,minGap,minSpeed,out})
 }
 // Use the same roster and steering strategy in both versions. No teleporting,
 // boosted catch-up, player ability or intervention in the duel ahead.
 for(let j=0;j<Math.ceil(runs/10);j++)for(let id=0;id<7;id++){
  const seed=(88319143*(j+1)+397*id)>>>0
  start(id,duelSlots[id],seed,(j%2)+1)
  const summary={id,seed,laps,grid:drivers.map(b=>b.car),attempts:0,passes:0,duels:0,duelPasses:0,opposite:0,touches:0,playerHits:0,slides:[0,0],pri:0,dodge:0,air:0,first:0,retired:false}
  const phases=Array.from({length:3},()=>({leader:0,close:false}))
  let wreck=Infinity,prevCollision=-1
  keys.KeyW=true
  for(let step=0;step<60*240&&d<FINISH;step++){
   const n=max(0,trafficIndex(d)),lane=trafficLane[n%8]
   const target=abs(lane)<2.2?-Math.sign(lane)*1.16:0
   const aim=target-x-lateralSpeed*.18-rack*.72
   keys.KeyD=Number(aim>.18);keys.KeyA=Number(aim<-.18)
   const a=drivers.map(b=>b.attack),dodges=drivers.map(b=>b.dodged),collisions=contacts.slice()
   const hits=typeof botTraffic!=='undefined'?botTraffic.slice():[0,0]
   race(dt)
   if(![d,x,...bot,botX(0),botX(1),speed].every(Number.isFinite))throw Error('Non-finite state')
   if(damage>=1)wreck=min(wreck,clock)
   if(clock-wreck>8){summary.retired=true;break}
   if(prevCollision!==lastCollision){summary.playerHits++;prevCollision=lastCollision}
   for(let i=0;i<2;i++){
    if((contacts[i]>0&&!collisions[i]))summary.playerHits++
    if(typeof botTraffic!=='undefined'&&botTraffic[i]!==hits[i])summary.opposite++
    const b=drivers[i]
    if(a[i]!==b.attack&&b.target>0)summary.pri++
    if(!dodges[i]&&b.dodged)summary.dodge++
    if(abs(b.drift||0)>.105)summary.slides[i]++
   }
   if(clock<2.2)continue
   // A measured approach starts after the following car comes from at least
   // 6 m back, gains on its rival, and gets within 10 m. Finish at +5 m,
   // abandon at -15 m. Ignore an unresolved side-by-side start.
   const pos=[d,...bot],vel=[speed,...drivers.map(b=>b.velocity)]
   for(let k=0;k<3;k++){
    const u=k===2?1:0,v=k===0?1:2,gap=pos[u]-pos[v],p=phases[k]
    if(max(pos[u],pos[v])>=FINISH||min(pos[u],pos[v])<65)continue
    if(!p.leader&&abs(gap)>6)p.leader=Math.sign(gap)
    if(!p.leader)continue
    const lead=gap*p.leader
    if(lead>15)p.close=false
    if(!p.close&&lead>0&&lead<10&&(vel[v]-vel[u])*p.leader>.9){
     p.close=true
     if(u===1||p.leader>0){summary.attempts++;if(u===1)summary.duels++}
    }
    if(lead< -5){
     if(p.close&&(u===1||p.leader>0)){summary.passes++;if(u===1)summary.duelPasses++}
     p.close=false;p.leader*=-1
    }
   }
  }
  summary.air=drivers.reduce((s,b)=>s+b.jumps,0)
  summary.touches=drivers[0].contacts||0
  summary.first=Number(d>=FINISH&&bot.every(v=>v<FINISH))
  summary.d=d;summary.damage=damage;summary.time=clock;summary.npcs=bot.slice()
  result.races.push(summary)
 }
 return result
}
const args=process.argv.slice(2)
const runs=Number(process.env.RUNS||120)
if(!Number.isInteger(runs)||runs<=0)throw Error('RUNS must be a positive integer')
for(const type of args.length?args:['after']){
 if(type!=='before'&&type!=='after')throw Error('Choose before or after')
 if(type==='before'&&!process.env.BEFORE)throw Error('Set BEFORE to the baseline public/ directory')
 const res=sim(run,{root:type==='before'?process.env.BEFORE:process.env.AFTER,params:{type,runs}})
 if(process.env.OUT){
  fs.mkdirSync(process.env.OUT,{recursive:true})
  fs.writeFileSync(path.join(process.env.OUT,type+'.json'),JSON.stringify(res,null,1))
 }
 const {races,attacks,crossings}=res
 console.log(type,races.length,'races')
 for(const [k,v] of Object.entries(attacks)){
  const {jumpAt,...rest}=v
  console.log(k,rest,'range',Math.min(...jumpAt),Math.max(...jumpAt))
 }
 console.table([0,.65,1.25,2.55,3.4].map(gap=>{
  const a=crossings.filter(c=>c.gap===gap)
  return {gap,hits:a.filter(c=>c.damage>0).length,total:a.length,minSpeed:Math.min(...a.map(c=>c.minSpeed))}
 }))
 const totals=rows=>Object.fromEntries(['attempts','passes','duels','duelPasses','opposite','touches','playerHits','pri','dodge','air','first','retired'].map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]))
 console.table({...Object.fromEntries(Array.from({length:7},(_,i)=>[i,totals(races.filter(r=>r.id===i))])),all:totals(races)})
}
