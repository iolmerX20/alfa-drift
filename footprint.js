// Planar rigid bodies. World coordinates are (X,-Z) throughout this module.
// The polygon has clockwise winding in this plane. Normals point from B
// towards A, so the position constraint and both impulses have one sign.
const footprint492=(()=>{
 const {sin,cos,abs,min,max}=Math
 const skin=.003,epsilon=.00008
 // Front tyre cross-sections measured on the three game LODs. A point
 // is [half-width, rolling radius] in metres. Keeping the two shoulders
 // separate avoids adding a false contact plane between tyre and door.
 const gt=[[.15,.2602],[.132,.336],[.124,.348],[.116,.3545],[.105,.358]]
 const treads=[gt,gt,
  [[.163,.2732],[.145,.362],[.137,.374],[.129,.3805],[.118,.384]],
  [[.108,.1617],[.0994,.2558],[.0926,.2769],[.0835,.294],[.0761,.2991],[.044,.302]],
  [[.139,.2482],[.122,.333],[.114,.345],[.106,.3515],[.095,.355]],
  [[.1014,.0375],[.0975,.2216],[.09,.311],[.082,.323],[.07,.333]],
  [[.23,.2352],[.211,.27],[.166,.3376],[.158,.3441],[.147,.3476]]]
 function tyre(body,side){
  const {id,x,y,c,s,angle,turn}=body,axes=outlines492[id].axles
  const u=side*axes[0][0],z=axes[0][2],base=axes[1][2]-z
  const steer=Math.tan(turn),yaw=angle+Math.atan2(steer,max(.68,min(1.32,1-steer*u/base)))
  const dx=cos(yaw),dy=sin(yaw),cx=x+c*u-s*z,cy=y-s*u-c*z
  const profile=treads[id],p=[]
  for(const sign of [1,-1]){
   for(const [w,r] of profile)p.push(cx+sign*(dx*w-dy*r),cy-sign*(dy*w+dx*r))
   for(let j=profile.length-1;j>=0;j--){
    const [w,r]=profile[j]
    p.push(cx-sign*(dx*w+dy*r),cy+sign*(dy*w-dx*r))
   }
  }
  return {id,x,y,c,s,angle,turn,f:body.f,low:body.low,high:body.high,p,wheel:side}
 }
 function tyres(a){return a.tyres??=[tyre(a,-1),tyre(a,1)]}
 function pose(id,x,y,angle,f=0,turn=0){
  const c=cos(angle),s=sin(angle),shape=outlines492[id],p=[]
  for(const [u,z] of shape.points)p.push(x+c*u-s*z,y-s*u-c*z)
  // During a roll the bottom of the car is no longer the tyre patch.
  // Include pitch and evaluate the swept vertical interval as well.
  let low=0,high=shape.height
  if(f>0&&f<1){
   const h=3.32*sin(Math.PI*f),roll=2*Math.PI*f*f*(3-2*f),tilt=.13*sin(2*Math.PI*f)
   const tip=abs(sin(tilt))*max(shape.front,shape.rear),side=abs(sin(roll))*shape.width
   const roof=cos(roll)*shape.height
   low=h+min(roof,0)-side-tip;high=h+max(roof,0)+side+tip
  }
  return {id,x,y,angle,c,s,f,p,low,high,turn}
 }
 function barrier(p,high=.765){
  return {id:-1,x:0,y:0,angle:0,c:1,s:0,f:0,p,low:0,high}
 }
 function shift(a,u,v){
  if(a.tyres)for(const w of a.tyres)shift(w,u,v)
  a.x+=u;a.y+=v
  for(let i=0;i<a.p.length;i+=2){a.p[i]+=u;a.p[i+1]+=v}
 }
 function local(a,x,y){
  const u=x-a.x,v=y-a.y
  return {x:a.c*u-a.s*v,z:-a.s*u-a.c*v}
 }
 function arc(t){return Math.atan2(sin(t),cos(t))}
 function between(a,b,t){
  if(t===0||a===b)return a
  if(t===1)return b
  const stop=b.f===0&&a.f>.5?1:b.f
  const q=pose(a.id,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.angle+arc(b.angle-a.angle)*t,
   a.f+(stop-a.f)*t,a.turn+(b.turn-a.turn)*t)
  return a.wheel?tyre(q,a.wheel):q
 }
 // Each face supplies a separating axis. Retain the one with the largest
 // signed clearance, including when a vertex is inside the other polygon.
 function distance(a,b){
  let g=-Infinity,nx=0,ny=0
  for(let k=0;k<2;k++){
   const p=k?b.p:a.p,q=k?a.p:b.p
   let x=p.at(-2),y=p.at(-1)
   for(let i=0;i<p.length;i+=2){
    let u=y-p[i+1],v=p[i]-x
    x=p[i];y=p[i+1]
    const len=Math.sqrt(u*u+v*v)
    if(len<1e-8)continue
    u/=len;v/=len
    const base=x*u+y*v
    let gap=Infinity
    for(let j=0;j<q.length;j+=2){
     const d=q[j]*u+q[j+1]*v-base
     if(d<gap)gap=d
     if(gap<=g)break
    }
    if(gap>g){g=gap;nx=k?u:-u;ny=k?v:-v}
   }
  }
  return {gap:g,nx,ny,vertical:max(a.low-b.high,b.low-a.high)}
 }
 function support(p,nx,ny){
  let lo=Infinity
  for(let i=0;i<p.length;i+=2)lo=min(lo,p[i]*nx+p[i+1]*ny)
  return lo
 }
 function clearance(a,b,nx,ny,hit){
  if(hit?.wheelA)a=tyres(a)[hit.wheelA>0?1:0]
  if(hit?.wheelB)b=tyres(b)[hit.wheelB>0?1:0]
  return support(a.p,nx,ny)+support(b.p,-nx,-ny)
 }
 // Clip the two extreme features along the tangent. This yields the
 // vertex/edge contact or the centre of the overlapping faces, not a
 // midpoint of the car origins. Near-parallel panels use a 3 mm band.
 function point(a,b,nx,ny){
  function feature(p,sign){
   const low=support(p,nx*sign,ny*sign)
   let left=Infinity,right=-Infinity
   for(let i=0;i<p.length;i+=2){
    if((p[i]*nx+p[i+1]*ny)*sign>low+.003)continue
    const u=p[i+1]*nx-p[i]*ny
    left=min(left,u);right=max(right,u)
   }
   return {plane:low*sign,left,right}
  }
  const u=feature(a.p,1),v=feature(b.p,-1)
  const h=(max(u.left,v.left)+min(u.right,v.right))*.5,k=(u.plane+v.plane)*.5
  return {px:k*nx-h*ny,py:k*ny+h*nx}
 }
 function contact(a,b,g,t){
  const {px,py}=point(a,b,g.nx,g.ny)
  const first=local(a,px,py),second=local(b,px,py)
  if(a.wheel)first.axle=0
  if(b.wheel)second.axle=0
  return {...g,t,px,py,first,second,wheelA:a.wheel,wheelB:b.wheel}
 }
 function overlapOne(a,b){
  const g=distance(a,b)
  return g.gap<=epsilon&&g.vertical<=epsilon?contact(a,b,g,1):null
 }
 // Advance only through a proven empty interval. The separating plane is
 // fixed for one advance. A yawing support point moves at most radius*ω.
 // Short-arc interpolation also handles a completed 360° turn.
 function sweepOne(a0,a,b0,b){
  const dx=(a.x-a0.x)-(b.x-b0.x),dy=(a.y-a0.y)-(b.y-b0.y)
  // Include movement of a steering tyre about its upright.
  const turn=2.72*(abs(arc(a.angle-a0.angle))+abs(arc(b.angle-b0.angle)))+
   .67*((a.wheel?abs(a.turn-a0.turn):0)+(b.wheel?abs(b.turn-b0.turn):0))
  const air=(p,q)=>abs((!q.f&&p.f>.5?1:q.f)-p.f)
  const vertical=45*(air(a0,a)+air(b0,b))
  let t=0
  for(let j=0;j<32;j++){
   const u=between(a0,a,t),v=between(b0,b,t),g=distance(u,v)
   if(g.gap<=epsilon&&g.vertical<=epsilon){
    if(t===0&&g.gap>=-epsilon&&dx*g.nx+dy*g.ny>=turn&&g.vertical<0)return null
    return contact(u,v,g,t)
   }
   if(t>=1)return null
   const rate=turn-dx*g.nx-dy*g.ny
   if(g.gap>epsilon&&rate<=0||g.vertical>epsilon&&!vertical)return null
   const advance=max(g.gap>epsilon?g.gap/rate:0,g.vertical>epsilon?g.vertical/vertical:0)
   if(t+advance>1+1e-9)return null
   t=min(1,t+advance)
  }
  return overlapOne(a,b)
 }
 function test(a0,a,b0,b,swept){
  let hit=null
  const na=a.turn||a0.turn?3:1,nb=b.turn||b0.turn?3:1
  for(let i=0;i<na;i++){
   const m=i?tyres(a)[i-1]:a,prev=i?tyres(a0)[i-1]:a0
   for(let j=0;j<nb;j++){
    const n=j?tyres(b)[j-1]:b
    const c=swept?sweepOne(prev,m,j?tyres(b0)[j-1]:b0,n):overlapOne(m,n)
    if(c&&(!hit||c.t<hit.t||c.t===hit.t&&c.gap<hit.gap))hit=c
   }
  }
  return hit
 }
 function overlap(a,b){return test(a,a,b,b,false)}
 function sweep(a0,a,b0,b){return test(a0,a,b0,b,true)}
 return {skin,pose,tyres,barrier,shift,local,between,distance,clearance,point,overlap,sweep}
})()
