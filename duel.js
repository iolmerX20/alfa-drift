// PeerJS Cloud only introduces the two peers. The race uses an unordered
// WebRTC data channel. Round state is repeated, events have per-round IDs.
let session=null
const peerPrefix='alfa-drift-24-'
function leave(){
 const s=session
 session=null;net=false
 if(s){clearInterval(s.timer);s.conn?.close();s.peer?.destroy()}
 $('lobby').close();$('room').textContent='';$('again').disabled=false
}
window.addEventListener('pagehide',leave)
function connect(host){
 if(session)return
 const code=host?Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join(''):$('code').value.trim().toUpperCase()
 if(!/^[A-Z2-9]{6}$/.test(code))return $('status').textContent='Введи шесть символов кода.'
 const s=session={host,code,round:0,ready:0,best:Infinity,samples:0,last:performance.now(),next:0,seq:0,seen:-1}
 slot=host?0:1
 $('options').hidden=true;$('status').textContent='Подключение…'
 const lost=()=>{if(session===s)fail('Не удалось установить или сохранить прямую связь. Проверь код и сеть. Попробуй создать новую комнату.')}
 try{
  const id=host?peerPrefix+code:peerPrefix+crypto.randomUUID()
  const peer=s.peer=new Peer(id,{config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}})
  function attach(c){
   if(session!==s||s.conn||c.serialization!=='json'){c.close();return}
   s.conn=c;s.last=performance.now()
   c.on('error',lost);c.on('close',lost)
   c.on('data',v=>{if(session===s&&v&&typeof v==='object')readRace(s,v)})
   c.on('open',()=>{
    if(session!==s)return
    s.last=performance.now()
    $('status').textContent='Синхронизация…'
    sendRace(s)
   })
  }
  peer.on('connection',c=>host?attach(c):c.close())
  peer.on('call',call=>call.close())
  peer.on('open',()=>{
   if(session!==s)return
   s.listed=true
   if(host){$('room').textContent=code;$('status').textContent='Передай код другу. Ждём подключения…'}
   else attach(peer.connect(peerPrefix+code,{serialization:'json',reliable:false}))
  })
  peer.on('error',()=>{if(!s.conn?.open)lost()})
  peer.on('disconnected',()=>{if(!s.conn?.open)lost()})
  s.timer=setInterval(()=>{
   if(session!==s||host&&s.listed&&!s.conn)return
   if(performance.now()-s.last>15000)return lost()
   if(mode!=='play')sendRace(s)
  },80)
 }catch{lost()}
}
function sendRace(s){
 if(!s?.conn?.open||s.conn.dataChannel.bufferedAmount>8192)return
 const now=performance.now()
 if(now<s.next)return
 s.next=now+(mode==='play'?30:75)
 // Echo the receive timestamp as well, so time spent waiting for the
 // next animation frame is excluded from the RTT estimate.
 const packet={synced:s.samples>=3,seq:++s.seq,tx:now,echo:s.echo,rx:s.rx,car:choice,kit:builds[choice],ready:s.ready,round:s.round,start:s.start}
 if(s.round)Object.assign(packet,{retired,fuel,evadedAt,burst:choice===3&&burstAt>=0?{at:burstAt,hit:!!tagged}:null,flight,speed,vz:speed*cos(move),vx:roadVX,acc:roadAccel,yaw,steer:wheelAngle,time:clock,damage,hit:outHit,d:done&&!retired?FINISH:min(d,FINISH),x,a:angle,n:nitro>0,finish:retired?0:done})
 s.conn.send(packet)
}
function readRace(s,v){
 const now=performance.now(),finite=Number.isFinite
 if(!Number.isSafeInteger(v.seq)||v.seq<=s.seen||!finite(v.tx)||!Number.isInteger(v.car)||!specs[v.car]||!validKit(v.kit)||
    !Number.isInteger(v.round)||abs(s.round-v.round)>1||!Number.isInteger(v.ready)||v.ready<v.round||v.ready>v.round+1)return
 s.last=now;s.seen=v.seq;s.echo=v.tx;s.rx=now
 if(finite(v.echo)&&finite(v.rx)){
  const rtt=now-v.echo-(v.tx-v.rx)
  if(rtt>=0&&rtt<3000){
   s.samples++;s.rtt=s.rtt==null?rtt:s.rtt*.88+rtt*.12
   if(rtt<s.best){s.best=rtt;s.offset=((v.rx-v.echo)+(v.tx-now))/2}
  }
 }
 if(!net){
  net=true;s.otherCar=v.car;s.kit=v.kit.slice()
  $('ready').hidden=false;$('ready').disabled=false
  $('status').textContent='Соперник выбрал '+specs[v.car].name+'. Подтверди готовность.'
 }
 if(v.ready>s.round&&s.ready===s.round){
  if(mode==='end')$('again').textContent='Соперник готов!'
  else $('status').textContent='Соперник готов! Подтверди старт.'
 }
 if(s.samples>=3&&s.ready===s.round+1&&v.ready>=s.ready){
  // Guest acknowledges clock synchronisation before host sets the epoch.
  if(s.host&&v.round===s.round&&v.synced)s.start=now+3300
  else if(!s.host&&v.round===s.ready&&finite(v.start))s.start=v.start-s.offset
  else return
  const delay=(s.start-now)/1000
  if(delay<0||delay>5)return fail('Не удалось синхронизировать старт. Создай комнату заново.')
  s.round=s.ready;$('lobby').close();begin(delay);s.next=0;sendRace(s)
 }
 if(!s.round||v.round!==s.round||v.car!==s.otherCar||mode!=='play'&&!v.finish&&!v.retired)return
 if(![v.d,v.x,v.a,v.time,v.vz,v.vx,v.acc,v.yaw,v.steer,v.flight,v.speed,v.damage,v.fuel,v.finish].every(finite)||
    v.d<0||v.d>FINISH||v.x< -8||v.x>pitSide(v.d)+.05||v.fuel<0||v.fuel>fuelLimit(v.car)||abs(v.a)>2||abs(v.steer)>2||v.speed<0||v.speed>90||v.damage<0||v.damage>1||
    v.flight<0||v.flight>1||v.finish<0||v.finish&&(v.d!==FINISH||v.finish!==v.time))return
 if(v.retired===true&&v.damage===1&&!v.finish){
  rivalOut=true;lastRemote=null
  if(mode==='end')$('result').textContent=summary()
  return
 }
 if(rivalOut||!acceptPose(v))return
 if(finite(v.burst?.at)||v.car===4&&finite(v.evadedAt)&&v.evadedAt>=0)incoming(v)
 if(v.damage!==red.damage)wear(red,v.damage)
 const hit=v.hit
 if(hit&&Number.isSafeInteger(hit.id)&&hit.id>received&&finite(hit.power)&&finite(hit.kick)){
  received=hit.id
  if(mode==='play'&&abs(v.d-d)<25&&contacts[0]<=0){crash(clamp(hit.power,0,1),clamp(hit.kick,-1,1));contacts[0]=.82}
 }
 if(v.finish>0){otherTime=v.finish;if(mode==='end')$('result').textContent=summary()}
}
