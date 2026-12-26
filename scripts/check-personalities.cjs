require('./race-sim.cjs')(()=>{
 const dt=1/60,profile=[],trials=32
 // Same test road for all seven drivers. No blocking from either rival.
 // Separate probes for bend anticipation at 47 m/s and a clear overtake.
 for(let id=0;id<7;id++){
  const obs={car:specs[id].name,starts:0,early:0,charges:0,sliding:0,hops:0,passing:0,feint:0,brake:0,reserve:0}
  for(let k=1;k<=trials;k++){
   start((id+3)%7,[id,(id+1)%7],(k*17398313)>>>0,1)
   bot[1]=FINISH;weatherAt=()=>originalWeather(95)
   const b=drivers[0]
   let launched=false
   for(let tick=0;tick<60*100&&bot[0]<FINISH;tick++){
    const f=b.fuel,h=b.raised
    race(dt)
    if(!launched&&b.velocity>0){obs.starts+=clock;launched=true}
    if(b.fuel<f){obs.charges++;if(clock<1.5)obs.early++}
    if(abs(b.drift)>.105)obs.sliding+=dt
    if(b.raised&&!h)obs.hops++
    if(tick===600)obs.reserve+=b.fuel/32
   }
   assert.ok(bot[0]>=FINISH)
   start((id+3)%7,[id,(id+1)%7],(k*17398313)>>>0)
   clock=10;weatherAt=()=>originalWeather(95)
   const other=drivers[0]
   other.velocity=47;other.x=other.goal=0;bot[1]=FINISH
   for(let distance=65;distance<356;distance++){
    const road=roadLine(other,distance)
    if(road.strength>.31){obs.brake+=distance;break}
   }
   const seen={id:-1,gap:18,lane:0,closing:3,vx:0}
   if(id===2||id===6){
    const edge={...seen,lane:4.53}
    other.awareness=[edge]
    const line=chooseSide(other,edge,{inner:0},other.risk)
    assert.equal(line.some(o=>o.side===1),id===6,'narrow opening on the right')
   }
   other.awareness=[seen]
   for(let n=0;n<trials;n++){
    other.pass=null;other.action='line';clock+=10
    passingLine(other,{near:0,far:0,inner:0,line:0},other.risk,seen,null)
    if(other.pass)obs.passing++
    if(other.action==='feint')obs.feint++
   }
  }
  for(const k of ['starts','charges','sliding','hops','brake','reserve'])obs[k]=+(obs[k]/trials).toFixed(2)
  profile.push(obs)
 }
 const [gt,italia,concept,priora,roadster,lowrider,antons]=profile
 assert.ok(italia.early>concept.early&&roadster.early<italia.early)
 assert.ok(concept.brake<gt.brake&&gt.brake<priora.brake&&priora.brake<=antons.brake)
 assert.ok(lowrider.hops>1&&profile.every(p=>p===lowrider||!p.hops))
 assert.ok(lowrider.sliding>priora.sliding&&priora.sliding>concept.sliding)
 assert.ok(roadster.reserve>=1.9&&roadster.feint>gt.feint&&gt.feint>concept.feint)
 assert.ok(profile.every(p=>p.passing===trials*trials&&p.feint>0&&p.feint<p.passing))
 console.log('PASS seven profiles, starts, bends, narrow openings, feints, drift, hydraulics and reserves')
 console.table(profile)
})
