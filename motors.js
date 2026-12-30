// Alfa Drift 49.4. The tachometer and the sampler
// share this observer. It never writes to the chassis or to race time.
const Motor494=(()=>{
 const {abs,min,max,exp,cos,sin,PI}=Math
 const clamp=(n,lo=0,hi=1)=>max(lo,min(hi,n))
 const smooth=n=>{const x=clamp(n);return x*x*(3-2*x)}
 const mix=(a,b,u)=>a+(b-a)*u
 // Road speed at the top of each gear in this game's speed range (m/s).
 // Only a presentation map, not published manufacturer gear ratios.
 const cars={
  6:{name:'antons',idle:1210,red:7750,ends:[19.8,31.8,44.1,56.9,71.9],up:.286,down:.221,label:'',flare:1830,spin:1550},
  5:{name:'lowrider',idle:725,red:5350,ends:[36.4,65.8],up:.408,down:.337,label:'D',flare:1210,spin:938},
  2:{name:'concept',idle:905,red:7000,ends:[17.5,26.8,36.9,47.6,58.4,73.4],up:.128,down:.151,label:'D',flare:1710,spin:1260},
  0:{name:'gt',idle:1560,red:9000,ends:[18.3,26.8,36.4,46.6,57.4,71],up:.079,down:.101,label:'',flare:2130,spin:1820},
  1:{name:'italia',idle:1030,red:9000,ends:[19.8,29.3,39.2,49.5,60,70,83],up:.096,down:.12},
  3:{name:'priora',idle:885,red:6860,ends:[15.1,27.6,40.5,53.8,69],up:.246,down:.203},
  4:{name:'roadster',ev:true}
 }
 const has=id=>Object.hasOwn(cars,id)
 function presentation(){
  let last
  function reset(){last=null}
  function step(id,t,speed,throttle,brake,skid,air,nitro,gearing=0){
   const car=cars[id],v=abs(speed),back=speed<-.05
   const km=Math.round(v*3.6),press=!!(throttle&&!air)
   const elapsed=last?t-last.t:0
   const cold=!last||last.id!==id||elapsed<0||elapsed>.36||last.back!==back||abs(last.v-v)>8
   if(!cold&&elapsed===0&&last.v===v)return last
   const dt=cold?0:elapsed
   const loadTarget=(press||back&&brake&&!air)?1:0
   const load=cold?loadTarget:mix(last.load,loadTarget,1-exp(-dt*(press?18:12)))
   const rec={km,t,id,v,back,load,index:0,gear:back?'R':'D',rev:0,rpm:0,cut:1,since:10,shift:0,slip:0}
   if(car.ev){
    rec.rpm=clamp(v/73)
    last=rec;return rec
   }
   const ends=car.ends,factor=[1,.94,1.055][gearing]||1
   const spin=load*clamp(skid)*smooth(v/8)
   const road=v/factor
   // Hysteresis keeps a lift/reapply at a shift point in the new gear.
   let g=cold?0:last.index
   const shifting=!cold&&t-last.changed<last.length
   if(back||v<.35)g=0
   else if(!shifting){
    const up=.946
    while(g<ends.length-1&&road>ends[g]*up)g++
    while(g>0&&road<ends[g-1]*(brake?.745:.677))g--
   }
   const event=!cold&&last.index!==g&&!back&&v>1
   const shift=event?Math.sign(g-last.index):cold?0:last.shift
   const changed=event?t:cold?t-10:last.changed
   const length=shift>0?car.up:car.down
   const from=event?last.rev:cold?car.idle:last.from
   const since=t-changed,p=clamp(since/length)
   // A torque converter keeps pulling across the single 1-2 change.
   // The GT dog box cuts torque briefly. Two clutches overlap in the GR6.
   const cross=clamp(sin(PI*p))
   const lever=id===5?1-(shift>0?.296:.18)*cross*cross:
    id===2?1-(shift>0?.493:.215)*cross:
    id===0?1-(shift>0?.656:.33)*smooth(cross*1.25):
    shift>0?(.33+.67*smooth(abs(2*p-1)*1.5)):(.69+.31*smooth(abs(2*p-1)))
   const rolling=road*car.red/(back?ends[0]*.91:ends[g])
   const converter=id===5
   const launch=load*(car.flare??(id===3?1620:1940))*smooth(1-v/(converter?25:17))+load*min(converter?422:633,rolling*.31)
   const creep=converter?load*(105+433*smooth(1-road/53)):load*67
   const target=max(car.idle+launch,rolling+spin*(car.spin??(id===3?1360:1740))+creep)
   let rev=clamp(target,car.idle,car.red)
   const limiter=target>car.red*.998&&press&&p>=1
   if(p<1)rev=mix(from,rev,smooth((p-.063)/.84))+(shift<0&&!converter?.033*car.red*sin(PI*p):0)
   else if(!cold&&dt>0&&v>.2)rev=mix(last.rev,rev,1-exp(-dt*(converter?(press?12:9):press?25:16)))
   rec.rev=clamp(rev,car.idle,car.red);rec.rpm=rec.rev/car.red
   Object.assign(rec,{gear:back?'R':(car.label??(id===3?'':'D'))+(g+1),redline:car.red,index:g,slip:spin,from,since,shift,changed,length,
    cut:lever*(limiter?.79+.21*cos(t*69):1),limiter})
   last=rec;return rec
  }
  return {step,reset}
 }
 const dash=presentation()
 function read(){
  const brake=!!(keys.KeyS||keys.ArrowDown)
  const gas=!!(keys.KeyW||keys.ArrowUp||controls.auto||nitro)&&!brake&&clock>=0&&!rules.servicing&&!impactDelay
  const slipRatio=max(sliding?abs(slip)*1.8:0,(chassis48.breakaway||0)*.62)
  return dash.step(choice,clock,speed,gas,brake,slipRatio,flight,nitro,builds[choice][3])
 }
 // All metadata and WAVs have the same revision. Failed banks can be
 // retried. A missing recording leaves road/tyres audible without a fake motor.
 function sampler(ctx,output,jetPan,oneShots){
  const decoded=new Map(),fetching=new Map(),failed=new Map()
  const actors=new Set()
  let manifest
  const root='./sound/motors/'
  // A slow but advancing transfer is still healthy. Give the player first
  // choice of bandwidth, and keep the timeout for genuine stalls.
  async function get(name,priority){
   const request=new AbortController()
   let timer
   function progress(idle=18000){
    clearTimeout(timer)
    timer=setTimeout(()=>request.abort(),idle)
   }
   try{
    // At cold start, all HTTP connections may still be serving models.
    // Allow queue time before applying the shorter per-chunk deadline.
    progress(60000)
    const revision=['banks.json','gt.wav','concept.wav','antons.wav'].includes(name)?'51.5':'49.5'
    const reply=await fetch(root+name+'?v='+revision,{signal:request.signal,priority})
    if(!reply.ok)throw Error('HTTP '+reply.status)
    if(!reply.body?.getReader)return await (name.endsWith('.json')?reply.json():reply.arrayBuffer())
    const reader=reply.body.getReader(),chunks=[]
    progress()
    let size=0
    for(;;){
     const {value,done}=await reader.read()
     if(done)break
     if(!value.byteLength)continue
     progress()
     chunks.push(value)
     size+=value.byteLength
    }
    const data=new Uint8Array(size)
    let offset=0
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length}
    return name.endsWith('.json')?JSON.parse(new TextDecoder().decode(data)):data.buffer
   }finally{clearTimeout(timer)}
  }
  const layout={
   antons:['idle chain low mid high peak snarl coast intake rear','crank onset release lift gate blip'],
   lowrider:['idle close chain low mid high coast snarl burble intake','grid onset lift'],
   concept:['idle chain low mid high top peak snarl chest coast inside boost','crank onset release shift lift blip'],
   gt:['idle chain low mid high top peak coast snarl cone rear','grid onset dog snap lift blip'],
   priora:['idle chain inside low middle top down pipe throat open grain','crank key takeoff lever lift bite1 bite2 bite3'],
   italia:['idle chain low mid high peak coast snarl head tail','crank valve clutch lift onset'],
   roadster:['drive axle creep roll spin fan','surge gas start']
  }
  function unpack(key,meta,raw){
   const [sustain,shots]=layout[key].map(names=>names.split(' '))
   const descriptors=meta?.clips
   if(!descriptors||meta.rate!==24000||meta.bytes!==raw.byteLength||
      Object.keys(descriptors).length!==sustain.length+shots.length)throw Error('Invalid manifest '+key)
   for(const name of [...sustain,...shots]){
    const v=descriptors[name]
    if(!v||!(v.trim>0&&v.trim<5)||!Number.isFinite(v.trim)||
       (sustain.includes(name)?!(Number.isFinite(v.root)&&v.root>0):v.root!==null))throw Error('Invalid clip '+key+'/'+name)
   }
   // The prepared mono PCM files use canonical RIFF headers. Slice before
   // resampling, even at 44.1 kHz, so no loop borrows a neighbour's frame.
   const v=new DataView(raw)
   const word=i=>v.getUint16(i,true),dword=i=>v.getUint32(i,true)
   if(dword(0)!==0x46464952||dword(8)!==0x45564157||dword(12)!==0x20746d66||
     dword(16)!==16||word(20)!==1||word(22)!==1||dword(24)!==meta.rate||word(34)!==16||
     dword(36)!==0x61746164||dword(40)!==meta.pcm*2||raw.byteLength!==meta.pcm*2+44)throw Error('Invalid PCM '+key)
   const out={}
   let cursor=0
   for(const [name,item] of Object.entries(meta.clips)){
    const {start,count,side}=item
    const dual=side!==undefined
    const end=start+count*(dual?2:1)
    if(!Number.isInteger(start)||!Number.isInteger(count)||start!==cursor||count<=0||end>meta.pcm||
       (dual&&side!==start+count))throw Error('Invalid slice '+name)
    const buf=ctx.createBuffer(1,count,meta.rate),data=buf.getChannelData(0)
    for(let i=0;i<count;i++)data[i]=v.getInt16(44+2*(start+i),true)/32768
    // Nearby cockpit and exhaust recordings retain the actual inter-mic
    // difference. Distant moving sources use the mono sum for positioning.
    const stereo=dual?ctx.createBuffer(2,count,meta.rate):null
    if(stereo){
     const left=stereo.getChannelData(0),right=stereo.getChannelData(1)
     for(let i=0;i<count;i++){
      const delta=v.getInt16(44+2*(side+i),true)/32768
      left[i]=data[i]+delta;right[i]=data[i]-delta
     }
    }
    out[name]={...item,buf,stereo}
    cursor=end
   }
   if(cursor!==meta.pcm)throw Error('Unreferenced samples '+key)
   return out
  }
  let defer
  function warm(id,manual=false){
   if(!has(id))return Promise.resolve(null)
   if(decoded.has(id))return Promise.resolve(decoded.get(id))
   if(fetching.has(id))return fetching.get(id)
   if(!manual&&defer?.(id))return Promise.resolve(null)
   if(!manual&&performance.now()<(failed.get(id)||0))return Promise.resolve(null)
   const name=cars[id].name
   if(!manifest)manifest=get('banks.json','high').catch(e=>{manifest=null;throw e})
   const task=Promise.all([manifest,get(name+'.wav',manual?'high':'low')]).then(([catalog,wav])=>{
    let clips
    try{clips=unpack(name,catalog[name],wav)}
    catch(e){manifest=null;throw e}
    decoded.set(id,clips);failed.delete(id)
    return clips
   }).catch(e=>{
    failed.set(id,performance.now()+8000)
    console.warn('Recording unavailable',name,e.message)
    return null
   }).finally(()=>fetching.delete(id))
   fetching.set(id,task);return task
  }
  const targets=new WeakMap()
  function set(p,value,tau=.035){
   if(targets.get(p)===value)return
   p.setTargetAtTime(value,ctx.currentTime,tau)
   targets.set(p,value)
  }
  function gain(out,value=0){
   const g=ctx.createGain();g.gain.value=value;g.connect(out);return g
  }
  function low(out,hz){
   const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=hz
   f.Q.value=.63;f.connect(out);return f
  }
  function play(clip,out,loop,rate,amp=0){
   const src=ctx.createBufferSource(),g=gain(out,clip.trim*amp)
   src.buffer=(out===tone&&clip.stereo)||clip.buf;src.loop=loop;src.playbackRate.value=rate;src.connect(g)
   const item={src,g,clip}
   actors.add(item)
   if(!loop)oneShots.add(src)
   src.onended=()=>{
    actors.delete(item);oneShots.delete(src)
    src.disconnect();g.disconnect()
   }
   src.start()
   return item
  }
  function stop(item){
   if(!item||item.retired)return
   item.retired=true
   set(item.g.gain,0,.009)
   item.src.stop(ctx.currentTime+.072)
  }
  const tone=low(output,9200),jet=low(jetPan,9200)
  let current=-1,perspective=1,voices={},ignition=false,prepared=false,first=0,previousAir=0
  let lastBlip=-Infinity,lastLift=-Infinity
  const bystanders=[]
  function reset(){
   for(const v of actors)stop(v)
   for(const r of bystanders){r.item=null;r.id=-1}
   voices={};current=-1;ignition=false;prepared=false;previousAir=0
   lastBlip=lastLift=-Infinity
  }
  function self(s,old,dt,rec){
   perspective=(s.car===4?.65:1)*(s.cockpit?.82:1)
   if(!has(s.car)){
    if(current!==-1)reset()
    return false
   }
   if(s.car!==current){
    reset()
    current=s.car;first=s.t
   }
   const clips=decoded.get(current)
   if(!clips){warm(current);return true}
   const ev=current===4,pri=current===3
   const age=s.t-first
   const cabin=s.cockpit,close=s.closed
   const rev=s.leaving?(ev?0:cars[current].red*.64):rec.rev
   const engaged=s.gas&&!s.air
   const wheel=s.v
   const load=s.leaving?.55:s.photo?.32:rec.load
   const acceleration=smooth((s.accel+1)/9)
   const power=clamp(load*(.7+.3*acceleration)+rec.slip*.19)
   const coast=1-load
   const pitch=s.scale
   const boost=Number(!!s.boost)
   function clip(name,value,rate=1,out=tone){
    if(value>.0001&&oneShots.size<34)play(clips[name],out,false,rate,value)
   }
   function layer(name,speed,volume,tau=.036,port=tone){
    const sample=clips[name]
    const rate=clamp(speed/sample.root*pitch,.14,9)
    const v=voices[name]||(voices[name]=play(sample,port,true,rate))
    set(v.src.playbackRate,rate,ev?.092:.022)
    set(v.g.gain,volume*sample.trim,tau)
   }
   function band(names,at,level,tau){
    // Adjacent real recordings share the same target order while crossing.
    for(let i=0;i<names.length;i++){
     const n=names[i],centre=clips[n].root
     let weight=1
     if(at<centre&&i>0)weight=1-smooth((centre-at)/(centre-clips[names[i-1]].root))
     if(at>centre&&i<names.length-1)weight=1-smooth((at-centre)/(clips[names[i+1]].root-centre))
     layer(n,at,level*Math.sin(PI*.5*weight),tau)
    }
   }
   if(!prepared){
    prepared=true
    // Do not play a late starter over a launch after slow loading or a seek.
    ignition=!ev&&s.t< -1.32&&age<.86&&!s.leaving&&!s.photo
    first=s.t
    if(ignition){
     if(current===0)clip('grid',.405-.09*close,.88)
     else if(current===2)clip('crank',.54-.09*close)
     else if(current===5)clip('grid',.439-.071*cabin,.959)
     else if(current===6)clip('crank',.59-.14*close)
     else clip('crank',pri?.595-.25*close:.64-.13*close)
     if(pri)clip('key',.105+.69*close)
    }
   }
   set(tone.frequency,current===0?4860-close*2680:current===2?5560-close*3510:
     current===5?3940-cabin*1480:current===6?5880-close*3930:
     ev?3950-cabin*920:pri?5920-close*3610:7040-close*3950,.056)
   set(jet.frequency,7300-cabin*1780,.052)
   const actionOK=!s.photo&&!s.leaving&&!s.pit&&s.t>0&&dt>0&&dt<.17
   if(ev){
    const moving=smooth((wheel-.14)/4.2)
    const crawl=smooth((wheel-4)/13)
    const high=smooth((wheel-12)/23)
    const recovery=smooth(wheel/8)*(1-load)*Number(!s.air&&!s.pit&&!s.photo&&!s.brake&&s.speed>0)
    const effort=moving*(s.air?.13:1)*(.548+.74*power+.1*boost+.188*recovery)*(.97+.073*cabin)
    const v=smooth(wheel/69)
    // Keep environmental sounds at natural pitch. Use speed to select
    // real parts of the Plaid recording, without a synthetic rising whistle.
    layer('creep',.75+.35*crawl,.27*(1-crawl)*effort,.072)
    layer('drive',.793+.285*crawl+.052*power,.304*(1-high)*(.36+.67*crawl)*effort,.054)
    layer('axle',.823+.371*v+.073*recovery,(.314+.143*v)*high*effort,.055)
    layer('roll',.857+.29*v,(.055+.09*v)*effort,.087)
    layer('spin',.88+.23*load+.06*v,moving*(.006+.016*load+.015*recovery)*(s.air?.13:1),.132)
    if(actionOK&&engaged&&s.speed>0&&old.v<1.3&&wheel>=1.3)clip('start',.361,.96)
    const phase=s.air,flight=phase?Math.sin(PI*phase):0
    layer('fan',.72+.57*flight+.10*load,phase?.254+.333*flight:moving*.012*power,.065,jet)
    if(phase&&!previousAir){
     clip('gas',.72,.87,jet)
     clip('surge',.204,.77,jet)
    }
    if(phase>=.54&&previousAir<.54&&previousAir>0)clip('gas',.29,1.14,jet)
    previousAir=phase
    return true
   }
   if(cars[current].label!==undefined){
    const car=cars[current],gt=current===0,concept=current===2,auto=current===5
    const elapsed=s.t-first
    const run=ignition&&s.t<0?smooth((elapsed-(gt?.084:concept?.97:auto?.086:.766))/(gt?.47:.735)):1
    const r=clamp(rev/car.red)
    const free=car.idle+(gt?114:74)
    const drive=smooth((rev-free)/(gt?1170:concept?1080:auto?852:1340))
    const idle=Math.sin(PI*.5*(1-drive)),kick=smooth((r-.4)*1.78)
    // The idle recording continues to turn under a launch. Do not bend
    // pedal clatter and the air around the radiator with the crankshaft.
    const tip=smooth((rev-car.idle)/(free-car.idle+1250))
    const scan=car.idle*(1+(gt?.29:concept?.24:auto?.26:.27)*tip)
    const metal=car.idle*(1+.114*tip)
    const dip=1-rec.cut
    const gate=rec.cut*run*(s.pit?.87:1)
    const on=gate*Math.sin(PI*.5*drive)*(1+boost*.058)
    const wake=rec.shift>0?smooth((rec.since/rec.length-.61)/.39)*(1-smooth((rec.since-rec.length)/.123)):0
    const pull=on*(.248+.752*power)*(.81+.19*smooth(wheel/6))
    // Let the exhaust fall away on lift. Only the unpitched mic beds
    // drift slightly relative to the crank, never the tach or gear bands.
    const unladen=on*(.102+.74*coast+.32*dip)
    const drift=.007*sin(elapsed*2.39)+.004*sin(elapsed*4.12)
    const texture=(name,speed,volume,tau)=>layer(name,speed*(1+drift),volume,tau)
    const revs=gt||concept?['low','mid','high','top','peak']:auto?['low','mid','high']:['low','mid','high','peak']
    if(gt){
     layer('idle',scan,idle*run*(.352-.067*close))
     layer('chain',metal,idle*run*(.218-.035*close))
     band(revs,rev,pull*(.505+.014*kick+.043*close),.026)
     layer('coast',clamp(rev,2790,8710),unladen*(.287+.038*close),.037)
     texture('snarl',clamp(rev,3370,8360),pull*(.237-.079*close+.019*kick)*(.91+.14*acceleration+.19*wake),.028)
     texture('rear',clamp(1820+rev*.315,2140,4910),on*(.223+.259*power+.103*coast+.168*dip)*(1-.117*close),.053)
     texture('cone',4320+2850*r,pull*(.053+.027*kick)*(.91+.16*acceleration+.249*wake)*(1-.57*close),.042)
    }else if(concept){
     layer('idle',scan,idle*run*(.4-.082*close))
     layer('chain',metal,idle*run*(.182-.043*close))
     band(revs,rev,(.437-.085*close+.014*kick)*pull,.025)
     texture('snarl',clamp(rev,1720,5410),pull*(.211+.077*kick-.102*close)*(.93+.141*acceleration+.161*wake),.038)
     layer('coast',clamp(rev,1570,5020),unladen*(.274-.06*close),.051)
     texture('chest',1370+2070*r,on*(.237+.209*power+.065*coast+.18*dip)*(1-.151*close),.068)
     texture('inside',clamp(rev,2540,5940),pull*(.142+.279*close+.051*power),.049)
     // Spacious air from the cabin mic follows throttle, rather than a fixed whine.
     texture('boost',3800+842*r+242*power,pull*(.021+.102*kick)*(.53+.47*acceleration+.27*wake)*(1+.09*close),.106)
    }else if(auto){
     // The Lowrider is open. Retain the hood-mic detail from the driver's seat.
     layer('idle',scan,idle*run*(.408-.109*cabin))
     layer('close',scan,idle*run*(.159+.161*cabin))
     layer('chain',metal,idle*run*(.095+.052*cabin))
     // The 327 has a particularly long second gear. Blend the exhaust and
     // hood microphones under light load instead of looping one loud pulse.
     const cruise=1-acceleration
     band(revs,rev,(.499+.073*kick+.016*cabin-.139*cruise)*pull,.047)
     layer('coast',clamp(rev,1300,4690),unladen*(.326-.062*cabin),.067)
     texture('snarl',clamp(rev,1450,4500),pull*(.241+.043*kick-.103*cabin+.128*cruise),.055)
     texture('burble',1400+1930*r,on*(.219+.274*power+.066*coast+.24*dip)*(1-.165*cabin),.092)
     texture('intake',1730+1550*r,pull*(.035+.094*cabin+.038*kick+.093*cruise),.068)
    }else{
     layer('idle',scan,idle*run*(.365-.079*close))
     layer('chain',metal,idle*run*(.172-.041*close))
     band(revs,rev,pull*(.474+.049*kick+.042*close),.025)
     texture('snarl',clamp(rev,1990,5640),pull*(.246-.119*close)*(.913+.128*acceleration+.232*wake),.038)
     layer('coast',clamp(rev,1610,5150),unladen*(.261-.039*close),.046)
     texture('rear',1320+2140*r,on*(.24+.221*power+.069*coast+.166*dip)*(1-.088*close),.052)
     texture('intake',3230+1580*r,pull*(.026+.119*kick)*(.826+.18*acceleration+.24*wake)*(1-.47*close),.091)
    }
    if(actionOK){
     const up=s.gear>old.gear
     const change=s.speed>0&&old.speed>=0&&abs(s.gear-old.gear)===1
     if(engaged&&s.speed>0&&old.v<1.3&&wheel>=1.3)
      clip('onset',(gt?.206:concept?.147:auto?.176:.226)*(1-.286*close),gt?.87:auto?.93:1.04)
     if(change&&rec.since<.16){
      // Short real throttle takes on a single downchange only. No
      // rev matching for the two-speed converter, reverse or a seek.
      if(!up&&!auto&&rec.shift<0&&s.t-lastBlip>.36&&wheel>8){
       lastBlip=s.t
       clip('blip',(gt?.218:concept?.195:.251)*(.64+.36*r)*(1-.34*close),
        (gt?.83:concept?1.18:1.04)+.29*r)
      }
      if(gt)clip(s.gear%2?'dog':'snap',(.16+.152*kick)*(up?1:.64)*(1-.29*close),.86+.044*s.gear)
      if(concept&&up&&engaged){
       clip('shift',(.173+.127*kick)*(1-.613*close),.927+.04*s.gear)
       clip('release',.075+.126*close,1.076-.021*s.gear)
      }
      if(current===6){
       if(up&&engaged)clip('release',(.204+.094*kick)*(1-.49*close),.941+.038*s.gear)
       clip('gate',(.032+.143*close)*(up?1:.64),up?.91+.023*s.gear:.89)
      }
     }
     if(!engaged&&old.gas&&wheel>13&&old.rpm>.41&&!change&&s.t-lastLift>(auto?.98:.47)){
      lastLift=s.t
      clip('lift',(gt?.172:concept?.12:auto?.147:.152)*(1-.298*close)*(.6+.42*kick),.848+.208*old.rpm)
     }
    }
    return true
   }
   const elapsed=s.t-first
   const running=ignition&&s.t<0?smooth((elapsed-(pri?.68:.99))/.66):1
   const idle=1-smooth((rev-(pri?987:1240))/(pri?973:1220))
   const dip=smooth((1-rec.cut)*1.45)
   const shift=rec.cut
   const r=rev/(pri?6860:9000)
   const kick=smooth((r-.41)*1.69)
   const launch=smooth(s.v/7)
   const wake=smooth((rec.since-.115)/.083)*(1-smooth((rec.since-.215)/.116))*Number(rec.shift>0)
   const burst=smooth((rec.since-.038)/.061)*(1-smooth((rec.since-.095)/.11))*Number(rec.shift>0)
   const envelope=(.985+.055*boost)*running*(s.pit?.87:1)
   const on=shift*envelope
   const pull=on*(.216+.784*power)*(.81+.19*launch)
   const turn=1-idle
   const scan=clamp(rev,pri?785:920,pri?2250:2430)
   if(pri){
    // The inside and rear microphones need different rate curves. The
    // cylinder order follows the tach; the rasp is an acoustic resonance.
    layer('idle',scan,idle*envelope*(.412-.24*close))
    layer('inside',scan,idle*envelope*(.13+.44*close))
    layer('chain',scan,idle*envelope*(.124-.062*close))
    layer('pipe',clamp(rev,940,2070),(.143+.217*power)*(1-.69*close)*(1-smooth((rev-1590)/1740))*on)
    const mic=1-.734*close
    const under=smooth((rev-2670)/1990)
    const cutGain=on*turn
    const outside=turn*pull*mic
    band(['low','middle','top'],rev,(.269+.537*close+.077*kick)*cutGain*(.56+.44*load),.026)
    layer('down',clamp(rev,1490,6590),turn*(.097+.414*coast+.192*dip)*envelope*(1-.38*close))
    layer('throat',clamp(rev,1600,6880),turn*pull*(.531-.316*close)*(1-.202*kick)*(.983+.188*wake),.023)
    layer('open',clamp(rev,3190,6710),outside*(.105+.245*under+.082*kick)*(.913+.174*acceleration+.121*wake),.018)
    layer('grain',3010+1360*r+201*power,outside*(.086+.102*under+.048*kick)*(.841+.227*acceleration+.199*wake),.039)
   }else{
    layer('idle',scan,idle*envelope*(.39-.052*close))
    layer('chain',scan,idle*envelope*(.219-.077*close))
    band(['low','mid','high','peak'],rev,(.569+.041*kick+.068*close)*turn*pull,.022)
    layer('coast',clamp(rev,2290,8620),turn*on*(.046+.172*coast+.018*close))
    layer('snarl',clamp(rev,2910,7570),turn*pull*(.227+.038*kick)*(.87+.16*acceleration+.226*burst)*(1-.38*close),.024)
    layer('tail',clamp(1700+rev*.31,2000,4370),turn*on*(.264+.202*power+.218*coast+.161*dip)*(.96+.017*close),.048)
    layer('head',4650+r*1820,turn*pull*(.031+.063*kick)*(.83+.19*acceleration+.26*burst)*(1-.623*close),.033)
   }
   if(actionOK){
    const up=s.gear>old.gear
    const switched=s.speed>0&&old.speed>=0&&abs(s.gear-old.gear)===1
    if(engaged&&old.v<1.3&&s.v>=1.3&&s.speed>0){
     if(pri)clip('takeoff',.414*(1-.718*close),1.07)
     else clip('onset',.225*(1-.327*close),.82)
    }
    if(switched&&rec.since<.16){
     if(pri){
      // A fresh portion of the real Stinger exhaust is heard only where
      // throttle and an actual shift coincide, never at a steady RPM.
      if(up&&engaged)clip('bite'+(s.gear%3+1),(.349+.067*acceleration)*(1.017-.051*s.gear)*(1-.84*close),1.028+.027*s.gear)
      clip('lever',(.032+.169*close)*(up?1:.58),up?1:.91)
     }else{
      clip(s.gear%2?'valve':'clutch',(.045+.051*kick)*(up?1:.573)*(1-.35*close),up?.78+.022*s.gear:.73)
     }
    }
    if(!engaged&&old.gas&&s.v>16&&old.rpm>.45&&!switched)
     clip('lift',(pri?.196+.264*kick:.065+.081*kick)*(1-.439*close),.91+.165*old.rpm)
   }
   return true
  }
  function other(output){
   const state={id:-1,item:null}
   bystanders.push(state)
   return (id,velocity,doppler,strength)=>{
    if(!has(id)||strength<.001){
     stop(state.item);state.item=null;state.id=-1
     return has(id)
    }
    const clips=decoded.get(id)
    if(!clips){warm(id);stop(state.item);state.item=null;state.id=-1;return true}
    const v=abs(velocity),car=cars[id]
    const g=car.ev?0:max(0,car.ends.filter(limit=>v>limit*.94).length)
    const rpm=car.ev?v:clamp(car.red*v/car.ends[min(car.ends.length-1,g)],car.idle,car.red)
    const key=car.ev?(v<22?'drive':'axle'):rpm<1780?'idle':id===3?'throat':
      car.label!==undefined?(rpm<3150?'low':rpm<5650?'mid':'high'):'snarl'
    const sample=clips[key]
    const rate=clamp((car.ev?.85+.25*smooth(v/55):clamp(rpm/sample.root,.57,1.52))*doppler,.35,2.4)
    if(state.id!==id||state.item?.clip!==sample){
     stop(state.item);state.id=id
     state.item=play(sample,output,true,rate)
    }
    set(state.item.src.playbackRate,rate,.038)
    set(state.item.g.gain,sample.trim*strength*perspective*(car.ev?.18*smooth(v/8):.54),.026)
    return true
   }
  }
  function finale(id){
   if(!has(id))return null
   const c=decoded.get(id)
   if(!c){warm(id);return null}
   const clip=id===4?c.axle:id===3?c.throat:cars[id].label!==undefined?c.high:c.snarl
   return {buffer:clip.buf,rate:id===4?.96:cars[id].red*.73/clip.root,volume:clip.trim*(id===4?.18:.48)}
  }
  return {warm,reset,other,self,finale,deferOthers:fn=>defer=fn,pending:id=>fetching.has(id),ready:id=>decoded.has(id),
   get active(){return current},get count(){return actors.size},get buffers(){return decoded.size}}
 }
 return {has,read,reset:dash.reset,sampler,presentation}
})()
