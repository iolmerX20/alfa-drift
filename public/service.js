// Pits are drawn on the existing lane. A module is an eight-metre chord
// through the centre line, so the two ends of the next cell always meet.
function bayFrame(a,x=12.4,h=0,half=4){
 const lo=a-half,hi=a+half
 const rise=(hill(hi)-hill(lo))/(2*half),bend=(X(hi)-X(lo))/(2*half)
 return new T.Matrix4().set(1,0,-bend,x+(X(lo)+X(hi))*.5,
  0,1,-rise,h+(hill(lo)+hill(hi))*.5,0,0,1,-a,0,0,0,1)
}

function serviceLots(kit){
 const {part,at,box,run,pane,panel,lamp,glow}=kit
 const dark=0x202c3b,edge=0xa7babd,cool=[.48,.86,1],warm=[1,.77,.49]
 const side=(m,x,y,z,yaw=-Math.PI*.5)=>at(m,x,y,z).multiply(new T.Matrix4().makeRotationY(yaw))
 const glass=(m,x,y,w,h)=>pane(side(m,x,y,0),0,0,0,w,h)
 // Continuous Shinjuku upper floor. The glazed gallery stands in front
 // of the R8 shop line, with a metal reveal back to its original facade.
 for(let i=0;i<4;i++){
  const a=404+i*8,m=bayFrame(a)
  part('StudioBay',m)
  glass(m,3.719,3.027,7.88,5.0)
  box(m,0x35485d,3,7.69,8.41,0,6.42,3.56,8.001)
  box(m,dark,2,4.379,6.851,0,.473,.346,8.003)
  box(m,edge,2,4.325,10.271,0,.327,.278,8)
  box(m,0x69fceb,2,4.073,6.736,0,.154,.159,7.946,1.97)
  for(const z of [-3.88,-1.95,0,1.95,3.88])box(m,edge,2,4.451,8.636,z,.28,3.155,.109)
  if(i===0||i===3){
   const z=i===0?3.929:-3.929
   box(m,dark,2,7.169,3.004,z,6.49,5.624,.162)
   // Folded rainscreen with a recess for the service name. An open
   // louvre above the entrance feeds the upper plant room.
   for(let j=0;j<11;j++)box(m,j===0?0xdb3527:0x41505a,2,4.327+.56*j,3.02,z*1.025,.445,5.27,.107)
   for(const h of [1.27,3.997])box(m,edge,2,7.19,h,z*1.046,5.79,.089,.128)
   for(let n=0;n<6;n++)box(m,dark,2,7.166,4.331+.186*n,z*1.047,5.58,.091,.19)
   if(i===0){
    box(m,dark,2,7.195,2.729,z*1.05,5.722,2.36,.164)
    panel(m,7.187,2.742,z*1.05+.091,5.495,2.16,'garage')
    box(m,0xfc4938,2,7.195,3.964,z*1.06,5.764,.065,.178,1.48)
   }
  }
  if(i%2===0){
   part('Alignment',side(m,6.411,.518,.29,-.45))
  }else{
   part(i===1?'Alloys':'Bench',side(m,7.45,.514,-.125))
   part(i===1?'Bench':'Alloys',side(m,4.781,.514,-.186,-1.26).scale(new T.Vector3(.752,.827,.761)))
  }
  if(i%2===0)part('Scanner',side(m,4.75,.491,2.421,-.439))
  // Dock the reader on a shelf above the continuous crash rail.
  if(i===1||i===3){
   box(m,dark,2,3.54,.85,2.275,.292,.59,1.259)
   box(m,edge,2,3.531,1.173,2.275,.435,.112,1.323)
   part('Scanner',at(m,3.526,1.236,2.275).multiply(new T.Matrix4().makeRotationY(-1.362)).scale(new T.Vector3(.61,.718,.297)))
  }
  const room=side(m,3.409,0,0)
  lamp(room,'window',0,2.366,.064,7.53,2.84,[.48,.97,.94],52,14)
  for(const k of [-2,2]){
   lamp(m,'lamp',0,5.38,k,4.895,1.76,cool,54,14,true)
   glow(m,0,5.354,k,0xaefbff,4.86,.42,.18)
  }
  // Wayfinding stays in world space above the glass.
  const slug=side(m,3.63,4.747,1.922)
  box(slug,dark,2,0,0,0,2.38,.622,.14)
  panel(slug,0,0,.086,2.29,.544,'unit',i+1)
 }
 const face=bayFrame(400,12.4,0,.43)
 part('StudioLetters',at(face,0,0,.152))
 panel(face,2.638,6.216,.599,1.29,.861,'duration')
 glow(face,-2.678,6.28,.657,0xff412a,1.99,1.84,.32)
 lamp(face,'board',0,6.06,.624,5.934,1.132,[.32,1,.826],58,19)
 // Front bearings tie the individual sign casing to the first module.
 for(const x of [3.696]){
  box(face,dark,2,x,2.96,-.278,.242,5.758,.311)
  box(face,edge,2,x,.688,-.278,.329,1.364,.44)
  box(face,0xa6fff4,2,x,2.745,-.094,.133,2.427,.078,1.9)
 }
 serviceSignals(kit,416)
}

function summitLots(kit){
 const {part,at,box,panel,lamp,glow}=kit
 const warm=[1,.572,.233],white=[1,.866,.651]
 const side=(m,x,y,z)=>at(m,x,y,z).multiply(new T.Matrix4().makeRotationY(-Math.PI*.5))
 for(let i=0;i<4;i++){
  const a=1988+8*i,m=bayFrame(a)
  part('PeakTruss',m)
  part('Buttress',m)
  part(i===1?'PowerUnit':'RelayCabinet',side(m,4.549,.921,i===1?.134:-.412))
  const rail=side(m,3.773,0,2.744)
  box(rail,0x263336,2,0,2.439,0,1.141,1.936,.228)
  box(rail,0xe68c2b,12,0,2.391,.109,.975,1.625,.084)
  panel(rail,0,2.482,.182,.905,1.264,'post',i+1)
  lamp(rail,'board',0,2.756,.268,.917,1.27,warm,23,9)
  for(const z of [-2,2])for(const x of [-1.644,1.644]){
   lamp(m,'lamp',x,5.09,z,.48,2.218,x>0?warm:white,30,13,true)
   glow(m,x,5.045,z,0xffc478,1.56,1.26,.152)
  }
  for(const x of [-3.039,3.766]){
   glow(m,x,x>0?2.444:5.11,-3.212,0xffb141,1.282,.802,.263)
   lamp(m,'board',x,x>0?2.439:5.11,-3.184,.331,.24,warm,11,7)
  }
 }
 const face=bayFrame(1984,12.4,0,.37)
 part('PeakSign',at(face,0,0,.278))
 panel(face,2.376,6.35,.611,1.135,.818,'peak')
 for(const x of [-3.12,3.148])glow(face,x,7.339,.434,0xffa126,2.28,1.79,.325)
 lamp(face,'board',0,6.242,.723,5.934,1.036,warm,58,18)
 serviceSignals(kit,2000)
}

function bayPlacard(type,index){
 if(type==='garage'){
  const t=tex(768,304,(g,w,h)=>{
   g.fillStyle='#142330';g.fillRect(0,0,w,h)
   g.fillStyle='#eb3024';g.fillRect(19,22,199,260)
   bankMark14(g,64,69,166,'#fff')
   g.fillStyle='#8cf2e1';g.font='800 48px Arial'
   g.fillText('01   /   新宿   SHINJUKU',254,107,490)
   g.fillStyle='#f4f5ed';g.font='900 74px Arial'
   g.fillText('Альфа-Бизнес',251,212,487)
  })
  t.anisotropy=8
  return t
 }
 if(type==='peak'||type==='post'){
  const peak=type==='peak'
  const t=tex(peak?384:320,peak?272:448,(g,w,h)=>{
   g.fillStyle='#192327';g.fillRect(0,0,w,h)
   g.fillStyle='#ffe9b9'
   if(peak){
    g.fillStyle='#ffb759';g.textAlign='center'
    g.font='900 195px Arial';g.fillText('2 с',w/2,207,338)
   }else{
    g.font='800 61px Arial';g.fillText('奥多摩',31,84,252)
    g.fillStyle='#ffae4c';g.fillRect(22,126,275,9)
    g.font='900 201px Arial';g.fillText('0'+index,34,344,259)
    g.fillStyle='#fff0c1';g.font='800 45px Arial';g.fillText('OKUTAMA',41,413,239)
   }
  })
  t.anisotropy=8
  return t
 }
 const duration=type==='duration'
 const texture=tex(duration?384:768,duration?256:180,(g,w,h)=>{
  g.fillStyle='#071923';g.fillRect(0,0,w,h)
  if(duration){
   g.font='900 194px Arial';g.fillStyle='#73ffe1';g.textAlign='center'
   g.fillText('2 с',192,196,334)
  }else{
   g.fillStyle='#ff3928';g.fillRect(0,0,173,h)
   g.font='900 105px Arial';g.fillStyle='white';g.fillText('0'+index,26,125)
   g.font='italic 900 77px Arial';g.fillText(['ALIGNMENT','TYRES','LIFT','SERVICE'][index-1],212,119,529)
  }
 })
 texture.anisotropy=8
 return texture
}

// A free-standing last head remains visible from the far end of the service
// window. Its mast stands behind the outside rail and clears the high camera.
function serviceSignals(kit,centre){
 const {part,at,box,lamp}=kit
 const hilltop=centre===2000
 const height=hilltop?4.986:4.977
 for(const a of [-3,5,13,22]){
  const exit=a===22,h=exit?5.133:height
  const m=bayFrame(centre+a,12.4,h,.427)
  part('Signals',m)
  if(exit){
   const c=hilltop?0xb75c28:0x5e7889
   box(m,c,2,3.666,-2.283,0,.279,6.017,.287)
   box(m,c,2,1.173,.657,0,4.994,.237,.229)
   box(m,0x293345,2,3.666,-4.464,0,.376,1.378,.396)
   box(m,0xa0b2ab,2,3.419,.418,0,.771,.326,.237)
  }else if(hilltop){
   box(m,0x465059,2,0,.668,0,3.326,.154,.157)
   for(const x of [-.78,.78])box(m,0x465059,2,x,1.361,0,.078,1.433,.09)
  }
  lamp(m,'strip',0,-.418,0,1.85,.19,hilltop?[1,.572,.233]:[.16,1,.813],8,7,true)
 }
}

// Impact wrench. Generate the dry impulse train once from a private seed,
// so enabling the effects bus can never change a draw from the race RNG.
function toolSample(ctx){
 const n=Math.ceil(ctx.sampleRate*.221)
 const buffer=ctx.createBuffer(1,n,ctx.sampleRate),data=buffer.getChannelData(0)
 let seed=80703,lp=0,body=0
 for(let i=0;i<n;i++){
  const t=i/ctx.sampleRate,r=(seed=seed*48271%2147483647)/1073741824-1
  lp+=.38*(r-lp);body+=.042*(lp-body)
  const beat=(t*27.3+6.6*t*t)%1
  const hit=Math.exp(-9.71*beat)
  const valve=(1-Math.exp(-700*t))*Math.min(1,Math.max(0,(.22-t)*22))
  const rotor=Math.sin(6.283185*(368*t-371*t*t))
  data[i]=.75*valve*((.314+1.23*hit)*(lp-body)+.24*hit*rotor+.091*body)
 }
 return buffer
}
function serviceShow(){
 const job={value:new T.Vector4(0,-1,0,0)},axis={value:new T.Vector4(0,0,0,1)}
 const sky={value:0}
 let current,last=-1,buffer
 function pulse(rear,second){
  if(!ac||!sfx||!fxGain||ac.state!=='running')return
  buffer??=toolSample(ac)
  const src=ac.createBufferSource(),stereo=ac.createStereoPanner()
  src.buffer=buffer;src.playbackRate.value=(rear?1.128:.941)*(second?1.052:1)
  const side=Damage49.crew?.stations?.[+rear]?.side??(rear?1:-1)
  stereo.pan.value=side*(rear?.49:.61)
  const gain=bus(fxGain,second?.278:.293)
  const room=effectsRoom453()
  if(room)gain.connect(room.transients)
  src.onended=()=>{src.disconnect();stereo.disconnect();gain.disconnect()}
  src.connect(stereo);stereo.connect(gain);src.start()
 }
 function update(visible){
  const scene=mode==='play'&&visible
  sky.value=scene?weatherAt(clock).rain:0
  const event=scene?rules.pitJob:null
  const v=job.value
  if(!event||d<event.at+59||d>event.at+163){
   v.set(0,-1,0,0);current=null;last=-1;return
  }
  const elapsed=Math.max(0,clock-event.start)
  if(current!==event){current=event;last=-1}
  // The rules own release, rewards and the completion chime. Effects
  // follow their clock, even after a pause or a long frame.
  const ease=(a,b)=>{const u=clamp((elapsed-a)/(b-a),0,1);return u*u*(3-2*u)}
  const go=event.done?1-ease(4.4,5.1):0
  const work=ease(0,.3)*(1-ease(2.03,2.7))
  const sweep=elapsed>=.3&&elapsed<1.5?(elapsed-.3)/1.2:-1
  v.set(work,sweep,ease(1.5,1.9)*(1-ease(3.83,4.24)),go)
  axis.value.set(hero.position.x,hero.position.z,Math.sin(hero.rotation.y),Math.cos(hero.rotation.y))
  if(!event.done){
   // Seat timings from fit() in cast495.js. Rear tool reaches the
   // wheel last in the first pass, first in the second.
   for(const t of [.34,.50,.995,1.087]){
    if(last<t&&elapsed>=t&&elapsed<t+.105)pulse(t===.50||t===.995,t>.9)
   }
  }
  last=elapsed
 }
 return {job,axis,sky,update,get active(){return job.value.x>0||job.value.w>0}}
}

// Feed rain from the open sky, not the sheltered windscreen. The plane for
// each rivulet faces the eye in the main, planar and cube views. Drops
// accelerate to the road in about one second and never cross the bay.
function roofRunoff(centre,show,clock10,quality10){
 const summit=centre===2000
 const mat=new T.ShaderMaterial({
  uniforms:{outside:show.sky,time10:clock10,level10:quality10},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   varying vec2 uv10;
   varying float opacity10;
   uniform float outside,time10,level10;
   void main(){
    vec4 from=instanceMatrix[3];
    vec4 eye=modelViewMatrix*from;
    vec3 drop=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    float h=drop.x,seed=drop.y;
    float w=drop.z;
    float age=fract(time10*sqrt(4.905/h)+seed);
    // The lip sheds narrow rivulets. A leak at a joint is heavier.
    float fall=age*age;
    float len=mix(.061,.296,age)*(.66+13.*w);
    eye+=modelViewMatrix*vec4(-.153*fall,-min(h,h*fall+len*uv.y),.04*fall,0.);
    float d=length(eye.xyz),span=max(w,d*.00156);
    eye.x+=position.x*span;
    float visible=step(fract(seed*13.187),outside*(.618+.191*level10));
    opacity10=visible*min(1.,w/span)*outside*(1.-smoothstep(25.,57.,d));
    uv10=uv;
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   varying vec2 uv10;
   varying float opacity10;
   void main(){
    float rim=1.-smoothstep(.067,.499,abs(uv10.x-.5));
    float drop=smoothstep(.03,.89,uv10.y)*(1.-smoothstep(.84,1.,uv10.y));
    vec3 shine=mix(vec3(.168,.366,.426),vec3(.864,.933,1.),rim);
    gl_FragColor=vec4(shine,opacity10*(.148+.582*drop)*rim);
    #include <colorspace_fragment>
   }`
 })
 mat.forceSinglePass=true
 const emit=[]
 const spawn=(s,x,y,base,weight,i)=>{
  const m=new T.Matrix4().makeScale(y-base,(i*.618034+.161)%1,weight)
  m.setPosition(X(s)+x,hill(s)+y,-s)
  emit.push(m)
 }
 const side=summit?9.033:8.924,h=summit?5.845:5.925
 for(let i=0;i<180;i++){
  const joint=i<68
  const s=centre-16+(joint?(i%4)*8+.58+.072*Math.sin(i*19):.303+31.51*((i*.581342)%1))
  spawn(s,side+.056*Math.sin(i*87.13),h,.026,joint?.052:.024,i)
 }
 for(let i=0;i<72;i++){
  const k=i%2===0?1:-1
  const a=centre+k*(16.06+.081*Math.sin(i*3.1))
  // Scuppers at both corners. No curtain across the driver's sightline.
  const x=12.4+(i%4<2?-1:1)*(2.68+.518*Math.abs(Math.sin(i*6.654)))
  spawn(a,x,5.453,x<10?.76:.079,.037,180+i)
 }
 const water=new T.InstancedMesh(plane,mat,emit.length)
 water.name='R10/Gutter';water.visible=false
 emit.forEach((v,i)=>water.setMatrixAt(i,v))
 water.computeBoundingSphere()
 water.boundingSphere.radius+=5
 return water
}
