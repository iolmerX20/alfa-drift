// Service roads use the same metre coordinate as the racing line. The entry
// and exit land on block boundaries so the outside rail has no open ends.
const pitStarts=[328,1912,3528,5112]
const pitLength=176, pitWidth=6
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
function buildRaceRules(onPass=()=>{}){
 const passes=new Map(),used=new Set()
 let pendingJump=false,dirtyJump=false,notice='',expiry=0,release=0,entry,job=null
 function reset(){
  passes.clear();used.clear();pendingJump=dirtyJump=false
  expiry=release=0;entry=undefined;notice='';job=null
 }
 function announce(text,seconds=1.6){
  notice=text;expiry=clock+seconds
 }
 function reward(n,label,side=0){
  onPass(side,n)
  const before=fuel
  fuel=Math.min(fuelLimit(choice),fuel+n)
  if(fuel>before)announce(label+'  +'+Math.round(fuel-before)+' НИТРО')
 }
 function pass(id,ahead,clearance,depth,ground=true,side=0){
  let p=passes.get(id)
  if(ahead>depth){
   if(ahead<depth+12)passes.set(id,{gap:Infinity,dirty:false})
   else passes.delete(id)
   return
  }
  if(!p)return
  if(ahead>=-depth){
   p.dirty ||= !ground||clearance<=0||speed<12
   if(clearance<p.gap){p.gap=clearance;p.side=Math.sign(side)}
  }else{
   passes.delete(id)
   if(!p.dirty&&p.gap<=.83&&ground)reward(p.gap<=.42?6:3,'ВПРИТИРКУ',p.side)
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
   if(!dirtyJump)reward(10,'УКЛОНЕНИЕ')
  }
 }
 function service(){
  if(release){
   speed=nitro=0
   if(clock+1e-8<release)return
   release=0;used.add(entry);job.done=true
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
   return
  }
  const at=pitAt(d)
  if(at===undefined)entry=undefined
  else{
   const pos=d-at
   // Match the divider decision, including the first frame across its nose.
   if(pos<67&&x>9.45&&!flight)entry=at
   else if(pos<64)entry=undefined
   if(entry===at&&x>=10.9&&pos>=82&&pos<=104&&!used.has(at)&&!flight){
    if(!damage&&fuel>=fuelLimit(choice)){used.add(at);announce('КУЗОВ И НИТРО 100%');return}
    release=clock+2;speed=nitro=0
    job={at:entry,start:clock,done:false}
    transient(710,310,.15,.1)
   }
  }
 }
 function hud(){
  const health=$('health'),pct=damage>=1?0:Math.max(1,Math.round((1-damage)*100))
  health.classList.toggle('low',pct<=25)
  $('condition').textContent=pct>0&&pct<=25?'Критично':'Кузов'
  $('speedLimit').hidden=pct!==0
  $('integrity').textContent=pct+'%'
  $('life').style.transform='scaleX('+(1-damage)+')'
  const alert=incomingStatus().replace(/\s*·\s*$/,'')
  $('eventLine').textContent=alert&&alert!=='УКЛОНЕНИЕ'?alert:clock<expiry?notice:alert
  const hint=$('pitHint'),target=pitStarts.find(a=>!used.has(a)&&(a+64>d||entry===a&&a+104>d))
  const metres=target===undefined?Infinity:Math.max(0,Math.ceil(target-d))
  let text=''
  if(metres<190){
   text=metres?'ПИТ-СТОП  '+metres+' м  ↗':x>10.9?'КУЗОВ И НИТРО  +50%':'НА ПИТ-СТОП  →'
  }
  if(release)text='ПИТ-СТОП  ·  '+Math.max(0,release-clock).toFixed(1)+' с'
  hint.hidden=!text;hint.textContent=text
 }
 function graze(side){reward(2,'КАСАНИЕ',side)}
 return {reset,pass,hit,graze,takeoff,evasion,finishJump,service,hud,used,
  get pitJob(){return job},get servicing(){return release>0}}
}
