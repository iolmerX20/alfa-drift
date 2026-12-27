// Solo tactics. Distances are metres along the centreline, lane coordinates
// are signed metres from it. Traits affect decisions, never the player's car.
// Order follows specs. Launch is the chance to use a real charge off the line.
const drivingStyles=[
 {style:'gt',       launch:.64,pace:.998, reaction:.23,risk:.48,aggression:.73,error:.12,brake:.84,slide:.17,reserve:1,feint:.39},
 {style:'sprinter', launch:.82,pace:.999, reaction:.15,risk:.74,aggression:.86,error:.22,brake:.65,slide:.2,reserve:0,feint:.18},
 {style:'patient',  launch:.38,pace:.999, reaction:.31,risk:.12,aggression:.28,error:.13,brake:1.25,slide:.04,reserve:1,feint:.05},
 {style:'fighter',  launch:.63,pace:.993, reaction:.24,risk:.82,aggression:.98,error:.29,brake:.48,slide:.64,reserve:0,feint:.15},
 {style:'tactician',launch:.05,pace:.992, reaction:.18,risk:.51,aggression:.65,error:.10,brake:.92,slide:.08,reserve:2,feint:.53},
 {style:'drifter',  launch:.30,pace:.998, reaction:.29,risk:.56,aggression:.59,error:.19,brake:.79,slide:.96,reserve:0,feint:.12},
 {style:'daring',   launch:.48,pace:.994, reaction:.22,risk:.98,aggression:.92,error:.39,brake:.43,slide:.38,reserve:0,feint:.30}
]
// One independent stream per driver. Rendering, speech, graphics quality
// and another driver's choices cannot reroll an ongoing manoeuvre.
function judgment(b){
 b.seed=(Math.imul(1664525,b.seed)+1013904223)>>>0
 return b.seed/4294967296
}
function newDriver(car,i,seed){
 const style=drivingStyles[car]
 const kit=performanceKit(car,stock(car),presets48[0])
 const b={...style,car,seed,kit,chassis:kit.handling,film:0,slideTime:0,spin:0,grid:i?4.28:-4.28,x:i?4.28:-4.28,vx:0,yaw:0,steer:0,drift:0,velocity:0,raised:false,shiftedAt:-10,
  fuel:fuelLimit(car),earned:0,passes:new Map(),boostUntil:-1,nextBoost:5,flight:0,nextJump:0,nextPass:7,jumps:0,
  nextAttack:1.92,attack:-50,target:-1,dodged:false,slow:-1,charged:-50,roll:-50,evade:null,windup:null,
  planAt:0,goal:i?4.28:-4.28,command:0,cruise:0,bend:0,action:'grid',slideSign:0,slideUntil:0,slideAgain:0,
  pass:null,retryAt:0,defendUntil:0,cover:0,feintAgain:0,pressure:0,mirrors:[],retake:0,lead:false,protect:false,
  coastUntil:0,hits:0,inside:0,wasAhead:[0,0],caution:0,contacts:0,contactUntil:0,wet:0,spray:0,
  stopAt:null,release:0,servedAt:-1,stops:0,lastPush:-50,readAgain:0,looking:0,awareness:[],traffic:null}
 const mood=judgment(b)-.5
 b.risk=clamp(style.risk+.13*mood,0,1)
 b.pace=clamp(style.pace+(judgment(b)-.5)*.034,.8,1)
 b.reaction*=1-.25*mood
 b.launchAt=b.reaction+judgment(b)*.14
 // Some drivers spend a charge off the line. The tactician keeps a
 // reserve for a clear overtake or the last long straight. A driver who
 // saved the first charge starts looking for a gap before the first exit.
 const early=judgment(b)<style.launch
 b.nextBoost=early?b.launchAt+.06+judgment(b)*.32:3.6+judgment(b)*1.6
 // Italia attacks off the line on a clean reaction. After a slower start
 // the driver waits for traction and sprints into the first bend instead.
 if(early&&car===1)b.nextBoost+=b.launchAt<.24?.69:3.2
 b.nextAttack+=judgment(b)*2.54
 return b
}
function senseRoad(i,b){
 const s=bot[i],v=b.velocity,sky=weatherAt(clock)
 b.wet=zone(s)===3?0:sky.rain
 b.spray=0
 for(let j=-1;j<2;j++){
  if(j===i)continue
  const dist=(j<0?d:bot[j])-s,dx=(j<0?x:drivers[j].x)-b.x
  const pace=j<0?speed:drivers[j].velocity
  if(dist>0&&dist<24&&abs(dx)<3.7&&pace>18&&!(j<0?flight:drivers[j].flight))
   b.spray=max(b.spray,min(1,sky.wet*(1-dist/30)*(1-abs(dx)/4)*pace/36))
 }
 b.looking=clamp(.43*b.wet+.87*b.spray,0,1)
 const errors=b.error*(1+1.35*b.looking+.66*b.pressure)
 const near=b.awareness
 near.length=0
 for(let j=-1;j<2;j++){
  if(j===i)continue
  const other=j<0?null:drivers[j],pos=j<0?d:bot[j],lane=j<0?x:other.x
  if(pos>=FINISH||abs(lane)>9||j<0&&rules.servicing)continue
  const ds=pos-s,dx=lane-b.x
  if(ds>111-50*b.looking||ds< -54+23*b.looking)continue
  // Shoulder checks can miss a quarter-panel. The contact solver still
  // uses the true dimensions, even for an unseen car.
  if(ds< -1&&ds> -6&&abs(dx)>1.6&&abs(dx)<5&&judgment(b)<.49+.32*b.looking){
   // Allow for the slower return of a loaded chassis. Remember the car
   // for longer, but extrapolate lateral steering only for a short glance.
   const last=b.mirrors[j+1]
   if(last&&clock-last.at<1.25){
    const elapsed=clock-last.at
    near.push({...last,at:clock,gap:last.gap-last.closing*elapsed,lane:last.lane+last.vx*min(elapsed,.19),uncertain:true})
   }
   continue
  }
  const gap=ds+clamp(ds,-12,12)*(judgment(b)-.5)*errors*.59
  const closing=v-(j<0?speed:other.velocity)+errors*(judgment(b)-.5)*5
  const vx=j<0?roadVX:other.vx
  const seen={id:j,at:clock,gap,closing,lane:lane+(judgment(b)-.5)*errors,vx,
   boost:j<0?nitro>0:other.boostUntil>clock,car:j<0?choice:other.car,air:j<0?flight:other.flight}
  b.mirrors[j+1]=seen;near.push(seen)
 }
 b.traffic=null
 const index=trafficIndex(s)
 for(let n=max(0,index);n<=index+1;n++){
  const gap=trafficAt(n)-s
  if(gap< -5||gap>133-24*b.looking)continue
  // Estimate the crossing point at the last opening: cars enter the visible
  // road at FINISH-215. Allow time to pick a lane before one reaches it.
  const cross=s+gap*v/max(1,v+trafficSpeed(n))
  if(!movingTraffic(n,s+gap)&&!(s+gap>=FINISH-215&&movingTraffic(n,cross)))continue
  const t=gap/max(1,v+trafficSpeed(n)+errors*(judgment(b)-.5)*6)
  const lane=trafficX(n)+(judgment(b)-.5)*errors
  b.traffic={n,gap,t,lane,path:lane+(incomingCar(n)?.vx||0)*clamp(t,0,.29)}
  break
 }
}
// A swap counts only after the rear bumper clears. Record which line the
// player used, not the direction in which the road happens to curve later.
function rememberPasses(i,b){
 const s=bot[i]
 if(s<22)return
 if(!b.checkedStart&&s>=92){
  b.checkedStart=true
  if(s<max(d,bot[1-i])-5)b.retake=clock+4.5
 }
 for(let k=0;k<2;k++){
  const gap=s-(k?bot[1-i]:d)
  if(k===0&&b.wasAhead[k]===1&&abs(gap)<3){
   const turn=slope(s+14)-slope(s-14)
   b.passedInside=!flight&&abs(x)<8&&abs(turn)>.044&&(x-b.x)*Math.sign(turn)>1.4
  }
  if(abs(gap)<5)continue
  if(b.wasAhead[k]===1&&gap<0){
   if(!k&&b.passedInside)b.inside++
   if(b.lead||k===0)b.retake=clock+5.4
   if(!k)b.passedInside=false
  }
  b.wasAhead[k]=Math.sign(gap)
 }
 b.lead=b.wasAhead[0]===1&&b.wasAhead[1]===1
 b.protect=s-max(d,bot[1-i])>48
}
function roadLine(b,s){
 const v=max(24,b.velocity)
 const near=slope(s+16)-slope(s-14)
 const far=slope(s+v*1.09)-slope(s+15)
 const bend=slope(s+v*(.33+b.brake*.69))-slope(s+v*(b.brake*.42-.20))
 const turn=abs(near)>.057?near:far
 const inner=Math.sign(turn)
 const strength=clamp(abs(bend)*2.62,0,1)
 const apex=clamp(near*10.8,-3.75,3.75)
 const line=apex-clamp(far*6.2,-2.8,2.8)*(1-min(1,abs(near)*6))
 return {line,inner,strength,near,far}
}
// Project traffic onto the point at which the two cars will be abreast.
// The corridor must also be reachable without cutting through a neighbour.
function lineCost(b,lane,risk){
 const clearance=3.17-.52*risk+.18*b.looking
 let cost=0
 for(const r of b.awareness){
  const t=abs(r.closing)>.18?clamp(r.gap/r.closing,0,1.55):0
  const span=max(0,abs(r.gap-r.closing*t)-4.7)
  if(span>10)continue
  const path=r.lane+r.vx*min(.31,t)
  const crosses=(lane-path)*(b.x-r.lane)<0
  const width=crosses&&abs(r.gap)<6.5?0:abs(lane-path)
  const margin=max(0,clearance-width)
  // Do not cut across a faster car in the mirror. The risk rises as
  // the front bumper approaches, even before the cars overlap.
  if(r.gap<0&&r.gap> -22&&r.closing<-.4&&abs(b.x-r.lane)>.9){
   const side=Math.sign(b.x-r.lane)
   const buffer=max(0,2.5-(lane-path)*side)
   const approach=(-r.gap-4)/(-r.closing+3)
   cost+=min(11,buffer*buffer)*clamp(1.4-approach,0,1)*3.5
  }
  cost+=margin*margin*(1-span/10)*12
  if(crosses&&abs(r.gap)<6+abs(r.closing)*.62)cost+=50
  if(abs(r.gap)<6.6&&abs(b.x-r.lane)>1.35&&abs(lane-r.lane)<2.74)cost+=14
 }
 const a=b.traffic
 if(a&&a.t<1.64&&a.t>-.11){
  const t=max(0,a.t)
  if(!(b.flight&&b.flight+t/1.64<1&&altitude(b.flight+t/1.64)>1.61)){
   const window=clamp((1.64-t)*1.65,0,1)
   const crosses=(b.x+.27*b.vx-a.lane)*(lane-a.path)<0
   const distance=crosses&&t<.87?0:abs(lane-a.path)
   const margin=max(0,clearance+.1-distance)
   cost+=window*(margin*margin*19+(crosses&&t<.87?12:0))
  }
 }
 return cost
}
function chooseSide(b,r,road,risk){
 const options=[]
 for(const side of [-1,1]){
  const room=7.17-side*r.lane
  if(room<3.10-.7*risk)continue
  const lane=clamp(r.lane+side*(3.45-.5*risk),-6.97,6.97)
  const cost=lineCost(b,lane,risk)+.42*abs(b.x-lane)-min(5,room)*.15-
    (side===road.inner?min(1.42,abs(road.far)*5):0)
  if(cost<8)options.push({side,cost:cost+(clock<b.retryUntil&&b.blocked===side?3:0)})
 }
 options.sort((a,c)=>a.cost-c.cost)
 return options
}
function passingLine(b,road,risk,front,rear){
 let desired=road.line
 if(b.pass){
  const r=b.awareness.find(o=>o.id===b.pass.id)
  if(!r||r.gap< -5||clock>b.pass.until||r.gap>34||r.closing< -4&&r.gap>8)b.pass=null
  else{
   const p=b.pass
   // The first move only advertises a side. If it closes or the rival
   // responds, commit to the other side while there is depth to switch.
   if(clock<p.show&&r.gap>9){
    b.action='feint'
    return clamp(r.lane-p.side*2.36,-6.8,6.8)
   }
   const side=p.side,lane=clamp(r.lane+side*(3.48-.52*risk),-7.04,7.04)
   if((lane-r.lane)*side<2.31||lineCost(b,lane,risk)>6){
    b.blocked=p.side;b.retryUntil=clock+2.8
    b.pass=null;b.action='abort';b.retryAt=clock+.32+b.reaction
   }else{
    b.action='pass'
    return lane
   }
  }
 }
 if(clock>=b.retryAt&&front&&front.gap<13+b.aggression*11+max(0,front.closing)*.9&&
   (front.closing>.55||b.retake>clock||b.fuel>=32&&b.nextBoost<=clock)){
  const options=chooseSide(b,front,road,risk)
  if(options.length&&(front.gap>6.6||abs(b.x-front.lane)>2.28)){
   const show=options.length===2&&clock>b.feintAgain&&front.gap>12+max(0,front.closing)*.63&&
     abs(b.x-front.lane)<3.2&&judgment(b)<b.feint
   b.pass={id:front.id,side:options[0].side,until:clock+4.3,show:show?clock+.48:0}
   if(show)b.feintAgain=clock+8
   b.action=show?'feint':'pass'
   return clamp(front.lane+options[0].side*(show?-2.36:3.35),-6.91,6.91)
  }
  b.action='wait'
 }
 // Cover once, while still clear. Never lean on an overlapping car.
 if(rear&&rear.gap< -6.7&&rear.gap> -22&&rear.closing<-.4&&clock>b.defendUntil+.86){
  const learns=rear.id===-1&&b.inside>=2&&road.inner&&abs(road.far)+abs(road.near)>.09
  if(learns||judgment(b)<b.aggression*.32){
   b.cover=learns?road.inner*3.62:clamp(rear.lane+.38*rear.vx,-4.5,4.5)
   b.defendUntil=clock+(learns?1.24:.84)
  }
 }
 if(clock<b.defendUntil&&rear&&rear.gap< -5.8){desired=b.cover;b.action='defend'}
 return desired
}
// Commit only while there is time to reach the right lane. A blocked
// approach loses this opportunity. No lane teleport or off-road repair.
function choosePit(i,b,s){
 if(b.stopAt!==null&&s>b.stopAt+pitLength){b.stopAt=null;b.planAt=clock}
 if(b.stopAt!==null||b.flight||b.windup||b.pass||clock<b.caution)return
 const at=pitStarts.find(a=>a>s&&a-s<196&&a!==b.servedAt)
 if(!at||at-s<max(26,(6.6-b.x)*max(1,b.velocity)/5.5))return
 if(drivers[1-i].stopAt===at||pitAdvantage(at,b.kit,b.car,botHit[i],b.fuel)<.3)return
 b.stopAt=at;b.slideUntil=b.defendUntil=0;b.raised=false
}
function serviceDriver(i,b){
 const s=bot[i],at=b.stopAt
 if(at===null)return false
 const pos=s-at
 if(b.release){
  if(clock+1e-8<b.release)return true
  b.release=0;b.stops++
  const {repair,refill}=serviceOffer(b.car,botHit[i],b.fuel)
  const before=botHit[i]
  botHit[i]-=repair;refillDriver(b,refill)
  ;(i?gold:red).rig?.damage49?.repair(before,botHit[i])
  wear(i?gold:red,botHit[i])
  b.planAt=0
 }
 if(pos<0)return false
 if(pos>pitLength){b.stopAt=null;b.planAt=0;return false}
 if(pos<64&&b.x<4.4||pos>=64&&pos<=112&&b.x<9.45){
  b.stopAt=null;b.planAt=0;return false
 }
 if(pos>=82&&pos<=104&&b.x>=10.9&&b.servedAt!==at){
  b.release=clock+pitSeconds;b.servedAt=at;b.action='service'
  b.velocity=b.vx=b.drift=b.yaw=b.steer=b.spin=0;b.boostUntil=-1
  return true
 }
 return false
}
// React to a visible plume, only after a perception and reaction interval.
// Keep a charge for a pass or a late straight, never boost into a blocked lane.
function deployNitro(b,left,road,front,rear,cap,slide,push){
 const plume=front?.boost?front:rear?.boost?rear:null
 if(plume&&abs(plume.gap)<39&&clock>=(b.checkPlume||0)){
  b.checkPlume=clock+2.2
  b.respondAt=clock+b.reaction*(1+b.looking)
 }
 const reply=clock>=b.respondAt&&clock<b.respondAt+1.45
 const charges=Math.floor(b.fuel/32)
 const last=left<245+42*b.aggression
 const launching=clock<1.5&&b.velocity>0
 const overtaking=front&&front.gap<38&&(b.action==='pass'||b.retake>clock||reply)
 const sprint=left<210+max(0,charges-1)*540
 if(b.stopAt!==null||!charges||left<32||clock<b.nextBoost||clock<b.boostUntil||slide||push||b.flight||b.raised||
    clock<b.caution||b.action==='feint'||(!launching&&b.velocity<26))return
 if(charges<=b.reserve&&!sprint&&!overtaking)return
 if(charges===1&&b.reserve&&left>280&&!reply&&b.action!=='pass')return
 if(b.protect&&!sprint&&!reply)return
 if(front&&front.gap<28&&abs(front.lane-b.x)<2.77)return
 if(cap<b.cruise+7||b.traffic?.t<1.22&&abs(b.traffic.path-b.goal)<2.66)return
 if(!last&&(abs(road.far)>.14+.062*b.risk||road.strength>.57+.15*b.risk))return
 b.boostUntil=clock+boostDuration
 b.nextBoost=clock+7+(1-b.aggression)*3+judgment(b)*2
 b.fuel-=32
 b.boostReason=launching?'start':last?'finish':reply?'response':overtaking?'pass':'exit'
}
function planDriver(i,b){
 senseRoad(i,b)
 const s=bot[i],road=roadLine(b,s)
 choosePit(i,b,s)
 if(b.release)return
 const cautious=clock<b.caution,retaking=clock<b.retake
 const final=FINISH-s<LAP,protect=b.protect&&FINISH-s>165
 const risk=clamp(b.risk+(final?.10:0)+(retaking?.17:0)-(cautious?.37:0)-(protect?.19:0),0,1)
 b.planAt=clock+.076+b.reaction*.28+b.looking*.069
 b.action='line'
 let front=null,rear=null
 for(const r of b.awareness){
  if(r.gap>=0&&(!front||r.gap<front.gap))front=r
  if(r.gap<0&&(!rear||r.gap>rear.gap))rear=r
 }
 const model=b.kit
 const push=botSlowed(i)||b.slow>clock
 // Hold a predictable line when losing power. An overlap or oncoming
 // hazard can still override it in the normal clearance check below.
 if(push){
  b.pass=null;b.defendUntil=0;b.action='steady'
 }
 const target=b.stopAt!==null?6.77:s<41?b.goal:push?clamp(b.x+b.vx*.15,-7.1,7.1):passingLine(b,road,risk,front,rear)
 const a=b.traffic
 const lanes=[target,b.goal,b.x,road.line,0,-3.28,3.28,-6.58,6.58]
 if(a)lanes.push(a.path-2.96,a.path+2.96)
 if(front)lanes.push(front.lane-3.22,front.lane+3.22)
 let best=Infinity,goal=b.x
 for(const lane of lanes){
  if(abs(lane)>7.12)continue
  const cost=lineCost(b,lane,risk)+abs(target-lane)*.67+abs(b.x-lane)*.23+abs(b.goal-lane)*.25
  if(cost<best){best=cost;goal=lane}
 }
 // Hold the starting boxes until there is space to merge.
 const release=clamp((s-41)/75,0,1)
 b.goal=b.grid*(1-release)+release*goal
 if(abs(goal-target)>1.6&&a&&a.t<1.5)b.action='avoid'
 const squeeze=front&&front.id===-1&&b.hits>=2
 let cap=Infinity
 if(front&&abs(front.lane-b.x)<2.78&&front.gap>0){
  const delay=b.reaction+.14+.16*b.looking
  const buffer=5.44+(1-risk)*2.12+(squeeze?5.2:0)
  if(front.gap<buffer+max(0,front.closing)*(.68+delay)+2.5){
   cap=max(0,b.velocity-front.closing+(front.gap-buffer)*1.42)
   if(squeeze)b.action='watch'
   else if(!b.pass)b.action='wait'
  }
 }
 if(a&&a.t>0&&a.t<.89&&abs(a.path-b.x)<2.22&&abs(a.path-b.goal)<2.4&&!b.flight){
  cap=min(cap,max(17,b.velocity-9));b.action='brake'
 }
 // A gap may be wide enough for one car but too narrow to run two
 // abreast. Tuck in behind a neighbour before the oncoming car arrives.
 if(a&&!b.flight&&a.t>.28&&a.t<1.22&&abs(a.path-b.x)<3.36){
  for(const r of b.awareness){
   if(r.air||r.gap<-.5||abs(a.path-r.lane)>5.32||abs(r.lane-b.x)>4.6)continue
   const room=r.gap-r.closing*a.t
   if(abs(room)<7.2){
    cap=min(cap,max(17,b.velocity-(7.2-room)/a.t));b.action='brake'
   }
  }
 }
 if(b.stopAt!==null){
  b.pass=null;b.action='pit'
  if(s>=b.stopAt&&s-b.stopAt<113)cap=min(cap,43)
 }
 const corner=road.strength
 if(b.stopAt===null&&b.car===5&&clock-b.shiftedAt>.85){
  const lift=corner>(b.raised?.29:.61)&&!cautious&&b.velocity>23&&b.boostUntil<clock
  if(b.raised!==lift){b.raised=lift;b.shiftedAt=clock}
 }
 if(b.stopAt===null&&!push&&clock>=b.slideAgain&&abs(road.near)>.126&&b.velocity>27&&!cautious&&!b.flight&&b.boostUntil<=clock){
  b.slideAgain=clock+1.52
  if(judgment(b)<b.slide*(.79+.36*risk)){
   b.slideSign=Math.sign(road.near)
   b.slideUntil=clock+.35+.61*b.slide
  }
 }
 const slide=clock<b.slideUntil&&!b.flight
 const loss=corner*(.44+.95*(1-risk)+.62*b.wet)+(slide?1.1:0)+(cautious?2.6:0)
 const pace=(model.limit-(b.raised?5:0))*b.pace*speedCapB1(botHit[i],1)-loss
 b.cruise=max(0,pace)
 deployNitro(b,FINISH-s,road,front,rear,cap,slide,push)
 if(cap<b.velocity-3)b.boostUntil=-1
 b.command=min(cap,b.cruise+(b.boostUntil>clock?boostHeadroom:0))
 b.bend=road.near
 b.riskNow=risk
}
function refillDriver(b,amount){
 const gain=min(fuelLimit(b.car)-b.fuel,amount)
 b.fuel+=gain;b.earned+=gain
}
function nearPassDriver(i,b){
 const s=bot[i],n=trafficIndex(s)
 if(n>=0){
  const at=trafficAt(n)
  if(s>90&&abs(at-s)<20){
   const clean=!b.flight&&movingTraffic(n,at)&&botTraffic[i]!==n
   const bonus=passBonus(b.passes,n,at-s,abs(trafficX(n)-b.x)-1.95-.49*abs(b.yaw),4.38,clean,b.velocity)
   if(bonus)refillDriver(b,bonus.amount)
  }
 }
 for(let j=-1;j<2;j++){
  if(i===j)continue
  const rival=drivers[j],gap=(rival?bot[j]:d)-s
  const reach=abs(b.yaw)+abs(rival?rival.yaw:angle)
  const clean=!b.flight&&!(rival?rival.flight||rival.release:flight||rules.servicing)
  const room=abs((rival?rival.x:x)-b.x)-1.94-.8*reach
  const bonus=passBonus(b.passes,j-3,gap,room,4.46-.51*reach,clean,b.velocity)
  if(bonus)refillDriver(b,bonus.amount)
 }
}
function driveRivals(dt){
 for(const [i,b] of drivers.entries()){
  if(bot[i]>=FINISH){bot[i]+=b.velocity*dt;continue}
  if(serviceDriver(i,b))continue
  const model=b.kit,boost=b.boostUntil>clock,hit=b.slow>clock||botSlowed(i)
  const slide=b.slideUntil>clock&&!b.flight&&b.velocity>9
  const power=botSlowed(i)?pushPower(burstRange):hit?b.slowPower:1
  const target=clock<b.launchAt?0:min(b.command,b.cruise+(boost?boostHeadroom:0))*power
  const h=b.chassis,v=b.velocity
  b.film=max(0,b.film-dt*4.8)
  b.slideTime=slide?b.slideTime+dt:max(0,b.slideTime-3*dt)
  const wet=wetness48(bot[i],b.x,weatherAt(clock))
  const loss=b.flight?0:surface48(bot[i]+1.3,b.x+1.3*sin(b.yaw),wet,v,h,b)
  const grip=roadGripB1(h,loss,b.film,v)
  const thrust=boost?nitroThrust(model.acc,v,grip):model.acc
  const coasting=clock<b.coastUntil
  const force=b.flight||coasting?0:thrust*power*tractionB1(h,loss,b.film)
  const accel=force-.55-.00185*v*v-(coasting?1.55:0)-slideDragB1(slide,b.slideTime,b.drift)
  const decel=hit?35:h.brake*grip
  const limit=(model.limit-(b.raised?5:0)+boostHeadroom)*speedCapB1(botHit[i],power)
  b.velocity=clamp(v+clamp(target-v,-decel*dt,accel*dt),0,limit)
  let intent=clamp((b.goal-b.x)*3.16,-5.8,5.8)
  const maxLateral=17*grip/Math.sqrt(h.inertia)*(b.raised?.88:1)
  // Leave a door's width when pulling level, including the lateral distance
  // needed to stop the current movement. This is a steering choice, not a
  // lateral teleport or a contact veto.
  for(const r of b.awareness){
   const dtSeen=clock-r.at
   const gap=r.gap-r.closing*dtSeen
   if(abs(gap)>6.8+abs(r.closing)*(gap*r.closing>0?.78:.24))continue
   const away=Math.sign(b.x-r.lane)||1
   const space=abs(b.x-r.lane)-2.78-.45*abs(b.drift)
   if(space<1.15){
    const inward=max(0,away*(r.vx*.48-b.vx))
    const room=space-inward*inward/(2*maxLateral)
    const a=b.traffic
    const blocked=a&&a.t<.81&&a.t>0&&(a.path-b.x)*away>0&&abs(a.path-b.x)<4.6
    // Do not swerve toward oncoming headlights or guess which way to
    // escape when both drivers are still on the same centreline.
    const escape=blocked||abs(b.x-r.lane)<.5?0:3.7
    const adjust=clamp(-room*3.2,-5.8,escape)
    intent=away*max(away*intent,adjust)
   }
  }
  const a=b.traffic
  if(a&&!b.flight&&a.t<1.08&&a.t>0){
   const side=Math.sign(b.x-a.path)||Math.sign(b.goal-a.path)||1
   const gap=abs(b.x-a.path)
   if(gap<2.8&&abs(a.path+side*2.8)<7.3){
    const blocked=b.awareness.some(r=>abs(r.gap-r.closing*a.t)<5.7&&abs(r.lane-a.path-side*2.8)<2.65)
    if(!blocked)intent=side*max(side*intent,min(5.8,(2.8-gap)*5.6))
   }
  }
  const inPit=b.stopAt!==null&&bot[i]>=b.stopAt
  if(inPit)intent=clamp(((bot[i]-b.stopAt<110?12.16:6.55)-b.x)*4,-6.1,6.1)
  const lateral=clamp((intent-b.vx)*6.1/Math.sqrt(h.inertia),-maxLateral,maxLateral)
  if(!b.flight)b.vx+=lateral*dt
  else b.vx*=Math.exp(-dt*2.3)
  const side=min(6.1,b.velocity*.42,!inPit&&Math.sign(b.vx)===Math.sign(b.x)?max(0,7.45-abs(b.x))*4:7)
  b.vx=clamp(b.vx,-side,side)
  b.x=clamp(b.x+b.vx*dt,-7.45,inPit?pitSide(bot[i])-.24:7.45)
  b.drift=damp(b.drift,slide?b.slideSign*(.15+.19*b.slide*model.drift+(b.raised?.045:0)):0,slide?6/h.inertia:h.recovery,dt)
  if(!b.flight&&abs(b.drift)>.105&&b.velocity>7)refillDriver(b,dt*13)
  const heading=Math.atan2(b.vx,max(14,b.velocity))
  b.yaw=clamp(damp(b.yaw,heading+b.drift,8.6/h.inertia,dt)+b.spin*dt,-1.15,1.15)
  b.spin=damp(b.spin,0,4.6/h.inertia,dt)
  b.steer=damp(b.steer,clamp(lateral*.006+b.bend*.12-b.drift*.69,-.48,.48),h.steer,dt)
  const curve=(slope(bot[i]+3)-slope(bot[i]-3))/6
  bot[i]+=b.velocity*cos(heading)*dt*lineGainB1(curve,b.x,b.drift,b.flight)
  if(inPit){
   b.x=min(b.x,pitSide(bot[i])-.24)
   if(pitMedian(bot[i])){
    if(b.x>9.45)b.x=max(10.9,b.x)
    else b.x=min(7.45,b.x)
   }
  }
 }
 resolvePair()
 for(let i=0;i<2;i++){
  if(bot[i]>=FINISH)continue
  avoidTraffic(i)
  const b=drivers[i]
  if(!b.release)nearPassDriver(i,b)
  if(!b.release&&!rules.servicing)collide(i,bot[i],b.x,b.yaw,b.velocity,dt)
 }
}
function driverImpact(i,strength,kick,other,z=0,contact=null){
 const b=drivers[i],mass=bodyResponse48(b.car,other)
 const {hit,keep,wear:loss}=collisionCostB1(strength,mass,b.kit.armor)
 kick*=mass
 b.spin=clamp(b.spin-kick*z*hit*1.6/b.chassis.inertia,-2.4,2.4)
 b.velocity*=keep;b.vx=clamp(b.vx+kick,-5,5);b.boostUntil=-1
 for(const p of b.passes.values())p.dirty=true
 b.slideUntil=0;b.evasion=false;b.pass=null;b.windup=null
 b.caution=clock+1.9+(1-b.risk)*2.8;b.retryAt=clock+.65
 b.planAt=0
 const target=i?gold:red
 if(contact)target.rig?.damage49?.contact(hit,kick,contact.side?z:contact.end*2.08,
  contact.side?'slide':'nose',contact.graze,contact.offset,contact.car)
 botHit[i]=min(1,botHit[i]+loss)
 wear(i?gold:red,botHit[i])
}
function resolvePair(){
 const a=drivers[0],b=drivers[1]
 if(a.release||b.release||bot[0]>=FINISH||bot[1]>=FINISH||airGap(a.flight,b.flight))return
 const gap=bot[1]-bot[0],dx=b.x-a.x,angle=abs(b.yaw)+abs(a.yaw)
 const lateral=1.94+.8*angle-abs(dx),longitudinal=4.46-.51*angle-abs(gap)
 if(lateral<=0||longitudinal<=0)return
 const side=Math.sign(dx)||1,closing=abs(a.velocity-b.velocity)
 if(lateral<longitudinal){
  const left=side>0?a:b,right=side>0?b:a
  left.x=max(-7.45,left.x-lateral*.5*bodyResponse48(left.car,right.car))
  right.x=min(7.45,max(right.x+lateral*.5*bodyResponse48(right.car,left.car),left.x+abs(dx)+lateral))
  left.x=min(left.x,right.x-abs(dx)-lateral)
  left.vx=min(left.vx,0);right.vx=max(right.vx,0)
 }else{
  const behind=gap>0?0:1
  bot[behind]-=longitudinal
  drivers[behind].velocity=min(a.velocity,b.velocity)
 }
 if(clock<a.contactUntil){a.contactUntil=max(a.contactUntil,clock+.27);return}
 a.contactUntil=clock+.82;a.contacts++;b.contacts++
 const power=min(1,.2+closing/58+abs(a.yaw-b.yaw)*.33+abs(a.vx-b.vx)/120)
 const arm=clamp(gap*.5,-1.63,1.63)
 const edge=lateral<longitudinal,end=Math.sign(gap)||1,graze=edge&&closing<8
 driverImpact(0,power,-side*1.8,b.car,-arm,{side:edge,graze,end:-end,offset:dx*.5,car:gold})
 driverImpact(1,power,side*1.8,a.car,arm,{side:edge,graze,end,offset:-dx*.5,car:red})
}
function avoidTraffic(i){
 const b=drivers[i]
 if(altitude(b.flight)>1.61)return
 const n=trafficIndex(bot[i]),s=trafficAt(n)
 if(!movingTraffic(n,s)||botTraffic[i]===n)return
 const dx=b.x-trafficX(n)
 if(abs(s-bot[i])>=4.38||abs(dx)>=1.95+.49*abs(b.yaw))return
 const side=Math.sign(dx)||1
 const {strength,central,closing,overlap}=oncomingCostB1(1.95+.49*abs(b.yaw),dx,b.velocity,n)
 if(overlap<.08&&abs(b.yaw)<.14&&abs(b.vx)<3&&b.velocity>=12&&!b.flight)refillDriver(b,2)
 botTraffic[i]=n;strikeTraffic(n,-side)
 const struck=incomingCar(n)
 if(struck)struck.contact49={strength,offset:-dx*.5,target:i+1}
 driverImpact(i,strength,side*(1.8+strength*2.6),trafficModel48[n%3],clamp((bot[i]-s)*.5,-2,2),
  {side:overlap<.2,graze:overlap<.2,end:-1,offset:-dx*.5})
 b.velocity*=1-.88*central
 b.coastUntil=clock+central*(.32+.54*closing)
}
