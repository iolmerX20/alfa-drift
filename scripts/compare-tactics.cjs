// Same grids and driver seeds, different player use of ordinary controls.
// No knowledge of a bot's future actions or any internal hit roll is used.
const sim=require('./race-sim.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const count=Number(process.env.RUNS||120)
assert.ok(Number.isInteger(count)&&count>0)
const result=sim(({runs,rotate})=>{
 const table=[]
 for(let id=0;id<7;id++){
  const row={id,name:specs[id].name,grid:rotate?[]:duelSlots[id],wins:[0,0,0],touches:[0,0,0],passby:[0,0,0],damage:[0,0,0],timeouts:0}
  for(let j=0;j<runs;j++){
   const seed=(88319143*(j+1)+397*id)>>>0
   // Take the pair only once. Replay all three strategies against that
   // exact field even if a driver used a different number of random draws.
   if(rotate)start(id,duelSlots[id],seed^0x49adc7)
   const pair=rotate?nextOpponents(id):duelSlots[id]
   if(rotate)row.grid.push([...pair])
   for(let mode=0;mode<3;mode++){
    start(id,pair,seed,j%2+1)
    let nextBoost=mode===1?4:.04,nextPush=3.9
    keys.KeyW=true
    for(let t=0;t<60*240&&d<FINISH;t++){
     const n=max(0,trafficIndex(d)),l=trafficLane[n%8],target=abs(l)<2.2?-Math.sign(l)*1.16:0
     const aim=target-x-lateralSpeed*.18-rack*.72
     keys.KeyD=Number(aim>.18);keys.KeyA=Number(aim<-.18)
     if(mode){
      if(clock>nextBoost&&fuel>=32&&clock>slowedUntil){boost();nextBoost=clock+(mode===1?11:13)}
      if(id===3&&clock>nextPush&&min(...bot.map(r=>abs(r-d)))<77){activate();nextPush=clock+7.3}
      if(id===4&&slowedUntil>clock&&rivalAt+.93<clock&&!cooldown)launch()
     }
     const prev=contacts.slice(),old=lastCollision
     race(1/60)
     if(old!==lastCollision)row.passby[mode]++
     for(let i=0;i<2;i++)if(!prev[i]&&contacts[i])row.touches[mode]++
    }
    row.damage[mode]+=damage
    if(d>=FINISH&&bot.every(r=>r<FINISH))row.wins[mode]++
    if(d<FINISH)row.timeouts++
   }
  }
  row.damage=row.damage.map(v=>+(v/runs).toFixed(3))
  table.push(row)
 }
 return {runs,table}
},{params:{runs:count,rotate:process.env.ROTATE==='1'}})
console.log('Starts per car and strategy:',count)
console.table(result.table.map(r=>({car:r.name,gas:r.wins[0],fourSeconds:r.wins[1],early:r.wins[2],timeouts:r.timeouts})))
assert.ok(result.table.every(row=>!row.timeouts))
if(process.env.OUT){
 fs.mkdirSync(process.env.OUT,{recursive:true})
 fs.writeFileSync(path.join(process.env.OUT,process.env.ROTATE==='1'?'rotation.json':'strategy.json'),JSON.stringify(result,null,1))
}
