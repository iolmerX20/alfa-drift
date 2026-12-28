// One WebRTC channel per guest. The host owns the roster, clock and relay;
// clients own their own physics. Guest packets never choose a sender slot.
let session=null,rivals=[]
const peerPrefix='alfa-drift-25-'
const gridSeconds=6.4
const gridLane=id=>session.size===2?(id?3:-3):(id-1)*4.28
function leave(){
 const s=session
 session=null;net=false;rivals=[]
 if(s){clearInterval(s.timer);s.peer?.destroy()}
 $('lobby').close();$('room').textContent='';$('again').disabled=false
}
window.addEventListener('pagehide',leave)
function roomError(message,title='Не удалось подключиться'){
 $('roomError').querySelector('strong').textContent=title
 $('errorDetail').textContent=message
 $('roomError').hidden=false;$('status').hidden=true
 $('soloRace').hidden=false;$('lobby').scrollTop=0
}
function roomNotice(kind,title,detail){
 const status=$('status')
 $('roomError').hidden=true;status.hidden=false
 // A roster update arrives with each network packet. Announce changes only.
 if(status.dataset.kind!==kind)status.dataset.kind=kind
 if($('roomTitle').textContent!==title)$('roomTitle').textContent=title
 if($('roomDetail').textContent!==detail)$('roomDetail').textContent=detail
 $('soloRace').hidden=kind!=='alone'
}
function roomStatus(s){
 if(s.round){
  if(mode==='end'){
   const ready=s.players.filter(p=>p?.ready>s.round).length
   $('again').disabled=s.ready>s.round||s.broken
   $('again').textContent=s.broken?'Игрок вышел':ready?'Реванш · '+ready+'/'+s.size:'Реванш'
  }
  return
 }
 const list=s.players.filter(Boolean)
 $('ready').hidden=!list.length||slot<0
 $('ready').disabled=s.ready>0
 const missing=s.size-list.length
 const count=list.length+' из '+s.size+(s.laps===1?' · 1 круг':' · 2 круга')
 const cars=list.map(p=>specs[p.car].name+(p.ready?' ✓':'')).join(' / ')
 const button=s.ready?'Ты готов ✓':'Я готов'
 if($('ready').textContent!==button)$('ready').textContent=button
 if(list.length===1){
  const invite=missing===2?'двум друзьям':'другу'
  roomNotice('alone','Ты один в комнате · '+count,
   'Для старта '+(missing===2?'нужны ещё два игрока':'нужен ещё один игрок')+'. Отправь код '+invite+' или выбери гонку с ботами.')
 }else if(missing){
  roomNotice('waiting','Ждём ещё одного игрока · '+count,cars)
 }else{
  const title=!s.ready?'Подтверди старт':list.every(p=>p.ready)?'Готовим старт':'Ждём готовности'
  roomNotice('full',title+' · '+count,cars)
 }
}
function confirmRace(){
 const s=session
 if(!s||s.broken)return
 s.ready=s.round+1
 if(slot>=0)s.players[slot]=localState(s)
 roomStatus(s);sendRace(s,true)
}
function connect(host){
 if(session)return
 const code=host?Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join(''):$('code').value.trim().toUpperCase()
 if(!/^[A-Z2-9]{6}$/.test(code))return roomError('Код комнаты состоит из шести символов. Введи его латинскими буквами и цифрами.','Проверь код')
 const s=session={host,code,laps:host?selectedLaps:2,size:host?Number($('roomSize').value):0,round:0,ready:0,links:new Map(),
  players:[],created:performance.now(),next:0,seq:0,rtt:0}
 slot=host?0:-1
 $('options').hidden=true;roomNotice('connecting',host?'Создаём комнату…':'Подключаемся…','')
 const lost=()=>{
  if(session!==s)return
  if(host)return fail('Нет связи с сервером игры. Проверь интернет и создай комнату заново.')
  fail(slot<0?'Для сетевой гонки нужен второй игрок. Проверь код и убедись, что ведущий не закрыл комнату.':'Связь с ведущим прервалась. Проверь интернет и войди заново.')
 }
 function drop(link){
  if(session!==s||s.links.get(link.id)!==link)return
  if(!host)return lost()
  s.links.delete(link.id)
  s.grid=null
  if(s.round){
   s.broken=true
   const player=s.players[link.id]
   player.left=true
   markLeft(link.id)
  }else s.players[link.id]=null
  link.conn.close()
  roomStatus(s)
 }
 try{
  const id=host?peerPrefix+code:peerPrefix+crypto.randomUUID()
  const peer=s.peer=new Peer(id,{config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}})
  function attach(c){
   if(session!==s||c.serialization!=='json'){c.close();return}
   const id=host?[1,2].find(i=>i<s.size&&!s.links.has(i)):0
   if(id==null||s.round||s.links.has(id)){
    c.on('open',()=>{c.send({full:true});setTimeout(()=>c.close(),500)})
    return
   }
   const link={id,conn:c,best:Infinity,samples:0,last:performance.now(),seen:-1}
   s.links.set(id,link)
   c.on('error',()=>drop(link));c.on('close',()=>drop(link))
   c.on('data',v=>{if(session===s&&s.links.get(id)===link&&v&&typeof v==='object')readRace(s,link,v)})
   c.on('open',()=>{
    if(session!==s)return
    link.last=performance.now();sendRace(s,true)
   })
  }
  peer.on('connection',c=>host?attach(c):c.close())
  peer.on('call',call=>call.close())
  peer.on('open',()=>{
   if(session!==s)return
   s.listed=true
   if(host){
    $('room').textContent=code;s.players[0]=localState(s);roomStatus(s)
   }else attach(peer.connect(peerPrefix+code,{serialization:'json',reliable:false}))
  })
  peer.on('error',e=>{
   if(session!==s)return
   if(!host&&slot<0&&e.type==='peer-unavailable')return fail('Комната не найдена. Попроси друга создать комнату и прислать код. Если играешь один, выбери гонку с ботами.')
   if(!s.links.size||!host&&!s.links.get(0)?.conn.open)lost()
  })
  peer.on('disconnected',()=>{if(!s.links.size||host&&!s.round&&s.links.size<s.size-1)lost()})
  s.timer=setInterval(()=>{
   if(session!==s)return
   const now=performance.now()
   if(!s.listed&&now-s.created>15000)return lost()
   for(const link of s.links.values())if(now-link.last>15000)drop(link)
   if(session===s)sendRace(s)
  },80)
 }catch{lost()}
}
function localState(s){
 const p={car:choice,kit:builds[choice].slice(),ready:s.ready,round:s.round}
 if(!s.round)p.grid14=s.grid?.done?s.grid.key:''
 // Only the visual ride settings are needed by other clients. Legacy
 // clients continue to receive exactly five appearance/transmission fields.
 if(s.round&&setup?.handling){
  const {spring,height}=setup.handling
  if(spring||height)p.ride48=[spring,height]
 }
 if(s.round&&typeof tokyo50!=='undefined'&&tokyo50?.scene.reactions)p.road50=tokyo50.scene.reactions.wire.slice()
 if(s.round&&damage&&typeof Damage49!=='undefined'){
  const marks=Damage49.packet()
  if(marks){
   p.panels49=marks
   if(Damage49.points492)p.points492=Damage49.points492
  }
 }
 if(s.round&&choice===3&&chassis48.pivot)p.pivot48=chassis48.pivot
 if(s.round&&choice===5)Object.assign(p,{raised,shiftedAt})
 if(s.round)Object.assign(p,{retired:false,service:rules.servicing,fuel,flight,speed,vz:speed*cos(move)*lineGainB1((slope(d+3)-slope(d-3))/6,x,slip,flight),vx:roadVX,acc:roadAccel,
  yaw,steer:wheelAngle,time:clock,damage,d:done?FINISH:min(d,FINISH),x,a:angle,n:nitro>0,finish:done,
  burst:choice===3&&burstAt>=0?{at:burstAt,range:burstRange,target:rivals.find((r,i)=>tagged===(1<<i))?.id??-1}:null,
  hits:rivals.map(r=>r.hit).filter(h=>h&&clock-h.at<.55),
  dodges:rivals.filter(r=>r.target===slot&&r.dodged>=0).map(r=>({id:r.id,at:r.dodged}))})
 // Older builds validate the centre lane before reading any other
 // state. Send the extra width at the actual guardrail separately.
 if(s.round&&(p.x< -7.95||p.x>pitSide(p.d))){
  p.edge492=p.x
  p.x=clamp(p.x,-7.95,pitSide(p.d))
 }
 return p
}
function sendRace(s,force=false){
 if(!s||!s.links.size)return
 const now=performance.now()
 if(!force&&now<s.next)return
 s.next=now+(mode==='play'?30:75)
 const me=localState(s)
 if(slot>=0)s.players[slot]=me
 for(const l of s.links.values()){
  if(!l.conn.open||l.conn.dataChannel.bufferedAmount>16384)continue
  const packet={seq:++s.seq,tx:now,echo:l.echo,rx:l.rx,synced:l.samples>=3,me}
  if(s.host)Object.assign(packet,{laps:s.laps,size:s.size,slot:l.id,start:s.start,others:s.players.map((p,i)=>i&&i!==l.id?p:null)})
  l.conn.send(packet)
 }
}
function validState(s,p){
 const finite=Number.isFinite
 if(!p||!Number.isInteger(p.car)||!specs[p.car]||!validKit(p.kit)||!Number.isInteger(p.round)||
  p.round<0||p.round<s.round-1||p.round>s.round+1||!Number.isInteger(p.ready)||p.ready<p.round||p.ready>p.round+1)return false
 if(!p.round)return p.grid14===undefined||typeof p.grid14==='string'&&p.grid14.length<=64
 if(p.edge492!==undefined&&!validEdge492(p))return false
 if(p.road50!==undefined&&(!Array.isArray(p.road50)||p.road50.length>72||
  !p.road50.every(n=>Number.isSafeInteger(n)&&n>=0)))return false
 if((p.panels49!==undefined||p.points492!==undefined)&&
    (!p.damage||typeof panels49==='undefined'||!panels49.decode(p.panels49,p.points492)))return false
 if(p.ride48!==undefined&&(!Array.isArray(p.ride48)||p.ride48.length!==2||
  !p.ride48.every(v=>Number.isInteger(v)&&abs(v)<=2)))return false
 if(p.pivot48!==undefined&&(p.car!==3||!finite(p.pivot48)||abs(p.pivot48)>2*Math.PI))return false
 if(p.raised!==undefined||p.shiftedAt!==undefined){
  if(p.car!==5||typeof p.raised!=='boolean'||!finite(p.shiftedAt)||p.shiftedAt>p.time)return false
 }
 return [p.d,p.x,p.a,p.time,p.vz,p.vx,p.acc,p.yaw,p.steer,p.flight,p.speed,p.damage,p.fuel,p.finish].every(finite)&&
  p.d>=-12&&p.d<=FINISH&&p.x>=-8&&p.x<=pitSide(p.d)+.05&&p.fuel>=0&&p.fuel<=fuelLimit(p.car)&&
  abs(p.a)<=2&&abs(p.steer)<=2&&p.speed>=-8&&p.speed<=100&&p.damage>=0&&p.damage<=1&&
  p.flight>=0&&p.flight<=1&&p.finish>=0&&(!p.finish||p.d===FINISH&&p.finish===p.time)&&
  (!p.retired||p.retired===true&&p.damage===1&&!p.finish)&&Array.isArray(p.hits)&&p.hits.length<=2&&
  Array.isArray(p.dodges)&&p.dodges.length<=2
}
// The countdown uses the host's clock. Wait for compatible peers to finish
// compiling the selected grid before setting it. Old rooms omit grid14.
// The acknowledgement is for this exact roster, including tuning choices.
function gridReady14(s){
 const list=s.players
 if(!s.ready||list.filter(Boolean).length!==s.size||
    !list.every(p=>p.ready===1&&!p.round&&typeof p.grid14==='string')){
  s.grid=null
  return true
 }
 const key=list.map(p=>[p.car,...p.kit].join('.')).join('/')
 if(s.grid?.key!==key){
  const job=s.grid={key,done:false}
  const current=()=>session===s&&s.grid===job&&!s.round
  const finish=()=>{
   if(!current())return
   job.done=true
   sendRace(s,true)
  }
  setTimeout(()=>{
   if(!current())return
   if(typeof prepareRoomGrid==='function')prepareRoomGrid(s,current,finish)
   else finish()
  },0)
 }
 return s.grid.done&&list.every(p=>p.grid14===key)
}
function readRace(s,l,v){
 const now=performance.now(),finite=Number.isFinite
 if(!s.host&&v.full)return fail('Мест нет или гонка уже началась.')
 if(!Number.isSafeInteger(v.seq)||v.seq<=l.seen||!finite(v.tx)||!validState(s,v.me))return
 if(s.host){
  if(v.me.round>s.round)return
  v.me.left=false
 }else{
  if(![2,3].includes(v.size)||!Number.isInteger(v.slot)||v.slot<1||v.slot>=v.size||
     !Array.isArray(v.others)||v.others.length>v.size||slot>=0&&(v.slot!==slot||s.size!==v.size))return
  // Earlier hosts only ran two laps. Freeze the distance on admission.
  const length=v.laps??2
  if(![1,2].includes(length)||slot>=0&&s.laps!==length)return
  slot=v.slot;s.size=v.size;s.laps=length
  $('room').textContent=s.code
  s.players[slot]=localState(s)
  for(let id=1;id<s.size;id++)if(id!==slot){
   const p=v.others[id]
   if(validState(s,p))s.players[id]=p
   else if(!s.round)s.players[id]=null
  }
 }
 s.players[l.id]=v.me
 l.last=now;l.seen=v.seq;l.echo=v.tx;l.rx=now;l.synced=v.synced===true
 if(finite(v.echo)&&finite(v.rx)){
  const rtt=now-v.echo-(v.tx-v.rx)
  if(rtt>=0&&rtt<3000){
   l.samples++;l.rtt=l.rtt==null?rtt:l.rtt*.88+rtt*.12
   if(rtt<l.best){l.best=rtt;l.offset=((v.rx-v.echo)+(v.tx-now))/2}
  }
 }
 s.rtt=max(...Array.from(s.links.values(),link=>link.rtt||0))
 net=true
 if(!s.round||mode==='end')roomStatus(s)
 const full=s.players.filter(Boolean).length===s.size
 if(!s.round&&!gridReady14(s))return
 if(!s.broken&&s.ready===s.round+1&&full&&l.samples>=3){
  const launch=s.host?s.links.size===s.size-1&&[...s.links.values()].every(link=>link.synced&&link.samples>=3)&&
   s.players.every(p=>p.round===s.round&&p.ready===s.ready&&!p.left):v.me.round===s.ready&&finite(v.start)
  if(launch){
   s.start=s.host?now+gridSeconds*1000:v.start-l.offset
   const delay=(s.start-now)/1000
   if(delay<0||delay>gridSeconds+1)return fail('Не удалось синхронизировать старт. Создай комнату заново.')
   s.round=s.ready;$('lobby').close()
   rivals=s.players.map((p,id)=>({id,car:p.car,kit:p.kit.slice()})).filter(r=>r.id!==slot)
   rivals.forEach((r,i)=>{r.object=fleet[i+1];resetRival(r,gridLane(r.id))})
   begin(delay);startAt=s.start;sendRace(s,true)
  }
 }
 if(!s.round)return
 for(const [i,r] of rivals.entries()){
  const p=s.players[r.id]
  if(!p)continue
  if(p.round===s.round&&p.car===r.car)applyState(r,i,p)
  if(p.left&&!r.left){s.broken=true;markLeft(r.id);roomStatus(s)}
 }
}
function markLeft(id){
 const r=rivals.find(r=>r.id===id)
 if(!r)return
 r.left=true
 if(!r.finish)r.out=true
 if(mode==='end')renderResult()
}
function applyState(r,i,p){
 if(r.out||r.finish)return
 // v25/26 clients can still send an explicit retirement. Damage alone never ends a race.
 if(p.retired){
  r.out=true
  if(mode==='end')renderResult()
  return
 }
 const previous=r.latest?.time
 if(!acceptPose(r,p))return
 if(p.road50?.length&&typeof tokyo50!=='undefined')tokyo50?.scene.reactions?.receive(p.road50,r.id,p.time)
 const shell=r.object.rig?.damage49
 const local=shell?.local
 // A first snapshot or a recovered link conveys the state without
 // re-launching a part which may have left the car seconds ago.
 shell?.receive(p.panels49,p.time-previous<.38&&!r.pose.stale&&!r.pose.recovering,p.points492)
 if(p.damage!==r.object.damage||local!==shell?.local)wear(r.object,p.damage)
 if(p.finish){
  r.finish=p.finish
  if(mode==='end')renderResult()
  return
 }
 if(mode!=='play')return
 incoming(r,i,p)
 const hit=p.hits.find(h=>h?.target===slot)
 if(hit&&Number.isSafeInteger(hit.id)&&hit.id>r.received&&Number.isFinite(hit.power)&&Number.isFinite(hit.kick)){
  r.received=hit.id
  const timely=hit.at===undefined||Number.isFinite(hit.at)&&hit.at<=p.time&&
   p.time-hit.at<.55&&clock-hit.at<.82
  if(timely&&abs(p.d-d)<25&&contacts[i]<=0&&!rules.servicing&&!p.service){
   // The remote collision may arrive before the local overlap. Share the same cooldown.
   const graze=hit.graze===true&&hit.power>=.2&&hit.power<=.34&&abs(hit.kick)===1&&
    abs(p.d-d)<5&&abs(p.x-x)<2.8&&speed>=12&&abs(speed-p.speed)<8&&abs(roadVX)<3&&!flight&&!p.flight
   const side=abs(hit.kick)===1
   const at=side?clamp((d-p.d)*.5,-1.63,1.63):Math.sign(d-p.d||-1)*2.08
   const loc=hit.touch492
   const point=Array.isArray(loc)&&loc.length===2&&loc.every(Number.isFinite)&&abs(loc[0])<1.5&&abs(loc[1])<2.6?
    {x:loc[0],z:loc[1]}:undefined
   crash(clamp(hit.power,0,1),clamp(hit.kick,-1,1),graze,side?'slide':'nose',
    point?.z??at,r.object,point?.x??(side?undefined:(p.x-x)*.5),point)
   contacts[i]=.82
   if(graze)rules.graze(-hit.kick)
  }
 }
}
