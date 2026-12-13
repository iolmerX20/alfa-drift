// Cars use the same reserve, jump arc and ability timing in both modes.
const fuelLimit=id=>id===3||id===4?96:128
const duelSlots=[[3,4],[2,3],[3,4],[4,0],[3,1],[3,4]]
let drivers=[],evadedAt=-50,missedAt=-50
function resetDrivers(){
 drivers=[red,gold].map((o,i)=>({
  car:o.choice,fuel:fuelLimit(o.choice),boostUntil:-1,nextBoost:6.4+3.1*i,
  flight:0,nextJump:0,nextPass:8,jumps:0,attack:-50,target:-1,nextAttack:3.1+1.6*i,
  slow:-1,dodged:false,velocity:0
 }))
}
function airGap(q,r){return abs(altitude(q)-altitude(r))>1.61}
function dodge(){
 if(choice!==4||slowedUntil<=clock||clock<rivalAt+1.3||clock>rivalAt+2.61||altitude(flight)<.84)return
 evadedAt=rivalAt;slowedUntil=-1
}
function botAim(i){
 let nearest=105,target=-1
 for(const j of [-1,1-i]){
  const dist=j<0?d:bot[j],lane=j<0?x:botX(j)
  const gap=Math.hypot(bot[i]-dist,botX(i)-lane)
  if(dist<FINISH&&gap<nearest){nearest=gap;target=j+1}
 }
 return target // hero = 0, red = 1, gold = 2
}
function actBots(dt){
 for(const [i,b] of drivers.entries()){
  if(b.flight){b.flight+=dt/1.64;if(b.flight>=1)b.flight=0}
  if(bot[i]>=FINISH)continue
  if(clock>=b.nextBoost&&b.fuel>=32&&b.slow<=clock&&bot[i]<FINISH-130&&
     (d+25>bot[i]||bot[1-i]>bot[i])&&abs(slope(bot[i]+45)-slope(bot[i]))<.17){
   b.boostUntil=clock+1.65;b.nextBoost=clock+13+2*i;b.fuel-=32
  }
  if(b.car===3&&clock>=b.nextAttack&&bot[i]<FINISH-125){
   b.nextAttack=clock+.28
   const target=botAim(i)
   if(target<0)continue
   b.attack=clock;b.target=target;b.nextAttack=clock+8.5;b.dodged=false
   if(target===0){rivalAt=clock;slowedUntil=clock+3.93}
  }
 }
 for(const [i,b] of drivers.entries()){
  if(b.car!==4||b.flight||clock<b.nextJump||bot[i]>=FINISH-215)continue
  const attacker=drivers[1-i]
  const age=(tagged&(1<<i))?burstAge():attacker.target===i+1?clock-attacker.attack:-1
  // The apex is at 0.82 s. A car in an adjacent lane, or one we
  // would only draw level with after landing, doesn't justify a jump.
  const evade=age>.96&&age<2.05
  if(!evade&&(clock<b.nextPass||b.velocity<21))continue
  const gap=d-bot[i],closing=b.velocity-speed
  const pass=closing>10&&gap>4.5+closing*.28&&gap<closing*.92&&
    gap+4.5<closing*1.35&&abs(x-botX(i))<1.6&&!flight
  const n=trafficIndex(bot[i]),ahead=trafficAt(n)-bot[i]
  const encounterTime=ahead/(b.velocity+cruising)
  // Leave ordinary avoidance to avoidTraffic. Only committed, head-on
  // conflicts need the ability. Never pre-empt an incoming attack.
  const headOn=n>=0&&inTraffic(bot[i]+ahead)&&encounterTime>.51&&encounterTime<.76&&
    abs(trafficLane[n%8]-botX(i))<1.18
  if(evade||((age<0||age>2.61)&&(pass||headOn))){
   b.flight=.00001;b.nextJump=clock+4.8;b.nextPass=clock+22;b.jumps++
  }
 }
 for(const [i,b] of drivers.entries()){
  if(b.car!==3||b.target<=0||b.dodged||clock<b.attack+1.3||clock>b.attack+2.61)continue
  const victim=drivers[b.target-1]
  if(altitude(victim.flight)>.84){victim.slow=-1;b.dodged=true}
  else victim.slow=b.attack+3.93
 }
 if(tagged&&burstAge()>=1.3&&burstAge()<2.61&&altitude(drivers[tagged===1?0:1].flight)>.84){
  tagged=0;missedAt=burstAt
 }
}
function incomingStatus(){
 if(clock<0)return ''
 if(evadedAt>=0&&clock-evadedAt<3.6)return 'УКЛОНЕНИЕ  ·  '
 if(slowedUntil<=clock)return ''
 if(clock>=rivalAt+1.3)return 'ПУШ • ЗАМЕДЛЕНИЕ  ·  '
 return choice===4&&cooldown<=0?'ПУШ • ПРЫГАЙ [E]  ·  ':'ПУШ • АТАКА  ·  '
}
function burstFor(i){
 if(!i)return {age:burstAge(),target:tagged===1?1:tagged===2?2:-1,velocity:speed}
 if(net){const r=rivals[i-1];return {age:clock-(r?.attack??-50),target:r?.target===slot?0:-1,velocity:r?.pose.speed||0}}
 const b=drivers[i-1]
 return {age:clock-b.attack,target:b.dodged||b.target===0&&evadedAt===b.attack?-1:b.target,velocity:b.velocity}
}
