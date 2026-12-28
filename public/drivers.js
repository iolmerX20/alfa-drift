// Cars use the same reserve, jump arc and ability timing in both modes.
const fuelLimit=id=>id===3||id===4?96:128
const duelSlots=[[3,4],[2,3],[3,4],[4,0],[3,1],[3,4],[3,4]]
let drivers=[],evadedAt=-50,missedAt=-50
// First start keeps the familiar match-up. Rotate the remaining four
// opponents over the next two races in this tab, even after a restart.
const rosters=duelSlots.map(()=>[])
function nextOpponents(id){
 const rest=rosters[id]
 if(!rest.length){
  for(let n=0;n<duelSlots.length;n++)if(n!==id&&!duelSlots[id].includes(n))rest.push(n)
  for(let n=rest.length-1;n>0;n--){
   const j=Math.floor(Math.random()*(n+1))
   ;[rest[n],rest[j]]=[rest[j],rest[n]]
  }
  return duelSlots[id]
 }
 return rest.splice(0,2)
}
function resetDrivers(){
 drivers=[red,gold].map((o,i)=>newDriver(o.choice,i,net?i:Math.floor(Math.random()*4294967296)))
}
function airGap(q,r){return abs(altitude(q)-altitude(r))>1.61}
// Lock distance with the selected target. Later movement can change a dodge,
// never the strength of an already committed burst. Keep the full dodge window.
const pushRecovery=7.2,jumpRecovery=9.6
const pushFalloff=range=>clamp((range-12)/93,0,1)
const pushPower=range=>.84+.09*pushFalloff(range)
const pushDuration=range=>3.36-.54*pushFalloff(range)
const soloPush={rolled:-50,charged:-50},pushDamage=.04
// The victim rolls once per burst. Keep the full flight window open before
// applying damage. Peers receive the verdict and health in normal snapshots.
function resolvePush(state,at){
 const age=clock-at
 if(age<1.3||state.charged===at)return false
 if(age<=2.61){
  if(choice===4&&altitude(flight)>=.84)return true
  if(state.rolled!==at){
   state.rolled=at
   return sliding&&keys.Space&&!flight&&Math.random()<.5
  }
 }else{
  state.charged=at
  damage=min(1,damage+pushDamage);wear(hero,damage)
 }
 return false
}
function damageBot(i,state,at){
 if(clock-at<=2.61||state.charged===at)return
 state.charged=at
 botHit[i]=min(1,botHit[i]+pushDamage);wear(i?gold:red,botHit[i])
}
function dodge(){
 if(slowedUntil<=clock||!resolvePush(soloPush,rivalAt))return
 evadedAt=rivalAt;slowedUntil=-1
}
function botAim(i){
 let nearest=105.001,target=-1
 for(const j of [-1,1-i]){
  if(j<0?rules.servicing:drivers[j].release)continue
  const dist=j<0?d:bot[j],lane=j<0?x:botX(j)
  const gap=Math.hypot(bot[i]-dist,botX(i)-lane)
  if(dist<FINISH&&gap<nearest){nearest=gap;target=j+1}
 }
 return target // hero = 0, red = 1, gold = 2
}
// Evaluate a commitment from what this driver saw. The actual target still
// obeys the same nearest-car rule and 105 m radius as the player's ability.
function considerPush(i,b){
 if(b.windup){
  if(clock<b.windup)return
  b.windup=null
  b.attack=clock;b.target=botAim(i);b.dodged=false
  const id=b.target-1
  b.range=id<0?Math.hypot(d-bot[i],x-b.x):Math.hypot(bot[id]-bot[i],botX(id)-b.x)
  b.nextAttack=clock+pushRecovery+judgment(b)*1.56
  if(b.target===0){rivalAt=clock;incomingPower=pushPower(b.range);slowedUntil=clock+pushDuration(b.range)}
  return
 }
 if(clock<b.nextAttack||bot[i]>FINISH-125||clock<b.caution||b.slow>clock||!b.awareness.length)return
 b.nextAttack=clock+b.reaction
 const r=b.awareness.reduce((a,r)=>abs(a.gap)<abs(r.gap)?a:r)
 // Don't give the leader an empty road by firing at the other pursuer.
 // Fight for second when the cars overlap or the final approach begins.
 // A committed shot still locks the nearest car, with no target swap.
 const front=b.awareness.some(o=>o!==r&&o.gap>r.gap+9&&o.gap>13)
 if(front&&FINISH-bot[i]>440&&r.gap>5)return
 const leaving=r.closing*Math.sign(r.gap)<-3
 if(r.air||r.gap< -9&&r.closing>1||abs(r.gap)>58+(leaving?24:0)||abs(r.gap)>24&&abs(r.closing)<.5)return
 // Wait for a better exit when the target can still jump. A driver can
 // change lanes, launch, or even leave range after the decision was made.
 if(b.traffic?.t<.69&&abs(b.traffic.path-b.x)<2.42||b.action==='feint')return
 if(r.car===4&&r.gap>10&&!leaving&&judgment(b)<.57)return
 b.windup=clock+b.reaction*(1+b.looking)+judgment(b)*(.42+.38*b.pressure)
}
function safeLanding(i,b){
 const duration=1.64
 for(const r of b.awareness){
  const gap=r.gap-duration*r.closing
  if(abs(gap)<6.1+.72*b.looking&&abs(r.lane+r.vx*.4-b.x-b.vx*.4)<2.35)return false
 }
 const a=b.traffic
 if(a&&abs(a.t-duration)<.32&&abs(a.path-b.x-b.vx*.4)<2.44)return false
 // During a barrel roll the steering is unloaded. Anticipate traffic at
 // touchdown even when the current lane decision concerns an earlier car.
 const s=bot[i],index=trafficIndex(s)
 if(index<0)return true
 const touchdown=b.x+b.vx*.42
 for(let n=index;n<=index+1;n++){
  const gap=trafficAt(n)-s
  if(gap<20||gap>185)continue
  const t=gap/max(1,b.velocity+trafficSpeed(n))
  const meet=s+b.velocity*t
  if(t>1.08&&t<2.46&&movingTraffic(n,meet)&&abs(trafficX(n)-touchdown)<2.88)return false
 }
 return true
}
function jumpBot(b,reason){
 b.flight=.00001;b.nextJump=clock+jumpRecovery;b.nextPass=clock+16+judgment(b)*7
 b.jumps++;b.jumpReason=reason;b.slideUntil=0;b.evade=null
}
function considerFlight(i,b){
 if(b.flight||clock<b.nextJump||bot[i]>=FINISH-215)return
 const attacker=drivers[1-i],fromPlayer=!!(tagged&(1<<i))
 const at=fromPlayer?burstAt:attacker.target===i+1?attacker.attack:-50
 const age=clock-at
 if(age>=0&&age<=3.1){
  if(!b.evade||b.evade.at!==at){
   // The first cue is the window. A driver who misses it can still react
   // to the actual hit, but needs time and a safe place to land.
   const seen=b.awareness.some(r=>r.id===(fromPlayer?-1:1-i))
   const focus=judgment(b)
   const busy=b.pass||b.traffic?.t<1.12||clock<b.caution
   const miss=!seen||focus<.26+.54*b.looking+.15*b.pressure+(busy?.16:0)
   const delay=b.reaction*(.89+judgment(b)*1.1)+.25*b.looking
   const read=miss?1.43+judgment(b)*1.46:.39+judgment(b)*.61
   b.evade={at,when:at+delay+read}
  }
  if(clock>=b.evade.when&&safeLanding(i,b))jumpBot(b,'evade')
  return
 }
 b.evade=null
 if(clock<b.nextPass||b.velocity<21||clock<b.caution||!safeLanding(i,b))return
 const a=b.traffic
 if(a&&a.t>.5&&a.t<.78&&abs(a.path-b.x)<1.48&&abs(b.vx)<3.3){
  jumpBot(b,'traffic');return
 }
 for(const r of b.awareness){
  if(r.air)continue
  if(abs(r.lane-b.x)<1.63&&r.closing>10&&r.gap>4.5+r.closing*.28&&
    r.gap<r.closing*.92&&r.gap+4.5<r.closing*1.35){
   jumpBot(b,'pass');return
  }
  // Anticipate an observed Priora, never a key press. This can be baited:
  // if the attack comes later the car will already be landing.
  if(r.car===3&&clock-b.lastPush>5.88&&abs(r.gap)<14&&r.closing*Math.sign(r.gap)>1.6&&
     clock>b.readAgain){
   b.readAgain=clock+2.25
   if(judgment(b)<.16+.12*b.hits){jumpBot(b,'anticipate');return}
  }
 }
}
// A driver who saw the window open can try the same short drift as the
// player. Commit before the first tracer, with one 50% roll at most.
function braceForPush(i,b){
 if(b.car===4||b.car===3||b.stopAt!==null||b.velocity<23||clock<b.caution)return
 const other=drivers[1-i],player=!!(tagged&(1<<i))
 const at=player?burstAt:other.target===i+1?other.attack:-50
 const age=clock-at
 if(age<.56+b.reaction||age>1.13||b.bracedAt===at)return
 b.bracedAt=at
 if(!b.awareness.some(r=>r.id===(player?-1:1-i))||b.traffic?.t<1.04||b.pass||
    b.awareness.some(r=>abs(r.gap)<6.2&&abs(b.x-r.lane)<3))return
 if(judgment(b)>.64+.23*b.slide-.34*b.looking)return
 b.slideSign=Math.sign(b.bend)||-Math.sign(b.x)||1
 b.slideUntil=at+1.46;b.slideAgain=at+2.26
}
function actBots(dt){
 for(let i=0;i<2;i++){
  const b=drivers[i]
  if(b.flight){
   b.flight+=dt/1.64
   if(b.flight>=1){
    b.flight=0
    if(b.evasion)refillDriver(b,10)
    b.evasion=false
    const heading=Math.atan2(b.vx,max(14,b.velocity))
    b.velocity*=1-landingLossB1(clamp(abs(b.yaw-heading)*1.8+abs(heading)*.82,0,1))
   }
  }
  if(bot[i]>=FINISH)continue
  const pressed=bot[i]-d>0&&bot[i]-d<19||bot[i]-bot[1-i]>0&&bot[i]-bot[1-i]<19
  b.pressure=clamp(b.pressure+(pressed?.18:-.34)*dt,0,1)
  rememberPasses(i,b)
  if(clock>=b.planAt)planDriver(i,b)
  if(b.car===3&&b.stopAt===null)considerPush(i,b)
 }
 for(let i=0;i<2;i++){
  const b=drivers[i]
  if(b.car===4&&b.stopAt===null)considerFlight(i,b)
  else braceForPush(i,b)
 }
 // Use the physical flight arc, or one drift roll per burst. A bad guess
 // about timing never changes the collision window or the damage rule.
 for(let i=0;i<2;i++){
  const b=drivers[i],other=drivers[1-i],fromPlayer=!!(tagged&(1<<i))
  if(!fromPlayer&&(other.target!==i+1||other.dodged))continue
  const at=fromPlayer?burstAt:other.attack,age=clock-at
  const range=fromPlayer?burstRange:other.range
  if(age<1.3||age>=pushDuration(range)||b.charged===at)continue
  b.lastPush=at
  if(age>2.61){
   damageBot(i,b,at)
   if(fromPlayer)b.hits++
   continue
  }
  const first=b.roll!==at
  b.roll=at
  if(altitude(b.flight)>=.84||first&&clock<b.slideUntil&&abs(b.drift)>.105&&judgment(b)<.5){
   if(b.flight)b.evasion=true
   if(fromPlayer){tagged=0;missedAt=at}
   else{b.slow=-1;other.dodged=true}
  }else if(!fromPlayer){b.slow=at+pushDuration(range);b.slowPower=pushPower(range)}
 }
}
function incomingStatus(){
 if(clock<0)return ''
 if(evadedAt>=0&&clock-evadedAt<3.6)return 'УКЛОНЕНИЕ  ·  '
 if(slowedUntil<=clock)return ''
 if(clock>=rivalAt+1.3)return 'ПУШ • ЗАМЕДЛЕНИЕ  ·  '
 return choice===4&&cooldown<=0?'ПУШ • ПРЫГАЙ [E]  ·  ':'ПУШ • ДРИФТ 50%  ·  '
}
function availablePeer(r){
 return !!r&&!r.out&&!r.finish&&!r.pose.stale&&!r.pose.recovering&&!r.pose.service&&r.pose.d<FINISH
}
function visibleTarget(index){
 if(index<0)return -1
 if(!index)return rules.servicing||done?-1:0
 const n=index-1
 return (net?availablePeer(rivals[n]):bot[n]<FINISH&&!drivers[n].release)?index:-1
}
function burstFor(i){
 // A miss still has a muzzle and a direction. A car that disappeared,
 // disconnected or entered service must not turn into a new shot.
 if(!i)return {age:burstAge(),target:visibleTarget(tagged===1?1:tagged===2?2:-1),velocity:speed,
  freeAim:missedAt===burstAt||(!tagged&&burstRange===0)}
 if(net){
  const r=rivals[i-1]
  if(!r||r.out||r.finish||r.pose.stale||r.pose.service)return {age:-1,target:-1,velocity:0}
  const other=rivals.findIndex(peer=>peer.id===r.target)
  const missed=r.dodged===r.attack
  const target=missed?-1:r.target===slot?0:other<0?-1:other+1
  return {age:clock-r.attack,target:visibleTarget(target),velocity:r.pose.speed,
   freeAim:missed||(r.target<0&&r.range===0)}
 }
 const b=drivers[i-1]
 const missed=b.dodged||b.target===0&&evadedAt===b.attack
 return {age:clock-b.attack,target:visibleTarget(missed?-1:b.target),velocity:b.velocity,
  freeAim:missed||b.target<0}
}
