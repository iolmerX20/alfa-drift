// V43. The simulation owns combo, points, fuel and contact. This observer
// only reads the settled counters. All event times use the race clock.
function driftSeries43(onBest=()=>{},onMoment=()=>{}){
 let series,last,skill,best,record,previous,charge,refill,broken,blocked,spin,wall,tandem,pass,awardAt
 function reset(pb=0,reserve=0){
  series=last=skill=pass=null
  best=previous=wall=tandem=0;record=pb;charge=reserve
  refill=broken=awardAt=-20;blocked=spin=false
 }
 function award(label,t,weight,side=0){
  if(skill&&t-skill.at<.85&&weight<=skill.weight)return
  if(skill?.label===label&&t-skill.at<2.5)return
  skill={label,at:t,weight,side}
  onMoment(label,t,weight)
 }
 function highlight(clean){
  // Keep the entire setup for a long drift, even when the multiplier
  // needs more time to decay than the replay history can hold.
  const score=series.score
  const weight=score<=600?score:900-120000/(score-200)
  onMoment('ДРИФТ ×'+series.peak,series.apex,weight+(clean?45:0))
 }
 function settle(t,clean){
  if(!series)return
  const score=series.score
  const pb=score>record
  best=Math.max(score,best)
  if(pb){record=score;onBest(score)}
  if(score>0){
   last={...series,at:t,clean,pb}
   highlight(clean)
  }
  series=null
 }
 function hit(t){
  if(series&&!series.dirty)broken=t
  settle(t,false)
  pass=null;wall=tandem=0;blocked=true;spin=false
  if(skill&&t-skill.at<.28)skill=null
 }
 function near(t,side,id,drifting){
  if(blocked||!side)return
  if(pass&&pass.id!==id&&pass.side!==side&&t-pass.at<.42)award('В ИГОЛКУ',t,430,side)
  else if(drifting&&String(id).startsWith('car'))award('БОКОМ МИМО',t,275,side)
  else onMoment('ВПРИТИРКУ',t,105)
  pass={at:t,side,id}
 }
 function step(dt,t,total,reserve,combo,sliding,slip,nearWall,sameLine,turn,ground){
  if(reserve>charge+.00001)refill=t
  charge=reserve
  if(!sliding&&!turn)blocked=false
  if(sliding&&combo>0&&!series){
   series={start:previous,at:t,score:0,peak:1,mult:1,pulse:t,apex:t,dir:0,dirty:blocked}
  }
  previous=Math.floor(total)
  if(series){
   series.score=previous-series.start
   const mult=1+Math.floor(combo)
   if(mult>series.mult)series.pulse=t
   series.mult=mult
   if(mult>=series.peak&&sliding){series.peak=mult;series.apex=t}
   if(series.peak>=8&&series.saved!==series.apex&&t-series.apex>.18){
    series.saved=series.apex;highlight(false)
   }
   const direction=!turn&&Math.abs(slip)>.21?Math.sign(slip):0
   if(direction&&sliding){
    if(series.dir&&series.dir!==direction&&!blocked&&t-series.at>.32&&t-awardAt>.65){
     award('СВЯЗКА',t,126);awardAt=t
    }
    series.dir=direction
   }
   if(combo<=0)settle(t,!series.dirty&&ground)
  }
  wall=nearWall&&sliding&&!blocked?wall+dt:0
  tandem=sameLine&&sliding&&!blocked?tandem+dt:0
  if(wall>=.26&&wall-dt<.26)award('НА ГРАНИ',t,185)
  if(tandem>=.46&&tandem-dt<.46)award('ТАНДЕМ',t,325)
  if(turn&&!blocked)spin=true
  if(spin&&!turn){
   if(ground&&!blocked)award('360°',t,380)
   spin=false
  }
 }
 reset()
 return {reset,step,hit,near,settle,passDrift:t=>award('БОКОМ МИМО',t,275),get series(){return series},get last(){return last},
  get skill(){return skill},get best(){return best},get record(){return record},
  get refill(){return refill},get broken(){return broken}}
}

const signatures43=[
 // Ink, tyre ribbon width, wave frequency, split, weight of spray
 ['#68caff',.17,4,.37,.82],['#ff573b',.21,6,.45,1],
 ['#ffac34',.26,3,.54,1.08],['#ff3029',.23,9,.57,1.17],
 ['#27fff2',.16,15,.72,.74],['#ffca50',.30,2,.41,1.02],
 ['#fd67af',.19,7,.66,.92]
]
function tier43(n){return n>=15?4:n>=10?3:n>=5?2:n>=3?1:0}
const palette43=['#fffcec','#edff27','#ff472f','#6ef5ff','#ffbf41']
function readRecord43(key){
 try{const n=Number(localStorage.getItem('alfa43-'+key));if(Number.isFinite(n)&&n>0)return n}catch{}
 return 0
}
function saveRecord43(key,n){
 try{localStorage.setItem('alfa43-'+key,String(n))}catch{}
}

// A pair of tapered brush marks in world space. One bounded draw, shared
// by the forward and wet road passes. No sprites attached to the screen.
function makeInk43(){
 const cap=128,geo=new T.BufferGeometry(),indices=[]
 const attr=(name,n)=>{
  const a=new T.BufferAttribute(new Float32Array(4*cap*n),n)
  geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
  return a
 }
 const pos=attr('position',3),brush=attr('stroke43',4)
 for(let i=0;i<4*cap;i+=4)indices.push(i,i+1,i+2,i+1,i+3,i+2)
 geo.setIndex(indices)
 const uniforms={now43:{value:0},ink43:{value:new T.Color()},core43:{value:new T.Color()},
  split43:{value:0},break43:{value:-10}}
 const mat=new T.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,side:T.DoubleSide,
  vertexShader:`
   attribute vec4 stroke43;
   uniform float now43,break43;
   varying vec4 line43;
   void main(){
    float t=now43-stroke43.y;
    float hit=step(stroke43.y,break43)*max(0.,now43-break43);
    line43=vec4(stroke43.x,t+hit*2.,stroke43.zw);
    vec3 p=position;
    p.y+=min(t,.42)*(.25+.21*stroke43.w)+hit*(.7+sin(stroke43.z));
    p.x+=hit*sin(stroke43.z*4.)*2.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform vec3 ink43,core43;
   uniform float split43;
   varying vec4 line43;
   void main(){
    float life=1.-smoothstep(.035,.46,line43.y);
    float v=abs(line43.x+.10*sin(line43.z*1.6)+.06*sin(line43.z*3.1));
    float w=v/(.075+.925*life);
    float a=1.-smoothstep(.14,.28,w);
    float b=1.-smoothstep(.023,.096,abs(w-split43));
    float scratch=.68+.32*smoothstep(-.4,.15,sin(line43.z*.81+w*11.));
    vec3 c=mix(ink43,core43,a);
    float alpha=max(a,b*scratch)+.36*(1.-smoothstep(.03,1.,v));
    gl_FragColor=vec4(c*1.36,min(1.,alpha)*life*.93);
    #include <colorspace_fragment>
   }`
 })
 mat.forceSinglePass=true
 const mesh43=new T.Mesh(geo,mat)
 mesh43.name='V43 / tyre ink';mesh43.frustumCulled=false;city.add(mesh43)
 const p=new T.Vector3(),ends=[new T.Vector4(),new T.Vector4()]
 let count,cursor,previous,linked,phase,lastSlide
 function reset(){
  mesh43.visible=linked=false;count=cursor=phase=0;previous=lastSlide=-20
  geo.setDrawRange(0,0)
 }
 function step(dt,stats,reduced,shot=null){
  const time=shot?shot[0]:clock
  if(shot){
   if(time===previous)return
   if(time<previous)reset()
   dt=min(.05,time-previous)
  }
  uniforms.now43.value=time
  uniforms.break43.value=shot?-10:stats.broken
  if(time-previous>.48&&count)reset()
  const run=shot?(shot[4]>0?{mult:1+Math.floor(shot[4]),at:time-shot[4]}:null):stats.series
  if(!run||!hero.rig||reduced||!shot&&(flight||rules.servicing)||!metro.quality||dt<=0){
   linked=false;return
  }
  if(shot||sliding)lastSlide=time
  if(time-lastSlide>.13){linked=false;return}
  const [ink,width,freq,split]=signatures43[choice],level=tier43(run.mult)
  uniforms.core43.value.set(palette43[level]);uniforms.ink43.value.set(ink)
  uniforms.split43.value=split
  const r=width*(1.32+.21*level+.52*max(0,1-(time-run.at)*4))
  const a=shot?slope(shot[1])+shot[5]:slope(d)+move,dx=r*cos(a),dz=r*sin(a)
  const next=phase+(shot?shot[2]:speed)*dt*freq*.085
  for(let i=0;i<2;i++){
   const wheel=i?hero.rig.wheels.wheel_rr:hero.rig.wheels.wheel_rl
   p.copy(wheel.position);p.x+=(i?1:-1)*.075
   p.applyQuaternion(hero.quaternion).add(hero.position)
   const prev=ends[i],y=hill(-p.z)+.037
   if(linked&&abs(prev.x-p.x)<3&&abs(prev.z-p.z)<3){
    const j=cursor*4
    pos.setXYZ(j,prev.x-dx,prev.y,prev.z-dz);pos.setXYZ(j+1,prev.x+dx,prev.y,prev.z+dz)
    pos.setXYZ(j+2,p.x-dx,y,p.z-dz);pos.setXYZ(j+3,p.x+dx,y,p.z+dz)
    brush.setXYZW(j,-1,prev.w,phase,i);brush.setXYZW(j+1,1,prev.w,phase,i)
    brush.setXYZW(j+2,-1,time,next,i);brush.setXYZW(j+3,1,time,next,i)
    cursor=(cursor+1)%cap;count=min(cap,count+1)
   }
   prev.set(p.x,y,p.z,time)
  }
  linked=true;previous=time;phase=next
  if(count){pos.needsUpdate=brush.needsUpdate=true;mesh43.visible=true;geo.setDrawRange(0,count*6)}
 }
 reset()
 return {reset,step,mesh:mesh43}
}

function buildDrift43(moment){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),ink=R.isWebGLRenderer?makeInk43():null
 const stats=driftSeries43(n=>saveRecord43('series-'+choice,n),moment)
 const follow=$('cameraDrift')
 try{follow.checked=localStorage.getItem('cameraDrift')!=='0'}catch{}
 follow.onchange=()=>{try{localStorage.setItem('cameraDrift',follow.checked?'1':'0')}catch{}}
 function accessibility(){follow.disabled=reduced.matches}
 reduced.addEventListener('change',accessibility);accessibility()
 const black='#0a0c15',paper='#fffff6'
 const slash=new Path2D('M-110 -22L-69 -27L-94 -30L50 -32L27 -35L103 -33L94 -18L108 -21L88 20L52 22L74 24L-105 27L-91 18L-112 20L-103 6L-119 9Z')
 const streak=new Path2D('M-124 27L-38 21L-83 20L101 18L64 22L76 23L-84 30L-52 27Z')
 let swing=0,slide=0,dock=1,shifted=-20,shown=-20,angleView=-1
 const screen=R.isWebGLRenderer?new T.Vector3():null
 const passes=[0,0]
 // A live drift never waits. Only the recap and the nitro greeting
 // share a slot, behind the urgent response to an incoming attack.
 let recap=null,recapStart=-20,lastBoost=0,greetBy=0,greetEnd=0
 function notices(dt){
  const alert=clock<slowedUntil
  if(stats.last!==recap){recap=stats.last;recapStart=clock}
  // Pause only the display clock, including attacks midway through a
  // recap. Statistics and replay markers retain their exact strike time.
  if(alert&&recap&&clock-recapStart<1.6)recapStart+=dt
  if(nitro>lastBoost){greetBy=clock+5.25;greetEnd=0}
  lastBoost=nitro
  const busy=alert||stats.series||recap&&clock-recapStart<1.6||
   stats.skill&&clock-stats.skill.at<1.22||d>FINISH-62
  if(busy)greetEnd=0
  else if(clock<greetBy){greetBy=0;greetEnd=clock+boostDuration}
  document.body.classList.toggle('salute',clock<greetEnd)
 }
 function reset(){
  recap=null;recapStart=-20;lastBoost=greetBy=greetEnd=0
  ink?.reset();stats.reset(readRecord43('series-'+choice),fuel)
  swing=slide=0;passes.fill(0)
  dock=1;shifted=shown=-20;angleView=-1
 }
 function step(dt){
  if(dt<=0||clock<=0)return
  const active=sliding&&!rules.servicing&&!flight
  let paired=false
  for(let i=0;i<2;i++){
   const r=net?rivals[i]:drivers[i]
   if(!r||r.out||r.finish){passes[i]=0;continue}
   const other=net?r.pose:r
   if(other.stale||other.flight||other.service||other.release||!active||clock-stats.broken<.5){passes[i]=0;continue}
   const gap=(net?other.d:bot[i])-d
   // Require the whole rival to pass from ahead to behind while the
   // player is actually sliding. A packet jump or an exit is not a pass.
   if(gap>12||gap< -7||abs(other.x-x)>6.4)passes[i]=0
   else if(gap>=4.5)passes[i]=1
   else if(passes[i]&&gap>=-4.5&&abs(other.x-x)>1.9)passes[i]=2
   else if(passes[i]===2&&gap< -4.5){stats.passDrift(clock);passes[i]=0}
   const tail=net?other.a-Math.asin(clamp(other.vx/max(1,other.speed),-.7,.7)):other.drift
   if(abs(gap)<10&&abs(other.x-x)<5.5&&abs(speed-(net?other.speed:other.velocity))<8&&
      slip*tail>0&&abs(tail)>.105&&abs(slip-tail)<.38)paired=true
  }
  const edge=min(x+7.95,pitSide(d)-x)
  stats.step(dt,clock,points,fuel,combo,active,slip,edge<.58,paired,chassis48.turnDir,!flight&&!rules.servicing)
  notices(dt)
  const open=active&&!chassis48.turnDir&&pitAt(d)===undefined&&d<FINISH-96
  // Follow the outside of the bend, independently of the heading of the
  // body. Two damped stages keep the view continuous across a reversal.
  const bend=open?slope(d+18)-slope(d-6):0
  const outside=clamp(-bend*8,-1,1)*clamp(abs(slip)*3,0,1)
  slide=damp(slide,open?clamp(slip*1.62+outside*.72,-1,1):0,8,dt)
  swing=damp(swing,slide,open?6:9,dt)
  ink?.step(dt,stats,reduced.matches)
 }
 function offset(){
  if(!follow.checked||reduced.matches||view===1||flight||d>FINISH-75||rules.servicing)return 0
  const push=choice===3&&burstAge()>=0&&burstAge()<3.64
  return swing*(view===2?.095:.142)*(portrait?.32:1)*(push?.18:1)*clamp((FINISH-d-75)/24,0,1)
 }
 function flare(){
  const s=stats.series
  if(!follow.checked||reduced.matches||view===1||!s||s.mult!==10)return 0
  const t=clock-s.pulse
  return t<.24?sin(t*pi/.24)*1.6:0
 }
 // Two fixed anchors. Keep the centre clear and never slide the label
 // across the road. Ignore oncoming traffic that passes in a few frames.
 function freeSide(left,y,w,h,scale,quiet){
  if(!screen)return left
  const fresh=clock-shown>.24||angleView!==view
  if(fresh){dock=1;shifted=-20}
  shown=clock;angleView=view
  if(fresh||!quiet&&clock-shifted>1.45){
   let busy=0
   for(let i=1;i<=2;i++){
    const other=fleet[i]
    if(!other?.visible)continue
    screen.copy(other.position);screen.y+=.75
    screen.applyMatrix4(C.matrixWorldInverse)
    if(screen.z>=-.45||screen.z< -29)continue
    const metre=-.5*h*C.projectionMatrix.elements[5]/screen.z
    screen.applyMatrix4(C.projectionMatrix)
    const sx=(1+screen.x)*w*.5,sy=(1-screen.y)*h*.5
    if(sy<y-82*scale-metre||sy>y+64*scale+metre)continue
    const reach=115*scale+metre*1.52
    if(abs(sx-left)<reach)busy|=1
    if(abs(sx-(w-left))<reach)busy|=2
   }
   if(busy===dock){dock=3-dock;shifted=clock}
  }
  return dock===1?left:w-left
 }
 function paint(g,w,h,project,base,r){
  const last=stats.last,skill=stats.skill,quiet=reduced.matches
  const run=clock-stats.broken<.54?null:stats.series
  const start=last===recap?recapStart:last?.at
  const exit=!run&&last&&clock-start<1.6&&clock>=slowedUntil?last:null
  const award=skill&&clock-skill.at<1.22&&(run||clock>=slowedUntil)?skill:null
  if((!run&&!exit&&!award)||clock<=0||portalEnabled&&d>FINISH-62)return
  const t=clock-(exit?start:(run||award).at),k=quiet?1:min(1,t*9),m=run?.mult||exit?.peak||1
  const tier=tier43(m),c=palette43[tier],ink=signatures43[choice][0]
  const low=!metro.quality,compact=w<h,short=h<485
  const scale=clamp(min(h/776,w/(compact?650:1270)),compact?.55:.54,1.42)
  // In the cockpit keep the crown below the roadside signs, above
  // the map. Leave room for the pit entry prompt on a narrow phone.
  let cx=compact?max(130*scale,w*.19):max(115*scale+8,w*.5-min(w*.29,h*.421))
  let cy=compact?max(h*.427,.3*h+41+84*scale):h*(view===1?.579:view===2?.595:.60)
  if(!compact&&cx-116*scale<w*.038+r*2.15)cy=min(cy,base-1.09*r-51*scale)
  if(short&&!compact){cy=max(cy,h*.46);cx=max(cx,w*.038+2.17*r+125*scale)}
  cx=freeSide(cx,cy,w,h,scale,quiet)
  const age=run?clock-run.pulse:5
  const pulse=quiet?0:age<.28?sin(pi*age/.28)*.14:0
  g.save()
  if(run&&view!==1&&!quiet&&sliding){
   const tail=project(0,2.25,0)[1]
   for(const side of [-1,1]){
    const wheel=hero.rig?.wheels[side<0?'wheel_rl':'wheel_rr']
    const [tx,ty]=project(wheel?.position.x??side*.86,wheel?.position.z??1.52,.11)
    const size=min(w*.82,h)*(view===2?.72:1)
    g.save();g.translate(tx,ty);g.scale(side*size/720,size/720)
    g.globalAlpha=clamp(1.35-t*3.4,low?.58:.19,1)
    g.fillStyle=ink
    g.beginPath();g.moveTo(-2,3);g.quadraticCurveTo(41,-29,113,-32)
    g.lineTo(72,-21);g.lineTo(94,-22);g.quadraticCurveTo(57,-20,5,7);g.fill()
    if(tier>=2&&!low){
     for(let j=0;j<5+tier;j++){
      const a=(clock*1.83+j*.271)%1
      g.globalAlpha=(1-a)*.96;g.fillStyle=j%2?c:paper
      g.fillRect(22+a*(76+j*9),-a*(41+j*7)+a*a*49,4+(j%4)*4,2)
     }
    }
    if((tier>=3||choice===4)&&!low){
     g.translate(0,max(0,tail-ty)*720/size+7)
     g.globalAlpha=tier>=3?.88:.67;g.lineWidth=tier>=3?2.8:1.75;g.strokeStyle=tier>=3?c:ink
     g.beginPath();g.moveTo(0,0)
     for(let j=1;j<=(tier>=3?8:5);j++)g.lineTo(18*j,2.1*j+sin(j*3.6+Math.floor(clock*17))*8)
     g.stroke()
    }
    g.restore()
   }
  }
  g.translate(cx,cy);g.scale(scale,scale)
  g.globalAlpha=(quiet?1:k)*(exit?min(1,(1.6-t)*4):1)
  g.rotate(quiet?0:-.066);g.transform(1,0,-.116,1,0,0)
  const title=(label,px,py,size,color,maxWidth,face='Pits')=>{
   g.font='700 '+size+'px '+face+', Impact, Arial, sans-serif'
   g.textAlign='center';g.fillStyle=color;g.fillText(label,px,py,maxWidth)
  }
  if(run||exit){
   const text=run?'ДРИФТ':exit.clean?'ЧИСТЫЙ ДРИФТ':'СЕРИЯ ПРЕРВАНА'
   const tally='+'+(run||exit).score.toLocaleString('ru')
   if(exit&&!exit.clean&&!quiet){
    for(let i=0;i<12;i++){
     g.fillStyle=i%3?ink:paper
     const f=min(1,t*1.8)
     g.fillRect((i%2?-1:1)*(88+f*(16+5*i)),(i-6)*f*14,(1-f)*15,(1-f)*7)
    }
   }
   if(!low){
    g.save();g.translate(-4,3);g.fillStyle=ink;g.fill(slash);g.restore()
    g.fillStyle=black;g.fill(slash);g.fillStyle=c;g.fill(streak)
    title(text,run?-45:0,11,run?30:26,paper,run?85:166)
    if(run){
     g.save();g.translate(47,1);g.scale(1+pulse,1+pulse)
     title('×'+m,0,15,49,c,78);g.restore()
    }
   }else{
    g.fillStyle=black;g.fillRect(-94,-24,188,47)
    g.fillStyle=c;g.fillRect(-94,-24,run?97:7,47)
    title(text,run?-46:3,11,28,run?black:paper,run?81:165)
    if(run)title('×'+m,45,13,39+30*pulse,c,78)
   }
   g.fillStyle=black;g.fillRect(-81,29,116,32)
   title(tally,-23,54,27,paper,109)
   if(run){
    g.fillStyle=black;g.fillRect(37,29,54,12)
    g.fillStyle=c;g.fillRect(40,32,48*(combo%1),6)
   }
  }
  // The gold level has its own moving crown. A common direction change
  // must never hide the first reveal of a rare grade.
  const rankWord=run&&(tier===4?'伝説  /  ЛЕГЕНДА':tier===3?'稲妻  /  МОЛНИЯ':'')
  if(tier===4&&run&&!low){
   g.save();g.translate(-75,-68)
   if(compact||short)g.scale(1,.37)
   g.fillStyle=c
   for(let j=0;j<7;j++){
    const a=quiet?1:.76+.24*sin(clock*6-j*1.12)
    const length=(1-Math.abs(3-j)*.16)*a
    g.beginPath();g.moveTo(j*20,0);g.lineTo(j*20-1,-31*length);g.lineTo(j*20+15,0);g.fill()
    g.fillStyle=paper;g.fillRect(j*20-3,-31*length-7,5,5);g.fillStyle=c
   }
   g.restore()
  }
  const legend=exit&&!exit.clean?'':exit?.pb?'ЛУЧШИЙ ЗАНОС':rankWord&&(!award||award.weight<=126||age<.55)?rankWord:award?.label||rankWord
  if(legend){
   const pos=run||exit?-51:0
   g.fillStyle=exit?.pb?'#ffcd42':tier>=3?c:'#84ffdc'
   g.fillRect(-94,pos-14,171,31)
   title(legend,-9,pos+10,22,black,158)
  }
  g.restore()
 }
 return {stats,reset,step,offset,flare,paint,ink}
}
