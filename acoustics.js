// Alfa Drift 45. A read-only observer. All positions are in metres, all
// thresholds follow the simulation clock. Only envelopes use AudioContext time.
// The six recordings each have a different dominant frequency (Hz).
const roots45=[43,60,64,70,73,76]
const voices45=[
 // idle, top, voice, intake, pulse harmonics, pitch of mechanical detail
 {idle:54,top:238,body:.29,bark:.196,h:[.43,.88,.13,.61,.09,.38,.07,.17],whine:3.98}, // GT
 {idle:47,top:204,body:.36,bark:.168,h:[.74,.32,.49,.28,.44,.19,.09,.04],whine:2.5}, // Italia
 {idle:39,top:127,body:.42,bark:.19,h:[1,.8,.36,.15,.07,.09],whine:5.48}, // Concept X
 {idle:35,top:166,body:.31,bark:.214,h:[.51,.18,.86,.46,.38,.24,.31,.16,.13,.22,.11,.08],whine:8.06}, // Priora
 {idle:31,top:112,body:0,bark:.106,h:[1,.2,.08,.04],whine:1}, // Roadster
 {idle:33,top:113,body:.35,bark:.233,h:[.46,1,.28,.19,.29,.26,.12,.17],whine:3.1}, // Lowrider
 {idle:49,top:184,body:.29,bark:.203,h:[.73,.19,.15,.69,.32,.17,.22,.11,.29],whine:6.14} // Antons
]
// A short bank of uneven exhaust pulses, built only for the selected car.
// Each pulse excites two damped resonances. Wrap the resonator tails at the
// loop seam, then follow the recorded samples in crank frequency.
function cylinders45(ctx,id){
 const [beats,pipe,ring,spread,pattern]=[
  [4,510,1610,.009,[1,.68,.89,.73]],
  [4,373,960,.018,[1,.81,.56,.87]],
  [2,202,621,.021,[1,.63,.94,.71]],
  [2,415,1330,.043,[1,.53,.74,.62]],
  [],
  [2,166,548,.064,[1,.27,.68,.31,.89,.38,.43,.83]],
  [3,602,1910,.038,[1,.83,.44,.61,.36,.95]]
 ][id]
 const rate=24000,hz=80,period=rate/hz,length=period*64
 const buf=ctx.createBuffer(1,length,rate),data=buf.getChannelData(0)
 let seed=30157+id
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 for(let j=0;j<64*beats;j++){
  const scale=pattern[j%pattern.length]*(.91+.19*rand())
  const start=Math.round((j+spread*rand())*period/beats)+length
  const p=pipe*(1+.11*rand()),w=ring*(1+.15*rand())
  let hiss=0
  for(let i=0;i<350;i++){
   const t=i/rate,phase=t*6.2831853
   hiss+=.42*(rand()-hiss)
   const impulse=.46*Math.sin(p*phase)*Math.exp(-t*369)+.32*Math.sin(w*phase)*Math.exp(-t*921)
   data[(start+i)%length]+=scale*(impulse+hiss*Math.exp(-t*302))
  }
 }
 let low=0,sum=0
 for(let i=-720;i<length;i++){
  const value=data[(i+length)%length]
  low+=.032*(value-low)
  if(i>=0){data[i]=value-low;sum+=data[i]*data[i]}
 }
 const norm=.19/Math.sqrt(sum/length)
 for(let i=0;i<length;i++)data[i]*=norm
 return buf
}
function profile45(){
 const select=document.getElementById('mix45'),help=document.getElementById('mixHint45')
 const modes={
  cinema:['Объёмный звук, глубокий бас и акустика города.',1,1,1,1,1,1],
  race:['Отчётливее слышны шины, двигатель и соперники.',1.05,1.36,.52,1.22,.84,.82],
  phone:['Меньше баса, яснее сигналы и середина спектра.',.88,1.09,.73,1.16,1.04,.55]
 }
 let id='cinema'
 function choose(name){
  id=Object.hasOwn(modes,name)?name:'cinema'
  select.value=id;help.textContent=modes[id][0]
 }
 try{choose(localStorage.getItem('drift-mix45'))}catch{choose('cinema')}
 select.onchange=()=>{
  choose(select.value)
  try{localStorage.setItem('drift-mix45',id)}catch{}
 }
 return {get id(){return id},get settings(){return modes[id]}}
}
const mixChoice45=profile45()
// A small source-filter voice. Curves describe gestures, not recorded speech.
// Each syllable has an offset and length in ms, a pitch contour, a vowel,
// a relative intensity and the proportion of aspirated onset.
function pushCall45(ctx,name){
 const score={
  hello:[[0,307,[327,513,570,474,397,333],'m',1,.21]],
  trill:[[0,269,[395,427,512,570,484,418],'i',1,.21]],
  bounce:[[0,121,[396,455,361],'o',.74,.17],[153,164,[372,498,491,378],'m',1,.2]],
  wink:[[0,175,[349,481,556,470],'i',.84,.23],[193,102,[415,371,312],'m',1,.13]],
  curious:[[0,286,[305,366,475,469,568,515],'m',1,.18]],
  grin:[[0,104,[455,555,470],'i',.7,.3],[116,188,[482,625,590,520],'a',1,.26]],
  nod:[[0,135,[395,463,387],'m',.72,.1],[144,215,[408,535,500,395,324],'u',1,.08]],
  ready:[[0,357,[330,484,554,538,499,409,345],'u',1,.28]],
  peek:[[0,96,[410,533,436],'u',.87,.17],[109,180,[402,492,633,589],'u',1,.25]],
  laugh:[[0,121,[396,513,425],'i',.84,.48],[130,94,[427,566,479],'i',.74,.34],[249,301,[482,618,611,595,573,527],'a',1,.25]],
  sigh:[[0,385,[438,497,459,385,335,309,283],'o',1,.28]],
  puzzled:[[0,145,[335,463,391],'m',1,.16],[198,167,[350,394,480],'u',.89,.12]]
 }[name]
 const rate=24000,ms=rate/1000,tail=score[score.length-1]
 const buf=ctx.createBuffer(1,(tail[0]+tail[1]+15)*ms,rate),out=buf.getChannelData(0)
 const tau=2*Math.PI/rate
 let seed=2170+tail[1]
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1
 // A resonator bank shares the same noisy glottal pulse. The closed mouth
 // damps the upper bands. The laugh opens onto a brighter second formant.
 function band(hz,bw,level){
  const r=Math.exp(-tau*bw*.5),a=2*r*Math.cos(tau*hz),b=r*r,k=(1-r)*level
  let prev=0,last=0
  return (x,bend)=>{const y=k*x+(a+bend)*last-b*prev;prev=last;last=y;return y}
 }
 for(const [offset,len,curve,vowel,amp,air] of score){
  const [f1,f2,open]={
   m:[645,1510,.37],u:[800,1530,.56],o:[784,1720,.65],
   i:[515,2610,.83],a:[1155,2440,1.33]
  }[vowel]
  const low=band(f1,335,.96),mid=band(f2,420,open*4.8)
  const high=band(3860,680,open*3),breath=band(2850,1720,1)
  const laughing=vowel==='a'||vowel==='i'
  let phase=0,jitter=0,rough=1
  const head=offset*ms,n=len*ms
  let max=0
  for(let i=0;i<n;i++){
   const t=i/n,s=i/rate,v=t*(curve.length-1),k=Math.floor(v),f=v-k
   const hz=curve[k]+(curve[k+1]-curve[k])*f*(1+.58*(1-f)*(2*f-1))
   phase+=tau*hz*(1+jitter+.013*Math.sin(48*s)+.006*Math.sin(127*s))
   if(phase>2*Math.PI){phase-=2*Math.PI;jitter=.017*rand();rough=1+.09*rand()}
   const env=Math.min(1,t/.084,(1-t)/.31)
   const puff=rand(),wind=air*Math.exp(-((t-.1)**2)/.009)+.12*Math.exp(-((t-.86)**2)/.014)
   const voice=Math.sin(phase)/(1.14-.96*Math.cos(phase))
   const flutter=name==='trill'?.79*Math.sin(162*s)*(1-t*t):
    name==='peek'||name==='curious'?.53*Math.sin(155*s)*Math.exp(-t*2):0
   const src=voice*rough*Math.max(0,Math.min(1,(t-.085)/.17,(1-t)/.29))*(1+flutter) + puff*(.078+wind*(laughing?2.45:1.75))
   const bend=Math.sin(4.5*t+.3)
   const y=(low(src,-.007*bend)+mid(src,.042*bend)+high(src,.075*bend)+breath(puff,0)*(.08+wind*4.6))*
    env*env*(3-2*env)*(.92+.08*Math.sin(42*s))
   out[head+i]=y;max=Math.max(max,Math.abs(y))
  }
  for(let i=head;i<head+n;i++)out[i]*=amp/max
 }
 return buf
}

// The garage must remain audible while the race buses are closed. Both
// paths still pass through the same mute, compressor and output ceiling.
function pushDriver45(ctx,menuOut,action,shots){
 const calls=new Map(),greetings=['curious','grin','nod','peek','trill','bounce','wink']
 let live=null,selection=-1,due=Infinity,last=-10,previous=Infinity,welcome=true,turn=0
 function stop(){
  if(!live)return
  const t=ctx.currentTime
  live.gain.gain.setTargetAtTime(0,t,.004)
  live.src.stop(t+.024)
  shots.delete(live.src)
  live=null
 }
 function play(name,garage,reply=false){
  stop()
  if(shots.size>=36)return
  if(!calls.has(name))calls.set(name,pushCall45(ctx,name))
  const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
  src.buffer=calls.get(name)
  // Vary delivery slightly without consuming the racing or traffic RNG.
  src.playbackRate.value=[1,.963,1.035,.989][turn++%4]
  const side=garage?(choice===2?0:-.08):view===1?-.61:-.34
  if(garage)pan.pan.value=side
  else{
   const returning=burstAge()>2
   pan.pan.setValueAtTime(returning?side:side*.54,ctx.currentTime)
   pan.pan.linearRampToValueAtTime(returning?side*.4:side,ctx.currentTime+src.buffer.duration)
  }
  gain.gain.value=(garage?.32:.65)*(name==='peek'?1.23:1)
  src.connect(gain);gain.connect(pan);pan.connect(garage?menuOut:action)
  shots.add(src)
  live={src,gain,garage,reply}
  src.onended=()=>{
   if(live?.src===src)live=null
   shots.delete(src);src.disconnect();gain.disconnect();pan.disconnect()
  }
  if(!garage)radio.duck(src.buffer.duration/src.playbackRate.value)
  src.start()
 }
 function update(){
  const home=mode==='home',id=home&&garageOpen?choice:-1
  const age=mode==='play'&&choice===3?burstAge():Infinity
  const old=previous
  previous=age
  const on=sfx&&!paused&&!document.hidden&&!bootMenu.loading&&!inFilm&&!hasPlayed
  if(live&&(!on||live.garage!==home||(home?selection!==id:live.reply?mode!=='play'||age<3.64:age>=3.64)))stop()
  // Crossings belong to the simulation clock, even during mute. Never
  // replay missed cues on resume, a long frame or a new race.
  if(on&&age>=0&&age<3.64&&!rules.servicing){
   if(old<.605&&age>=.605&&age<.86)play(tagged?'ready':'puzzled',false)
   if(old<2.66&&age>=2.66&&age<2.94){
    const hit=tagged&&missedAt!==burstAt&&burstFor(0).target>=0
    play(hit?'laugh':missedAt===burstAt?'sigh':'nod',false)
   }
  }
  if(!home)welcome=false
  if(!home||!on){selection=id;due=Infinity;return}
  const now=ctx.currentTime
  if(selection!==id||welcome){
   selection=id
   // The title greeting is once per load. Opening the garage directly
   // replaces it. Scrolling through models keeps only the last choice.
   due=id<0&&!welcome?Infinity:Math.max(now+(id<0?.48:.24),last+.92)
   welcome=false
  }
  if(now<due)return
  due=Infinity
  if(document.querySelector('dialog[open]'))return
  play(id<0?'hello':greetings[id],true)
  last=now
 }
 function reset(){
  stop();selection=-1;due=previous=Infinity
 }
 function reply49(name){
  if(!live&&mode==='play'&&sfx&&!paused&&!document.hidden&&!inFilm&&!hasPlayed&&burstAge()>3.78)play(name,false,true)
 }
 return {update,reset,reply49}
}

function createRaceAudio45(ctx,master,fx,menuOut){
 const limit=u=>Math.max(0,Math.min(1,u))
 const ease=u=>{const a=limit(u);return a*a*(3-2*a)}
 const {abs,sin,cos,min,max,exp,PI}=Math
 let now=0,seed=31001,prev=null,brakeHeat=0,stillFor=0,focus=0,lastHorn=-10,shiftUntil=0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const targets=new WeakMap()
 function set(p,n,k=.032){
  if(targets.get(p)===n)return
  p.setTargetAtTime(n,now,k);targets.set(p,n)
 }
 function filter(out,type,hz,q=.69){
  const node=ctx.createBiquadFilter()
  node.type=type;node.frequency.value=hz;node.Q.value=q;node.connect(out)
  return node
 }
 function level(out,value=0){
  const node=ctx.createGain();node.gain.value=value;node.connect(out);return node
 }
 function pan(out,p=0){
  const node=ctx.createStereoPanner()
  node.pan.value=p;node.connect(out);return node
 }
 // Leave the radio, movie and end scene on their original paths.
 const cabin=filter(master,'lowpass',17300)
 const contour=filter(cabin,'highpass',24)
 const presence=filter(contour,'peaking',1140,.72)
 const bank={engine:level(presence),road:level(presence),city:level(presence),traffic:level(presence),action:level(presence)}
 const {engine,road,city,traffic:others,action}=bank
 const renderPan=pan(engine),powertrain=level(renderPan,1)
 renderPan.channelCountMode='explicit'
 const windowLeft=pan(cabin,-.78)
 const sideAir=level(windowLeft)
 // Short asymmetric reflections. A finite pair of taps avoids feedback
 // and keeps the response bounded across skips or changes of scene.
 const reflections=level(presence)
 const send=level(filter(reflections,'lowpass',3400),1)
 for(const [delay,side,strength] of [[.043,-.66,.68],[.081,.68,.5],[.132,-.18,.29]]){
  const line=ctx.createDelay(.2)
  line.delayTime.value=delay;line.connect(level(pan(send,side),strength))
  engine.connect(line);others.connect(line)
 }
 const hiss=ctx.createBuffer(1,Math.round(ctx.sampleRate*2),ctx.sampleRate)
 const samples=hiss.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=random()*2-1
 const waves=voices45.map(v=>{
  const imag=Float32Array.from([0,...v.h])
  return ctx.createPeriodicWave(new Float32Array(imag.length),imag)
 })
 function tone(out,shape='sine'){
  const source=ctx.createOscillator(),gain=level(out)
  source.type=shape;source.connect(gain);source.start()
  let selected=-1
  return (hz,value,k=.032,car=-1)=>{
   if(car!==selected){source.setPeriodicWave(waves[car]);selected=car}
   set(source.frequency,hz,k);set(gain.gain,value,k)
  }
 }
 function wash(out,q=.8,type='bandpass'){
  const source=ctx.createBufferSource(),gain=level(out),f=filter(gain,type,650,q)
  source.buffer=hiss;source.loop=true;source.connect(f);source.start(0,random()*2)
  return (hz,value,k=.04)=>{set(f.frequency,hz,k);set(gain.gain,value,k)}
 }
 const oneShots=new Set()
 const jetPan=pan(action),sampled=Motor494.sampler(ctx,renderPan,jetPan,oneShots)
 const driver=pushDriver45(ctx,menuOut,action,oneShots)
 // One-shot sounds share noise. Narrow resonances and separate attack and
 // release times let contact, hydraulic and UI transients decay naturally.
 function hit(out,f0,f1,time,amp,side=0,q=0,delay=0,attack=.003){
  if(!sfx||amp<=0||oneShots.size>=36)return
  const at=now+delay,stop=at+time
  const p=pan(out,side),g=level(p),s=q?ctx.createBufferSource():ctx.createOscillator()
  const f=q?filter(g,'bandpass',f0,q):s
  if(q){s.buffer=hiss;s.loop=true;s.connect(f)}else s.connect(g)
  f.frequency.setValueAtTime(f0,at)
  f.frequency.exponentialRampToValueAtTime(f1,stop)
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(amp,at+attack)
  g.gain.exponentialRampToValueAtTime(.001,stop-.009)
  g.gain.linearRampToValueAtTime(0,stop)
  oneShots.add(s)
  s.onended=()=>{oneShots.delete(s);s.disconnect();if(q)f.disconnect();g.disconnect();p.disconnect()}
  s.start(at,q?random():0);s.stop(stop+.006)
 }
 function reset(){
  field?.reset()
  driver.reset()
  sampled.reset()
  for(const s of oneShots)s.stop(ctx.currentTime)
  oneShots.clear()
  prev=null;brakeHeat=stillFor=focus=shiftUntil=0;lastHorn=-10
 }
 const body=tone(powertrain),pulse=tone(powertrain),belt=tone(powertrain),spool=wash(powertrain,2.4)
 const intake=wash(powertrain,1.45),starter=wash(powertrain,3.8)
 const rasp=wash(powertrain,7),recovery=tone(powertrain,'triangle')
 const combustion=level(filter(powertrain,'lowpass',4920))
 let cylinder,model=-1
 function texture(id,hz,volume){
  if(model!==id){
   if(cylinder){cylinder.stop();cylinder.disconnect();cylinder=null}
   model=id
   if(id!==4){
    cylinder=ctx.createBufferSource()
    cylinder.buffer=cylinders45(ctx,id);cylinder.loop=true
    cylinder.playbackRate.value=hz/80
    cylinder.connect(combustion);cylinder.start()
   }
  }
  if(cylinder)set(cylinder.playbackRate,hz/80,.026)
  set(combustion.gain,volume,.023)
 }
 function drive(s,old,dt,rec){
  const active=sampled.self(s,old,dt,rec)
  set(powertrain.gain,active?0:1,.012)
  if(active)return
  const {v,car,load,gas,t,gear,rpm,scale,cockpit,photo,leaving,throttle}=s
  const voice=voices45[car],ev=car===4
  const up=gear>old.gear,change=gear!==old.gear&&old.speed>=0&&s.speed>=0
  if(!ev&&change&&!photo&&!leaving&&t>0&&t>=shiftUntil&&!s.pit&&abs(gear-old.gear)===1){
   shiftUntil=t+(up?.113:.067)
   const pos=cockpit?.18:.04
   hit(engine,up?274:341,104,.09,.104,pos)
   hit(engine,1630+300*random(),440,.103,.27,pos,1.6,.008)
   hit(engine,760,270,.14,.14,-pos,2.1,.048)
   if(!up)hit(engine,102,171,.21,.057,-.05,0,.03,.021)
  }
  const cut=t>=0&&shiftUntil>t?.33:1
  const running=ev?limit(v/5):1
  const turn=(!photo&&!leaving&&t<0)?ease((t-s.start+.06)/.47):1
  const ign=t<0&&t-s.start<.43&&!ev&&s.start<-.8
  const idle=limit(1-v/9)
  const wobble=sin(now*29)*.006+idle*(sin(now*17)*.016+sin(now*61)*.012)
  const starterAge=t-s.start
  const fire=t<0&&s.start<-.8&&!ev?ease((starterAge-.31)/.17)*exp(-max(0,starterAge-.49)*4.6):0
  if(!prev&&t<-.8&&!ev){
   for(const delay of [.04,.18,.305]){
    hit(engine,190,75,.177,.162,0,0,delay)
    hit(engine,735,233,.134,.193,.18,1.63,delay)
   }
  }
  const hz=(voice.idle+(voice.top-voice.idle)*limit((rpm-.12)/.88))*(1+wobble+fire*.79)*scale
  const cruise=load*limit((v-28)/21)*(1-limit(abs(s.accel)/5))
  const pull=(.56+.44*load-.21*cruise)*cut*(.19+.81*turn+.27*fire)
  const rumble=(car===5?.67+.33*sin(now*43)*sin(now*16):car===3?.89+.11*sin(now*84):1)
  const core=hz*(car===5?.5:1)
  body(core,voice.bark*pull*running*rumble*(ev?.85:.41),.026,car)
  texture(car,hz,([.272,.24,.18,.334,0,.307,.234][car])*(.36+.64*rpm)*pull*rumble)
  pulse(ev?(32+v*1.53)*scale:hz*.5,(ev?.11:.064)*pull*running*s.bass,.044)
  belt(ev?(128+v*14.1)*scale:hz*voice.whine,ev?(.015+.032*load)*running:
    ((car===3?.021:car===0?.018:car===6?.019:.009)*rpm)*pull,.039)
  recovery((88+v*8.6)*scale,ev&&!gas&&!s.brake&&v>2&&!s.air&&!photo?.048:0,.085)
  starter(420+turn*800,ign?.21*(.66+.34*cos(now*54)):0,.022)
  intake((460+rpm*(car===3?1780:1050))*scale,ev?.044*running:(.02+.078*rpm)*pull,.054)
  spool((720+v*22)*scale,(car===2||car===6||ev)?(.025+.086*throttle)*running:0,.081)
  rasp((car===3?1410:598)+140*sin(t*33),car===3?(.036+.145*idle+.051*cockpit)*rumble:car===5?.12*idle:0)
  if(!photo&&!leaving&&old.gas&&!gas&&v>22&&t>=0&&!s.pit){
   if(car===0||car===1){
    const val=car===0?1:.66
    hit(engine,158,56,.184,.31*val,-.24,0,.035)
    hit(engine,1860,252,.21,.59*val,-.24,.79,.035)
    if(car===0)hit(engine,940,207,.14,.33,.23,.139)
   }
   if(car===2||car===6)hit(engine,4400,726,.49,.24,.29,1.32,.04,.027)
  }
  loops.forEach(({src,gain},i)=>{
   const a=max(0,1-abs(rpm*5-i))
   set(gain.gain,Math.sqrt(a)*voice.body*pull*(car===2?.66:.84),.028)
   set(src.playbackRate,min(3.35,hz/roots45[i]),.028)
  })
  if(photo||leaving)return
  if(v<1&&t>1&&!ev&&!s.pit){
   const before=stillFor;stillFor+=dt
   for(const at of [.69,1.13,2.17,4.1])if(before<at&&stillFor>=at){
    hit(engine,2130+random()*670,1100,.11,.098,-.34,6)
    hit(engine,910,880,.084,.013,.1)
   }
  }else stillFor=0
 }
 const frontPan=pan(road),rearPan=pan(road)
 const tread=wash(road,.68,'lowpass'),paint=wash(road,2.4),frontTyre=wash(frontPan,4.6)
 const tail=wash(rearPan,3.8),wetTyre=wash(rearPan,.71,'highpass')
 const squeak=tone(frontPan),rail=wash(rearPan,1.9)
 const axle=wash(road,2.7),deck=tone(road)
 // Contact transients and rattles use the same event bus and limiter as E.
 // Sample on the mixer clock, never queue a late sound after tab suspension.
 function damageCue(kind,side,power=1){
  if(!sfx||paused||document.hidden||mode!=='play'||inFilm)return
  now=ctx.currentTime
  const p=side*.71
  if(kind==='glass'){
   for(let j=0;j<5;j++)hit(action,4600+j*847,2720+j*401,.13+j*.041,.152*power,p,5+j,.014+j*.039)
   hit(action,2980,1820,.19,.075*power,p,0,.026)
  }else if(kind==='bounce'){
   hit(action,280,86,.23,.27*power,p,2.4)
   hit(action,117,77,.094,.084*power,p,0,.018)
  }else if(kind==='snap'){
   hit(action,1836,536,.21,.17,p,2.8)
   hit(action,472,211,.184,.073,p,0,.029)
   hit(action,962,427,.12,.19,p,1.8,.063)
  }
 }
 function damageMix(s,old){
  const r=hero.rig?.damage49
  if(!r||!s.v&&!s.pit||!r.u.count49.value)return
  const tick=n=>Math.floor(s.t*n)>Math.floor(old.t*n)
  const z=Damage49.zones,side=Math.sign(z.side[0])||-1
  if(tick(11)&&!s.air&&(r.drag[0]||r.drag[1])){
   const edge=Math.sign(z.side[r.drag[0]?0:1])||1
   hit(road,1285+395*sin(s.t*33),588,.18,.184*limit(s.v/16),edge*.75,1.35,0,.014)
   hit(road,3547,1840,.09,.13*limit(s.v/16),edge*.62,3.7)
  }
  if(tick(5)&&z.hood>.54&&s.v>10){
   hit(road,486+146*sin(19*s.t),169,.14,.088*limit(s.v/31),side*.33,3)
   hit(road,268,236,.08,.026*limit(s.v/31),side*.33,0,.022)
  }
  if(tick(4)&&z.hood>.63)hit(road,4480,2920,.51,.096,side*.56,1.4,0,.121)
 }
 function contact(s,old,dt){
  const {v,t,wet,air,brake,car,loc,zone:z,slide,gas,accel}=s
  const roll=chassis48.roll,drive=setup.handling.front
  const ground=air?0:min(1,v/8)
  const lean=abs(roll)
  const loadF=limit((max(chassis48.demandF||0,lean*.88+abs(rack)*.29)-.63)*2.1)
  const loadR=limit((max(chassis48.demandR||0,.79*lean/chassis48.rear)-.68)*2.8)
  const spin=ground*Number(gas)*limit((12-v)/8)*limit((accel-9)/8+.42*wet)
  const brakeLoad=ground*Number(brake)*limit(-accel/19)
  brakeHeat=limit(brakeHeat+dt*(brakeLoad*.74-.063))
  const f=ground*limit(loadF*(1-.64*slide)+.88*brakeLoad+spin*drive)
  const r=ground*limit(.39*loadR+.54*chassis48.breakaway+spin*(1-drive)+slide)
  const pitch=sin(t*16.8+car)*64+v*5
  const damp=1-.46*wet
  set(frontPan.pan,roll*.38);set(rearPan.pan,-.34*roll)
  frontTyre(1280+pitch+f*670,f*damp*.42,.023)
  tail(728+pitch+slide*173,r*damp*(skid?.28:.59),.022)
  if(skid){
   set(slipLevel.gain,ground*damp*(slide*.39+.065*r+.097*f),.024)
   set(skid.playbackRate,.66+v*.005+abs(slip)*.28+.11*f+sin(t*8)*.026,.041)
  }
  squeak(2180+v*12+sin(t*56)*19,.026*brakeHeat*brakeLoad*limit((21-v)/11),.06)
  wetTyre(2630+v*21,ground*wet*(.014+.00063*v+.045*r+.061*chassis48.film))
  tread(273+v*8,ground*(.083+v*.0019)*(1-.31*wet))
  const delta=roll-old.roll
  axle(135+abs(roll)*125,ground*limit(abs(delta)/max(.01,dt)*.13)*(.23+.07*lean))
  if(old.slide>.01&&!sliding&&!air&&v>9){
   hit(road,178,78,.15,.096,roll*.35)
   hit(road,1330,502,.13,.115,roll*.35,2.2)
  }
  // Match the footprint in surface48, including the 8 m dash cycle.
  const at=d+1.3,center=x+1.3*sin(angle),dash=abs((at+5.586)%8-4)<1.586
  const stripe=a=>dash&&abs(abs(a)-4.025)<.17||abs(abs(a)-8.25)<.16
  const marking=stripe(center-.78)||stripe(center+.78)
  const edge=abs(x)>7.02&&abs(x)<8.6&&(x<0||pitAt(d)===undefined)
  paint(marking?1790:920,ground*((marking?.142:0)+(edge?.117:0)),.011)
  const scrape=edge&&wallCooldown>0&&x*rack>0&&abs(x)>7.57
  rail(970+v*9+230*sin(t*24),scrape?ground*.28:0)
  if(edge&&ground&&Math.floor(d/3.1)!==Math.floor(old.d/3.1)){
   hit(road,1290+random()*2600,260,.09,.19*random(),Math.sign(x)*.68,1.82)
  }
  if(damage>.48&&ground&&Math.floor(d/17)!==Math.floor(old.d/17)&&random()<damage*.62){
   hit(road,584,145,.29,.26*damage,-.41,2.3)
   hit(road,268,187,.17,.078*damage,-.42,0,.053)
  }
  const span=z===1&&ground
  deck(56+v*.68,span?.038*ground*(.76+.24*cos(loc*.24)):0)
  if(span&&old.zone===1&&Math.floor((loc-752)/36)!==Math.floor((old.loc-752)/36)){
   // Paired impulses follow the axles; do not queue distant hits at a crawl.
   for(const delay of [0,min(.23,2.65/max(v,1))]){
    hit(road,129,52,.163,.144*ground,0,0,delay)
    hit(road,840,319,.101,.12*ground,0,.94,delay)
   }
  }
  if(car===5&&old.roll*roll<0&&abs(delta)>.08)hit(road,349,224,.29,.18,.18,4.3)
  s.front=f;s.rear=r
 }
 const gust=pan(city),wind=wash(gust,.77,'lowpass'),rain=wash(city,.67,'highpass')
 const roof=wash(city,1.6),blade=wash(city,3.4),glass=wash(city,2.9)
 const openAir=wash(sideAir,.82,'highpass'),drone=tone(city),fan=wash(city,1.2)
 const remote=tone(city),wharf=tone(city,'triangle'),resonance=wash(city,5.3)
 const field=typeof tokyo453==='function'?tokyo453(ctx,{level,filter,pan,set,city,engine,road,others,presence,sideAir,tone,wash,sampled,hit}):null
 function surroundings(s,old){
  const {v,t,zone:z,loc,closed,window,rain:rainLevel,cover,bridge}=s
  const scene=field?.update(s)
  const bay=z===1,subway=z===3,quiet=1-.76*limit(v/42)
  const flag=limit(1-abs(t+.018)*4.9)
  const span=scene?.bay??Number(bay)
  const gusting=(.16+.36*span)*sin(.068*d+.63*t)
  const breeze=scene?.gust50===undefined?1:.69+.64*scene.gust50
  set(gust.pan,gusting,.16)
  wind(358+v*18+(breeze-1)*450+flag*(1180-1900*t),breeze*(.00297*v*(1+.41*span)+.022*abs(gusting))*(closed?.6:1)+flag*flag*(closed?.066:.106),.023)
  rain(4190,rainLevel*(closed?.016:.036)*(scene?.rainReady ? .41 : 1))
  roof(636,rainLevel*closed*(scene?.roofReady ? .32 : 1)*(.109+.046*sin(t*71)*sin(t*23)))
  glass(1870,rainLevel*(s.cockpit?.047:.023)*(.74+.26*cos(t*51)))
  blade(330,weather.swish*.163)
  openAir(1145+v*17,window*s.cockpit*(rainLevel*.084+min(.082,v*.0014)))
  if(rainLevel>.14&&Math.floor(t*13)!==Math.floor(old.t*13)&&random()<rainLevel*(scene?.drops ? .19 : .74)){
   hit(city,870+random()*2250,432,.056+random()*.071,.081*(s.cockpit?1:.53),random()*1.7-.85,4)
  }
  if(scene&&scene.recorded){
   fan(420,0)
   // Fade out each legacy layer only when its recording has decoded.
   drone(subway?76:bay?64:98,quiet*.024*((scene.cityReady?0:scene.urban+scene.park)+(scene.tunnelReady?0:scene.tube)+(scene.shipReady?0:scene.bay)))
   remote(735+158*sin(t*3.1),!scene.cityReady ? .014*limit(1-abs(loc-288)/165)*scene.urban:0)
   wharf(119+sin(t*11)*.4,scene.shipReady?0:.05*scene.bay*ease(sin(.39*t)))
   resonance(133+36*cos(t*2.7),.018+.045*scene.bay+(scene.tunnelReady?.025:.19)*scene.tube+(scene.treesReady?.012:.071)*scene.mountain)
   set(reflections.gain,scene.delay,.056)
   return
  }
  // Distance-driven mechanical sources anchored to the districts. Leave
  // room in front for the tyres, including when driving slowly in the pits.
  const cityBlock=z===0||z===4
  const station=loc%128
  const vent=1/(1+((station-47)/17)**2)
  const tower=1/(1+((loc-994)/118)**2)
  const alley=z===4?.42:1
  const pit=abs(loc-416)<28||abs(loc-2000)<28||t<0
  drone(subway?76:bay?64:98+vent*3,.029*quiet*alley*(cityBlock?.6+vent:subway?1:bay?.86:0))
  fan(pit?611:310+250*vent,quiet*(pit?.16:cityBlock?.115*alley*(.3+vent):.03))
  // Siren two streets away, crane on the water, occasional buoy horn.
  const distance=limit(1-abs(loc-288)/165)
  remote(z===0?735+158*sin(t*3.1):421+52*sin(t*.71),
    z===0?.024*distance*distance*(.53+.47*sin(t*1.3)):bay?.009*tower:0,.14)
  const blast=ease(((t+loc*.004)%7-.4)/.42)*ease((2.3-(t+loc*.004)%7)/.37)
  wharf(119+sin(t*11)*.4,bay?.104*blast*(.46+.54*tower):0,.1)
  resonance(133+36*cos(t*2.7),subway?.21:cover?.15:z===2?.071:bay?.145:.04)
  if(cityBlock&&Math.floor(loc/86)!==Math.floor(old.loc/86)&&quiet>.4)
   hit(city,820,414,.56,.14,z===4?-.7:.68,2.6,.01,.063)
  // Trees pass in discrete banks on the outside of the Okutama curves.
  // Local gusts follow displacement even if the driver reverses.
  if(z===2&&old.zone===2&&Math.floor(loc/27)!==Math.floor(old.loc/27))
   hit(city,562+random()*718,307,.74,.19,Math.sin(loc*.29)*.93,.84,.001,.114)
  set(reflections.gain,subway?.59:bridge?.35:z===2?.11:cityBlock?.05:0,.071)
 }
 // Two rivals and one nearest oncoming car. Pan follows the actual lane,
 // including evasive moves. Smooth the radial velocity at the passing point.
 function vehicle(){
  const direction=pan(others),colour=filter(direction,'lowpass',3500)
  const recorded=sampled.other(colour)
  const exhaust=tone(colour),rush=wash(colour,.71,'lowpass'),rubber=wash(colour,1.52)
  return (gap,dx,velocity,id,against=false,truck=false)=>{
   const range=Math.hypot(gap,dx,2.4)
   const visible=limit(1-range/76)
   const k=visible*visible/(1+range*.067)
   const radial=(speed-velocity)*gap/range
   const doppler=clamp(342/(342-radial),.71,1.43)
   const spread=clamp(dx/(2.76+abs(gap)*.13),-.96,.96)
   const v=abs(velocity)
   const voice=voices45[id],near=1/(1+(gap/5.4)**2+(dx/4.5)**2)
   const rpm=v<12?v/12:.36+.64*min(1,(v-min(5,Math.floor(v/12))*12)/12)
   const hz=truck?57:id===4?118+v*12:voice.idle+rpm*(voice.top-voice.idle)
   set(direction.pan,spread,.022)
   set(colour.frequency,(gap<0?2600:4400)*doppler,.038)
   const useBank=recorded(truck?-1:id,velocity,doppler,k*(against?1.18:1))
   exhaust(hz*doppler,useBank?0:k*(truck?.27:against?.123:.105),.033,truck?5:id)
   rush((truck?603:960)*doppler+600*near,near*(against?.61:.24),.029)
   rubber(1910*doppler,k*min(1,v/25)*.109)
   return near
  }
 }
 const vehicles=[vehicle(),vehicle(),vehicle()]
 function trafficField(s){
  const n=trafficIndex(d),at=trafficAt(n),gap=at-d,dx=trafficX(max(0,n))-x
  const moving=movingTraffic(n,at)&&n!==lastCollision&&!s.air
  const model=trafficModel48[max(n,0)%3]
  const close=vehicles[2](moving?gap:250,dx,-trafficSpeed(n),model,true)
  const danger=moving&&abs(dx)<3.25&&gap>0&&gap<(speed+trafficSpeed(n))*.32
  if(danger&&s.t-lastHorn>7&&n%5===0&&abs(dx)<2.7){
   lastHorn=s.t
   for(const pitch of [397,503])
    hit(others,pitch*1.1,pitch*.9,.4,.084,clamp(dx/3,-.88,.88),0,0,.048)
  }
  if(moving&&n!==lastPass&&s.t>=0&&gap<=max(1,speed*.025)&&gap> -6){
   lastPass=n
   const side=clamp(dx/3.6,-.91,.91),power=limit((s.v+trafficSpeed(n))/62)*limit((9-abs(dx))/6.9)
   hit(others,770,126,.38,.55*power,side,.82,.001,.031)
   hit(others,91,36,.29,.135*power,side)
   if(s.wet>.12&&abs(dx)<4.4){
    hit(others,4480,862,.48,s.wet*power*(s.cockpit?.36:.18),side,.91,.047,.03)
   }
  }
  let nearest=0
  for(let i=0;i<2;i++){
   const r=net?rivals[i]:drivers[i],q=net?r?.pose:r
   if(!q||net&&(r.out||!r.latest||q.stale||q.recovering||r.finish)){
    vehicles[i](200,0,0,0);continue
   }
   const dz=(net?q.d:bot[i])-d
   nearest=max(nearest,vehicles[i](dz,q.x-x,net?q.speed:q.velocity,r.car))
  }
  s.near=max(nearest,close)
  if(danger||close>.45)focus=max(focus,.84)
 }
 const windowMotor=pan(action,-.59),liftTone=tone(windowMotor,'triangle'),railMotor=wash(windowMotor,3.8)
 const boostJet=wash(action,1.46),boostBass=tone(action)
 const hydraulics=wash(action,3),pump=tone(action,'triangle'),jet=wash(jetPan,.86)
 const toolPan=pan(action),wrench=wash(toolPan,1.04)
 function abilities(s,old){
  const {t,car,burst,air,ride,raised:up,boost}=s
  const moving=car===3&&((burst>.055&&burst<.56)||(burst>3.1&&burst<3.586))
  liftTone((burst<1?295:347)+sin(t*39)*6,moving?.094:0,.018)
  railMotor(burst<1?930:1260,moving?.24:0,.021)
  if(car===3){
   for(const at of [.56,3.586])if(old.burst<at&&burst>=at){
    hit(action,231,123,.134,.127,-.55)
    hit(action,860,347,.21,.23,-.52,1.42)
    if(at<1)hit(action,2140,650,.48,.136,-.4,.93,.06,.098)
   }
   if(burst>1.26&&burst<2.61&&tagged)focus=1
  }
  const movingRide=car===5&&ride>=0&&ride<.65
  hydraulics(1180+230*sin(t*82),movingRide?(up?.21:.142):0,.02)
  pump(124+min(.64,ride)*(up?191:62),movingRide?.132:0,.02)
  if(car===5&&old.ride<.61&&ride>=.61){
   hit(action,128,46,.31,up?.24:.43)
   hit(action,635,170,.26,.27,.11,1.3)
   hit(action,394,162,.42,.16,-.31,5,.051)
  }
  set(jetPan.pan,air?.85*sin(2*PI*air*air*(3-2*air)):0)
  jet(640+2110*sin(PI*air),air&&!Motor494.has(car)?.14+.26*sin(PI*air):0,.048)
  if(old.air&&!air){
   const strength=.39+.17*chassis48.land
   hit(action,121,34,.44,strength)
   hit(action,1470,285,.37,strength,.18,.84)
   hit(action,183,68,.21,strength*.46,-.24,0,.067)
  }
  if(boost&&!old.boost){
   focus=1;radio.duck(.21)
   hit(action,122,42,.35,.32)
   hit(action,5130,1110,.31,.32,.11,1.02)
  }
  if(!boost&&old.boost&&!impactFlash)hit(action,1800,410,.4,.28,-.19,1.17)
  const thrust=boost?(.49+.51*limit(s.v/63))*ease(boost/.31):0
  boostJet(1120+boost*1120,.287*thrust)
  boostBass(63+s.v*1.14,.085*thrust)
  const age=s.pit?s.t-rules.pitJob.start:0
  const flank=i=>Damage49.crew?.stations?.[i]?.side??(i?1:-1)
  const side=s.pit?flank(age<.85?0:1):0
  set(toolPan.pan,side*(.4+.22*sin(age*5)),.085)
  wrench(1620+427*sin(t*31),s.pit?.064:0)
  if(s.pit){
   const before=old.pit?old.t-rules.pitJob.start:-1
   // Cloth and a shoe on concrete at the approach and withdrawal,
   // offset for the two mechanics. No step is triggered during the hold.
   for(const at of [.111,.225,1.711,1.78]){
    if(before<at&&age>=at&&age-at<.084){
     const dir=flank(+(at===.225||at===1.78))*(at<1?.73:.51)
     hit(action,487,144,.157,.081,dir,1.37,0,.022)
     hit(action,1820,763,.196,.059,dir,.92,.032,.042)
    }
   }
   for(const [at,index] of [[.321,0],[.481,1],[.673,0],[.94,1],[1.042,0],[1.59,1],[1.68,0]]){
    if(before<at&&age>=at&&age-at<.084){
     const dir=flank(index)*.64
     hit(action,2310-390*index,1470,.084,.093,dir,4.7)
     hit(action,732+83*index,601,.049,.043,dir,0,.002)
    }
   }
  }
  if(s.pit&&!old.pit)hit(action,2420,470,.53,.238,.37,.93)
  if(old.pit&&!s.pit)hit(action,879,158,.28,.19,-.46,1.6)
 }
 const streak=wash(action,1.08),buzz=tone(action,'triangle'),tailwind=wash(action,2.1)
 function signals(s,old){
  const {t,chain,peak,exit,broken}=s
  for(const time of [-3,-2,-1,0]){
   if((old.t<time||!prev&&t===time)&&t>=time&&t-time<.17){
    hit(action,time?765:1112,time?721:1085,time?.219:.337,time?.134:.166,0,0,0,.012)
    hit(action,time?530:948,179,.115,.134,0,1.2)
   }
  }
  const clean=chain&&!chain.dirty
  if(clean&&(!old.chain||chain.at!==old.chain.at)){
   hit(action,1480,492,.216,.269,Math.sign(slip)*.37,1.28)
   hit(action,216,94,.22,.123)
  }
  const step=clean?tier43(peak):0
  if(clean&&step>tier43(old.peak)){
   hit(action,720+250*step,238,.36,.175+.036*step,.22,1.42)
   hit(action,116,48,.23,.115+.027*step)
   hit(action,583+step*217,220,.24,.14,.2,0,.016,.013)
   focus=max(focus,.77)
  }
  streak(1500+490*s.slide,step>=1?.077*s.slide:0)
  buzz(77+9*s.slide,step>=2?.034*s.slide:0)
  tailwind(2700+130*sin(t*9),step>=3?.096*s.slide:0)
  if(exit&&exit!==old.exit&&exit.clean){
   hit(action,504,930,.243,.124,0,0,.03,.017)
   hit(action,2300,495,.22,.155,.31,1.03)
  }
  if(broken!==old.broken&&broken>=0){
   for(let i=0;i<5;i++)hit(action,4090-730*i,562,.125,.186,(i-2)*.34,2.6,.044*i)
  }
 }
 const result=level(presence),deep=tone(result),haze=wash(result,.74)
 let announced=false
 function finish(s,old){
  const a=photo43.age,info=photo43.result
  const still=photo43.still
  if(!old.photo){
   announced=false
   hit(result,144,36,.57,.306)
   hit(result,2200,165,.73,.279,0,1.13)
  }
  if(!announced&&(still||a>=.62)&&!info.waiting&&info.rank>0){
   announced=true
   const record=info.oldTime&&done<info.oldTime-.0005,won=info.rank===1
   hit(result,won?148:97,39,.63,won?.37:.25)
   hit(result,won?3110:980,233,.5,won?.235:.177,.1,.79)
   if(won)hit(result,326,460,.48,.071,-.08,0,.028,.049)
   if(record){
    hit(result,699,1580,.46,.085,.29,0,.063,.078)
    hit(result,2340,4890,.65,.16,-.27,1.91,.083,.15)
   }
  }
  deep(51,.1*exp(-a*1.25))
  haze(509,.114*exp(-a*1.66))
  if(s.rain>.01&&Math.floor(a*7)>Math.floor((old.photoAge||0)*7)&&random()<.58)
   hit(result,1700+random()*2600,572,.161,.145*s.rain*exp(-a*.4),random()*1.7-.85,4)
 }
 function update(leaving,age,duck){
  now=ctx.currentTime
  driver.update()
  const photo=mode==='photo',active=mode==='play'&&!paused
  const frozen=photo&&(photo43.playing||photo43.pinned)
  const audible=sfx&&!document.hidden&&!frozen&&(active||photo||leaving)
  set(master.gain,audible?duck:0,.018)
  set(fx.gain,active&&sfx&&!document.hidden?.72*duck:0,.012)
  if((!active||!audible)&&field?.state)field.reset()
  if(!audible){
   // Preserve the last frame during a solo pause. A resumed countdown
   // must not crank the starter twice or replay a result on unmute.
   if(prev&&!photo&&mode!=='play')reset()
   return
  }
  if(prev&&clock<prev.t-.01&&!photo&&!leaving)reset()
  const t=clock,dt=prev?min(.18,max(0,t-prev.t)):0
  const v=leaving?31-1.7*min(4,age):abs(speed),car=choice
  const brake=!!(keys.KeyS||keys.ArrowDown),pit=rules.servicing
  const gas=!!(keys.KeyW||keys.ArrowUp||controls.auto||nitro)&&!brake&&!pit&&!impactDelay&&t>=0&&!leaving&&!photo
  const cluster=readCluster()
  gear=cluster.index??min(5,Math.floor(v/12))
  const rpm=leaving?.64:photo&&prev?prev.rpm:cluster.rpm
  const cockpit=Number(view===1&&!photo&&!leaving)
  const burst=car===3?burstAge():-1
  const window=car===3?ease((burst-.055)/.505)*(1-ease((burst-3.1)/.486)):0
  const closed=cockpit&&car!==4&&car!==5?1-.84*window:0
  const z=zone(d),cover=weather.surface.shelter(X(d)+x,d)
  const stats=drift43.stats,chain=stats.series
  const a=photo?photo43.age:0
  const [,power,tyres,world,spatial,events,bass]=mixChoice45.settings
  const phone=mixChoice45.id==='phone'
  const s={car,t,v,gear,rpm,speed,gas,load:Number(gas),brake,pit,accel:roadAccel,cockpit,photo,leaving,
   start:prev?.start??t,scale:photo&&!photo43.still?1-.72*ease(a/.82):1,
   throttle:limit((roadAccel+3)/17),bass,closed,window,burst,air:flight,boost:nitro,ride:t-shiftedAt,raised,
   loc:localDist(d),d,zone:z,cover,bridge:cover&&z!==3,
   // u.rain is already zero beneath the roof. Gutters and the open
   // street beyond the canopy still follow the shared weather clock.
   outside:weatherAt(clock).rain,
   wet:weather.u.wet.value*(z===3?tubeExposure(localDist(d)):pit?0:1),
   rain:photo&&prev?prev.rain:cover?0:weather.u.rain.value,
   roll:chassis48.roll,slide:sliding?limit(abs(slip)*2.5)*limit(v/15):0,
   chain,peak:chain?.peak||1,exit:stats.last,broken:stats.broken,photoAge:a,near:0}
  const old=prev&&t-prev.t<.7?prev:s
  focus=max(0,focus-dt*3)
  drive(s,old,dt,cluster)
  if(active){
   contact(s,old,dt);damageMix(s,old);surroundings(s,old);trafficField(s);abilities(s,old);signals(s,old)
  }else if(photo)finish(s,old)
  // Focus the transient without ducking the entire game or the movie.
  const space=1-.34*focus-.26*s.slide
  const fade=leaving?.78*exp(-.26*age)*limit((7.7-age)/2.2):photo?exp(-a*(photo43.still?9:2.9)):1
  set(contour.frequency,phone?117:24,.069)
  set(presence.gain,phone?3.3:0,.069)
  set(cabin.frequency,17400-13200*closed,.072)
  set(engine.gain,power*fade*space*(s.air?.54:s.pit?.44:1),.027)
  set(road.gain,active?tyres*(1-.23*focus):0)
  set(city.gain,active?world*(1-.64*focus-.29*s.slide):0)
  set(sideAir.gain,active?world:0)
  set(others.gain,active?spatial*(.89+.21*focus)*(1-.27*s.window):0)
  set(action.gain,active?events:0,.018)
  set(result.gain,photo?events:0,.015)
  if(!active)set(reflections.gain,0)
  prev=s
 }
 return {update,reset,field,damageCue,reply49:driver.reply49,updateDriver:driver.update,motorPan:renderPan,legacy:powertrain,sampled,road,bank,result,sideAir,vehicle,hiss,
  get state(){return prev},get count(){return oneShots.size}}
}
