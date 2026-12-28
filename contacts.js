// Resolve after the controllers have advanced the same step. Online,
// the local car owns its physics. Only the displayed pose of a remote
// car can be separated here, never a received packet or its race result.
const contact492=(()=>{
 const H=footprint492,road=shoulder492,events=[],old=new Map(),latches=new Map()
 const sign=(v,f=1)=>Math.sign(v)||f
 function reset(){old.clear();latches.clear();events.length=0}
 function record(type,a,b,c,power){
  events.push({type,first:a.key,second:b?.key??null,t:c.t,at:clock,x:c.px,d:c.py,
   nx:c.nx,nd:c.ny,local:c.first,other:b?c.second:undefined,power})
 }
 function first(key,delay,active=true){
  const expires=latches.get(key)??-Infinity
  const fresh=clock>=expires
  if(active)latches.set(key,fresh?clock+delay:max(expires,clock+.24))
  return fresh
 }
 function roadCar(key,id,s,l,angle,flight,v,vx,o,incoming){
  const turn=incoming?-vx*.038:!key?wheelAngle:net?rivals[key-1].pose.steer:
   drivers[key-1].steer+2.65*(slope(s+2)-slope(s-2))/4
  return {key,id,s,l,angle,flight,v,vx,o,incoming,mass:handling48[id].mass,turn}
 }
 function racers(){
  const cars=[roadCar(0,choice,d,x,angle+chassis48.pivot,flight,speed,roadVX,hero)]
  if(net){
   for(const [i,r] of rivals.entries()){
    const q=r.pose
    if(!r.latest||r.out||r.finish||q.stale||q.recovering||q.service||!Number.isFinite(q.time))continue
    const a=roadCar(i+1,r.car,q.d,q.x,q.a+q.pivot,q.flight,q.speed,q.vx,r.object)
    a.peer=r
    cars.push(a)
   }
   return cars
  }
  for(let i=0;i<2;i++){
   const r=drivers[i]
   if(!r||bot[i]>=FINISH||r.release)continue
   cars.push(roadCar(i+1,r.car,bot[i],r.x,r.yaw,r.flight,r.velocity,r.vx,fleet[i+1]))
  }
  return cars
 }
 function incoming(n,v){
  const s=trafficAt(n),w=v.wreck
  return roadCar(3+n,trafficModel48[n%3],s,v.x,w?.a??(pi-Math.atan2(v.vx,v.speed)),0,
   w?.v??-v.speed,v.vx,traffic[n%3]?.num===n?traffic[n%3]:undefined,v)
 }
 function begin(){
  events.length=0;old.clear()
  if(net)observeTraffic(d)
  for(const a of racers())old.set(a.key,a)
  for(const [n,v] of approaching)old.set(3+n,incoming(n,v))
 }
 function shape(a){return a.body??=H.pose(a.id,X(a.s)+a.l,a.s,slope(a.s)+a.angle,a.flight,a.turn)}
 function prior(a){return shape(old.get(a.key)??a)}
 function moveBody(a,dx,ds){
  if(!dx&&!ds)return
  const p=shape(a)
  H.shift(p,dx,ds)
  a.s=p.y;a.l=p.x-X(a.s);a.moved=true
 }
 function apply(a){
  if(!a.moved)return
  if(a.incoming){
   const v=a.incoming
   v.x=a.l
   if(v.wreck)v.wreck.s=a.s
  }else if(a.peer){
   a.peer.pose.d=clamp(a.s,-12,FINISH)
   a.peer.pose.x=a.l
  }else if(!a.key){x=a.l;d=a.s}
  else{drivers[a.key-1].x=a.l;bot[a.key-1]=a.s}
 }
 // Preserve the measured world pose during position correction, including
 // the road tangent evaluated at the new station.
 function reorient(a){
  if(!a.moved)return
  const p=shape(a),heading=slope(a.s)+a.angle
  if(abs(p.angle-heading)>1e-8)a.body=H.pose(a.id,p.x,a.s,heading,a.flight,a.turn)
 }
 function face(a,pt){
  const body=outlines492[a.id]
  return abs(pt.z)>(pt.z<0?body.front:body.rear)*.82&&abs(pt.x)<body.width*.91
 }
 function mark(a,b,c,flip=false){
  const p={...(flip?c.second:c.first),atX:c.px,atD:c.py},nose=face(a,p)
  const right=sign(p.x,flip?sign(c.nx):-sign(c.nx))
  return {p,side:!nose,offset:p.x,end:sign(p.z,-1),push:-right,car:b?.o}
 }
 function reach(a,nx,ny){
  // Optional correction budget when a neighbour is pinned to a rail.
  const dx=nx-ny*Math.tan(slope(a.s))
  if(!dx)return Infinity
  let limit=Infinity
  if(sign(dx)*a.l>5.6)limit=max(0,road.outer(shape(a),sign(dx)).gap-H.skin)/abs(dx)
  if(ny<0)limit=min(limit,(a.s+12)/-ny)
  return max(0,limit)
 }
 function split(a,b,c){
  const {nx,ny}=c,A=shape(a),B=shape(b)
  const length=H.skin-H.clearance(A,B,nx,ny,c)
  if(length<=0)return false
  let left=length*b.mass/(a.mass+b.mass)
  const u=reach(a,nx,ny),v=reach(b,-nx,-ny)
  left=min(u,max(left,length-v))
  const right=min(v,length-left)
  moveBody(a,nx*left,ny*left);moveBody(b,-nx*right,-ny*right)
  return true
 }
 function carHit(a,b,c){
  if(a.peer)return
  const p=mark(a,b,c),q=mark(b,a,c,true)
  const closing=abs(a.v-b.v),heading=abs(Math.atan2(sin(a.angle-b.angle),cos(a.angle-b.angle)))
  const lateral=p.side&&q.side,slide=lateral&&closing<8
  const power=min(1,.2+closing/58+heading*.33+(a.key?abs(a.vx-b.vx)/120:abs(move)*.45))
  const kick=(side,vehicle)=>side*(vehicle.side?1:.28)
  // Braking follows the rear bumper, even while the impact latch is held.
  if(!lateral&&abs(c.ny)>.58){
   const tail=c.ny<0?a:b,lead=tail===a?b:a
   if(tail.v>lead.v){
    if(!tail.key)speed=min(speed,max(0,lead.v+.6))
    else if(!tail.peer)drivers[tail.key-1].velocity=min(drivers[tail.key-1].velocity,max(0,lead.v))
   }
  }
  if(a.key===0){
   const i=b.key-1
   if(contacts[i]>0){contacts[i]=max(contacts[i],.26);return}
   const graze=slide&&speed>=12&&b.v>0&&power<=.34&&abs(roadVX)<3&&!flight
   crash(power,kick(p.push,p),slide,p.side?'slide':'nose',p.p.z,b.o,p.offset,p.p)
   contacts[i]=.82
   if(b.peer){
    // Local contact on the receiver takes precedence. Include the impact
    // point in its own frame for hits delivered ahead of the visible pose.
    b.peer.hit={id:++impactId,target:b.peer.id,power,kick:kick(q.push,q),graze,at:clock,
     touch492:[q.p.x,q.p.z]}
   }else{
    driverImpact(i,power,kick(q.push,q)*3.1,a.id,q.p.z,{...q,graze:slide})
    if(graze)refillDriver(drivers[i],2)
   }
   if(graze)rules.graze(-p.push)
  }else{
   if(!first('pair',.82))return
   drivers[0].contacts++;drivers[1].contacts++
   driverImpact(a.key-1,power,kick(p.push,p)*1.8,b.id,p.p.z,{...p,graze:slide})
   driverImpact(b.key-1,power,kick(q.push,q)*1.8,a.id,q.p.z,{...q,graze:slide})
  }
  record('car',a,b,c,power)
 }
 function rollWreck(v,dt){
  const w=v.wreck
  w.s+=w.v*dt;w.v*=Math.exp(-1.28*dt)
  v.x+=v.vx*dt;v.vx*=Math.exp(-1.67*dt)
  w.a+=w.spin*dt;w.spin*=Math.exp(-1.55*dt)
  v.speed=abs(w.v)
 }
 function trafficHit(a,b,c,dt){
  const v=b.incoming,n=b.key-3
  if(v.wreck)return // Keep solving the solid shell without billing a second hit.
  const p=mark(a,b,c),q=mark(b,a,c,true)
  const atA=H.between(prior(a),shape(a),c.t),atB=H.between(prior(b),shape(b),c.t)
  const dx=atB.x-atA.x-Math.tan(slope(atA.y))*(atB.y-atA.y)
  const side=sign(dx,sign(-c.nx)),extent=outlines492[b.id].width+outlines492[a.id].width+.49*abs(sin(a.angle))
  const {strength,central,closing,overlap}=oncomingCostB1(extent,dx,a.v,n)
  const scrape=overlap<.2,graze=overlap<.08&&abs(a.angle)<.14&&abs(a.vx)<3&&a.v>=12&&!a.flight
  let after
  if(!a.key){
   lastCollision=n
   crash(strength,-side*(.55+.45*central),scrape,p.side?'slide':'nose',p.p.z,b.o,p.offset,p.p)
   if(graze)rules.graze(side)
   speed*=1-.88*central
   impactDelay=central*(.32+.54*closing)
   wallCooldown=max(wallCooldown,.36);after=speed
  }else{
   const i=a.key-1,r=drivers[i]
   if(graze)refillDriver(r,2)
   botTraffic[i]=n
   driverImpact(i,strength,-side*(1.8+strength*2.6),b.id,p.p.z,{...p,graze:scrape})
   r.velocity*=1-.88*central;r.coastUntil=clock+central*(.32+.54*closing);after=r.velocity
  }
  // The old rendering added a spin to a car that was still driving towards
  // the player. Replace its trajectory at impact, including this step's tail.
  const remain=dt*(1-c.t)
  const post=atA.y+after*remain
  const lane=atA.x-X(atA.y)+remain*(a.key?drivers[a.key-1].vx:lateralSpeed+knock)
  moveBody(a,X(post)+lane-a.body.x,post-a.s)
  strikeTraffic(n,side)
  v.x=atB.x-X(atB.y)
  const momentum=(a.mass*a.v+b.mass*b.v)/(a.mass+b.mass)
  const rebound=clamp(max(after+2.6,momentum),4,22)
  const push=clamp(2.6+7.4*strength+abs(a.vx)*.28,3.8,11)
  v.vx=side*push
  v.wreck={s:atB.y,a:atB.angle-slope(atB.y),v:b.v+(rebound-b.v)*central,
   spin:side*(.48+strength*1.13+abs(p.offset)*.65)}
  rollWreck(v,remain)
  Object.assign(b,incoming(n,v),{body:null,moved:true})
  v.contact49={strength,p:q.p,side:q.side,kick:q.push,scrape,offset:q.offset,target:a.key}
  record('traffic',a,b,c,strength)
 }
 function pair(a,b,dt,swept){
  if(a.incoming||a.key===0&&rules.servicing||b.incoming&&(a.s<=90||a.peer))return false
  const lastA=old.get(a.key)??a,lastB=old.get(b.key)??b
  if(min(a.s-b.s,lastA.s-lastB.s)>5.5||max(a.s-b.s,lastA.s-lastB.s)<-5.5)return false
  const A=shape(a),B=shape(b)
  const c=swept?H.sweep(prior(a),A,prior(b),B):H.overlap(A,B)
  if(!c)return false
  if(b.incoming)trafficHit(a,b,c,dt)
  else carHit(a,b,c)
  return split(a,b,c)
 }
 function wallHit(a,c,side,nose,median,dt,steer){
  if(a.incoming){
   a.incoming.vx=side>0?min(0,a.incoming.vx):max(0,a.incoming.vx)
   if(a.incoming.wreck)a.incoming.wreck.spin*=.86
   return
  }
  if(a.peer)return
  const p={...c.first,atX:c.px,atD:c.py},r=a.key?drivers[a.key-1]:null
  if(!median&&!a.flight&&p.axle===undefined){
   const axes=outlines492[a.id].axles
   const axle=axes.findIndex(([u,radius,z,reach,exposed])=>exposed&&abs(p.z-z)<radius&&abs(abs(p.x)-reach)<.009)
   if(axle>=0)p.axle=axle
  }
  // A front axle steered into the wall loads it even when the centre
  // has the same approach velocity. Count that pressure at onset only.
  const tyreLoad=median||a.flight?0:.5*max(0,side*sin(r?r.steer:wheelAngle))
  const power=nose?clamp(abs(a.v)/42,.14,.94):min(.86,abs(a.v)*(.16+abs(r?r.yaw:move)+tyreLoad)/32)
  const key='rail'+a.key+':'+(median?'divider':side)
  const fresh=first(key,.85,abs(a.v)>.7)&&abs(a.v)>.7
  if(fresh&&(!r?!wallCooldown:true)){
   record(nose?'end':median?'divider':p.axle!==undefined?'tyre':'rail',a,null,c,power)
   if(!r){
    crash(power,-side*(nose?.46:.72),!nose,nose?'nose':'wall',p.z,null,p.x,p)
    wallCooldown=.85
    if(nose)impactDelay=max(.18,.36*power)
   }else{
    driverImpact(a.key-1,power,-side*1.78,undefined,p.z,{side:!nose,graze:!nose,end:sign(p.z),p,offset:p.x})
   }
  }
  if(r){
   if(r.vx*side>0)r.vx=0
   if(nose){r.velocity=0;r.vx=-side*3;r.goal=a.l-side*2;r.stopAt=null}
  }else{
   if(!fresh&&!nose&&!flight&&dt>0&&abs(speed)>9)sprung.rub?.(p,side)
   if(nose){
    speed=0;lateralSpeed=0
    knock=-side*max(4.5,abs(knock))
   }else{
    if(lateralSpeed*side>0)lateralSpeed=-side*min(.95,abs(lateralSpeed)*.14)
    if(knock*side>0)knock=0
    if(fresh){slip*=.38;knock=-side*min(2.15,max(.48,abs(knock)))}
    if(!flight&&steer*side>0&&dt>0)speed*=Math.exp(-dt*.39*abs(steer))
   }
   move=Math.asin(clamp(lateralSpeed/max(abs(speed),.01),-.65,.65))
   roadVX=lateralSpeed+knock
  }
 }
 function boundary(a,dt,steer,swept){
  if(abs(a.l)<5.55)return false
  const side=sign(a.l),A=shape(a)
  let changed=false
  const outer=road.outer(A,side)
  const crossing=swept&&outer.gap<.68?road.sweep(prior(a),A,side):null
  if(outer.gap<0||crossing){
   if(outer.gap<0){
    const amount=outer.gap-H.skin
    moveBody(a,side*amount,0)
    outer.px+=side*amount;changed=true
   }
   outer.t=1
   if(crossing||A.low<=1.08)
    wallHit(a,crossing??outer,side,false,false,dt,steer)
  }
  const at=pitAt(a.s)
  if(a.l<5.55||at===undefined||a.s-at<60||a.s-at>116)return changed
  for(let i=max(16,Math.floor((a.s-at-4)/4));i<=min(27,Math.floor((a.s-at+4)/4));i++){
   const block=road.median(at,i)
   if(A.low>block.high&&prior(a).low>block.high)continue
   const c=swept?H.sweep(prior(a),A,block,block):H.overlap(A,block)
   if(!c)continue
   const length=H.skin-H.clearance(A,block,c.nx,c.ny,c)
   if(length<=0)continue
   // Only the two exposed end faces can act as stops. Never let a seam
   // between the four-metre concrete sections catch a sliding car.
   const yaw=slope(c.py),along=c.nx*sin(yaw)+c.ny*cos(yaw)
   const end=i===16&&along<-.55&&c.py<=at+63.905||
             i===27&&along>.55&&c.py>=at+111.995
   if(!end&&abs(c.ny)>.69&&!(i===16&&c.ny<0||i===27&&c.ny>0))continue
   const side=end?sign(9.43-a.l):-sign(c.nx)
   if(!end&&abs(c.nx)>.12)moveBody(a,length/c.nx,0)
   else if(swept&&c.t>0&&abs(a.v)>2){
    // Roll both horizontal coordinates back to the same contact time.
    // Rewinding Z alone moves the car across a curved pit entry.
    const impact=H.between(prior(a),A,c.t)
    moveBody(a,impact.x-A.x+c.nx*H.skin,impact.y-A.y+c.ny*H.skin)
   }else moveBody(a,c.nx*length,c.ny*length)
   wallHit(a,c,side,end,true,dt,steer);changed=true
  }
  return changed
 }
 function solve(dt,steer){
  const list=racers(),count=list.length
  for(const [n,v] of approaching){
   const s=trafficAt(n)
   if(inTraffic(s)&&(v.wreck||list.some(a=>abs(a.s-s)<9)))list.push(incoming(n,v))
  }
  // One swept pass, then positional iterations for a car trapped between
  // two bodies. Do not integrate time, spend fuel or replay damage here.
  for(let j=0;j<12;j++){
   let active=false
   for(let i=0;i<count;i++)for(let k=i+1;k<list.length;k++)
    if(pair(list[i],list[k],dt,j===0))active=true
   for(const a of list){
    if(boundary(a,j?0:dt,steer,j===0))active=true
    reorient(a)
   }
   if(!active)break
  }
  for(const a of list){
   apply(a)
   if(a.peer&&!rules.servicing){
    const reach=abs(sin(angle+chassis48.pivot))+abs(sin(a.angle))
    rules.pass('car'+(a.key-1),a.s-d,abs(a.l-x)-1.94-.8*reach,4.46-.51*reach,
     !airGap(flight,a.flight)&&!flight&&contacts[a.key-1]<=0,a.l-x)
   }
  }
 }
 return {reset,begin,events,solve,rollWreck,laneBefore:()=>old.get(0)?.l??x}
})()
