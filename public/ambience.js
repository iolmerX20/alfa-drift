// Tokyo at night · V45.3. Read the race clock and geometry, never advance
// simulation RNG. All programme material comes from ./sound/tokyo/.
function tokyo453(ctx,io){
 const {level,filter,pan,set,city,engine,road,others,presence,sideAir}=io
 const {min,max,abs,sin,cos,PI}=Math
 const clip=u=>max(0,min(1,u))
 const smooth=u=>{const a=clip(u);return a*a*(3-2*a)}
 const between=(a,b,u)=>smooth((u-a)/(b-a))
 const beds=['arcade','skyline','leaves','crickets','gutter','rain','roof','air','bay','shore','vessel']
 const rooms=['under','tube']
 const cues=['siren','train','horn','plane','thunder','crane','ship']
 const files=[...beds,...rooms,...cues],buffers=new Map(),pending=new Map(),failed=new Set()
 const loops=new Map(),tails=new Map()
 const source=level(city,1),windowFeed=level(sideAir),effect=level(presence,1)
 // Keep compressed clips for reuse on the return lap. On touch screens
 // evict unused decoded beds as their neighbourhood falls out of range.
 const compressed=new Map()
 let all=false,ready=false,loadCount=0,highWater=0
 const mobile=matchMedia('(pointer:coarse)').matches
 let want=new Set()
 function bytes(){
  let n=0
  for(const b of buffers.values())n+=b.length*b.numberOfChannels*4
  return n
 }
 function seam(b){
  // Overlap AFTER browser decoding. This also skips encoder delay/tail
  // padding in engines that do not honor MP3 gapless metadata.
  const pad=Math.ceil(b.sampleRate*.12)
  const n=Math.min(Math.round(b.sampleRate*1.25),Math.floor(b.length/7))
  const start=pad+n,end=b.length-pad
  for(let c=0;c<b.numberOfChannels;c++){
   const a=b.getChannelData(c)
   for(let i=0;i<n;i++){
    const u=i*PI/(2*n)
    a[end-n+i]=a[end-n+i]*cos(u)+a[pad+i]*sin(u)
   }
  }
  return {start:start/b.sampleRate,end:end/b.sampleRate}
 }
 const spans=new WeakMap()
 // Retain beds at their native bandwidth or lower. Field
 // recordings are already band-limited to 9.5 kHz. A short symmetric
 // low-pass keeps the downsampled loops clear of Nyquist images.
 function compact(b){
  if(b.sampleRate<44100)return b
  const factor=Math.floor(b.sampleRate/22050)
  const dst=ctx.createBuffer(b.numberOfChannels,Math.floor(b.length/factor),b.sampleRate/factor)
  for(let i=0;i<b.numberOfChannels;i++){
   const a=b.getChannelData(i),y=dst.getChannelData(i)
   for(let j=1;j<y.length-1;j++){
    const m=j*factor
    y[j]=.5*a[m]+.25*(a[m-1]+a[m+1])
   }
  }
  return dst
 }
 async function fetchClip(k){
  const ir=rooms.includes(k)
  const stop=new AbortController()
  let timer
  try{
   if(!compressed.has(k)){
    // Background clips wait behind the fleet on slow connections.
    // Start the short timeout only after receiving response headers.
    const queued=typeof gridReady51!=='undefined'&&!gridReady51
    timer=setTimeout(()=>stop.abort(),queued?180000:60000)
    const r=await fetch('./sound/tokyo/'+k+(ir?'.wav':'.mp3'),{signal:stop.signal,priority:'low'})
    clearTimeout(timer)
    timer=setTimeout(()=>stop.abort(),14000)
    if(!r.ok)throw Error('Missing recording')
    compressed.set(k,await r.arrayBuffer())
   }
   const pcm=await ctx.decodeAudioData(compressed.get(k).slice(0))
   const b=ir?pcm:compact(pcm)
   if(b.duration<(ir?.23:1)||b.duration>25||b.numberOfChannels>2)throw Error('Invalid recording')
   if(beds.includes(k))spans.set(b,seam(b))
   if(all||!mobile||want.has(k))buffers.set(k,b)
   highWater=max(highWater,bytes());loadCount++
  }catch{failed.add(k)}
  finally{clearTimeout(timer);pending.delete(k);pump()}
 }
 function pump(){
  if(!ready)return
  for(const k of want){
   if(pending.size>=3)break
   if(!buffers.has(k)&&!pending.has(k)&&!failed.has(k))pending.set(k,fetchClip(k))
  }
 }
 function updateCache(a,rain){
  if(all)return
  const next=new Set()
  const add=(...names)=>names.forEach(k=>next.add(k))
  if(a<770||a>2890)add('arcade','skyline','under')
  if(rain>.001||!mobile)add('rain','roof','gutter')
  if(a<710||a>2950)add('train')
  if(a>2390||a<150)add('skyline','under','leaves','arcade','horn','siren')
  if(a>340&&a<1500)add('bay','shore','vessel','ship','crane')
  if(a>1040&&a<2370)add('leaves','crickets')
  if(a>1850&&a<2870)add('tube','air')
  if(a<770)add('siren','horn')
  if(a<1460||a>2220)add('plane')
  if(rain>.001||!mobile)add('thunder')
  want=next
  if(mobile)for(const k of buffers.keys())if(!want.has(k)&&!loops.has(k)&&!tails.has(k))buffers.delete(k)
  pump()
 }
 // Never put this work in front of the garage or the chosen motor.
 scenery.then(()=>{ready=true;if(!want.size)updateCache(0,0);else pump()}).catch(()=>{})
 async function prepare(){
  all=true;ready=true;want=new Set(files);pump()
  while(pending.size)await Promise.all([...pending.values()])
 }
 let seed=(Date.now()^Math.floor(performance.now()*1000))>>>0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function dispose(row){
  // Drop the input smoothly, including a mute or a menu change in
  // the middle of an event. Disconnect after the short ramp finishes.
  const now=ctx.currentTime
  row.player.onended=()=>{for(const n of row.nodes)n.disconnect()}
  row.fader.gain.cancelScheduledValues(now)
  row.fader.gain.setTargetAtTime(0,now,.006)
  row.player.stop(now+.044)
 }
 function bed(k,volume,position=0,hz=9450,rate=1){
  const b=buffers.get(k)
  if(!b)return false
  let row=loops.get(k)
  if(volume<.0004&&!row)return true
  const now=ctx.currentTime
  if(!row){
   const fader=level(source),panner=pan(fader,position),tone=filter(panner,'lowpass',hz)
   const player=ctx.createBufferSource(),span=spans.get(b)
   player.buffer=b;player.loop=true;player.loopStart=span.start;player.loopEnd=span.end
   player.playbackRate.value=rate;player.connect(tone)
   player.start(now,span.start+(span.end-span.start)*random())
   row={player,fader,panner,tone,heard:now,nodes:[player,tone,panner,fader]}
   loops.set(k,row)
  }
  if(volume>.0004)row.heard=now
  if(now-row.heard>1.25){dispose(row);loops.delete(k);return true}
  set(row.fader.gain,volume,volume>.0004?.082:.057)
  set(row.panner.pan,max(-.96,min(.96,position)),.044)
  set(row.tone.frequency,hz,.076)
  set(row.player.playbackRate,rate,.11)
  return true
 }
 // One room send for both vehicles, with separate quieter sends for tyres
 // and dry impacts. It never includes the UI, radio or Push's voice.
 const roomBus=ctx.createGain(),tyres=level(roomBus,.29),transients=level(roomBus,.34)
 engine.connect(roomBus);others.connect(roomBus);road.connect(tyres)
 const early=filter(effect,'lowpass',3580)
 const walls=[-1,1].map(side=>{
  const gain=level(pan(early,.79*side))
  const delay=ctx.createDelay(.12)
  delay.delayTime.value=side<0?.035:.051
  roomBus.connect(delay);delay.connect(gain)
  return gain
 })
 let impulse=0
 function clearRoom(k,r){
  if(r.connected)roomBus.disconnect(r.input)
  r.input.disconnect()
  r.out.gain.setTargetAtTime(0,ctx.currentTime,.007)
  // Only release the old graph after its exit ramp. A new room is
  // independent even if a restart lands at exactly the same portal.
  const end=ctx.createConstantSource()
  end.onended=()=>{r.conv.disconnect();r.out.disconnect();end.disconnect()}
  end.offset.value=0;end.connect(r.out);end.start();end.stop(ctx.currentTime+.052)
  tails.delete(k)
 }
 function room(k,depth,near){
  const b=buffers.get(k)
  if(!b||failed.has(k)||!ctx.createConvolver)return 0
  let r=tails.get(k)
  const now=ctx.currentTime
  if(near||depth>.0001){
   if(!r){
    let conv
    try{
     conv=ctx.createConvolver()
     // Calibrated against the measured mid-band response at 24 kHz.
     conv.normalize=false;conv.buffer=b
    }catch{failed.add(k);return 0}
    const input=level(conv),out=level(effect,(k==='tube'?.018:.012)*24000/ctx.sampleRate)
    conv.connect(out)
    r={input,conv,out,last:now};tails.set(k,r)
   }
   // Build the filter kernel on approach, leaving it silent until
   // the portal. Once excited it remains connected for its entire tail.
   if(depth>0&&!r.connected){roomBus.connect(r.input);r.connected=true}
   r.last=now
  }
  if(r){
   set(r.input.gain,depth,.052)
   if(now-r.last>b.duration+.37)clearRoom(k,r)
  }
  return depth
 }
 function reflect(s,tube,box,street,forest){
  const small=Number(s.bridge)*(1-box)
  const nearTunnel=s.loc>2150&&s.loc<2840
  const nearSpan=weather.surface.bridges.some(b=>abs(s.d-b.y)<74)
  const long=room('tube',tube,nearTunnel),short=room('under',small,nearSpan)
  impulse=max(long,short)
  // Reuse the wall coordinates of the Okutama cuttings. The near side
  // responds more strongly as the car moves across the carriageway.
  const a=s.loc
  const cliff=(c,r)=>1-between(r,r+19,abs(a-c))
  const left=cliff(1450,29)+cliff(1684,54)+cliff(1994,65)+cliff(2223,13)
  const right=cliff(1558,42)+cliff(1786,27)+cliff(2012,63)+cliff(2116,15)
  const lane=max(-1,min(1,x/8))
  let pass=0,inner=0
  if(moving&&tube>.01){
   const n=trafficIndex(s.d),at=trafficAt(n)
   if(movingTraffic(n,at)){
    const gap=at-s.d,dx=trafficX(n)-x
    pass=tube/(1+(gap/13)**2+(dx/8)**2)
    inner=clamp(dx/5,-1,1)
   }
  }
  reflection50=pass
  const wall=(amount,side)=>buffers.size
   ?(.047*street+.134*amount*forest+.083*tube+.08*small)*(1+.68*side*lane)*(1-box)
     +box*(a<700?.194:.082)*(1+.23*side)+pass*.135*(1+.591*inner*side)
   :0
  set(walls[0].gain,wall(left,-1),.072);set(walls[1].gain,wall(right,1),.072)
  return (tube*.59+small*.35+.066*forest+.032*street)*(1-impulse)*(1-box)
 }
 // Orientation comes from the same camera as the race, including look
 // offsets. Use the road tangent before the first view has been placed.
 const look=new T.Vector3()
 let cx=0,cz=0,rx=1,rz=0
 function listener(s){
  const valid=abs(-C.position.z-s.d)<23
  const side=s.cockpit?0:s.v>0?6:4
  cx=valid?C.position.x:X(s.d-side)+x;cz=valid?-C.position.z:s.d-side
  if(valid){
   C.getWorldDirection(look)
   const scale=max(.01,Math.hypot(look.x,look.z))
   rx=-look.z/scale;rz=-look.x/scale
  }else{
   const a=slope(s.d)
   rx=cos(a);rz=-sin(a)
  }
 }
 // Scene coordinates use distance down the road, equal to -world.z.
 function point(list,s,reach,absolute=false){
  let energy=0,panSum=0,behind=0
  for(const [a,offset] of list){
   let dz=s.d-s.loc+a-cz
   if(dz>LAP*.5)dz-=LAP
   if(dz< -LAP*.5)dz+=LAP
   if(abs(dz)>reach*4)continue
   const dx=(absolute?0:X(a))+offset-cx
   const r2=dx*dx+dz*dz+9
   const amp=(1-between(2.4,4,abs(dz)/reach))/(1+r2/(reach*reach))
   energy+=amp
   panSum+=amp*(rx*dx+rz*dz)/Math.sqrt(r2)
   if(rx*dz<rz*dx)behind+=amp
  }
  return {gain:min(1,energy),side:energy?panSum/energy:0,back:energy?behind/energy:0}
 }
 const windows=[[0,14],[54,-14],[112,-14],[192,14],[240,-16],[416,19],[534,-14],[624,14],[2816,14],[3040,-14]]
 const ducts=[[19,13],[96,14],[144,-14],[208,-14],[271,14],[411,17],[526,-16],[2824,14],[2950,-16],[3112,15]]
 const vessels=[[798,39],[940,-9],[1082,72],[1226,-21]]
 const piles=[[752,-13],[896,13],[1040,-13],[1184,13],[1312,-13]]
 const trees=[[1430,14],[1550,-16],[1658,17],[1810,-15],[1904,18],[1996,-18],[2110,-17],[2198,14],[2760,-13],[2864,14],[2974,-15],[3060,16]]
 const cranes=[[734,-71],[826,-71],[884,101],[932,101],[996,101],[1098,-71],[1158,-71],[1260,101]]
 const station=[[156,-27]]
 const roofEdge=[[416,9],[2000,9]]
 const vents=pan(source),fan=io.wash(vents,1.3),whirr=io.tone(vents)
 const opening=filter(windowFeed,'highpass',210)
 source.connect(opening)
 // Move occasional events independently of the loop starts. Keep at most
 // one audible at once. The clock stops when solo play is paused.
 let event=null,deadline,previousEvent='',lastCue='',count=0,reflection50=0
 const moving=typeof movingAudio50==='function'&&typeof tokyo50!=='undefined'&&tokyo50?
  movingAudio50(ctx,io,source,buffers,dispose,k=>{count++;lastCue=k}):null
 function quietEvent(){
  if(event){dispose(event);event=null}
 }
 function play(k,vol,position,t){
  const b=buffers.get(k)
  if(!b||event)return
  const panner=pan(source,position),fader=level(panner,vol)
  const player=ctx.createBufferSource()
  player.buffer=b;player.playbackRate.value=.965+random()*.067
  const row=event={k,player,panner,fader,position,vol,start:t,nodes:[player,panner,fader]}
  player.onended=()=>{
   for(const n of row.nodes)n.disconnect()
   if(event===row)event=null
  }
  player.start();previousEvent=lastCue=k;count++
 }
 function events(s,cityWeight,overcast){
  if(event){
   const {k,panner,fader,start,position,vol}=event
   const age=s.t-start
   let side=position,reach=1
   if(k==='train'){side=Math.tanh((age-4)*.65)*.83;reach=1-between(85,263,abs(s.loc-156))}
   if(k==='plane')side=Math.tanh((age-7)*.23)*.6
   if(k==='crane'||k==='ship'){
    const loc=point(k==='crane'?cranes:vessels,s,96,true)
    side=loc.side;reach=between(0,.41,loc.gain)
   }
   set(panner.pan,side,.135)
   set(fader.gain,vol*reach*(1-.83*overcast)*(k==='thunder'?clip(2*s.outside):1),.26)
   return
  }
  if(deadline===undefined)deadline=s.t+5+random()*8
  if(s.t<deadline||s.t<0||overcast>.5||s.pit)return
  const options=[]
  const add=(name,gain,side)=>{if(buffers.has(name)&&gain>.011&&name!==previousEvent)options.push([name,gain,side])}
  if(s.outside>.68)add('thunder',.17,-.27)
  if(cityWeight>.55){
   if(!moving)add('siren',.071,-.64)
   // A distant city horn is never the warning for an oncoming car.
   if(s.v<14&&abs(trafficAt(trafficIndex(s.d))-s.d)>42)add('horn',.059,.44)
  }
  if(!moving&&s.loc<315)add('train',.23*point(station,s,93).gain,-.85)
  if(!moving&&s.zone===1){
   const dock=point(cranes,s,82,true),boat=point(vessels,s,74,true)
   add('crane',.139*dock.gain,dock.side*.92)
   add('ship',.171*boat.gain,boat.side*.93)
  }
  if(!moving&&s.zone!==2)add('plane',.082,-.64)
  if(!options.length){deadline=s.t+1.5+random()*3;return}
  const choice=options[Math.floor(random()*options.length)]
  play(...choice,s.t)
  deadline=s.t+16+random()*14
 }
 let state=null,stamp=-1,lastCache=-1
 function update(s){
  const a=s.loc
  if(abs(a-lastCache)>28||stamp!==+(s.outside>.001)){
   stamp=+(s.outside>.001);lastCache=a
   updateCache(a,s.outside)
  }
  listener(s)
  const seam=between(3138,3262,a<160?a+LAP:a)
  const west=between(631,713,a),east=between(1332,1420,a)
  const tube=between(2236,2268,a)*(1-between(2729,2756,a))
  const urban=a>3138||a<160?seam:1-west,bay=west*(1-east)
  const mountain=east*(1-between(2236,2268,a))
  const park=(a<160?1:between(2729,2756,a))*(1-seam)
  const street=urban+park
  const box=Number(s.cover&&s.zone!==3&&x>9&&(abs(a-416)<=16||abs(a-2000)<=16))
  const shelter=clip(tube+.54*box+.31*(s.bridge&&!box))
  const wind=s.v,space=1-.76*between(3,43,wind),calm=space*(1-.58*s.outside)
  const canopy=point(trees,s,36),crowd=point(windows,s,23),duct=point(ducts,s,16)
  const shade=1-.23*box
  const left=s.window*s.cockpit
  // A small directional leak upstream of the closed-cabin filter.
  set(windowFeed.gain,.44*left,.046)
  const open=1-.48*s.closed
  const distance=point(roofEdge,s,18)
  const cityReady=bed('skyline',(.33*urban+.204*park)*space*(1+.12*box)*open,.046,4900-1900*s.closed)
  bed('arcade',(.76*urban+.185*park)*crowd.gain*(calm+.36*box*s.outside)*open*(1+.12*box),crowd.side*.9,4100-1820*crowd.back-840*box-730*s.closed)
  set(vents.pan,duct.side*.84)
  fan(272+120*duct.gain,Number(buffers.size>0)*street*space*(.024+.11*duct.gain)*shade)
  whirr(98+1.7*sin(s.t*.44),Number(buffers.size>0)*street*duct.gain*.023*space*shade)
  const vessel=point(vessels,s,62,true),shore=point(piles,s,53)
  bed('bay',.221*bay*space,.09,3400)
  bed('shore',.35*bay*space*(.46+.54*shore.gain)*open,shore.side*.89,3200-1420*shore.back)
  const shipReady=bed('vessel',.22*bay*vessel.gain*space,vessel.side*.94,1180-490*vessel.back)
  const gust50=moving?tokyo50.scene.line.gust(s.t):undefined
  const rustle=moving?.55+.965*gust50:1
  const treesReady=bed('leaves',rustle*((.43+.34*box*s.outside)*mountain+.216*park)*space*(.59+.47*canopy.gain)*shade,canopy.side*.73,7800-2840*canopy.back)
  bed('crickets',.126*mountain*space*(1-(.96-.27*box)*between(.15,.83,s.outside))*(.61+.45*canopy.gain),-canopy.side*.77,8610)
  const tunnelReady=bed('air',tube*(.134+.125*space),0,3300)
  const drops=bed('gutter',(.265*s.rain*(1-.61*s.rain)+(.085+.148*street)*s.outside*distance.gain)*open,distance.side*.77,7900)
  const rainReady=bed('rain',.355*s.outside*between(.24,.91,s.outside)*(1-shelter)*(1-.59*box)*open,0,8700-2220*box)
  const roofReady=bed('roof',.336*s.closed*s.rain+(.078+.104*street)*box*s.outside,box?-.29:.02,box?2710+2170*street:6190)
  const delay=reflect(s,tube,box,street,mountain)
  const playing=moving?.play(s,shelter,{cx,cy:abs(-C.position.z-s.d)<23?C.position.y:hill(s.d)+2,cz,rx,rz})
  events(s,street,shelter)
  state={playing,gust50,reflection50,urban,bay,mountain,tube,park,box,delay,impulse,arcadePan:crowd.side,arcadeGain:crowd.gain,windowGain:.44*left,recorded:buffers.size>0,cityReady,shipReady,treesReady,tunnelReady,drops,rainReady,roofReady}
  return state
 }
 function reset(){
  quietEvent();moving?.reset()
  for(const row of loops.values())dispose(row)
  loops.clear()
  for(const [k,r] of tails)clearRoom(k,r)
  for(const w of walls)set(w.gain,0,.012)
  fan(320,0);whirr(98,0)
  set(windowFeed.gain,0,.012)
  state=null;deadline=undefined;stamp=-1;impulse=0
 }
 return {update,reset,prepare,transients,seed(value){seed=value>>>0},
  get state(){return state},get impulse(){return impulse},
  info:()=>({files:[...buffers.keys()],failed:[...failed],loads:loadCount,packedBytes:[...compressed.values()].reduce((v,b)=>v+b.byteLength,0),bytes:bytes(),peakBytes:highWater,
   loops:[...loops.keys()],rooms:[...tails.keys()],count,lastCue,remaining:pending.size,active:event?.k,tracked:moving?.active||0})}
}
