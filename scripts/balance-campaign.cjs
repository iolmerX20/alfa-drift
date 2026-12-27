// OUT=report.json RUNS=24 node scripts/balance-campaign.cjs [public-directory]
// Each block replays the same weather, stock build, grid and seeds.
// A different decision may change traffic reactions and driver observations.
const simulate=require('./race-sim.cjs'),fs=require('node:fs'),assert=require('node:assert/strict')
const runs=Number(process.env.RUNS||12),offset=Number(process.env.OFFSET||0)
const modes=['gas','ability','early11','early13','four11','four13','early11E','early13E','four11E','four13E','exit','pass','finish','single0','single4','singleExit','singlePass','singleFinish','recover']
const selected=process.env.MODES?.split(',')||modes
assert.ok(selected.every(m=>modes.includes(m))&&runs>0&&Number.isInteger(runs)&&Number.isInteger(offset))
const params={runs,offset,modes:selected,grid:process.env.GRID||'fixed',sky:process.env.SKY||'cycle',trace:Number(process.env.TRACE||0)}
assert.ok(['fixed','rotate','swap','mixed'].includes(params.grid)&&['dry','wet','cycle','split'].includes(params.sky))
assert.ok(Number.isInteger(params.trace)&&params.trace>=0)
const rows=simulate(({runs,offset,modes,grid,sky,trace})=>{
 const rows=[],round=n=>Math.round(n*1000)/1000
 for(let id=0;id<7;id++)for(let j=offset;j<offset+runs;j++){
  const seed=(88319143*(j+1)+397*id)>>>0
  let pair=duelSlots[id]
  if(grid==='rotate'){
   start(id,pair,seed^0x49adc7)
   pair=nextOpponents(id)
  }else if(grid==='swap')pair=[...pair].reverse()
  else if(grid==='mixed'){
   const others=specs.map((_,k)=>k).filter(k=>k!==id)
   pair=[others[j%6],others[(j+1+Math.floor(j/6)%5)%6]]
  }else assert.equal(grid,'fixed')
  for(const mode of modes){
   start(id,pair,seed,j%2+1)
   if(sky!=='cycle'){
    const wet=sky==='wet'||sky==='split'&&j%4>1
    weatherAt=()=>originalWeather(wet?34:95)
   }
   const row={id,j,seed,grid:[...pair],laps,sky:sky==='split'?(j%4>1?'wet':'dry'):sky,mode,
    boosts:[],actions:0,hits:0,dodges:0,contacts:0,oncoming:0,botTraffic:0,botBoosts:0,botPits:0,
    changes:0,late:0,retakes:0,passes:0,earlyLead:-1,split:[],firstLap:0}
   const use=mode!=='gas'&&mode!=='ability',ability=mode==='ability'||mode.endsWith('E')||['exit','pass','finish'].includes(mode)
   const single=mode.startsWith('single')
   let next=mode.startsWith('early')||mode==='single0'?.04:4,again=mode.includes('13')?13:11,pushAt=3.9
   const marks=[245,FINISH/2,FINISH-300,FINISH]
   let leader=-1,deficit=false,firstFinish=false,brakeAt=0
   const position=()=>1+Number(bot[0]>d)+Number(bot[1]>d)
   const stuck=[0,0],lastCharge=[-10,-10]
   row.stalls=row.wasted=0
   row.ai=[{},{}]
   const was=[0,0]
   keys.KeyW=true
   if(trace)row.replay=[]
   for(let frame=0;frame<14400&&d<FINISH;frame++){
    const n=max(0,trafficIndex(d)),l=trafficLane[n%8],target=abs(l)<2.2?-Math.sign(l)*1.16:0
    const aim=target-x-lateralSpeed*.18-rack*.72
    keys.KeyD=Number(aim>.18);keys.KeyA=Number(aim<-.18)
    if(mode==='recover'&&d>=930){
     if(!brakeAt){
      brakeAt=clock
      row.error={at:round(clock),place:position(),lost:null,recovered:null}
     }
     keys.KeyS=clock<brakeAt+.42
    }
    if(use&&clock>next&&fuel>=32&&clock>slowedUntil){
     const gap=min(...bot.map(v=>v>=d?v-d:Infinity))
     const delay=(mode==='exit'||mode==='singleExit')&&d<245||
      (mode==='pass'||mode==='singlePass')&&gap>42&&FINISH-d>315&&clock<next+9||
      mode==='singleFinish'&&FINISH-d>220||
      mode==='finish'&&fuel<64&&FINISH-d>220
     if(!delay){
      const before=fuel
      boost()
      if(before>fuel)row.boosts.push(round(clock))
      next=single?(fuel<before?Infinity:clock):clock+again
     }
    }
    if(ability){
     if(id===3&&clock>pushAt&&min(...bot.map(r=>abs(r-d)))<77){
      activate();pushAt=clock+7.3
      if(burstAt===clock)row.actions++
     }
     if(id===4&&slowedUntil>clock&&rivalAt+.93<clock&&!cooldown){launch();if(flight)row.actions++}
    }
    const old=lastCollision,prev=contacts.slice(),trafficPrev=botTraffic.slice()
    const boost0=drivers[0].boostUntil,boost1=drivers[1].boostUntil,ev=evadedAt,miss=missedAt
    race(1/60)
    if(old!==lastCollision)row.oncoming++
    if(ev!==evadedAt||miss!==missedAt)row.dodges++
    for(let i=0;i<2;i++){
     if(!prev[i]&&contacts[i])row.contacts++
     if(trafficPrev[i]!==botTraffic[i])row.botTraffic++
     const b=drivers[i]
     if(b.boostUntil>(i?boost1:boost0)){
      row.botBoosts++;lastCharge[i]=clock
      const why=b.boostReason||'unspecified'
      row.ai[i][why]=(row.ai[i][why]||0)+1
     }
     // An interrupted charge never regains its cost. Count only cancellations
     // in the first half-second, not a boost spent crossing the finish.
     if(clock-lastCharge[i]<.5&&b.boostUntil<=clock&&bot[i]<FINISH){
      row.wasted++;lastCharge[i]=-10
     }
     if(clock>4&&bot[i]<FINISH&&!b.release&&b.velocity<1){
      if(++stuck[i]===180)row.stalls++
     }else stuck[i]=0
     if(!firstFinish&&d>60&&abs(d-bot[i])>5){
      const sign=Math.sign(d-bot[i])
      if(sign!==was[i]&&was[i])row.passes++
      was[i]=sign
     }
    }
    if(trace&&(frame%trace===0||d>=FINISH)){
     row.replay.push([clock,d,...bot,x,botX(0),botX(1),speed,fuel,damage,nitro,burstAge(),tagged,flight,
      ...drivers.flatMap(b=>[b.velocity,b.fuel,max(0,b.boostUntil-clock),b.flight,clock-b.attack,b.target])].map(round))
    }
    if(!row.firstLap&&d>=LAP)row.firstLap=round(clock)
    if(firstFinish)continue
    if(brakeAt){
     const e=row.error
     if(!e.lost&&clock-brakeAt<5&&position()>e.place)e.lost=round(clock)
     if(e.lost&&!e.recovered&&position()<=e.place)e.recovered=round(clock)
    }
    const pos=[d,bot[0],bot[1]],front=max(...pos),who=pos.indexOf(front)
    const lead=front-max(pos[(who+1)%3],pos[(who+2)%3])
    if(front>=60&&(leader<0||front-pos[leader]>5)){
     if(leader>=0){row.changes++;if(front>FINISH-300)row.late++}
     leader=who
    }
    if(max(...bot)-d>10)deficit=true
    if(deficit&&d>max(...bot)+5){row.retakes++;deficit=false}
    if(front>=marks[row.split.length]){
     // Solo positionNow() counts every bot across the line when the player
     // finishes. Greater overshoot in that frame doesn't win a photo finish.
     // Keep the physical separation independent of the scoring convention.
     const simultaneous=d>=FINISH&&max(...bot)>=FINISH
     const winner=simultaneous?(bot[0]>=bot[1]?1:2):who
     const place=simultaneous?1+bot.filter(s=>s>=FINISH).length:position()
     row.split.push({at:marks[row.split.length],leader:winner,gap:round(lead),place,margin:round(d-max(...bot)),time:round(clock)})
     if(row.split.length===1)row.earlyLead=who
     if(front>=FINISH){
      firstFinish=true
      row.finishMeter=pos.map(round);row.resources=[fuel,...drivers.map(b=>b.fuel)].map(round)
     }
    }
   }
   assert.ok(d>=FINISH&&row.split.length===4&&Number.isFinite(speed+x+damage+bot[0]+bot[1]),JSON.stringify({id,j,mode,d,bot,speed,clock}))
   if(single)assert.equal(row.boosts.length,1)
   const end=row.split.at(-1)
   row.finishPlace=1+bot.filter(s=>s>=FINISH).length
   row.win=Number(bot.every(r=>r<FINISH))
   assert.equal(end.leader===0,!!row.win)
   assert.equal(end.place===1,!!row.win)
   assert.equal(row.finishPlace===1,!!row.win)
   row.held=Number(end.leader===row.earlyLead)
   row.gap=end.gap;row.margin=end.margin;row.time=round(clock)
   row.damage=round(damage);row.fuel=round(fuel);row.hits=drivers.reduce((a,b)=>a+b.hits,0)
   row.botPits=drivers.reduce((a,b)=>a+(b.stops||0),0)
   row.botContacts=drivers[0].contacts
   row.untouched=Number(!row.botTraffic&&!row.botContacts&&!row.oncoming&&!row.contacts)
   rows.push(row)
  }
 }
 return rows
},{root:process.argv[2],params})
function summary(set){
 const sum=k=>set.reduce((n,r)=>n+r[k],0),mean=k=>sum(k)/set.length
 const gaps=set.map(r=>r.gap).sort((a,b)=>a-b)
 const q=f=>gaps[Math.floor((set.length-1)*f)]
 const p=mean('win'),n=set.length,z=1.96,den=1+z*z/n,c=(p+z*z/(2*n))/den,r=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/den
 return {n,wins:sum('win'),pct:+(100*p).toFixed(1),lo:+(100*(c-r)).toFixed(1),hi:+(100*(c+r)).toFixed(1),
  held:+(100*mean('held')).toFixed(1),changes:sum('changes'),late:sum('late'),p25:q(.25),median:q(.5),p75:q(.75),
  contacts:sum('contacts'),oncoming:sum('oncoming'),bots:sum('botTraffic'),pair:sum('botContacts'),pits:sum('botPits')}
}
const stats=Object.fromEntries(selected.map(m=>[m,summary(rows.filter(r=>r.mode===m))]))
console.table(stats)
if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify({params,stats,rows}))
