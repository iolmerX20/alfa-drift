// R4 reference surface and R8 route sampling. Shared by road, wheels, spray
// and reflection passes. All lateral dimensions are metres from X(s).
async function readShinjukuRoad(){
 let raw=await modelBytes('./art/metro/shinjuku-road.bin.gz?v=42.9')
 if(new Uint8Array(raw)[0]===31)
  raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const header=new DataView(raw)
 if(raw.byteLength!==4980960||header.getUint32(0)!==0x52345332||header.getUint16(4,true)!==320||
    header.getUint16(6,true)!==3072||header.getUint16(8,true)!==512||header.getUint16(10,true)!==512||
    header.getUint32(12,true)!==13)throw Error('Shinjuku surface version or size')
 const lids=new Float32Array(raw,16,52)
 for(let j=0;j<13;j++){
  const [x,m,w,tile]=lids.subarray(j*4,j*4+4)
  if(!(Math.abs(x)<8&&m>80+j*16&&m<96+j*16&&w>.5&&w<1&&[0,2,3].includes(tile)))throw Error('Shinjuku cover')
 }
 let cursor=16+lids.byteLength
 function texture(w,h,terrain=false){
  const pixels=new Uint8Array(4*w*h)
  for(let j=0;j<4;j++){
   const plane=new Uint8Array(raw,cursor,w*h)
   cursor+=plane.length
   const levels=terrain?[63,31,31,15][j]:255
   if(terrain)for(let i=w;i<plane.length;i++)plane[i]+=plane[i-w]
   for(let i=0;i<plane.length;i++){
    if(plane[i]>levels)throw Error('Shinjuku surface range')
    pixels[i*4+j]=Math.round(plane[i]*255/levels)
   }
  }
  const map=new T.DataTexture(pixels,w,h)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
 }
 return {map:texture(320,3072,true),iron:texture(512,512),lids}
}

// Ballistic spray in world space. One instanced draw, no per-drop Mesh.
function shinjukuSpray(){
 const limit=2496
 let batch=null,starts,motion,tints,head=0,count=0,now=0,lastD=0,validUntil=0,elapsed=0
 const tick={value:0},cameraSpeed={value:new T.Vector3()}
 const point=new T.Vector3()
 const varyingBuffer=s=>{s.setUsage(T.DynamicDrawUsage);return s}
 function init(){
  const g=new T.InstancedBufferGeometry()
  const corners=[-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]
  g.setAttribute('position',new T.Float32BufferAttribute(corners,3))
  const values=()=>varyingBuffer(new T.InstancedBufferAttribute(new Float32Array(limit*4),4))
  starts=values();motion=values();tints=values()
  g.setAttribute('origin4',starts);g.setAttribute('velocity4',motion);g.setAttribute('tint4',tints)
  g.instanceCount=0
  const m=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{clock4:tick,following4:cameraSpeed},
   vertexShader:`
    uniform float clock4;
    uniform vec3 following4;
    attribute vec4 origin4,velocity4,tint4;
    varying vec4 colour;
    varying vec2 uv4;
    void main(){
     float age=clock4-origin4.w;
     float f=age/velocity4.w;
     if(f>=1.||f<0.){gl_Position=vec4(0.,0.,2.,1.);return;}
     float drag=1./(1.+1.47*age);
     vec3 p=origin4.xyz+velocity4.xyz*(age*drag);
     p.y-=4.905*age*age;
     vec3 dir=velocity4.xyz*(drag*drag)-following4-vec3(0.,9.81*age,0.);
     vec4 v=viewMatrix*vec4(p,1.);
     // One droplet extends along its projected velocity. A small minimum
     // width keeps the same arcs legible at 720p without making white dots.
     vec3 travel=mat3(viewMatrix)*dir;
     vec2 streak=travel.xy-travel.z*v.xy/min(-.1,v.z);
     float n=max(.001,length(streak));
     vec2 unit=streak/n;
     float size=tint4.w*(1.-.54*f);
     float radius=max(size,-v.z*.00063);
     float stretch=radius+min(.044,n*.00053);
     v.xy+=unit*position.y*stretch+vec2(-unit.y,unit.x)*position.x*radius;
     gl_Position=projectionMatrix*v;
     float a=(1.-smoothstep(.32,1.,f))*smoothstep(.003,.051,p.y)*min(1.,size/radius);
     colour=vec4(tint4.rgb,a);
     uv4=position.xy;
    }`,
   fragmentShader:`
    varying vec4 colour;
    varying vec2 uv4;
    void main(){
     float r=dot(uv4,uv4);
     float alpha=colour.a*(1.-smoothstep(.02,1.,r));
     gl_FragColor=vec4(colour.rgb*(1.12-.31*uv4.y),alpha*.67);
     #include <colorspace_fragment>
    }`
  })
  batch=new T.Mesh(g,m);batch.name='R4/Wheel spray';batch.frustumCulled=false
  batch.layers.set(1);batch.visible=false;S.add(batch)
 }
 let seed=3814,dirty=false
 function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 function clear(){
  head=count=0;seed=3814;dirty=false;validUntil=0;lastD=d
  if(batch){batch.visible=false;batch.geometry.instanceCount=0}
 }
 function begin(t,dt,visible){
  if(!visible||Math.abs(lastD-d)>32||t<now||t-now>.24)clear()
  lastD=d;tick.value=now=t;elapsed=dt
  cameraSpeed.value.set(Math.sin(hero.rotation.y)*-speed,0,Math.cos(hero.rotation.y)*-speed)
 }
 function emit(car,origin,side,front,speed4,water,coverage,q,player,stop){
  if(!q||elapsed<=0||coverage<.012||speed4<4||Math.abs(origin.z+d)>34)return
  const yaw=car.rotation.y,si=Math.sin(yaw),co=Math.cos(yaw)
  const k=Math.min(1,speed4/28),spread=.3+.78*water.pooling
  const w=car.rig?.wheels[front?(side<0?'wheel_fl':'wheel_fr'):(side<0?'wheel_rl':'wheel_rr')]
  const load=w?.userData.load12.value??1
  const volume=coverage*(water.film*.66+water.pooling)*k*(.59+.41*load)
  if(volume<.019)return
  const total=elapsed*volume*(front?.66:1)*(player?1:.59)*(q===2?1018:304)
  const n=Math.floor(total+random())
  if(!n)return
  if(!batch)init()
  const red=player?(front?.01:stop?1:.33):front?.02:.19
  for(let i=0;i<n;i++){
   const j=head
   head=(head+1)%limit;count=Math.min(limit,count+1)
   const delay=elapsed*(i+random())/n
   const mist=random(),a=random(),tall=random()
   const tail=(.14+random()*.19)+delay*speed4
   const lateral=side*(.018+random()*.096)
   const outward=side*(.44+(.46+3.46*a)*spread)*k*(.82+.18*load)
   const lift=(.36+1.55*spread+tall*(1.33+2.06*spread))*k
   const drag=-speed4*(.13+.66*random())
   const life=Math.min(.59,.099+.155*lift)
   const z=origin.z+co*tail-si*lateral
   starts.setXYZW(j,origin.x+co*lateral+si*tail,hill(-z)+.017+.024*mist,z,now-delay)
   motion.setXYZW(j,co*outward+si*drag,lift,co*drag-si*outward,life)
   const intensity=.21+.81*random(),glow=red*(.42+.58*mist)
   const tintX=.43+1.16*glow,tintY=.64-.47*glow,tintZ=.86-.67*glow
   tints.setXYZW(j,intensity*tintX,intensity*tintY,intensity*tintZ,.00114+.0064*mist*mist)
   validUntil=Math.max(validUntil,now-delay+life)
  }
  dirty=true
 }
 function finish(){
  if(!batch)return
  batch.visible=validUntil>now&&count>0
  batch.geometry.instanceCount=count
  if(dirty){starts.needsUpdate=motion.needsUpdate=tints.needsUpdate=true;dirty=false}
 }
 // The countdown can link this shader while the batch is still empty.
 // Do not advance the particle generator or upload live droplets.
 function prepare(){
  if(!batch)init()
  return batch
 }
 return {point,begin,emit,finish,clear,prepare,get active(){return batch?.visible?count:0}}
}

// Profile in units of blade radius. Black writes rubber, green encodes
// the metal edges. White stays available for the water height field.
function shinjukuBlade(g,x,y,theta,radius,k,phase,rain,bead){
 g.save();g.translate(x,y);g.scale(radius,radius);g.globalAlpha=k
 // Pivot sits in front of the scuttle. Extend its fixed socket below the
 // dashboard silhouette so the foot remains attached as the arm reverses.
 g.fillStyle='#001600';g.fillRect(-.016,-.002,.032,.148)
 g.fillStyle='#000';g.beginPath();g.arc(0,0,.022,0,Math.PI*2);g.fill()
 g.fillStyle='#008500';g.beginPath();g.arc(0,0,.012,0,Math.PI*2);g.fill()
 g.rotate(theta)
 const curve=(width,colour,ax,ay,bx,by,cx,cy)=>{
  g.lineWidth=width;g.strokeStyle=colour
  g.beginPath();g.moveTo(ax,ay);g.quadraticCurveTo(bx,by,cx,cy);g.stroke()
 }
 // Water pushed to the advancing lip and the tip. Repeatable deposits
 // move outwards, independent of the race random sequence.
 if(rain>.01){
  g.globalAlpha=k*rain*(.36+.56*Math.abs(Math.sin(phase*Math.PI*2)))
  const edge=phase>.5?1:-1
  for(let i=0;i<38;i++){
   const u=(i*.618+phase*2)%1
   const size=.0019+.0036*Math.pow(Math.sin(i*37),6)+.0026*u
   g.drawImage(bead,.19+.805*u-size,edge*(.006+size)-size,size*2.7,size*1.94)
  }
 }
 g.globalAlpha=k;g.lineCap='round'
 curve(.009,'#000',.18,0,.59,.002,1,0)
 curve(.007,'#003400',.215,.005,.574,.043,.982,.004)
 for(const u of [.31,.44,.74,.87]){
  const h=.023-.095*(u-.59)**2
  curve(.005,'#000',u-.047,.005,u,h+.006,u+.047,.004)
 }
 curve(.004,'#007700',.35,.013,.59,.03,.858,.011)
 curve(.019,'#000',.008,0,.12,.038,.257,.038)
 curve(.012,'#001900',.247,.038,.436,.05,.585,.027)
 curve(.0025,'#009900',.112,.03,.349,.053,.574,.022)
 g.fillStyle='#000';g.fillRect(.54,.002,.096,.033)
 g.fillStyle='#005200';g.fillRect(.55,.008,.075,.017)
 g.fillStyle='#00bc00';g.fillRect(.55,.007,.052,.003)
 g.restore()
}

function buildShinjukuRoad(){
 const query=new URLSearchParams(location.search)
 if(!R.isWebGLRenderer||!streetLight||query.get('r4')==='0'||R.capabilities.maxTextures<12||
   R.capabilities.maxTextureSize<3072)return null
 const off=new Set((query.get('r4no')||'').split(','))
 const spray=off.has('spray')?null:shinjukuSpray()
 const uniforms={}
 const field=(k,value)=>{uniforms[k]={value};return value}
 const lids=field('r4Lids',Array.from({length:13},()=>new T.Vector4()))
 field('r4Road',null);field('r4Iron',null)
 field('r4On',0);field('r4Lap',0);field('r4Rain',0);field('r4Aux',0);field('r4Q',0)
 field('r4Step',new T.Vector2(1/768,1/432))
 field('r4Eye',new T.Vector3())
 const flow=field('r4Flow',new T.Vector4())
 const lerp=(a,b,k)=>a+(b-a)*k
 const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 const region=s=>Math.max(smooth(80,90,s)*(1-smooth(270,280,s)),
   streetLight.basis?streetLight.uniforms.r8Fade.value*districtAmount(s):0)
 let ready=false,failed=false,needsFade=false,stamp=-1,pixels=null,inside=0
 prepareScene(async()=>{
  try{
   const data=await readShinjukuRoad()
   uniforms.r4Road.value=data.map;uniforms.r4Iron.value=data.iron
   for(let i=0;i<13;i++)lids[i].fromArray(data.lids,i*4)
   pixels=data.map.image.data
   ready=true
  }catch(error){failed=true;console.warn('Using standard pavement',error)}
 })

 // Match the centre of each texel, not the corner. No readback or per-wheel
 // noise. The surface may retain water after rainfall stops.
 function sample(x,m){
  const f=clamp((x/22+.5)*320-.5,0,318.9999)
  const g=clamp((m-76)/208*3072-.5,0,3070.9999)
  const ix=Math.floor(f),iz=Math.floor(g),i=(iz*320+ix)*4
  const a=lerp(pixels[i],pixels[i+4],f-ix)
  const b=lerp(pixels[i+1280],pixels[i+1284],f-ix)
  return lerp(a,b,g-iz)/255
 }
 // Keep the accepted 80–280 m untouched. Overlap the two ends of the
 // material by 4 m at each subsequent 192 m join, including the lap line.
 function retention(px,s){
  if(!pixels)return 0
  const coord=localDist(s),m=coord>(route10?.ready?3120:3184)?coord-LAP:coord
  const x=px-X(s)
  if(!streetLight.basis||m>=80&&m<=280)return sample(x,m)
  // Bring the 192 m material cycle back into phase over the last bend.
  // Dash positions, tyre contacts and the actual road remain in metres.
  const tile=route10?.ready?m+64*smooth(2752,3112,m):m
  const strip=m<80?m+192:88+(tile-88)%192
  const u=x-pitOffset(s)*smooth(4.5,9.5+pitOffset(s),x)
  let depth=sample(u,strip)
  if(m<80&&m>76)depth=lerp(depth,sample(u,m),smooth(76,80,m))
  if(m>280&&strip<92)depth=lerp(sample(u,strip+192),depth,smooth(88,92,strip))
  return depth
 }
 function localWater(px,s,wet,cover){
  const dist=Math.abs((px-cover.x)*cover.z+(cover.y-s)*cover.w)
  const pit=Math.min(Math.abs(localDist(s)-416),Math.abs(localDist(s)-2000))
  const mouth=route9?.ready?tubeExposure(localDist(s)):1
  const roof=(1-smooth(14,16,pit))*smooth(8.9,9.7,px-X(s))
  const exposure=mouth*smooth(4.32,6.82,dist)*(1-roof)
  const depth=retention(px,s)
  const residue=lerp(.018,lerp(.049,.027,roof),mouth)
  const amount=wet*lerp(residue,1,exposure)
  const pooling=smooth(.41,.78,depth*.96+amount*.48-.364)*smooth(.12,.77,amount)
  const film=smooth(0,.39,amount)*(.16+.48*amount)
  return {depth,amount,pooling,film,exposure}
 }
 function weight(s){return uniforms.r4On.value*region(s-uniforms.r4Lap.value)}
 function update(t,dt,rain,wet,q){
  const wide=streetLight.extension()>0
  const base=wide?fieldOrigin(d):laps===2&&d>LAP/2?LAP:0,relative=d-base
  const valid=ready&&shinjuku?.ready&&streetLight.ready
  if(!valid||mode!=='play'){needsFade=mode==='play';stamp=-1}
  else if(needsFade){stamp=t;needsFade=false}
  if(t<stamp)stamp=-1
  const visible=valid&&mode==='play'&&(wide?districtPresence(relative):relative>=-120&&relative<=344)
  uniforms.r4Lap.value=base
  uniforms.r4On.value=visible?(wide?1:smooth(-70,16,relative)*(1-smooth(300,344,relative)))*(stamp<0?1:smooth(0,.42,t-stamp)):0
  uniforms.r4Rain.value=rain;uniforms.r4Q.value=q
  inside=weight(d)
  spray?.begin(t,dt,visible&&q>0&&wet>.01)
  if(visible){uniforms.r4Eye.value.copy(hero.position);uniforms.r4Eye.value.y+=1.02}
  // The flow coordinate is accumulated once per tick, never once per pass.
  flow.x+=dt*(.03+.032*Math.min(55,Math.abs(speed)))
  flow.y=t;flow.z=wet;flow.w=clamp(Math.abs(speed)/47,0,1)
  if(!visible){flow.x=0;flow.w=0}
 }
 function reset(){
  spray?.clear()
  inside=uniforms.r4On.value=0;needsFade=false;stamp=-1
  uniforms.r4Aux.value=0;flow.set(0,0,0,0)
 }
 const mirrorWeight=()=>off.has('reflection')?0:Math.max(inside,uniforms.r4On.value*
  smooth(34,79,d-uniforms.r4Lap.value)*(1-smooth(280,323,d-uniforms.r4Lap.value)))
 const roadNormal=new T.Vector3(),forward=new T.Vector3(),up=new T.Vector3(0,1,0)
 function projection(mirror){
  const k=mirrorWeight()
  if(k>0){
   // Reflect the view about the road tangent under the eye. A horizontal
   // mirror moves the distant lights the wrong way through a crest.
   const s=-C.position.z
   roadNormal.set(0,1,Math.tan(grade(s))*k).normalize()
   mirror.position.copy(C.position).addScaledVector(roadNormal,-2*(C.position.y-hill(s))*roadNormal.y)
   C.getWorldDirection(forward).reflect(roadNormal)
   mirror.up.copy(up).applyQuaternion(C.quaternion).reflect(roadNormal).negate().lerp(up,1-k).normalize()
   mirror.lookAt(forward.add(mirror.position))
   const a=1/(1+k*.235)
   const m=mirror.projectionMatrix.elements
   m[0]*=a;m[5]*=a;m[8]*=a;m[9]*=a
  }
  mirror.up.set(0,1,0)
 }
 function auxiliary(which){uniforms.r4Aux.value=which}
 const shared=`
 ${streetLight.basis}
 #define SHINJUKU_SURFACE 1
 ${off.has('reflection')?'#define SHINJUKU_NO_REFLECTION 1':''}
 uniform float r4On,r4Lap;
 float r4Region(vec3 p){
  float m=-p.z-r4Lap;
  float k=smoothstep(80.,90.,m)*(1.-smoothstep(270.,280.,m));
  #ifdef R8_BASIS
   k=max(k,r8Weight(m));
  #endif
  return r4On*k;
 }`

 // Gravity carries rivulets down the body. Travel adds a tangential
 // component towards the rear of the roof and the side windows. Fixed beads
 // stay in surface coordinates until a moving stream crosses them.
 const coat=off.has('streak')?'':shared+`
 uniform vec4 r4Flow;
 uniform float r4Q;
 vec2 r4Jitter(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
  v+=dot(v,v.zxy+19.19);
  return fract((v.xx+v.yz)*v.zy);
 }
 vec3 r4Drip(vec2 p,float advance,float rate){
  float col=p.x*rate;
  float u=floor(col);
  vec2 seed=r4Jitter(vec2(u,rate));
  float width=mix(.035,.124,seed.x);
  float aa=clamp(.53*fwidth(col),.003,.39);
  float y=p.y+.021*sin(u*19.);
  float phase=fract(y*(1.63+seed.y*3.13)+seed.x*29.+advance*(.24+.64*seed.y));
  // Offset each runnel in a narrow channel rather than stretching one noise
  // pattern across the whole side or moving every bead at the same speed.
  float curve=.092*sin(y*13.+u)+.061*sin(y*38.+u*2.)+.021*sin(y*114.+u);
  float d=fract(col)-(.245+.51*seed.x+curve);
  float r=length(vec2(d,(phase-step(.5,phase))*6.34));
  float head=1.-smoothstep(width*.92,width*1.52+aa,r);
  float tail=1.-smoothstep(width*.21,width*.63+aa,abs(d));
  tail*=smoothstep(0.,.016,phase)*(1.-smoothstep(.025,.143+.24*seed.y,phase));
  float visible=smoothstep(.22,.51,seed.y)*(1.-smoothstep(.28,1.26,fwidth(col)));
  return vec3(head,tail,clamp(d/max(width,.01),-1.,1.))*visible;
 }
 vec3 r4Drops(vec2 p,float scale4){
  vec2 lattice=(p+vec2(.157,.429))*scale4;
  vec2 cell=floor(lattice);
  vec2 jitter=r4Jitter(cell);
  vec2 local=fract(lattice)-.219-jitter*.579;
  local.y*=.82;
  float w=.05+.17*jitter.x*jitter.y;
  float aa=.41*length(fwidth(lattice));
  float mask=(1.-smoothstep(w*.47,w+aa,length(local)))*(1.-smoothstep(.31,.77,aa))*smoothstep(.04,.23,jitter.y);
  float rim=clamp((.9*local.y-.58*local.x)/w,-1.,1.);
  return vec3(mask,mask*max(.0,rim),mask*max(.0,-rim));
 }
 vec3 r4Film(vec3 color,vec3 p,vec3 world,vec3 light,float glass4){
  float k=r4Region(world)*smoothstep(.014,.56,r4Flow.z)*(1.-smoothstep(5.,15.,length(world-cameraPosition))*.48);
  if(k<=0.||r4Q<.5||length(cameraPosition-world)>16.)return color;
  float side4=smoothstep(.51,.76,abs(p.x))*(1.-smoothstep(1.59,2.1,abs(p.z)));
  float roof4=smoothstep(1.182,1.314,p.y)*(1.-side4)*(1.-glass4);
  // Stable UV charts chosen by panel position, not by a camera-space normal.
  vec2 glassUV=vec2(p.x-.113*p.y*sign(p.x),p.y-.34*abs(p.z));
  vec2 flank=vec2(p.z+p.y*(.134+.51*r4Flow.w),p.y);
  vec2 top=vec2(p.x+.039*p.z,-p.z);
  vec2 st4=side4>.5?flank:roof4>.5?top:glassUV;
  float phase=r4Flow.y*.43+r4Flow.x*(.25+.75*roof4+.38*side4);
  vec2 skin=side4>.5?p.zy:st4;
  vec3 drops=.58*r4Drops(skin,44.);
  vec3 drip=r4Drip(st4,phase,26.);
  if(r4Q>1.5){
   drops+=.21*r4Drops(mat2(.8,.6,-.6,.8)*skin,101.);
   drip+=.71*r4Drip(st4+.12,phase*1.43,53.);
  }
  float thin=drip.y*(.32+.41*drip.z);
  float glossy=max(.0,drops.y*.91+drip.x*(.43+.31*drip.z)+thin*.69);
  float dark=drops.z+.2*drops.x+.45*drip.x+.18*drip.y;
  vec3 glint=min(light,vec3(.81))*.16+min(color,vec3(.64))*.41+vec3(.027,.039,.056);
  glint*=1.+glass4*.17;
  return color*(1.-min(.46,dark*.48)*k)+glint*glossy*k;
 }`

 const surface=shared+`
 #define SHINJUKU_ROAD 1
 uniform vec4 r4Lids[13];
 uniform vec3 r4Eye;
 uniform vec2 r4Step;
 uniform float r4Rain,r4Aux,r4Q;
 uniform sampler2D r4Road,r4Iron;
 struct Asphalt4 {
  vec3 col;
  vec3 mirror;
  vec2 normal;
  float grain;
  float rough;
  float paint;
  float water;
  float stone;
  float damp;
  vec2 displacement;
 };
 // Cast iron relief sampled in the local road basis. Narrow slots use
 // gradually filtered normals rather than hard binary lines at a distance.
 vec4 r4Hardware(vec2 pos,float slope4,float dist){
  vec4 lid=r4Lids[clamp(int(floor((pos.y-80.)/16.)),0,12)];
  vec2 delta=pos-lid.xy;
  vec2 pad=vec2(lid.z);
  float tile=lid.w;
  if(abs(pos.x)>8.33){
   delta=vec2(abs(pos.x)-8.674,mod(pos.y-86.-step(0.,pos.x)*6.+8.,16.)-8.);
   pad=vec2(.464,.98);tile=1.;
  }else{
   delta=vec2(delta.x,delta.y*(1.+slope4*slope4)+delta.x*slope4)*inversesqrt(1.+slope4*slope4);
  }
  vec2 uv=delta/pad+.5;
  vec2 edge=min(uv,1.-uv);
  vec2 sx=dFdx(uv),sy=dFdy(uv);
  if(min(edge.x,edge.y)<0.||dist>38.)return vec4(.5,.5,0.,0.);
  vec2 offset=vec2(mod(tile,2.),floor(.5*tile));
  vec4 value=textureGrad(r4Iron,(uv+offset)*.5,sx*.5,sy*.5);
  value.a*=smoothstep(0.,.019,min(edge.x,edge.y))*(1.-smoothstep(22.,38.,dist));
  return value;
 }
 // Faint drop rings with a random centre, time and scale in each cell.
 // The footprint test suppresses sub-pixel shimmer down the road.
 vec3 r4Drop(vec2 uv,float t,float fade){
  vec2 id=floor(uv);
  float key=hash(id);
  vec2 q=fract(uv)-.5+.32*(vec2(key,hash(id+41.))-.5);
  float age=fract(t*(1.71+key*.43)+key*69.);
  float r=length(q);
  float wave=r-age*.31;
  float pulse=sin(wave*106.)*exp(-abs(wave)*35.)*(1.-age)*smoothstep(0.,.13,age);
  return vec3(q*(pulse/max(.014,r)),abs(pulse))*fade;
 }
 vec3 r4Reflection(vec3 p,vec2 rel,float bend,vec2 dent,float rough,float film,float pool,vec2 wave,float distance4,vec3 bedNormal){
  vec3 direction=normalize(p-cameraPosition);
  vec2 slope=dent*mix(1.09,.194,pool)+wave;
  float radius4=clamp(17./distance4,.17,1.);
  vec2 uv=refl.xy/max(.02,refl.w)*.5+.5;
  vec2 shift=vec2(dot(slope,vec2(1.,bend)),dot(slope,vec2(-bend,1.)));
  uv+=shift*vec2(.107,.183)*radius4;
  vec2 edge=min(uv,1.-uv);
  float planar=r4Aux==0.&&refl.w>.0?smoothstep(.002,.124,min(edge.x,edge.y)):0.;
  float haze=mix(.57,1.08,rough)*mix(1.,.231,pool);
  // A rough surface smears the reflection along the road, not across the whole lane.
  vec2 dy=vec2(.0021+.0041*haze,.0029+.024*haze)*clamp(14./distance4,.31,1.);
  dy=max(r4Step*.48,dy);
  vec3 image=vec3(0.);
  if(planar>0.){
   image=texture2D(mirrorMap,uv).rgb*.44;
   image+=.28*(texture2D(mirrorMap,uv+dy).rgb+texture2D(mirrorMap,uv-dy).rgb);
   if(r4Q>1.5){
    vec2 spread=vec2(-dy.x,dy.y)*1.69;
    image=.77*image+.115*(texture2D(mirrorMap,uv+spread).rgb+texture2D(mirrorMap,uv-spread).rgb);
   }
  }
  if(planar<1.){
   // Correct the cube for the distance from the road to the nearest
   // shopfront and the height of the canopy. A rear view cannot re-use the
   // forward planar image. The cube pass itself never samples its own target.
   vec3 up=bedNormal*sign(bedNormal.y);
   vec3 ray=reflect(direction,normalize(up+vec3(slope.x,0.,slope.y)));
   float sideways=ray.x+bend*ray.z;
   float wall=(10.47-sign(sideways)*rel.x)/max(.001,abs(sideways));
   float ceiling=abs(rel.y-156.)<6.4?8.27:18.;
   #ifdef R10_BASIS
    if(r10On>0.&&rel.x>9.6&&min(abs(rel.y-416.),abs(rel.y-2000.))<16.){
     ceiling=rel.y>1000.?5.11:5.46;
     wall=(sideways>0.?16.1-rel.x:rel.x-9.37)/max(.001,abs(sideways));
    }
   #endif
   float depth4=max(.5,min(38.,min(wall,ceiling/max(.001,ray.y))));
   vec3 local=normalize(p+depth4*ray-r4Eye);
   vec3 field=r4Aux>1.5?vec3(.048,.078,.11):textureCube(roadSky,local).rgb;
   image=mix(field*(.56+.4*pool),image,planar);
  }
  return image*(.068+.614*film+.51*pool);
 }
 Asphalt4 r4Surface(vec3 p,float dist,vec3 bedNormal){
  float m=-p.z-r4Lap;
  #ifdef R10_BASIS
   m=r10Local(m);
  #endif
  float bend=.314159265*sin((m-35.)*.01495996502);
  float x=p.x-21.*(1.-cos((m-35.)*.01495996502));
  float strip=m,flare=0.,overlap=0.,other=m;
  #ifdef R8_BASIS
   if(m<80.||m>280.){
    vec2 verge=r8Verge(m);
    x=p.x-r8Axis(m).x;
    flare=verge.y;bend=verge.x;
    float tile=m;
    #ifdef R10_BASIS
     tile+=64.*r10On*smoothstep(2752.,3112.,m);
    #endif
    strip=m<80.?m+192.:88.+mod(tile-88.,192.);
    other=m<80.?m:strip+192.;
    overlap=m<80.?smoothstep(76.,80.,m):1.-smoothstep(88.,92.,strip);
   }
  #endif
  float crossRoad=x-flare*smoothstep(4.5,9.5+flare,x);
  vec2 pos=vec2(x,m),uv=vec2(crossRoad/22.+.5,(strip-76.)/208.);
  vec2 scale4=fwidth(pos);
  float footprint=max(scale4.x,scale4.y);
  float near4=1.-smoothstep(.049,.272,footprint);
  // Derivatives come from unwrapped metres, including on the tile seam.
  vec2 basis=vec2(crossRoad/22.,m/208.);
  vec2 dx=dFdx(basis),dy=dFdy(basis);
  #ifdef R8_BASIS
   vec4 data4=textureGrad(r4Road,uv,dx,dy);
  #else
   vec4 data4=texture2D(r4Road,uv);
  #endif
  // One level for liquid volume, stable mipmapped channels for the material.
  float depth=textureLod(r4Road,uv,0.).x;
  if(overlap>0.){
   vec2 tail=vec2(uv.x,(other-76.)/208.);
   data4=mix(data4,textureGrad(r4Road,tail,dx,dy),overlap);
   depth=mix(depth,textureLod(r4Road,tail,0.).x,overlap);
  }
  vec2 grit=mat2(.94,.342,-.342,.94)*p.xz;
  vec2 fineUV=grit*.302,rockUV=p.xz*.147;
  float stoneA=texture2D(aggregate,fineUV).r;
  float stoneB=texture2D(aggregate,rockUV).r;
  vec2 tiltA=texture2D(bumps,fineUV).rg-.5;
  vec2 tiltB=texture2D(bumps,rockUV).rg-.5;
  float worn=texture2D(roughTex,grit*.172).r-.77;
  float dust=texture2D(aggregate,grit*vec2(.054,.171)).g-.354;
  float gritScale=smoothstep(.34,.72,data4.b);
  float stone=mix(stoneA,stoneB,.17+.62*gritScale);
  float grain=clamp((stone-.35)*1.72+dust*.49+.21*worn,-.41,.57);
  float repairs=smoothstep(.18,.93,data4.a);
  float gutter=smoothstep(8.35,8.46,abs(x)-step(0.,x)*flare);
  float lane=abs(x);
  float rough=clamp(data4.b+.64*worn+.24*grain-.235*repairs,.21,.93);
  vec2 dent=mix(tiltA,tiltB,.14+.72*gritScale)*(.61+.75*rough);
  vec4 lid=${off.has('details')?'vec4(.5,.5,0.,0.)':'r4Hardware(vec2(crossRoad,strip),bend,dist)'};
  float metal=lid.a;
  rough=mix(rough,.268+.39*(1.-lid.b),metal);
  dent=mix(dent,(lid.rg-.5)*vec2(.67,-.67),metal);
  // Preserve the lane positions and dash phase of the 16 m road mesh.
  // Abrasion exposes small islands of aggregate. Raised marking shoulders
  // produce a separate, narrower highlight from the underlying stones.
  float outside=lane-step(0.,x)*flare;
  float white=abs(outside-9.095);
  float yellow=abs(outside-8.25);
  float dash=abs(lane-4.025);
  float stroke=min(min(white-.071,yellow-.063),dash-.073);
  float aa=clamp(scale4.x*.55,.002,.27);
  float edge=smoothstep(-aa,aa,-stroke+.023*grain+.013*dust);
  float segment=abs(mod(m+1.586+4.,8.)-4.);
  float aaZ=clamp(scale4.y*.55,.009,1.15);
  float stripe=lane<6.?1.-smoothstep(1.586-aaZ,1.586+aaZ,segment+grain*.049):1.;
  float yellow4=1.-step(8.66,outside);
  yellow4*=step(6.,lane);
  float pit=texture2D(aggregate,pos*vec2(.81,.53)).r;
  float chip=smoothstep(.27,.53,.267+.49*pit+.19*grain+.191*dust-.145*repairs);
  float wear=mix(.79,.32+.68*chip,near4);
  float paint=edge*stripe*wear;
  float shoulder4=(1.-smoothstep(.003,.018+aa,abs(stroke+.008)))*stripe;
  dent.x+=sign(x)*.064*shoulder4*near4;
  rough=mix(rough,.37+.2*worn,paint);
  vec3 pigment=mix(vec3(.58,.65,.636),vec3(.75,.376,.032),yellow4);
  // Only the sky-facing section receives fresh rain. Water carried by
  // the tyres remains visible on the shelter floor.
  float bridge=abs(dot(vec2(p.x-cover.x,p.z+cover.y),cover.zw));
  float roof=(1.-smoothstep(14.,16.,min(abs(m-416.),abs(m-2000.))))*smoothstep(8.9,9.7,x);
  float air=smoothstep(4.32,6.82,bridge)*(1.-roof);
  float carrier=1.,mouth14=1.;
  #ifdef R9_BASIS
   if(r9On>0.){
    mouth14=1.-smoothstep(0.,1.,min((m-2256.)/46.,(2736.-m)/21.));
    air*=mouth14;
    carrier=1.-smoothstep(2262.,2340.,m)*(1.-smoothstep(2724.,2736.,m));
   }
  #endif
  // Match the CPU wheel sampler. Blow-in under a bridge is stronger
  // than in a service bay and recedes into the tunnel.
  float residue14=mix(.018,mix(.049,.027,roof),mouth14);
  float damp=wet*mix(residue14,1.,air);
  float pooling=smoothstep(.41,.78,depth*.96+damp*.48-.364)*smoothstep(.12,.77,damp);
  float film=smoothstep(0.,.39,damp)*(.16+.48*damp);
  // A shallow patch of rainwater left on the grid, under both the
  // two- and three-car starting positions. Tyres still break up the film.
  if(abs(p.z+4.4)<5.4){
   vec2 offset11=(p.xz+vec2(.73,4.4))/vec2(4.65,4.22);
   float hollow11=dot(offset11,offset11)+.61*(rough-.54)+.74*(.5-depth);
   float pool11=(1.-smoothstep(.21,.89,hollow11))*(1.-paint*.46);
   film=max(film,.72*pool11);
   pooling=max(pooling,.88*pool11);
  }
  vec2 trackUV=p.xz/vec2(32.,64.);
  float fade4=${off.has('tracks')?'0.':'1.-smoothstep(16.,28.,dist)'};
  vec2 offset=vec2(.00338,.00039);
  float left=texture2D(tracks,trackUV-offset).a;
  float right=texture2D(tracks,trackUV+offset).a;
  float cut=texture2D(tracks,trackUV).a;
  if(r4Q>.5&&cut+left+right>.001){
   // Filter across neighbouring rows along the local street tangent to
   // avoid stair steps in the thinnest part of the reflected red light.
   vec2 along=vec2(-bend*.00293,.001465);
   cut=.48*cut+.26*(texture2D(tracks,trackUV+along).a+texture2D(tracks,trackUV-along).a);
  }
  float tyre=(cut*.82+.09*(left+right))*fade4;
  float wake=max(0.,max(left,right)*fade4-tyre);
  rough=clamp(rough+.27*damp*tyre-.14*damp*wake,.126,.98);
  float carry=carrier*wet*(1.-air)*(.41*tyre+.119*wake);
  film=clamp(film*(1.-.88*tyre)+carry+carrier*wet*.195*wake,.0,1.);
  pooling=clamp(pooling*(1.-.98*tyre)+carrier*wet*(wake*.28+carry*.19),0.,1.);
  pooling*=1.-metal*.65;
  float water=clamp(film*.66+pooling*.73+.06*damp,0.,1.);
  float rainFilm=r4Rain*air*(.19*film+.84*pooling);
  #ifdef R9_BASIS
   if(r9On>0.&&m>=2256.&&m<2736.)rainFilm=0.;
  #endif
  vec3 waves=vec3(0.);
  if(rainFilm>.003){
   waves=r4Drop(p.xz*1.94,timeWet,near4*rainFilm);
   if(r4Q>1.5)waves+=r4Drop(grit*2.83+103.7,timeWet+1.3,near4*rainFilm*.68);
  }
  vec2 waterTilt=vec2(noise(grit*3.1)-.5,noise(p.xz*2.4)-.5);
  waterTilt*=.038*film;
  waterTilt+=waves.xy*.131;
  // The concrete is part of the road, including its true slope, joints,
  // shadow receivers and tyre history. It reflects even when sheltered.
  #ifdef R10_BASIS
   float rural10=step(1000.,m);
   float apron10=r10On*smoothstep(9.49,9.74,x)*(1.-smoothstep(15.91-aaZ,16.09+aaZ,min(abs(m-416.),abs(m-2000.))));
   float joint10=0.,rub10=0.,slot10=0.,tooth10=0.,resin10=0.;
   if(apron10>.0){
    float dx10=abs(x-12.4);
    vec2 grid10=abs(mod(vec2(x-12.4,m)+vec2(1.47,2.),vec2(2.94,4.))-vec2(1.47,2.));
    vec2 fuzz10=clamp(scale4*.59,vec2(.007),vec2(.57));
    vec2 line10=1.-smoothstep(.016-fuzz10,.018+fuzz10,grid10);
    joint10=max(line10.x,line10.y)*near4;
    // Matte tyre rubber on top of the resin. Live wet tracks use the
    // wheel contact texture, independently of these old irregular marks.
    float turn10=abs(dx10-.795-.154*sin(m*.212+.4)-.045*dust);
    rub10=(1.-smoothstep(.148,.357,turn10))*(.26+.49*pit+.19*grain);
    float channel10=abs(dx10-2.398)/mix(1.,1.372,rural10);
    slot10=1.-smoothstep(.103-aa,.122+aa,channel10);
    float bars10=smoothstep(.18,.34,abs(fract(m*5.2)-.5));
    tooth10=mix(.48,bars10,1.-smoothstep(.038,.133,scale4.y));
    tooth10=max(tooth10,smoothstep(.067,.092,channel10));
    float polished10=clamp(.94-.49*rub10-.69*joint10-.81*slot10+.06*dust,0.,1.);
    resin10=polished10*apron10*(1.-.529*rural10);
    dent*=1.-.86*resin10;
    rough=mix(rough,.493-.24*polished10+.22*joint10+.22*rub10+.173*rural10,apron10);
   }
   vec3 reflected=r4Reflection(p,pos,bend,dent,rough,film+.439*resin10,pooling+.215*resin10,waterTilt,dist,bedNormal);
  #else
   vec3 reflected=r4Reflection(p,pos,bend,dent,rough,film,pooling,waterTilt,dist,bedNormal);
  #endif
  float matte=pow(max(.16,data4.g*1.87),1.43);
  float rock=pow(clamp(.977+grain*1.77+.199*worn,.19,2.1),1.32);
  vec3 asphalt4=mix(vec3(.04,.052,.066),vec3(.059,.071,.083),gutter);
  vec3 dry=asphalt4*rock*matte*(1.-.54*repairs)*.89;
  dry*=mix(vec3(.86,.95,1.),vec3(1.06,1.01,.935),gritScale);
  // Grit collects at the foot of the kerb. A sawn joint around each
  // drain and a mossy shoulder in Okutama tie the edge to the road.
  ${off.has('verge')?'':`if(outside>7.42){
   float forest=smoothstep(1360.,1460.,m)*(1.-smoothstep(2190.,2256.,m));
   float bank=smoothstep(7.45,9.23,outside+.37*grain+.58*dust);
   float edge14=abs(outside-8.39+.008*grain);
   float joint=(1.-smoothstep(.013-aa,.038+aa,edge14))*near4;
   float soot=bank*smoothstep(.36,.75,.52+grain+.17*worn+.19*repairs);
   dry*=1.-.47*joint-.29*soot;
   dry=mix(dry,dry*vec3(.85,1.23,.53),soot*forest);
  }`}
  dry=mix(dry,vec3(.109,.121,.133)*max(.028,lid.b*lid.b*2.87),metal);
  #ifdef R10_BASIS
   if(apron10>0.){
    vec3 slab10=vec3(.314,.355,.383)*(.94+.28*grain+.117*dust-.16*repairs);
    if(rural10>0.){
     float stain10=smoothstep(.44,.77,pit+.34*grain+.137*gritScale);
     slab10=vec3(.225,.216,.19)*(.926+.586*grain+.229*dust-.241*repairs);
     slab10*=1.-.372*stain10;
     // Chipped black and yellow stripe beside the outside drain.
     float band10=(1.-smoothstep(.071-aa,.089+aa,abs(abs(x-12.4)-2.044)))*near4;
     float slash=smoothstep(.43,.58,fract(1.34*m+x*1.76));
     slab10=mix(slab10,mix(vec3(.032,.026,.021),vec3(.817,.45,.057),slash),band10*chip);
    }
    slab10*=1.-.629*max(joint10,rub10);
    slab10*=1.-.445*wet*tyre;
    vec3 grille10=vec3(.016,.021,.028)+vec3(.31,.345,.359)*tooth10;
    dry=mix(dry,mix(slab10,grille10,slot10),apron10);
   }
  #endif
  vec3 col=dry*(1.-.32*film-.24*pooling-.27*carry);
  col=mix(col,pigment*(.78+.49*grain+.31*shoulder4)*(1.-.22*film),paint);
  col+=vec3(.096,.148,.192)*waves.z;
  // Remove energy below a tread, retain displaced water at both edges.
  vec2 displacement=vec2(carrier*wet*tyre*(.68+.46*grain+.082*min(depth,.76)),damp*wake*(.36+.44*grain));
  #ifdef R9_BASIS
   if(r9On>0.&&m>=672.&&m<=1376.){
    // Expansion strips with a recessed centre and two steel lips.
    // Fade their high frequencies before they become subpixel.
    float seam9=abs(mod(m+16.,32.)-16.);
    float strip9=(1.-smoothstep(.132-aaZ,.158+aaZ,seam9))*near4;
    float lip9=1.-smoothstep(.019,.046+aaZ,abs(seam9-.107));
    float tooth9=smoothstep(.04,.17,abs(fract(x*4.2)-.5))*near4;
    col=mix(col,vec3(.012,.017,.024)+vec3(.145,.158,.17)*lip9*(.71+.29*tooth9),strip9);
    rough=mix(rough,.32,strip9);
   }
  #endif
  float grazing=1.-abs(dot(normalize(cameraPosition-p),bedNormal));
  float fres4=.036+.48*pow(grazing,3.);
  vec3 reflection=reflected*(.133+fres4*(.45+.89*pooling)+.053*metal);
  col+=reflection*max(.18,1.-paint*.7)*(.68+.33*pooling+.28*(1.-rough));
  col+=metal*vec3(.084,.102,.127)*pow(max(0.,lid.g-.39),2.3)*smoothstep(.08,.38,lid.b);
  ${off.has('verge')?'':`if(outside>8.37){
   float shoe=1.-.58*smoothstep(8.64,9.54,outside);
   col*=shoe;
   // Reflective studs sit in pairs outside the marking. Filter both
   // axes and dim the pair before it occupies less than a pixel.
   float stud=abs(abs(mod(m+4.,8.)-4.)-.22);
   float eye=(1.-smoothstep(.05-aa,.08+aa,abs(outside-8.927)))
             *(1.-smoothstep(.061-aaZ,.099+aaZ,stud))*near4;
   col+=mix(vec3(.41,.64,.77),vec3(.94,.41,.096),step(0.,x))*eye*(.71+.3*film);
  }`}
  return Asphalt4(col,reflected,dent+waterTilt,grain,rough,paint,water,stone,damp,displacement);
 }
 Asphalt4 r4Mix(Asphalt4 a,Asphalt4 b,float k){
  return Asphalt4(mix(a.col,b.col,k),mix(a.mirror,b.mirror,k),mix(a.normal,b.normal,k),
   mix(a.grain,b.grain,k),mix(a.rough,b.rough,k),mix(a.paint,b.paint,k),mix(a.water,b.water,k),
   mix(a.stone,b.stone,k),mix(a.damp,b.damp,k),mix(a.displacement,b.displacement,k));
 }`
 return {uniforms,shared,surface,coat,update,reset,weight,projection,auxiliary,localWater,retention,spray,
  blade:off.has('wiper')?null:shinjukuBlade,
  get ready(){return ready},get failed(){return failed},get inside(){return inside},get off(){return off}}
}
