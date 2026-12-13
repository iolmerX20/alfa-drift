// Service roads use the same metre coordinate as the racing line. The entry
// and exit land on block boundaries so the outside rail has no open ends.
const pitStarts=[328,1912,3528,5112]
const pitLength=176, pitWidth=6, rescueSeconds=8
function pitAt(s){return pitStarts.find(start=>s>=start&&s<=start+pitLength)}
function pitOffset(s){
 const at=pitAt(s)
 if(at===undefined)return 0
 const t=Math.min(1,(s-at)/60,(at+pitLength-s)/60)
 return pitWidth*t*t*(3-2*t)
}
function pitSide(s){return 7.95+pitOffset(s)}
function pitMedian(s){
 const at=pitAt(s)
 return at!==undefined&&s-at>=64&&s-at<112
}

// A near pass is measured throughout the overlap of the two bodies. Settle
// only after the rear clears, so grazing a car can never be scored as a miss.
function buildRaceRules(){
 const passes=new Map(),used=new Set()
 let pendingJump=false,dirtyJump=false,until=0,notice='',expiry=0,release=0,entry
 function reset(){
  passes.clear();used.clear();pendingJump=dirtyJump=false
  until=expiry=release=0;entry=undefined;notice=''
 }
 function announce(text,seconds=1.6){
  notice=text;expiry=clock+seconds
 }
 function reward(n,label){
  const before=fuel
  fuel=Math.min(fuelLimit(choice),fuel+n)
  if(fuel>before)announce(label+'  +'+Math.round(fuel-before)+' НИТРО')
 }
 function pass(id,ahead,clearance,depth,ground=true){
  let p=passes.get(id)
  if(ahead>depth){
   if(ahead<depth+12)passes.set(id,{gap:Infinity,dirty:false})
   else passes.delete(id)
   return
  }
  if(!p)return
  if(ahead>=-depth){
   p.dirty ||= !ground||clearance<=0||speed<12
   p.gap=Math.min(p.gap,clearance)
  }else{
   passes.delete(id)
   if(!p.dirty&&p.gap<=.83&&ground&&damage<1)reward(p.gap<=.42?6:3,'ВПРИТИРКУ')
  }
 }
 function hit(){
  for(const p of passes.values())p.dirty=true
  if(flight||pendingJump)dirtyJump=true
 }
 function takeoff(){dirtyJump=false;pendingJump=false}
 function evasion(){pendingJump=true}
 function finishJump(){
  if(!flight&&pendingJump){
   pendingJump=false
   if(!dirtyJump&&damage<1)reward(10,'УКЛОНЕНИЕ')
  }
 }
 function service(){
  if(release){
   speed=nitro=0
   if(clock+1e-8<release)return true
   release=0;used.add(entry)
   const amount=Math.min(damage,.5),capacity=fuelLimit(choice)
   const before=fuel
   fuel=Math.min(capacity,before+capacity/2)
   if(amount){damage-=amount;wear(hero,damage)}
   const gains=[]
   const percent=ratio=>Math.max(1,Math.round(ratio*100))+'%'
   if(amount)gains.push('КУЗОВ +'+percent(amount))
   if(fuel>before)gains.push('НИТРО +'+percent((fuel-before)/capacity))
   announce(gains.join('  ·  '),2)
   transient(450,840,.26,.16)
   return true
  }
  const at=pitAt(d)
  if(damage>=1&&!until){until=clock+rescueSeconds;nitro=0}
  if(until&&clock>=until)return false
  if(at===undefined)entry=undefined
  else{
   const pos=d-at
   if(pos<64&&x>10.9&&!flight)entry=at
   if(entry===at&&x>=10.9&&pos>=82&&pos<=104&&!used.has(at)&&!flight){
    if(!damage&&fuel>=fuelLimit(choice)){used.add(at);announce('КУЗОВ И НИТРО 100%');return true}
    // Reaching the box beats the rescue deadline. Only credit a completed stop.
    release=clock+2;until=0;speed=nitro=0
    transient(710,310,.15,.1)
   }
  }
  return true
 }
 function hud(){
  const health=$('health'),pct=damage>=1?0:Math.max(1,Math.round((1-damage)*100))
  health.classList.toggle('low',pct<=25)
  $('condition').textContent=!pct?'Авария':pct<=25?'Критично':'Кузов'
  $('integrity').textContent=pct+'%'
  $('life').style.transform='scaleX('+(1-damage)+')'
  const alert=incomingStatus().replace(/\s*·\s*$/,'')
  $('eventLine').textContent=alert&&alert!=='УКЛОНЕНИЕ'?alert:clock<expiry?notice:alert
  const hint=$('pitHint'),target=pitStarts.find(a=>!used.has(a)&&(a+64>d||entry===a&&a+104>d))
  const metres=target===undefined?Infinity:Math.max(0,Math.ceil(target-d))
  let text=''
  if(until)text='До схода '+Math.max(0,until-clock).toFixed(1)+' с'
  if(metres<190||until&&isFinite(metres)){
   if(text)text+='  /  '
   text+=metres?'ПИТ-СТОП  '+metres+' м  ↗':x>10.9?'КУЗОВ И НИТРО  +50%':'НА ПИТ-СТОП  →'
  }
  if(release)text='ПИТ-СТОП  ·  '+Math.max(0,release-clock).toFixed(1)+' с'
  hint.hidden=!text;hint.classList.toggle('critical',!!until);hint.textContent=text
 }
 return {reset,pass,hit,takeoff,evasion,finishJump,service,hud,used,
  get servicing(){return release>0},get remaining(){return until?Math.max(0,until-clock):0}}
}
