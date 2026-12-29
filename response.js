// Trackside reactions are sampled at physics time. Each small prop has a
// single release time and velocity. Looking backwards through a highlight
// cannot create a hit or advance an integrator a second time.
function buildReactions50(scene){
 const {model,matrix}=scene.kit
 const root=group(scene.root),H=footprint492
 root.name='V50/Trackside response'
 const sites=[],marks=[],last=new Map()
 const amber=0xff521d,white=0xeaf0e4,black=0x1e2831,yellow=0xffc448
 const cone=model(),sign=model(),fence=model(),spark=model(),piece=model()
 cone.block(black,0,.033,0,.46,.066,.46)
 const ring=(y,r)=>Array.from({length:10},(_,i)=>[r*cos(i*pi*.2),y,r*sin(-i*pi*.2)])
 for(let j=0;j<5;j++){
  const y=.066+j*.117
  cone.skin(j%2?white:amber,[ring(y,.191-y*.225),ring(y+.117,.191-(y+.117)*.225)],j%2?1.06:.718)
 }
 sign.block(black,0,.059,0,.586,.118,.517)
 sign.block(0x819099,0,.629,0,.077,1.15,.077)
 sign.block(black,0,1.123,0,.682,.682,.09,0,0,0,pi*.25)
 sign.block(yellow,0,1.123,.059,.623,.623,.034,1.125,0,0,pi*.25)
 sign.beam(black,[-.186,1.219,.088],[.043,1.156,.088],.086,.034)
 sign.beam(black,[.026,1.158,.085],[.143,.986,.085],.085,.033)
 sign.block(black,.144,.982,.096,.189,.146,.039,0,0,0,-.637)
 const barricade=(y,w,c)=>fence.block(c,0,y,0,w,.224,1.997,.667)
 barricade(.173,.458,0xe03019);barricade(.392,.303,0xe5391b);barricade(.616,.231,white)
 for(const s of [-1,1]){
  fence.block(black,0,.048,s*.727,.521,.096,.283)
  fence.block(amber,0,.78,s*.826,.168,.143,.165,1.782)
  for(let n=0;n<5;n++)fence.block(0xf53c18,.122*s,.616,n*.38-.756,.017,.24,.167,.84,0,.5)
 }
 piece.block(amber,0,0,0,.109,.063,.17)
 spark.block(0xff9f24,0,0,0,.013,.014,1,3.54)
 const props=[cone,sign,fence].map((g,i)=>g.pool(root,['Cones','Work signs','Water barriers'][i],27))
 const sparks=spark.pool(root,'Skidding feet',72),chips=piece.pool(root,'Loose brackets',60)
 for(const [a,s] of [[109,-1],[514,1],[677,-1],[1201,1],[1424,-1],[1593,1],[1840,-1],[2081,1],[2223,-1],[2679,1],[2795,-1],[2945,1]]){
  for(const [offset,z,type] of [[0,8.25,1],[5,7.901,0],[10,7.715,0],[15,8.079,2],[17.22,8.079,2],[21,8.191,0]]){
   const at=a+offset
   sites.push({at,s,type,margin:z,serial:sites.length,hit:null})
  }
 }
 // Paper from the shopping streets, individual leaves on the pass and
 // a few petals near the flowering trees. The city clock sets the breeze.
 for(const [style,rows] of [
  ['paper',[[73,-1],[264,1],[358,-1],[579,1],[676,-1],[1191,1],[2753,-1],[2958,1]]],
  ['leaves',[[1353,1],[1421,-1],[1468,1],[1523,-1],[1583,1],[1658,-1],[1699,1],[1751,-1],[1790,1],[1843,-1],[1914,-1],[2079,-1],[2149,1],[2213,-1],[2788,1],[2873,-1],[2981,1]]],
  ['petals',[[289,1],[1504,-1],[1724,1],[1892,-1],[2134,-1],[2822,-1],[2927,1]]],
  ['birds',[[288,-1],[614,1],[1234,-1],[1445,1],[1654,-1],[1816,1],[2168,-1],[2839,-1]]]
 ])for(const [at,s] of rows)marks.push({at,s,style,serial:marks.length,hits:[null,null]})
 const onRoad=(s,lap)=>s+lap*LAP
 function shape(obj,lap){
  if(obj.polygon&&obj.lap===lap)return obj.polygon
  obj.lap=lap
  // Use the rotated feet, end caps and corners of the sign. An
  // axis-aligned chord makes the bumper strike late on bends.
  const at=onRoad(obj.at,lap),x=X(at)+obj.margin*obj.s,yaw=slope(at)
  const c=cos(yaw),s=sin(yaw),p=[]
  const w=[.234,.297,.265][obj.type],l=[.262,.291,1.034][obj.type]
  const outline=obj.type===1
   ?[[-w,l],[w,l],[.484,.045],[.484,-.045],[w,-l],[-w,-l],[-.484,-.045],[-.484,.045]]
   :[[-w,l],[w,l],[w,-l],[-w,-l]]
  for(const [u,z] of outline)p.push(x+c*u+s*z,at-s*u+c*z)
  return obj.polygon=H.barrier(p,[.644,1.492,.752][obj.type])
 }
 // The owner measures the strike against its actual car. A remote
 // interpolator can be several metres behind at the moment of impact.
 // Carry the first strike on each site until the rematch, so even after
 // a packet gap clients can seek the same analytic trajectory.
 const wire=[]
 function release(obj,lap,t,velocity,kick,owner){
  const first=obj.hit
  if(first&&(first.t<t||first.t===t&&first.slot<=owner))return
  const speed=abs(velocity)
  const along=clamp(speed*(obj.type===2?.23:obj.type===1?.311:.405),1.25,23)*Math.sign(velocity)
  const up=Math.min(5.15,.104*speed+.5)*(obj.type===2?.588:1)
  obj.hit={t,b:onRoad(obj.at,lap),slot:owner,along,kick,up,speed}
 }
 // One safe integer = milliseconds, (lap, site), signed speed in
 // quarter m/s, lateral kick in 1/64 m/s. No continuous transform stream.
 function receive(values,owner,stamp){
  for(const n of values){
   const code=Math.floor(n/262144),t=Math.floor(code/144)*.001
   const lap=Number(code%144>=72),obj=sites[code%72]
   const v=(Math.floor(n/256)%1024-400)*.25,kick=(n%256)/64
   if(t>stamp+.001||lap>=laps||abs(v)>100||abs(v)<1||kick<.5||kick>3.89)continue
   release(obj,lap,t,v,kick,owner)
  }
 }
 function publish(obj,lap,t,velocity,kick){
  const ms=Math.round(Math.max(0,t)*1000),v=Math.round(clamp(velocity,-100,100)*4)+400
  const n=((ms*144+lap*72+obj.serial)*1024+v)*256+Math.round(kick*64)
  if(!Number.isSafeInteger(n))return release(obj,lap,t,velocity,kick,slot)
  wire.push(n);receive([n],slot,clock)
 }
 function test(o,slot,dt){
  if(!o||slot!==0&&!o.visible)return
  const b=-o.position.z,x=o.position.x
  const lap=b>=LAP?1:0,s=b-lap*LAP
  if(b<0||b>FINISH||s<27||s>3090){last.delete(o);return}
  const angle=-o.rotation.y,lane=x-X(b)
  const isTraffic=slot>=3,tag=isTraffic?o.num:slot,prev=last.get(o)
  const moving=prev&&prev.tag===tag&&prev.t<clock&&clock-prev.t<.09&&abs(prev.b-b)<8.7
  const altitude=slot===0?flight:isTraffic?0:net?rivals[slot-1]?.pose?.flight:drivers[slot-1]?.flight
  const velocity=slot===0?speed:isTraffic?-trafficSpeed(tag):net?rivals[slot-1]?.pose?.speed:drivers[slot-1]?.velocity
  const turn=slot===0?wheelAngle:o.rig?.wheels?.wheel_fl?.rotation.y||0
  const id=o.choice??o.rig?.index
  if(id===undefined||!Number.isFinite(velocity))return
  const now={tag,t:clock,b,x,id,angle,altitude,turn}
  last.set(o,now)
  if(abs(velocity)<1.02)return
  // Guests defer oncoming strikes to the host. A pre-V50 peer has no
  // journal, so its physical envelope remains the best local estimate.
  const owner=net&&(isTraffic?rivals.find(r=>r.id===0):slot?rivals[slot-1]:null)
  if(!owner?.latest?.road50&&(abs(lane)>5.27||moving&&abs(prev.x-X(prev.b))>5.27)){
   let body,before
   for(const obj of sites){
    if(obj.hit||Math.abs(obj.at-s)>6.4||obj.s*lane<4.2)continue
    body??=H.pose(id,x,b,angle,altitude,turn)
    before??=moving?H.pose(prev.id,prev.x,prev.b,prev.angle,prev.altitude,prev.turn):body
    const target=shape(obj,lap)
    const impact=H.sweep(before,body,target,target)||H.overlap(body,target)
    if(!impact)continue
    const speed=Math.abs(velocity)
    const lateral=moving?(lane-(prev.x-X(prev.b)))/(clock-prev.t):0
    const kick=clamp(.17*obj.s*lateral+speed*.051,.52,3.87)
    const t=clock-(moving?dt*(1-(impact.t??1)):0)
    if(net&&!owner)publish(obj,lap,t,velocity,kick)
    else release(obj,lap,t,velocity,kick,owner?.id??slot)
   }
  }
  if(moving&&velocity>0&&!isTraffic){
   for(const m of marks){
    if(m.hits[lap])continue
    const bird=m.style==='birds',at=onRoad(m.at,lap)
    const ahead=bird?Math.min(47,12+.551*velocity):4.89
    if(b<at-ahead||prev.b>at+1.6)continue
    const offset=Math.abs(m.s*7.18-lane)
    const turbulence=clamp(abs(angle-slope(b))*1.56,0,.651)
    const energy=clamp((velocity/49+turbulence)*(1.05-.059*offset),.0,1.41)
    if(energy<(bird?.147:.11))continue
    const age=clamp((b-at+ahead)/Math.max(1,velocity),0,dt)
    m.hits[lap]={t:clock-age,energy,slot,offset,velocity}
   }
  }
 }
 function step(dt){
  if(!(dt>0&&clock>0))return
  for(let i=0;i<3;i++)test(fleet[i],i,dt)
  if(trafficRoot.visible)for(let i=0;i<traffic.length;i++)test(traffic[i],i+3,dt)
 }
 function reset(){
  last.clear();wire.length=0
  for(const obj of sites)obj.hit=null
  for(const m of marks)m.hits.fill(null)
 }
 // Integrate a ballistic hop, then two smaller bounces with separate
 // restitution and rolling friction. Times are analytic for replay seeks.
 function bounce(up,time){
  let h=0,age=time
  for(let i=0;i<3;i++){
   const span=2*up/9.81
   if(age<span){h=age*(up-4.905*age);break}
   age-=span;up*=.393
  }
  return Math.max(0,h)
 }
 function debris(obj,hit,t,b,x,y){
  if(t>1.407||!scene.q)return
  const hot=obj.type===1
  const n=hot?17:obj.type===2?10:4
  for(let i=0;i<n;i++){
   const r=scene.line.sample(obj.serial*71+i),sign=i%2?1:-1
   const age=t-r*.093
   const span=(hot?.296:.83)+r*.43
   if(age<0||age>span)continue
   const k=1-Math.exp(-age*2.85)
   const a=b+hit.along*k*(.19+.327*r)
   const margin=clamp(obj.margin+sign*(.39+r*1.72)*k,4.76,9.129)
   const side=X(a)+obj.s*margin,h=hill(a)+.045+bounce(1.05+r*(hot?2.19:3.34),age)
   if(hot)sparks.push(matrix(side,h,-a,pi-.31*sign,.292-age*1.42,0,1,1,(.098+.426*r)*(1-age/span)))
   else chips.push(matrix(side,h,-a,r+t*11.9,age*8,age*5,(1-age/span)*(.496+r*.41)))
  }
 }
 const spin=new T.Matrix4()
 const birds=birds50(scene,root),litter=litter50(scene,root)
 function update(){
  const {time,station}=scene,lap=station>=LAP?1:0
  for(const pool of props)pool.start()
  sparks.start();chips.start();birds.start();litter.start()
  for(const obj of sites){
   const b=onRoad(obj.at,lap),gap=b-station
   if(gap< -84||gap>147)continue
   const hit=obj.hit,t=hit?time-hit.t:-1
   const {s,type,margin}=obj
   let at=b,lane=margin,h=0,yaw=-slope(at),pitch=0,roll=0,tip=0
   if(t>=0){
    const drag=type===2?2.46:1.955
    const k=(1-Math.exp(-drag*t))/drag
    // Resolve the initial impulse at the bumper before the slower slide.
    // Deflect away from the driving line, then settle along the actual
    // shoulder. This depends only on the shared strike, never the camera.
    const dir=Math.sign(hit.along)
    const carry=(1.32*hit.speed-abs(hit.along))*(1-Math.exp(-t*4.25))/4.25
    at+=k*hit.along+dir*carry
    const up=Math.max(hit.up,Math.min(6.32,.47*hit.speed))
    const lift=bounce(up,t),over=up>=6
    const edge=s*(shoulder492.edge(at,s)-X(at))
    const travel=t*((over?.44:.62)*hit.speed+hit.kick)
    const rollTime=Math.max(0,t-.31)
    const fall=1-Math.exp(-rollTime*3.47)
    // A hard hit sends the loose plastic over the handrail while
    // above it. Settle outside the racing line, including on lap two.
    const u=over?clamp((t-.235)*2,0,1):0
    const cross=u*u*(3-2*u)
    const tube=zone(at)===3
    // The sign's foot swings over the raised kerb while toppling.
    // Use this recess to keep the base clear of the wing mirrors.
    const tipSpace=type===1&&!over ? .074*clamp((lift-.074)*6,0,1) : 0
    const limit=edge-(type===1&&over ? .49 : .288)+tipSpace
    const landing=type===2 ? (tube?.54:1.14) : (tube?.962:1.518)
    const apron=edge+landing
    lane=Math.min(limit,margin+travel)+(apron-limit)*cross
    if(over)h=(tube?.418:.112)*cross
    at-=s*(lane-margin)*.5*sin(2*slope(at))
    const rot=1-Math.exp(-t*3.47)
    if(type===2){
     // Water-filled sections tip onto their broad side. The two-metre
     // base stays almost parallel to the kerb throughout the flight.
     roll=-s*fall*(over?pi*.5:.105)
     pitch=-.207*sin(t*9.38)*Math.exp(-t*2.83)*Math.sign(hit.along)
     yaw=-slope(at)+s*.044*fall
     h+=lift+.261*abs(sin(roll))+.998*abs(sin(pitch))
    }else{
     const stopped=type===1?pi*.5:1.33+pi*2
     pitch=-stopped*rot*Math.sign(hit.along)
     roll=-s*.18*sin(t*9.38)*Math.exp(-t*2.434)
     yaw=-slope(at)+s*dir*.072*rot
     h+=lift+(type===1?.26:.219)*abs(sin(pitch))
     if(type===0)h+=.611*Math.max(0,-cos(pitch))
     if(type===1&&!over){
      // A slow nudge folds the face along the kerb, resting on the
      // lower corner of the diamond rather than across the lane.
      const lean=clamp(t/.31,0,1)
      tip=s*lean*pi*.5
      h+=.231*lean*abs(sin(pitch))
      yaw=-slope(at)
     }
    }
    debris(obj,hit,t,b,lane,h)
   }
   const pose=matrix(X(at)+s*lane,hill(at)+.024+h,-at,yaw,pitch,roll)
   if(tip)pose.multiply(spin.makeRotationY(tip))
   props[type].push(pose)
  }
  for(const m of marks){
   const b=onRoad(m.at,lap),gap=b-station
   if(gap>116||gap< -98)continue
   const hit=m.hits[lap],age=hit?time-hit.t:-1
   if(m.style==='birds')birds.draw(m,b,age,hit)
   else litter.draw(m,b,age,hit)
  }
  for(const pool of props)pool.end()
  sparks.end();chips.end();birds.end();litter.end()
 }
 scene.reactions={sites,marks,wire,receive}
 return {step,update,reset,inspect:()=>({response:{fallen:sites.filter(s=>s.hit&&s.hit.t<=scene.time).length,
  flying:birds.count(),leaves:litter.count(),pieces:chips.o.count,sparks:sparks.o.count}})}
}

function birds50(scene,root){
 const {model,matrix}=scene.kit,body=model(),wing=model(),tip=model(),feet=model()
 const plumage=0x8097a4,neck=0x213c50,silver=0xcad3d1
 body.round(plumage,0,0,.03,.095,.105,.211)
 body.round(neck,0,.087,-.137,.078,.079,.087)
 body.beam(0x93734c,[0,.081,-.181],[0,.057,-.271],.036,.025)
 body.face(neck,[[-.081,.031,.114],[.081,.031,.114],[.136,.067,.384],[-.136,.067,.384]])
 for(const s of [-1,1]){
  body.round(0xffcc74,s*.067,.098,-.158,.013,.013,.013,.652)
  feet.beam(0x8c4c38,[s*.042,-.067,.03],[s*.036,-.184,.037],.014)
  feet.beam(0x8c4c38,[s*.036,-.184,.037],[s*.046,-.186,-.022],.016)
 }
 wing.face(plumage,[[0,0,-.116],[.283,.028,-.08],[.286,-.009,.143],[.113,-.047,.204],[0,0,.184]])
 wing.beam(silver,[.047,-.001,-.077],[.274,.026,-.036],.017,.026)
 for(let n=0;n<6;n++){
  const z=n*.039-.09,x=.397-.035*n
  tip.face(n<2?neck:plumage,[[0,0,z],[x,-.032,z+.104],[x-.048,-.048,z+.142],[0,0,z+.065]])
 }
 const all=[body,wing,tip,feet].map((g,j)=>g.pool(root,['Rock doves','Wings','Primaries','Perched'][j],j===1||j===2?40:20))
 const base=new T.Matrix4(),joint=new T.Matrix4(),m=new T.Matrix4()
 let count
 function draw(mark,b,age,pass){
  const n=scene.q?5:3,{s,serial}=mark
  for(let i=0;i<n;i++){
   const k=i+serial*23,random=scene.line.sample(1251+k),t=Math.max(0,age-i*.061-random*.19)
   if(t>5.22)continue
   const flight=scene.line.ramp(0,1.3,t),speed=(pass?.energy||0)*2.1
   const a=b+i*.769+t*(4.8+random*3.79+speed)*(1-.713*Math.exp(-t*2.7))
   const outward=(random-.38)*t*2.44
   const lane=s*(8.484-.606*random-(1-Math.exp(-t*1.73))*3.75+outward)
   const phase=scene.time*(28.35+random*3.7)+k
   const climb=(4.73+random*2.139)*t/(1+.24*t)+.673*flight
   const h=hill(a)+.21+climb+.061*sin(phase)*flight
   const lift=t>0?.96*sin(phase)+.17-.16*flight:0
   const yaw=-slope(a)+s*(t>0?.72*Math.exp(-1.9*t)-.22*(random-.4):-.16+sin(k*5.31)*1.61)
   const scale=(1.13+.321*random)*(1-scene.line.ramp(4.72,5.21,t))
   base.copy(matrix(X(a)+lane,h,-a,yaw,t>0?.35-.22*flight:.075*sin(scene.time*4+k),-.29*flight*s,scale))
   all[0].push(base)
   if(t<.187)all[3].push(base)
   else count++
   for(const side of [-1,1]){
    joint.multiplyMatrices(base,matrix(side*.049,.013,-.012,t>0?0:-1.39*side,0,t>0?side*lift:0,side,1,1))
    all[1].push(joint)
    const fold=t>0?.497*sin(phase-1.42)-.122:-.034
    all[2].push(m.multiplyMatrices(joint,matrix(.264,.021,-.014,t>0?.056:-.112,0,fold,t>0?1:.13,1,t>0?1:.73)))
   }
  }
 }
 return {draw,start(){count=0;for(const p of all)p.start()},end(){for(const p of all)p.end()},count:()=>count}
}

function litter50(scene,root){
 const {model,matrix}=scene.kit,paper=model(),leaf=model(),petal=model()
 const pink=0xfcc6cd
 paper.face(0xebe4cc,[[-.122,0,-.122],[.109,.017,-.142],[.113,.016,.051],[-.131,0,.068]])
 paper.face(0xbdd7dd,[[-.131,0,.067],[.113,.016,.05],[.116,.079,.131],[-.123,.07,.155]])
 for(let j=0;j<3;j++)paper.block(0x43698b,-.014,.016,-.089+.035*j,.155,.006,.014)
 for(const s of [-1,1]){
  leaf.face(0xdbc271,[[0,0,-.104],[.069*s,.026,-.011],[.073*s,.016,.043],[0,0,.107]],-1)
  petal.face(pink,[[0,0,-.075],[s*.057,.019,.016],[s*.041,.034,.067],[s*.018,.033,.075],[0,.02,.048]],1.062)
 }
 leaf.beam(0x775538,[0,0,.071],[0,.033,.144],.009)
 const bins={paper:paper.pool(root,'Paper',48),leaves:leaf.pool(root,'Fallen leaves',176),petals:petal.pool(root,'Petals',112)}
 const pigment=[0xb58d37,0xf1a932,0xb74927,0xd97522,0xbb923a]
 let count=0
 function draw(mark,b,age,pass){
  const {s,style,serial}=mark,bin=bins[style],t=scene.time
  const soft=style==='petals',sheet=style==='paper'
  const n=sheet?5:soft?26:21
  if(age>3.64)return
  const k=scene.line,wind=k.gust(t)
  for(let i=0;i<(scene.q?n:Math.ceil(.36*n));i++){
   const seed=601+serial*62+i
   const u=k.sample(seed),v=k.sample(seed+224),q=k.sample(seed+727)
   const dt=Math.max(0,age-u*.205)
   const energy=pass?pass.energy*(1-(soft?.13:.39)*scene.wet):0
   const flight=(.54+q*.638)*(soft?2.395:1.393)*Math.min(1,.41+energy)
   const phase=Math.min(1,dt/flight)
   const lift=4*phase*(1-phase),run=1-Math.pow(1-phase,3)
   const h=lift*(.57+u*1.44)*(soft?2.07:1.28)*energy
   const push=dt>0?run*energy*(2.25+3.24*v):0
   const flutter=sin(t*12+u*22.2)+.55*cos(t*5+v*3.9)
   const lane=clamp(7.637-v*1.92+push*(u-.596)+wind*lift*flutter*.719,3.98,9.041)
   const a=b+u*7.36+push*1.72
   const y=hill(a)+.021+h
   const scale=(.68+q*.933)*(soft?1.154:.914)*(1-k.ramp(2.92,3.61,dt))
   const roll=lift*(flutter*1.55+phase*2.116)
   const pitch=.047*v+lift*(sin(phase*14.75+3*v)+phase*2.75)
   if(lift>.067)count++
   bin.push(matrix(X(a)+lane*s,y,-a,v*6.28+run*5.16,pitch,roll,scale),style==='leaves'?pigment[i%5]:undefined)
  }
 }
 const all=Object.values(bins)
 return {draw,start(){count=0;for(const p of all)p.start()},end(){for(const p of all)p.end()},count:()=>count}
}
