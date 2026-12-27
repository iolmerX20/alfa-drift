// Closed-road controls shared with V48. Units: metres, seconds, m/s.
// node scripts/balance-sectors.cjs [public directory]
const sim=require('./race-sim.cjs')
const data=sim(()=>{
 const dt=1/120,route=slope,round=n=>+n.toFixed(4)
 const rows=[],shots=[]
 trafficIndex=()=>-4;advanceTraffic=()=>{}
 function reset(id,wet,s,v){
  start(id,duelSlots[id],247810,1);clock=2;d=s;speed=v;bot=[FINISH,FINISH]
  keys.KeyW=true;weatherAt=()=>originalWeather(wet?34:95)
 }
 for(let id=0;id<7;id++)for(const wet of [false,true]){
  for(const section of ['launch','city','mountain','rejoin']){
   const launch=section==='launch',turn=section==='mountain'
   const s=turn?1440:section==='city'?90:730
   const length=turn?540:section==='city'?420:300
   reset(id,wet,s,launch?0:52)
   slope=launch||section==='rejoin'?()=>0:route
   if(section==='rejoin')crash(.44,-.7,true,'wall',-1.42)
   const entry=speed
   let recover=null,peak=0
   for(let n=0;n<20/dt&&d<s+length;n++){
    // Use the same slalom in each bend. Return to the centre on straights.
    const lateral=launch||section==='rejoin'?0:2.6*sin((d-s)/37)
    const aim=lateral-x-lateralSpeed*.18-rack*.72
    keys.KeyD=aim>.18;keys.KeyA=aim<-.18
    race(dt)
    if(!recover&&speed>=52)recover=round(clock-2)
    peak=max(peak,abs(x))
   }
   assert.ok(d>=s+length&&peak<7.9&&Number.isFinite(speed))
   assert.ok(section==='rejoin'?damage>0&&recover:!damage)
   rows.push({id,wet,section,s,length,entry:round(entry),exit:round(speed),seconds:round(clock-2),recover,wear:round(damage)})
  }
 }
 slope=route
 // One confirmed Priora lock. Keep timing and power from the tested tree.
 // Compare a single jump with staying on the ground, including the landing.
 for(const wet of [false,true])for(const range of [6,52,104.99])for(const response of ['control','hit','jump']){
  reset(4,wet,680,52);fuel=32
  if(response!=='control'){
   rivalAt=clock
   if(typeof pushPower==='function'){
    incomingPower=pushPower(range);slowedUntil=clock+pushDuration(range)
   }else slowedUntil=clock+3.93
  }
  let low=100,back=null,minimum=100
  for(let n=0;n<16/dt&&d<1160;n++){
   if(n===112&&response==='jump')launch()
   race(dt)
   if(n>=156)low=min(low,speed)
   if(n>=320)minimum=min(minimum,speed)
   if(n>=320&&!back&&speed>=setup.limit*.97)back=round(clock-2)
  }
  assert.ok(d>=1160&&Number.isFinite(speed))
  assert.equal(damage,response==='hit'?.04:0)
  if(response==='jump')assert.ok(evadedAt===rivalAt&&fuel===42)
  if(response==='hit'&&typeof pushPower==='function')assert.ok(back&&back<pushRecovery)
  shots.push({range,wet,response,seconds:round(clock-2),low:round(low),after:round(minimum),back,damage,fuel})
 }
 return {rows,shots}
},{root:process.argv[2],track:true})
console.log(JSON.stringify(data))
