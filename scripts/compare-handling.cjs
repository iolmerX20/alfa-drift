// Independent time trials, using the same road and input for every car.
// No collisions, oncoming vehicles, bots or catch-up correction.
const sim=require('./race-sim.cjs')
function trial(root,limits){
 return sim(limits=>{
  const table=[]
  for(let i=0;i<7;i++){
   if(limits)specs[i].limit=limits[i]
   const row={name:specs[i].name}
   for(const condition of ['dry','rain','race','nitro','two']){
    const laps=condition==='two'?2:1
    start(i,duelSlots[i],78124,laps)
    if(condition==='dry'||condition==='rain')weatherAt=()=>originalWeather(condition==='rain'?34:95)
    let at=4,changes=0,step=0
    const dt=1/60
    while(d<FINISH&&clock<180){
     clock+=dt;nitro=max(0,nitro-dt)
     if((condition==='nitro'||laps===2)&&clock>=at&&fuel>=32){boost();at+=13}
     const steer=condition==='race'||laps===2?.24*sin(d/44):0
     dynamics(dt,steer,false,true,false)
     if(sliding)changes++
     step++
    }
    assert.ok(d>=FINISH)
    row[condition]=+(step*dt).toFixed(3)
   }
   table.push(row)
  }
  return table
 },{root,params:limits})
}
if(require.main===module)console.log(JSON.stringify(trial(process.argv[2],process.env.LIMITS?.split(',').map(Number))))
module.exports=trial
