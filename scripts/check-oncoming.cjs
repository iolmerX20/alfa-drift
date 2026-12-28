// Real traffic controllers and v49.2 swept contacts, for both the cab
// and plain sedan appearances. No renderer or simplified shapes here.
require('./race-sim.cjs')(()=>{
 const cases=[]
 for(const n of [0,1,2,3,4,5])for(const rain of [0,1])for(const fps of [30,60,120]){
  const model=trafficModel48[n%3],lane=trafficLane[n%8]
  const dt=1/fps
  assert.equal(model,[3,1,4][n%3])
  for(const kind of ['clear','yield','hit']){
   start(3,[1,6],14)
   bot=[FINISH,FINISH]
   clock=(100+n*trafficRange)/cruising
   speed=kind==='yield'?27:40;d=trafficAt(n)-(kind==='hit'?6:108)
   x=lane-(kind==='clear'?Math.sign(lane)*3.31:0)
   weatherAt=()=>({wet:rain,rain})
   let away=0,braked=false,impulses=0
   observeTraffic(d)
   for(let i=0;i<Math.ceil(fps*2.52);i++){
    contact492.begin();clock+=dt;d+=speed*dt
    advanceTraffic(dt)
    const v=incomingCar(n)
    if(!v)break
    away=max(away,abs(v.x-lane));braked||=v.brake>clock
    contact492.solve(dt,0);encounter(dt)
    for(const q of contact492.events)if(q.first===0&&q.second===3+n&&q.power>0)impulses++
    if(d-trafficAt(n)>15||v.crashAt>=0)break
   }
   const key=JSON.stringify({n,model,rain,fps,kind,damage,away,braked,impulses,lastCollision})
   if(kind==='hit'){
    assert(damage>0&&lastCollision===n&&impulses===1,key)
    const before=damage
    contact492.begin();contact492.solve(0,0);encounter(0)
    assert.equal(damage,before,key)
   }else{
    assert.equal(damage,0,key);assert.equal(lastCollision,-1,key)
    if(kind==='yield')assert(away>2.12&&braked,key)
    else assert(away===0&&!braked,key)
   }
   cases.push(key)
  }
 }
 console.log('PASS',cases.length,'oncoming cases, 3 shells, 2 appearances, 3 tick rates, dry and rain, evade/pass/strike')
})
