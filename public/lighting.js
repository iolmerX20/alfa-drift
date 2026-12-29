// The UV stream is per corner, in the unmodified GLB index order. Split only
// vertices on chart boundaries. Reused road modules share every UV and index.
async function districtLighting(){
 let raw=await modelBytes('./art/metro/bounce35.bin.gz')
 if(new Uint8Array(raw)[0]===31)raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const start=4+new DataView(raw).getUint32(0,true)
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,start-4)))
 const url=URL.createObjectURL(new Blob([raw.slice(start+meta.uvBytes)],{type:'image/webp'}))
 let map
 try{map=await new T.TextureLoader().loadAsync(url)}finally{URL.revokeObjectURL(url)}
 map.minFilter=T.LinearFilter;map.generateMipmaps=false;map.flipY=false
 for(const field of Object.values(meta.probes))for(const sample of field)
  for(let i=0;i<9;i++)sample[i]=new T.Vector3().fromArray(sample[i])
 function bind(g){
  const pair=meta.meshes[g.name]
  if(!pair)return
  const [offset,length]=pair
  if(length!==g.index.count)throw Error('UV count '+g.name)
  const uv=new Uint16Array(raw,start+offset,2*length)
  const remap=new Map(),vertices=[],coords=[],index=[]
  for(let i=0;i<length;i++){
   const id=g.index.array[i],x=uv[2*i],y=uv[2*i+1],key=id*4294967296+x*65536+y
   if(!remap.has(key)){
    remap.set(key,vertices.length);vertices.push(id);coords.push(x,y)
   }
   index.push(remap.get(key))
  }
  for(const [key,attr] of Object.entries(g.attributes)){
   const n=attr.itemSize,src=attr.array,dst=new src.constructor(vertices.length*n)
   for(let i=0;i<vertices.length;i++)for(let j=0;j<n;j++)dst[n*i+j]=src[n*vertices[i]+j]
   g.setAttribute(key,new T.BufferAttribute(dst,n,attr.normalized))
  }
  g.setIndex(index)
  g.setAttribute('bounceUV',new T.BufferAttribute(new Uint16Array(coords),2,true))
 }
 return {map,bind,probes:meta.probes}
}

// Quadratic spherical harmonics retain the direction of diffuse irradiance.
function buildIrradiance(){
 const env=new T.LightProbe(),inside=new T.LightProbe(),tmp=new T.Vector3()
 env.intensity=inside.intensity=0;S.add(env)
 function update(at){
  const data=metro.probes
  if(!data||!metro.quality){env.intensity=inside.intensity=0;return}
  const index=Math.floor((at+6)/4),mix=(at+6)/4-index
  function cell(i){
   const z=i*4-6,region=zone(z),lane=pitAt(z)
   const kind=region===3?'tunnel':region===1?'pylon':region===2?'parapet':lane!==undefined&&x>8?'service':'shop'
   return data[kind][(i%4+4)%4]
  }
  const a=cell(index),b=cell(index+1)
  for(let k=0;k<9;k++){
   tmp.lerpVectors(a[k],b[k],mix)
   env.sh.coefficients[k].copy(tmp)
   inside.sh.coefficients[k].copy(tmp)
  }
  env.intensity=.26;inside.intensity=.72
 }
 return {inside,env,update}
}

// Half-resolution linear lighting. Reconstruct view-space geometry from the
// existing depth attachment instead of redrawing the city into a G-buffer.
function buildScreenLight(query,eye){
 const aoSelect=$('aoDetail'),giToggle=$('giRays'),fogToggle=$('lightFog')
 const read=(key,fallback)=>{try{return query.get(key)??localStorage.getItem('drift-'+key)??fallback}catch{return fallback}}
 const save=(key,v)=>{try{localStorage.setItem('drift-'+key,v)}catch{}invalidate()}
 aoSelect.value=read('ao','auto')
 if(!aoSelect.value)aoSelect.value='auto'
 aoSelect.onchange=()=>save('ao',aoSelect.value)
 let enableGI=read('ssgi','1')!=='0',enableFog=read('volume','1')!=='0'
 giToggle.onchange=()=>{enableGI=giToggle.checked;save('ssgi',enableGI?'1':'0')}
 fogToggle.onchange=()=>{enableFog=fogToggle.checked;save('volume',enableFog?'1':'0')}
 function sync(){
  const q=Number($('worldDetail').value),supported=R.isWebGLRenderer&&R.extensions.has('EXT_color_buffer_float')&&query.get('hdr')!=='0'
  giToggle.disabled=!supported||q!==2;giToggle.checked=!giToggle.disabled&&enableGI
  fogToggle.disabled=aoSelect.disabled=!supported||!q;fogToggle.checked=!fogToggle.disabled&&enableFog
  $('giStatus').textContent=!supported?'Экранные эффекты недоступны в этом режиме.':!q?'Выбери среднюю или высокую графику для дополнительных эффектов.':q===1?'В режиме «Авто» используется SSAO. Для SSGI выбери высокую графику.':'В режиме «Авто» используется GTAO. SSGI добавляет цветные отсветы от объектов в кадре.'
 }
 $('worldDetail').addEventListener('change',sync)
 // buildWeather runs before the saved graphics profile is applied.
 queueMicrotask(sync)
 const vertexShader='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const field=new T.Scene(),u={...drivingLights.uniforms,...streetLight?.uniforms,...streetRoad?.uniforms}
 if(streetRoad){u.r4Planar={value:reflection.texture};u.r4Projection={value:reflectedVP}}
 const uniform=(name,value)=>u[name]={value}
 uniform('radiance',null);uniform('depthMap',null);uniform('history',null)
 uniform('invP',C.projectionMatrixInverse);uniform('proj',C.projectionMatrix)
 uniform('prevFromView',new T.Matrix4());uniform('viewToWorld',C.matrixWorld)
 uniform('pixel',new T.Vector2());uniform('jitter',0);uniform('reuse',0)
 uniform('r3Rain',0)
 uniform('aoMode',0);uniform('traceGI',false);uniform('mist',0)
 uniform('dynamic40',false);uniform('stable40',false);uniform('waterSSR',false);uniform('streetLights',Array.from({length:6},()=>new T.Vector3()))
 uniform('lampPos',new T.Vector3());uniform('lampTint',new T.Color())
 const material=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:u,vertexShader,
 fragmentShader:`
 varying vec2 st;
 uniform sampler2D radiance,depthMap,history;
 uniform mat4 invP,proj,prevFromView,viewToWorld;
 uniform vec2 pixel;
 uniform float jitter,reuse,mist;
 uniform int aoMode;
 uniform bool traceGI,waterSSR,dynamic40,stable40;
 ${movementGLSL}
 uniform vec3 streetLights[6];
 uniform vec3 lampPos,lampTint;
 const float PI35=3.14159265;
 ${streetRoad?.shared||''}
 #ifdef SHINJUKU_SURFACE
 uniform mat4 r4Projection;
 uniform sampler2D r4Planar;
 float road4=0.;
 #endif
 vec3 positionAt(vec2 tc){
  vec4 p=invP*vec4(tc*2.-1.,texture2D(depthMap,tc).r*2.-1.,1.);
  return p.xyz/p.w;
 }
 vec3 axis(vec3 p,vec2 offset){
  vec3 a=p-positionAt(st-offset),b=positionAt(st+offset)-p;
  return abs(a.z)<abs(b.z)?a:b;
 }
 float rand35(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 // Compare projected offsets against the surface hemisphere.
 float ssao(vec3 P,vec3 N,float rot,vec2 scale){
  float occ=0.;
  for(int i=0;i<10;i++){
   float a=rot+float(i)*2.39996;
   vec3 v=positionAt(st+vec2(cos(a),sin(a))*scale*(.095+float(i)*.1))-P;
   float r=length(v);
   occ+=max(dot(N,v)-.024,0.)/(r+.015)*(1.-smoothstep(.2,1.8,r));
  }
  return clamp(occ*.18,0.,.78);
 }
 // GTAO: find both horizons of each slice and integrate projected cosine.
 float arc(float h,float n){
  return .25*(cos(n)+2.*h*sin(n)-cos(2.*h-n));
 }
 float gtao(vec3 P,vec3 N,float rot,vec2 scale){
  vec3 V=normalize(-P);
  float integral=0.;
  #ifdef SHINJUKU_SURFACE
  float visibleArc4=0.;
  #endif
  for(int i=0;i<3;i++){
   float a=rot+float(i)*PI35/3.;
   vec2 dir=vec2(cos(a),sin(a));
   vec3 B=normalize(cross(V,vec3(dir,0.))),T=cross(B,V);
   vec3 projN=N-B*dot(B,N);
   float norm=max(length(projN),.0001);
   float n=acos(clamp(dot(projN,V)/norm,-1.,1.))*sign(dot(projN,T));
   float sum=0.;
   for(int side=0;side<2;side++){
    float s=side==0?-1.:1.;
    float horizon=-1.;
    for(int j=1;j<=4;j++){
     float stepLen=float(j)*.25;
     vec3 v=positionAt(st+s*dir*scale*stepLen*stepLen)-P;
     float r=length(v);
     float h=(dot(V,v)-.012)/max(.001,r);
     #ifdef SHINJUKU_SURFACE
     // A quantised depth sample of the same flat pavement must not
     // masquerade as an occluder when the sightline grazes the surface.
     h=mix(h,-1.,road4*(1.-smoothstep(.014,.064,dot(N,v))));
     #endif
     horizon=max(horizon,mix(h,-1.,smoothstep(.35,2.1,r)));
    }
    float h=n+clamp(s*acos(clamp(horizon,-1.,1.))-n,-1.5707963,1.5707963);
    sum+=arc(h,n);
   }
   integral+=norm*sum;
   #ifdef SHINJUKU_SURFACE
   visibleArc4+=norm*(cos(n)+n*sin(n));
   #endif
  }
  #ifdef SHINJUKU_SURFACE
  // The unblocked analytic integral removes the three-slice grazing bias.
  return clamp(1.-integral/mix(3.,max(.01,visibleArc4),road4),0.,.78);
  #else
  return clamp(1.-integral/3.,0.,.78);
  #endif
 }
 // Cosine-weighted hemisphere, first visible hit. Ignore the ambient floor
 // already represented by baked light and fade rays near the viewport edge.
 vec3 trace(vec3 P,vec3 N,float seed){
  vec3 T=normalize(cross(N,abs(N.z)<.95?vec3(0.,0.,1.):vec3(0.,1.,0.)));
  vec3 B=cross(N,T),result=vec3(0.);
  for(int i=0;i<6;i++){
   float r2=(float(i)+.5)/6.,a=seed+float(i)*2.39996;
   vec3 ray=sqrt(r2)*(T*cos(a)+B*sin(a))+N*sqrt(1.-r2);
   for(int j=1;j<=7;j++){
    float t=.112*float(j*j);
    vec3 pt=P+.056*N+ray*t;
    vec4 clip=proj*vec4(pt,1.);
    vec2 uv=.5+.5*clip.xy/max(.001,clip.w);
    vec2 edge=min(uv,1.-uv);
    if(clip.w<.1||min(edge.x,edge.y)<.002)break;
    vec3 hit=positionAt(uv);
    float gap=hit.z-pt.z;
    if(gap<0.)continue;
    if(gap<.12+.15*t&&dot(hit-P,N)>.03){
     vec3 L=texture2D(radiance,uv).rgb;
     L=max(vec3(0.),L-vec3(.055,.075,.09));
     result+=min(L,vec3(2.7))*smoothstep(.002,.09,min(edge.x,edge.y))/(1.+.14*t*t);
    }
    break;
   }
  }
  return result/6.;
 }
 // Integrate light scattering up to the nearest opaque surface.
 // The existing planar/cube reflection remains where the ray leaves the
 // viewport or crosses a depth discontinuity. Trace current radiance only. Filter the result after tracing.
 vec3 roadTrace(vec3 P,vec3 N,vec3 base,float wetness){
  vec3 ray=reflect(normalize(P),N);
  float nearT=.15;
  for(int j=1;j<=16;j++){
   float t=.15+.097*float(j*j);
   vec3 Q=P+N*.055+ray*t;
   vec4 clip=proj*vec4(Q,1.);
   if(clip.w<=0.)break;
   vec2 uv=.5+.5*clip.xy/clip.w;
   vec2 edge=min(uv,1.-uv);
   if(min(edge.x,edge.y)<.002)break;
   float gap=positionAt(uv).z-Q.z;
   if(gap>0.){
    float farT=t;
    for(int k=0;k<4;k++){
     float mid=.5*(nearT+farT);
     Q=P+N*.055+ray*mid;
     clip=proj*vec4(Q,1.);
     uv=.5+.5*clip.xy/clip.w;
     gap=positionAt(uv).z-Q.z;
     if(gap>0.)farT=mid;else nearT=mid;
    }
    float confidence=(1.-smoothstep(.15,.55,abs(gap)))*smoothstep(.005,.09,min(edge.x,edge.y));
    vec2 spread=pixel*(1.+3.*(1.-wetness));
    vec3 hit=.5*texture2D(radiance,uv).rgb+.25*(texture2D(radiance,uv+spread).rgb+texture2D(radiance,uv-spread).rgb);
    vec3 contribution=(min(hit,vec3(3.))-base)*confidence*.39*wetness;
    #if defined(SHINJUKU_SURFACE) && !defined(SHINJUKU_NO_REFLECTION)
    if(road4>0.){
     // The material already contains the planar image. SSR refines it
     // with nearby radiance only. Fade both the hit and the receiver.
     vec2 margin=min(uv,1.-uv),receiver=min(st,1.-st);
     float fade=smoothstep(.018,.155,min(margin.x,margin.y))*smoothstep(.006,.092,min(receiver.x,receiver.y));
     vec4 h=r4Projection*viewToWorld*vec4(P,1.);
     vec2 q=.5+.5*h.xy/max(.01,h.w);
     vec3 planar=texture2D(r4Planar,q).rgb;
     vec3 diff=clamp(hit-planar,-.42*base-.021,.25+.67*base);
     vec3 detail=diff*confidence*fade*wetness*.248;
     contribution=mix(contribution,detail,road4);
    }
    #endif
    return contribution;
   }
   nearT=t;
  }
  return vec3(0.);
 }
 ${streetLight?.mist||drivingLights.glsl}
 uniform float r3Rain;
 vec3 volume(vec3 P,float noise){
  float dist=min(length(P),42.),dt=dist/10.;
  vec3 dir=mat3(viewToWorld)*normalize(P),s=vec3(0.);
  for(int j=0;j<10;j++){
   float t=(float(j)+noise)*dt;
   vec3 pos=viewToWorld[3].xyz+dir*t;
   float haze=.72+.28*sin(.24*pos.x+.17*pos.z+sin(.064*pos.z));
   vec3 scatter=vec3(0.);
   ${streetLight?'float region=r3Region(pos);if(region<1.){':''}
   vec3 v=lampPos-pos;
   float cones=0.;
   for(int k=0;k<6;k++){
    vec3 lamp=streetLights[k]-pos;
    float height=clamp(lamp.y,0.,8.);
    float radius=.14+.36*height;
    cones+=step(0.,lamp.y)*(1.-smoothstep(7.,9.,lamp.y))*(1.-smoothstep(.14,1.,dot(lamp.xz,lamp.xz)/(radius*radius)));
   }
   scatter=vec3(.39,.66,.85)*cones*.8+vec3(.042,.083,.115)*smoothstep(6.,38.,t);
   scatter+=exp(-.039*t)*(vec3(.67,.83,1.)*r3Beam(pos)*(.087+.84*r3Rain)+lampTint/(1.+.34*dot(v,v)));
   ${streetLight?'}if(region>0.)scatter=mix(scatter,r3Scatter(pos,t,r3Rain),region);':''}
   s+=haze*scatter;
  }
  return mist*dt*s;
 }
 void main(){
  vec3 P=positionAt(st);
  float z=-P.z,noise=rand35(gl_FragCoord.xy);
  vec3 delta=mist>0.?volume(P,noise):vec3(0.);
  if(z>.1&&z<68.){
   vec3 N=cross(axis(P,vec2(pixel.x,0.)),axis(P,vec2(0.,pixel.y)));
   N=length(N)>.0000001?normalize(N):vec3(0.,0.,1.);
   if(dot(N,P)>0.)N=-N;
   #ifdef SHINJUKU_SURFACE
   vec4 surface=texture2D(radiance,st);
   vec3 world4=(viewToWorld*vec4(P,1.)).xyz;
   vec3 up4=vec3(viewToWorld[0].y,viewToWorld[1].y,viewToWorld[2].y);
   float height4=world4.y;
   #ifdef R8_BASIS
    float s4=-world4.z-r4Lap;
    if(r4On>0.&&r8Weight(s4)>0.&&s4>505.){
     height4-=r8Bed(s4);
     if(abs(height4)<.17){
      float slope4=.5*(r8Bed(s4+1.)-r8Bed(s4-1.));
      up4=normalize(up4+slope4*vec3(viewToWorld[0].z,viewToWorld[1].z,viewToWorld[2].z));
     }
    }
   #endif
   road4=r4Region(world4)*(1.-smoothstep(.07,.17,abs(height4)))*(1.-step(.989,surface.a));
   if(road4>0.)N=normalize(mix(N,up4,road4));
   #endif
   vec2 scale=.68*vec2(proj[0][0],proj[1][1])/max(2.,z);
   float rot=noise*PI35;
   float occ=aoMode==2?gtao(P,N,rot,scale):aoMode==1?ssao(P,N,rot,scale):0.;
   #ifndef SHINJUKU_SURFACE
   vec4 surface=texture2D(radiance,st);
   #endif
   vec3 base=surface.rgb;
   float fade=1.-smoothstep(27.,68.,z);
   delta-=min(base,vec3(.56))*occ*.57*fade;
   if(traceGI&&z<45.){
    vec3 receiver=clamp(sqrt(max(base,vec3(0.))),vec3(.09),vec3(.72));
    delta+=trace(P,N,2.*rot+jitter)*receiver*.58*(1.-occ)*fade;
   }
   bool road=waterSSR&&surface.a<.96&&z<36.&&(mat3(viewToWorld)*N).y>.86;
   if(road)delta+=roadTrace(P,N,base,.98-surface.a)*(1.-smoothstep(22.,36.,z));
   if(reuse>0.&&(!road||stable40)){
    float moving=0.;
    vec4 prev=prevFromView*vec4(P,1.);
    if(dynamic40)prev=reproject40(P,moving);
    vec2 uv=.5+.5*prev.xy/max(.01,prev.w);
    if(prev.w>0.&&all(greaterThan(uv,vec2(.001)))&&all(lessThan(uv,vec2(.999)))){
     vec4 old=texture2D(history,uv);
     float valid=1.-smoothstep(.018,.075+z*.009,abs(prev.w-old.a));
     vec3 bound=.012+abs(delta)*.52;
     float weight=valid*reuse*(1.-.7*moving)*exp(-12.*length(uv-st));
     delta=mix(delta,clamp(old.rgb,delta-bound,delta+bound),weight);
    }
   }
  }
  gl_FragColor=vec4(delta,z);
 }`})
 mesh(field,new T.PlaneGeometry(2,2),material)
 const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}))
 const lastVP=new T.Matrix4()
 let frame=0,stamp='',lastZ=0
 function invalidate(){stamp=''}
 function render(src,q,rain,temporal){
  Object.assign(u,temporal.motion)
  u.dynamic40.value=temporal.active
  u.stable40.value=temporal.options.ssrHistory
  const ao=aoSelect.value==='auto'?(q===2?'gtao':'ssao'):aoSelect.value
  const gi=q===2&&enableGI
  const volume=enableFog
  u.waterSSR.value=q===2&&mode==='play'&&weather.u.wet.value>.03&&query.get('ssr')!=='0'
  if(ao==='off'&&!gi&&!volume&&!u.waterSSR.value){invalidate();return null}
  // Reduce only the secondary light field, never the main colour,
  // lettering or depth buffer. The history stamp includes both dimensions.
  const stage=mode==='play'?perf51.stage:0
  const factor=Math.min(.5,896/src.width,540/src.height)*[1,.875,.75][stage]
  const w=Math.max(1,Math.round(src.width*factor)),h=Math.max(1,Math.round(src.height*factor))
  const key=[mode,view,choice,q,w,h,garageOpen,ao,gi,volume,u.waterSSR.value,u.stable40.value].join('/')
  const out=targets[frame%2],old=targets[1-frame%2]
  out.setSize(w,h)
  u.pixel.value.set(1/src.width,1/src.height);u.radiance.value=src.texture;u.depthMap.value=src.depthTexture
  u.prevFromView.value.multiplyMatrices(lastVP,C.matrixWorld)
  u.history.value=old.texture;u.reuse.value=stamp===key&&Math.abs(C.position.z-lastZ)<6?.78:0
  u.jitter.value=(frame%16)*2.39996
  u.aoMode.value=ao==='off'?0:ao==='gtao'?2:1;u.traceGI.value=gi
  u.r3Rain.value=rain
  u.mist.value=volume&&mode==='play'?(.0012+.009*rain)*(q===2?1:.56):0
  const at=Math.round((d+9)/16)*16,bank=cityBank(at,-1)>=0?-1:cityBank(at,1)>=0?1:0
  u.lampPos.value.set(X(at)+(bank||1)*8,hill(at)+(bank?4:7),-at)
  for(let i=0;i<6;i++){
   const s=at+16*(i>>1),side=i%2?1:-1
   u.streetLights.value[i].set(X(s)+side*(zone(s)===3?5:8),hill(s)+(zone(s)===3?6:7.5),-s)
  }
  u.lampTint.value.set(bank?0xff2417:zone(at)===3?0xffcc88:0x79dfff)
  R.setRenderTarget(out);R.render(field,eye)
  lastVP.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse)
  stamp=key;lastZ=C.position.z;frame++
  return out
 }
 return {render,invalidate,get settings(){return {ssr:u.waterSSR.value,ao:u.aoMode.value,ssgi:u.traceGI.value,volume:u.mist.value,frames:frame}}}
}

// Log-average luminance on the GPU. Keep adaptation in two one-pixel buffers;
// no synchronous readback or CPU stalls on tunnel transitions.
function buildMeter(eye){
 const pages=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
 const scene=new T.Scene(),u={image35:{value:null},prior:{value:null},blend:{value:1},portal14:{value:0}}
 const m=new T.ShaderMaterial({uniforms:u,depthWrite:false,depthTest:false,
 vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 uniform sampler2D image35,prior;
 uniform float blend,portal14;
 void main(){
  float avg=0.;
  for(int y=0;y<8;y++)for(int x=0;x<14;x++){
   vec2 tc=(vec2(float(x),float(y))+.5)/vec2(14.,8.);
   vec3 c=texture2D(image35,tc*.86+.07).rgb;
   avg+=log(clamp(dot(c,vec3(.2126,.7152,.0722)),.012,2.));
  }
  float gain=clamp(pow(.118/exp(avg/112.),.32),.84,1.3);
  gain=mix(gain,clamp(gain*1.075,.99,1.3),portal14);
  gl_FragColor=vec4(mix(texture2D(prior,vec2(.5)).r,gain,blend),0.,0.,1.);
 }`})
 mesh(scene,new T.PlaneGeometry(2,2),m)
 let tick=0,last=0
 return function meter(src,portal=0){
  const next=pages[tick%2],now=performance.now()
  u.prior.value=pages[1-tick%2].texture;u.image35.value=src.texture
  const rate=portal<u.portal14.value?4.8:1.8+1.3*portal
  u.portal14.value=portal
  u.blend.value=tick===0?1:1-Math.exp(-Math.max(0,Math.min(.1,(now-last)/1000))*rate)
  R.setRenderTarget(next);R.render(scene,eye)
  last=now;tick++
  return next.texture
 }
}

// Optional FP16 display path. Keep the SDR canvas live during adapter
// startup, readback and device loss. The cockpit has its own SDR pass.
function buildDisplayHDR(){
 const toggle=$('hdrOutput'),note=$('hdrStatus'),range=matchMedia('(dynamic-range: high)')
 const canvas=document.createElement('canvas')
 canvas.hidden=true;canvas.style.pointerEvents='none'
 R.domElement.after(canvas)
 let device,context,pipeline,source,bindings,active=false,busy=false,error=''
 function sync(){
  const capable=range.matches&&navigator.gpu&&R.capabilities?.isWebGL2&&R.isWebGLRenderer&&R.extensions.has('EXT_color_buffer_float')&&new URLSearchParams(location.search).get('hdr')!=='0'
  toggle.disabled=busy||!capable||!Number($('worldDetail').value)||!!error
  active=!!(toggle.checked&&!toggle.disabled&&pipeline)
  if(!active)canvas.hidden=true
  note.textContent=error||(busy?'Подключаем HDR…':!capable?'HDR недоступен для текущего экрана или браузера.':toggle.disabled?'Для HDR выбери среднюю или высокую графику.':active?'HDR включён. Камера в салоне работает в SDR.':'Для HDR нужен совместимый экран. Режим повышает нагрузку на видеокарту.')
 }
 function fail(e){
  console.warn('HDR display fallback',e)
  error='HDR недоступен. Игра продолжит работу в SDR.'
  toggle.checked=false;sync()
 }
 async function start(){
  if(!toggle.checked||pipeline||busy){sync();return}
  busy=true;sync()
  try{
   const adapter=await navigator.gpu.requestAdapter()
   if(!adapter)throw Error('Adapter unavailable')
   device=await adapter.requestDevice()
   device.lost.then(info=>fail(info.message))
   device.addEventListener('uncapturederror',event=>fail(event.error.message))
   context=canvas.getContext('webgpu')
   context.configure({device,format:'rgba16float',toneMapping:{mode:'extended'},alphaMode:'opaque',colorSpace:'srgb'})
   if(context.getConfiguration?.()?.toneMapping?.mode!=='extended')throw Error('No extended range')
   const module=device.createShaderModule({code:`
    @group(0) @binding(0) var<storage,read> frame40: array<vec4f>;
    @group(0) @binding(1) var<uniform> size40: vec2u;
    @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
     let p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
     return vec4f(p[i],0,1);
    }
    @fragment fn fs(@builtin(position) coord:vec4f)->@location(0) vec4f {
     let idx=(size40.y-1u-u32(coord.y))*size40.x+u32(coord.x);
     let L=max(frame40[idx].rgb,vec3f(0.0));
     let encoded=select(12.92*L,1.055*pow(L,vec3f(1.0/2.4))-0.055,L>vec3f(0.0031308));
     return vec4f(encoded,1);
    }`})
   pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:'rgba16float'}]}})
  }catch(e){fail(e)}finally{busy=false;sync()}
 }
 let hdrTarget,dimensions,transfer,fence,pixels,key=''
 function release(){
  const gl=R.getContext()
  if(fence)gl.deleteSync(fence)
  if(transfer)gl.deleteBuffer(transfer)
  hdrTarget?.dispose();dimensions?.destroy();source?.destroy()
  hdrTarget=transfer=fence=dimensions=source=pixels=bindings=null
  canvas.hidden=true;key=''
 }
 function capture(draw){
  if(!active||mode==='play'&&view===1)return
  const gl=R.getContext(),{width,height}=R.domElement
  const next=[mode,view,choice,width,height].join('/')
  try{
   if(key!==next){
    release()
    const bytes=width*height*16
    if(bytes>device.limits.maxStorageBufferBindingSize)throw Error('HDR frame too large')
    hdrTarget=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false})
    canvas.width=width;canvas.height=height
    source=device.createBuffer({size:bytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.STORAGE})
    dimensions=device.createBuffer({size:8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM})
    device.queue.writeBuffer(dimensions,0,new Uint32Array([width,height]))
    bindings=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
     {binding:0,resource:{buffer:source}},{binding:1,resource:{buffer:dimensions}}]})
    pixels=new Float32Array(width*height*4)
    transfer=gl.createBuffer()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,transfer)
    gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes,gl.STREAM_READ)
    key=next
   }
   if(fence){
    const status=gl.clientWaitSync(fence,0,0)
    if(status===gl.TIMEOUT_EXPIRED){canvas.hidden=true;return}
    if(status===gl.WAIT_FAILED)throw Error('HDR readback unavailable')
    gl.deleteSync(fence);fence=null
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,transfer)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pixels)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    device.queue.writeBuffer(source,0,pixels)
    const encoder=device.createCommandEncoder()
    const pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]})
    pass.setPipeline(pipeline);pass.setBindGroup(0,bindings);pass.draw(3);pass.end()
    device.queue.submit([encoder.finish()]);canvas.hidden=false
   }
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
   R.setRenderTarget(hdrTarget);draw()
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,transfer)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,0)
   if(gl.getError()!==gl.NO_ERROR)throw Error('HDR float transfer unsupported')
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()
  }catch(e){release();fail(e)}
  finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);R.setRenderTarget(null)}
 }
 function present(){
  if(!active||!['home','play'].includes(mode)||!weather.hdr||mode==='play'&&view===1){
   if(key)release()
   canvas.hidden=true
  }
 }
 toggle.onchange=start
 range.addEventListener?.('change',sync);$('worldDetail').addEventListener('change',sync)
 queueMicrotask(sync)
 return {capture,present,get active(){return active}}
}

// One pair of physical emitters shared by the road, bodywork and airborne
// water. The player mesh is hidden for the driver's view, its pose still applies.
function buildDrivingLights(){
 const lamp=add(S,new T.SpotLight(0xc0e5ff,0,36,.48,.42,1.55))
 const right=add(S,new T.SpotLight(0xc0e5ff,0,36,.48,.42,1.55))
 S.add(lamp.target,right.target)
 const n=128,mask=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const side=Math.abs((x+.5)/n-.5)*2
  const top=.54+.034*Math.max(0,x/n-.5)
  const edge=Math.max(0,Math.min(1,(top-(y+.5)/n)*52))
  const v=255*edge*Math.exp(-Math.pow(side*2.35,2))
  mask.set([v,v,v,255],4*(y*n+x))
 }
 lamp.map=new T.DataTexture(mask,n,n)
 lamp.map.magFilter=lamp.map.minFilter=T.LinearFilter
 lamp.map.needsUpdate=true;right.map=lamp.map
 const forward=new T.Vector3(),offset=new T.Vector3(),axis=new T.Vector3()
 const off=new Set((new URLSearchParams(location.search).get('r3no')||'').split(','))
 const r3Head=new T.Vector4(),bulbs=[new T.Vector4(),new T.Vector4()]
 const blockers=Array.from({length:6},()=>new T.Vector4())
 const uniforms={r3Head:{value:r3Head},r3Bulbs:{value:bulbs},r3Blockers:{value:blockers}}
 const glsl=`
 uniform vec4 r3Bulbs[2],r3Blockers[6];
 uniform vec4 r3Head;
 float r3Project(vec3 p,int i,float retro){
  vec4 lamp=r3Bulbs[i];
  vec3 v=p-lamp.xyz;
  ${off.has('head')?'return 0.;':''}
  float z=dot(v.xz,r3Head.xz);
  if(z<=.06||z>=37.)return 0.;
  float u=dot(v.xz,vec2(-r3Head.z,r3Head.x))/z;
  float angle=u-sign(lamp.w)*.032;
  float slope=v.y/z-r3Head.y-.055-r3Head.w*u;
  // Dipped, asymmetric cut-off. The wide lobe also lights the near verge.
  float top=-.012+.02*smoothstep(-.02,.16,-angle);
  float mask=1.-smoothstep(top-.009,top+.011,slope);
  // Retroreflective studs and bend signs return a fraction of the
  // spill above the cut-off. The asphalt and windows use the strict mask.
  mask+=retro*.36*(1.-mask)*(1.-smoothstep(.023,.058,slope-top));
  float width=abs(angle)/(.395+.078/z);
  mask*=(1.-smoothstep(.34,1.,width))*(1.-smoothstep(.119,.56,-slope));
  if(mask<=0.)return 0.;
  for(int j=0;j<3;j++){
   vec4 b=r3Blockers[i*3+j];
   float pen=.007+.061/max(1.,b.z);
   float edge=min(u-b.x,b.y-u);
   float hit=smoothstep(-pen,pen,edge)*smoothstep(b.z+.04,b.z+.46,z);
   mask*=1.-.978*b.w*hit;
  }
  // The lens has a finite aperture. Its narrow core spreads linearly in
  // metres. Keep the wide skirt dim near the bumper, then blend downrange.
  float radius=angle/(.074+.136/z);
  float focus=(slope+.061)*11.;
  float core=exp(-radius*radius-.32*focus*focus);
  float reach=smoothstep(8.,20.,z);
  float light=mix(.16+1.53*core,.48+.68*core,reach);
  return abs(lamp.w)*mask*light*smoothstep(.12,1.4,z)*(1.-smoothstep(22.,37.,z))/(1.+.0048*z*z);
 }
 float r3Beam(vec3 p){
  return r3Project(p,0,0.)+r3Project(p,1,0.);
 }`

 const smooth=(a,b,t)=>{const k=clamp((t-a)/(b-a),0,1);return k*k*(3-2*k)}
 // Project each vehicle's oriented footprint into the two lamps separately.
 // The interval fades in behind the rear bumper. Nearby objects can eclipse
 // only one lamp, with the other half of the beam continuing past the car.
 function occultation(lamp,index){
  const sorted=[]
  const dx=r3Head.x,dz=r3Head.z
  function test(car){
   if(car===hero||!car.visible||car.position.y-hill(-car.position.z)>1.1)return
   const X=car.position.x-lamp.x,Z=car.position.z-lamp.z
   const ahead=X*dx+Z*dz,side=Z*dx-X*dz
   if(ahead<-.2||ahead>39||Math.abs(side)>3+ahead*.54)return
   const co=Math.cos(car.rotation.y),si=Math.sin(car.rotation.y)
   const w=car.choice===3?.864:.982,l=car.choice===3?2.16:2.24
   let lo=8,hi=-8,near=42
   for(const a of [-w,w])for(const b of [-l,l]){
    const x=X+a*co+b*si,z=Z-a*si+b*co
    const f=x*dx+z*dz
    if(f<-.1)continue
    const slope=(z*dx-x*dz)/Math.max(.05,f)
    lo=Math.min(lo,slope);hi=Math.max(hi,slope);near=Math.min(near,f)
   }
   if(lo<.52&&hi>-.52)sorted.push({lo,hi,near,fade:1-smooth(.22,.96,car.position.y-hill(-car.position.z))})
  }
  fleet.forEach(test);traffic.forEach(test)
  sorted.sort((a,b)=>a.near-b.near)
  for(let j=0;j<3;j++){
   const box=sorted[j],b=blockers[index*3+j]
   if(box&&!off.has('occlusion'))b.set(box.lo,box.hi,box.near,box.fade)
   else b.set(0,0,50,0)
  }
 }
 const level=new T.Quaternion(),bed12=new T.Euler()
 const state={lamp,right,forward,uniforms,glsl,glare:0,side:0,update}
 function update(){
  state.glare=state.side=right.intensity=lamp.intensity=0
  r3Head.set(0,0,0,0)
  const source=hero.rig?.details?.projector
  if(mode!=='play'||!source)return
  const body=hero.rig.shell
  // The lens travels with the shell. Partially compensate pitch and roll
  // in the cut-off so road joints don't sweep light up the shop fronts.
  const ride=hero.rig.ride12
  if(ride)level.setFromEuler(bed12.set(ride.bedX,0,ride.bedZ))
  else level.identity()
  level.slerp(body.quaternion,.58).premultiply(hero.quaternion)
  forward.set(0,-.055,-1).applyQuaternion(level).normalize()
  const flat=Math.max(.001,Math.hypot(forward.x,forward.z))
  r3Head.set(forward.x/flat,forward.y/flat,forward.z/flat,.58*body.rotation.z+.42*(ride?.bedZ??0))
  for(let i=0;i<2;i++){
   const light=i?right:lamp,side=i?1:-1
   const p=light.position.set(side*source.x,source.y,source.z)
   p.applyQuaternion(body.quaternion).add(body.position).applyQuaternion(hero.quaternion).add(hero.position)
   light.target.position.set(.032*side,-.07,-1).applyQuaternion(level).add(p)
   const output=hero.rig.damage49?.light[i]??1
   light.intensity=off.has('head')?0:48*output
   bulbs[i].set(p.x,p.y,p.z,side*output)
   occultation(p,i)
  }
  if(view!==1)return
  for(const other of fleet){
   if(other===hero||!other.visible)continue
   offset.subVectors(hero.position,other.position)
   axis.set(0,0,-1).applyQuaternion(other.quaternion)
   const range=offset.dot(axis)
   if(range<2||range>26||offset.dot(forward)<2)continue
   const lateral=offset.x*axis.z-offset.z*axis.x
   const spread=1.1+.22*range
   const bulbs=other.rig?.damage49?.light
   const strength=Math.exp(-((lateral/spread)**2))*((26-range)/24)**2*(bulbs?(bulbs[0]+bulbs[1])*.5:1)
   if(strength>state.glare){
    state.glare=strength
    state.side=clamp(lateral/spread,-1,1)
   }
  }
 }
 return state
}
