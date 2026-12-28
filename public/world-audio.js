// Moving emitters share the already decoded V45.3 files. Each instance has
// a clock offset, filter and stereo pan. A late decoder or an unmute rejoins
// the incident at the current position in the recording.
function movingAudio50(ctx,io,source,buffers,dispose,notify){
 const {filter,pan,set}=io
 const voices=new Map(),ended=new Set()
 const meetPan=pan(source),meetFilter=filter(meetPan,'lowpass',3100)
 const motor=io.sampled.other(meetFilter)
 const rotorPan=pan(source),chop=io.wash(rotorPan,1.3,'lowpass'),hub=io.tone(rotorPan,'triangle')
 const shown=[],near=new Map()
 let seen=-1,previous=-1,lastHit=-1,oldKey=-1
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
 function forget(){
  for(const row of voices.values())dispose(row)
  voices.clear();ended.clear();near.clear();shown.length=0
  motor(-1,0,1,0);chop(132,0,.012);hub(64,0,.012)
  previous=lastHit=seen=-1
 }
 function play(s,space,eye){
  const world=tokyo50.scene,t=s.t,line=world.line,lap=s.d-s.loc
  if(oldKey!==line.seed||t<previous-.04){forget();oldKey=line.seed}
  const dt=t-previous
  previous=t;shown.length=0;seen++
  const fresh=Math.abs(world.time-t)<.12&&Math.abs(world.station-s.d)<14&&world.root.visible
  const shade=1-.71*space
  // Distance and side are evaluated at the listener, not at the bumper.
  function point(name,p,range,level,blocked){
   const dx=p.x-eye.cx,ds=p.s+lap-eye.cz,dy=p.y-eye.cy
   const gap=Math.hypot(dx,ds,dy,2.4)
   const position=clamp(.992*(dx*eye.rx+ds*eye.rz)/gap,-.955,.955)
   const behind=clamp((dx*eye.rz-ds*eye.rx)/gap,0,1)
   const amount=(1-line.ramp(1.7,3.54,gap/range))/(1+(gap/range)**2)
   const high=clamp(blocked+.49*behind+.31*space,.0,.962)
   const gain=level*shade*amount*(1-.573*high)*(1-.19*s.closed)
   const old=near.get(name)
   const closing=old&&dt>.001&&dt<.25&&Math.abs(old.t+dt-t)<.002?clamp((old.gap-gap)/dt,-81,81):0
   near.set(name,{gap,t})
   const pitch=clamp(343/(343-closing*.59),.873,1.159)
   const hz=1390+8180*(1-high)**2
   return {name,x:p.x,y:p.y,s:p.s,position,gain,gap,hz,pitch,blocked:high}
  }
  function cue(k,id,age,at,level){
   const b=buffers.get(k)
   if(!b||age<0||age>b.duration-.041)return
   const key=k+'/'+id
   if(ended.has(key))return
   const smooth=line.ramp(0,.177,age)*line.ramp(b.duration-.017,b.duration-.383,age)
   const gain=at.gain*smooth*level
   let row=voices.get(k)
   if(row&&row.key!==key){dispose(row);voices.delete(k);row=null}
   if(!row){
    if(gain<.0028)return
    const fader=io.level(source),panner=pan(fader,at.position),tone=filter(panner,'lowpass',at.hz)
    const player=ctx.createBufferSource()
    player.buffer=b;player.playbackRate.value=at.pitch;player.connect(tone)
    row={key,player,fader,panner,tone,nodes:[player,tone,panner,fader]}
    player.onended=()=>{
     for(const n of row.nodes)n.disconnect()
     if(voices.get(k)===row){voices.delete(k);ended.add(key)}
    }
    player.start(ctx.currentTime,age)
    voices.set(k,row);notify(k)
   }
   set(row.fader.gain,gain,.042);set(row.panner.pan,at.position,.031)
   set(row.tone.frequency,at.hz,.06);set(row.player.playbackRate,at.pitch,.048)
   row.seen=seen;shown.push({...at,gain,age,id})
  }
  let chopping=0,rev=0
  if(fresh&&t>=0){
   const train=world.train
   if(train?.pass&&s.loc<720){
    // Occluded until the nose clears the station, then from behind
    // the west office row. Roll off the coach at the listener's back.
    const wall=.69*(1-line.ramp(136,210,s.loc))+.483*line.ramp(468,544,s.loc)
    const at=point('train',train,62,.356,wall)
    cue('train',train.run,t-train.start+(train.dir>0?1.283:3.654),at,1)
   }
   const car=world.siren
   if(car&&s.loc<738){
    const at=point('siren',car,66,.224,.132+.365*(1-line.ramp(537,602,s.loc)))
    cue('siren',car.run,car.age+1.976,at,1)
   }
   const show=world.meet
   if(show&&s.loc<507){
    const at=point('meet',show,29,.789,.191+.39*Number(s.pit))
    rev=at.gain*(.058+show.rev*.936)
    set(meetPan.pan,at.position,.031);set(meetFilter.frequency,at.hz*.866,.053)
    if(rev>.002){
     // The stationary car has the same rev envelope as its exhaust puffs.
     motor(3,8.52+show.rev*7.82,at.pitch,rev)
     shown.push({...at,gain:rev,rev:show.rev})
    }
   }
   const aircraft=world.air
   if(aircraft&&s.loc>416&&s.loc<1610){
    const at=point(aircraft.kind,aircraft,168,.232,s.loc<681?.29:.018)
    if(aircraft.kind==='plane')cue('plane',aircraft.id,aircraft.age+7.748,at,1)
    else{
     // Four blades per revolution at the visual shaft's 27.4 rad/s.
     chopping=at.gain*(.34+.66*(.5+.5*cos(t*109.6))**2)
     set(rotorPan.pan,at.position,.05)
     chop(354*at.pitch,chopping*2.519,.009);hub(69.77*at.pitch,chopping*.459,.012)
     shown.push({...at,gain:chopping})
    }
   }
   if(world.docks&&s.loc>535&&s.loc<1494&&route9?.bay.visible){
    const {cranes,ships}=world.docks
    // Two open sight lines through the sheds. The first cycle is the
    // load for ship 3. After delivery listen to the east gantry on its
    // outward and return strokes. Never reselect the closest motor per frame.
    for(const c of cranes){
     const primary=c.a===1069
     if(!primary&&c.a!==932)continue
     const cycle=Math.floor((t-c.delay+31)/62)
     const returning=t-c.delay<cycle*62
     const age=primary?c.cycle-4.25:returning?14.12-c.cycle:c.cycle-.17
     if(!primary&&cycle<1||age<0||age>9.48)continue
     const id=primary?'deck':cycle+(returning?'in':'out')
     const at=point('crane',{x:c.hook,s:c.a,y:19.8},102,.24,.122)
     cue('crane',id,age,at,.326+Math.min(.851,c.speed*3.23))
    }
    const turn=Math.floor(t/29),berth=[0,1,3,2][turn%4],ship=ships[berth]
    const age=t-turn*29-[14.16,9.52,19.92,16.38][turn%4]-line.sample(234+turn)*1.79
    if(ship&&age>=0&&age<6.12){
     const m=ship.now.elements
     const at=point('ship',{x:m[12]-m[8]*27,y:m[13]+m[5]*19,s:-m[14]+m[10]*27},119,.231,.059)
     cue('ship',turn,age,at,1)
    }
   }
   if(world.reactions&&lastHit>=0)for(const obj of world.reactions.sites){
    const hit=obj.hit
    if(!hit||hit.t<=lastHit||hit.t>t||t-hit.t>.12||Math.abs(hit.b-s.d)>23)continue
    const at=point('work',{s:obj.at,x:X(obj.at)+obj.s*obj.margin,y:hill(obj.at)+.45},16,.19,0)
    const strength=at.gain*clamp(hit.speed/26,.16,1.159)
    io.hit(source,obj.type===1?1844:obj.type===2?497:294,obj.type===1?526:134,.179,strength,at.position,obj.type===1?3.9:.62)
   }
  }
  lastHit=t
  if(!chopping){chop(256,0);hub(69.77,0)}
  if(rev<=.002)motor(-1,0,1,0)
  for(const [name,row] of voices)if(row.seen!==seen){
   dispose(row);voices.delete(name)
  }
  return shown
 }
 return {play,reset:forget,get active(){return voices.size}}
}
