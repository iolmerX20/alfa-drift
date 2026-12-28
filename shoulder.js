// The mesh builders use chords, not the tangent at the car's centre. Each
// span below follows the actual endpoints on both laps, including the flare.
const shoulder492=(()=>{
 const spans=new Map(),dividers=new Map()
 function span(s,side){
  const u=localDist(s),city=u>=3192||u<664,mountain=u>=1376&&u<2256,tunnel=u>=2256&&u<2736
  const gate=u>=72&&u<88
  const size=gate?8:city||mountain?16:tunnel?4:8
  const a=Math.floor((s+(size===16?8:0))/size)*size-(size===16?8:0)
  const key=(a+32)*8+(size===16?4:size===8?2:0)+(side===1)
  let r=spans.get(key)
  if(r)return r
  const f=t=>X(t)+(side>0?pitOffset(t)*(mountain?1.035:1):0)
  const u0=f(a),m=(f(a+size)-u0)/size
  // Jointed city blocks, bridge parapet, mountain rail (rotated boxes),
  // four-metre tunnel slabs and the final eight-metre Akasaka cells.
  const width=city?(gate?9.263:9.351):u<1376?9.385:mountain?9.82-.44*Math.sqrt(1+m*m):tunnel?9.311:9.373
  // The bridge and tunnel both meet a mountain cell at its midpoint.
  // Clip its domain without changing the line of the rendered box.
  const lo=mountain?Math.max(a,s-u+1376):a
  const hi=mountain?Math.min(a+size,s-u+2256):a+size
  r={a:lo,b:hi,m,x:u0+side*width+(lo-a)*m}
  spans.set(key,r);return r
 }
 function edge(s,side){const r=span(s,side);return r.x+(s-r.a)*r.m}
 // Signed horizontal clearance against the complete outline. At a join
 // the closest point can be in the middle of an edge, not at a corner.
 function outer(body,side){
  let result=edgeGap(body,side)
  if(body.turn)for(const wheel of footprint492.tyres(body)){
   const r=edgeGap(wheel,side)
   if(r.gap<result.gap){result=r;result.first.axle=0}
  }
  return result
 }
 function edgeGap(body,side){
  let gap=Infinity,px=0,py=0,m=0
  function test(u,s,r){
   const b=r.x+r.m*(s-r.a),g=side*(b-u)
   if(g<gap){gap=g;px=u;py=s;m=r.m}
  }
  const p=body.p
  let x=p.at(-2),y=p.at(-1),last=span(y,side)
  for(let i=0;i<p.length;i+=2){
   const u=p[i],s=p[i+1],r=span(s,side)
   test(u,s,r)
   if(last!==r&&Math.abs(s-y)>.000001){
    const l=s<y?r:last,h=s<y?last:r
    const station=Math.max(Math.min(y,s),Math.min(Math.max(y,s),h.a))
    const z=x+(u-x)*(station-y)/(s-y)
    test(z,station,l);test(z,station,h)
   }
   x=u;y=s;last=r
  }
  const norm=Math.sqrt(1+m*m)
  return {gap,px,py,nx:-side/norm,ny:side*m/norm,first:footprint492.local(body,px,py)}
 }
 // At most two or three cells surround a car during a 60 Hz update.
 // Sweep their finite faces too, so a moving corner cannot cross a join
 // and be clear again by the end of the step.
 function sweep(a,b,side){
  let hit=null
  const stop=Math.max(a.y,b.y)+2.73
  for(let y=Math.min(a.y,b.y)-2.73;y<=stop;){
   const r=span(y,side)
   if(!r.block){
    const l=r.x,h=r.x+r.m*(r.b-r.a),w=side*5
    r.block=footprint492.barrier(side===1?[l,r.a,h,r.b,h+w,r.b,l+w,r.a]:
     [h,r.b,l,r.a,l+w,r.a,h+w,r.b],1.08)
   }
   const c=footprint492.sweep(a,b,r.block,r.block)
   if(c&&(!hit||c.t<hit.t))hit=c
   y=Math.max(y+.0001,r.b)
  }
  return hit
 }
 function median(at,i){
  const a=at+4*i
  if(dividers.has(a))return dividers.get(a)
  const b=a+4,tilt=(X(b)-X(a))/4
  // The concrete has a 49 cm cap with amber plates 10 cm ahead of it.
  const w=.245*Math.sqrt(1+tilt*tilt)
  const l=i===16?a-.11:a,h=i===27?b+.01:b
  const x=s=>X(a)+9.43+(s-a)*tilt
  const p=footprint492.barrier([x(l)-w,l,x(h)-w,h,x(h)+w,h,x(l)+w,l])
  dividers.set(a,p);return p
 }
 // The low steel lip and drain on the R9 bridge are passable. The
 // parapet behind them isn't. Integrate the tyre patch, not the car centre.
 function lip(u,s){
  const a=localDist(s)
  if(a<664||a>1376)return 0
  const side=u>X(s)?1:-1
  const reach=side*(u-edge(s,side))+.352
  const t=clamp((reach+.103)/.221,0,1)
  return t*t*(3-2*t)*.0405
 }
 return {edge,outer,median,lip,sweep}
})()
