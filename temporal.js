// Reconstruct rigid motion from visible depth. Restrict each transform to
// its car's local envelope so that scenery keeps camera-only motion.
const movementGLSL=`
 uniform mat4 local40[6],prior40[6],static40;
 uniform vec4 hubs40[24];
 uniform vec4 oldHubs12[24],axle493[24],toOld493[24];
 uniform int cars40;
 uniform bool spin40;
 vec4 reproject40(vec3 point,out float moving){
  moving=0.;
  for(int i=0;i<6;i++){
   if(i>=cars40)break;
   vec3 p=(local40[i]*vec4(point,1.)).xyz;
   if(abs(p.x)>1.13||abs(p.z)>2.72||p.y<.035||p.y>1.82)continue;
   moving=1.;
   if(spin40)for(int j=0;j<4;j++){
    vec4 h=hubs40[i*4+j];
    vec3 r=p-h.xyz;
    vec4 axle=axle493[i*4+j],prior=oldHubs12[i*4+j];
    float x=dot(axle.xyz,r);
    if(abs(x)<prior.w&&dot(r,r)-x*x<axle.w){
     // The old fixed-X spin projected tread into the fender at full
     // lock. Carry each point back in its own rolling, tilted hub frame.
     vec4 q=toOld493[i*4+j];
     p=prior.xyz+r+2.*cross(q.xyz,cross(q.xyz,r)+q.w*r);
     break;
    }
   }
   return prior40[i]*vec4(p,1.);
  }
  return static40*vec4(point,1.);
 }`

function buildTemporal(eye,query,supported,screen){
 const panel=$('motion40'),options={},controls=[]
 let stamp='',frame=0,valid=false,active=false
 function reset(){stamp='';frame=0;valid=false;screen.invalidate()}
 for(const [key,label,initial] of [
  ['taa','Сглаживание · TAA',true],['sharp','Резкость',24],
  ['ssrHistory','Стабилизация отражений',true],['blur','Размытие движения',18],
  ['objectBlur','Колёса и транспорт',true],['bloom','Свечение фар и неона',45]]){
  const toggle=typeof initial==='boolean',row=document.createElement('label')
  const input=document.createElement('input'),value=document.createElement('span')
  input.id='fx-'+key;input.type=toggle?'checkbox':'range'
  if(toggle)input.setAttribute('role','switch')
  else {input.min=0;input.max=100}
  let saved=query.get(key)
  try{saved??=localStorage.getItem('drift-'+key)}catch{}
  input.checked=saved==null?initial===true:saved!=='0'
  input.value=String(saved??initial)
  function apply(){
   options[key]=toggle?input.checked:Number(input.value)/100
   value.textContent=label+(toggle?'':' · '+input.value+'%')
   if(!toggle)input.setAttribute('aria-label',label)
  }
  apply();row.append(value,input);panel.append(row);controls.push([input,key])
  input.oninput=()=>{apply();sync();reset()
   try{localStorage.setItem('drift-'+key,toggle?Number(input.checked):input.value)}catch{}}
 }
 function sync(){
  const q=Number($('worldDetail').value)
  for(const [el,key] of controls)el.disabled=!supported||!q||key!=='bloom'&&q!==2||
   key==='sharp'&&!options.taa||key==='objectBlur'&&!options.blur||key==='ssrHistory'&&query.get('ssr')==='0'
 }
 $('worldDetail').addEventListener('change',sync);queueMicrotask(sync)
 const mat=()=>new T.Matrix4(),arr=(n,fn)=>Array.from({length:n},fn)
 const motion={local40:{value:arr(6,mat)},prior40:{value:arr(6,mat)},static40:{value:mat()},
  axle493:{value:arr(24,()=>new T.Vector4())},toOld493:{value:arr(24,()=>new T.Quaternion())},
  oldHubs12:{value:arr(24,()=>new T.Vector4())},hubs40:{value:arr(24,()=>new T.Vector4())},cars40:{value:0},spin40:{value:false}}
 const localHub=mat(),orient=new T.Quaternion()
 const halfWidth=[.139,.139,.152,.108,.13,.099,.216]
 const previous=new WeakMap(),spin=new WeakMap(),vp=mat(),inv=mat(),savedProjection=mat()
 const last=new T.Vector3(),rotation=new T.Quaternion(),offset=new T.Vector2()
 const buffers=arr(2,()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
 const scene=new T.Scene(),u={...motion,depth40:{value:null},image40:{value:null},old40:{value:null},
  jitter40:{value:new T.Vector2()},inv40:{value:C.projectionMatrixInverse},pixel40:{value:new T.Vector2()},reuse40:{value:false},taa40:{value:false}}
 mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 defines:query.get('r10')==='0'?{}:{CENTERED_HISTORY:1},
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 st;
 uniform sampler2D depth40,image40,old40;
 uniform mat4 inv40;
 uniform vec2 pixel40,jitter40;
 uniform bool reuse40,taa40;
 ${movementGLSL}
 void main(){
  vec4 v=inv40*vec4(st*2.-1.,texture2D(depth40,st).r*2.-1.,1.);
  vec3 p=v.xyz/v.w;
  float moving;
  vec4 prev=reproject40(p,moving);
  vec2 uv=.5+.5*prev.xy/max(.001,prev.w);
  #ifdef CENTERED_HISTORY
  // The G-buffer sample is jittered. The history image is centred on
  // the output pixel. Reproject camera and wheel motion without the
  // displacement between the two sample locations.
  uv+=jitter40;
  #endif
  vec3 current=texture2D(image40,st).rgb;
  if(reuse40&&prev.w>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
   vec2 flow=st-uv;
   if(taa40){
    vec4 old=texture2D(old40,uv);
    vec3 lo=current,hi=current;
    for(int i=0;i<4;i++){
     vec2 dir=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
     vec3 c=texture2D(image40,st+dir*pixel40).rgb;
     lo=min(lo,c);hi=max(hi,c);
    }
    float confidence=1.-smoothstep(.02,.07+.008*prev.w,abs(prev.w-old.a));
    #ifdef CENTERED_HISTORY
    // A subpixel sample on a thin rail alternates between the rail
    // and its background. Keep clipped coverage when the distant
    // scenery barely moves, never for a vehicle or a nearby surface.
    float still=(1.-moving)*smoothstep(8.,20.,prev.w)
     *(1.-smoothstep(.06,.68,length(flow/pixel40)));
    confidence=max(confidence,.96*still);
    #endif
    current=mix(current,clamp(old.rgb,lo,hi),confidence*(.81-.32*moving)*exp(-9.*length(flow)));
   }
  }
  gl_FragColor=vec4(current,-p.z);
 }`}))
 // Motion blur is resolved after history, so it never accumulates.
 function begin(src,q){
  active=q===2&&mode==='play'
  if(!active){if(stamp)reset();return}
  const key=[view,choice,src.width,src.height,garageOpen].join('/')
  C.updateMatrixWorld()
  if(stamp!==key||last.distanceTo(C.position)>6||rotation.angleTo(C.quaternion)>.6)reset()
  valid=!!stamp;stamp=key
  last.copy(C.position);rotation.copy(C.quaternion)
  savedProjection.copy(C.projectionMatrix)
  const i=frame%8
  const x=offset.x,y=offset.y
  offset.set([0,-.25,.25,-.375,.125,-.125,.375,-.4375][i],[0,.167,-.389,-.056,.278,-.278,.056,.389][i])
  u.jitter40.value.set((x-offset.x)/src.width,(y-offset.y)/src.height)
  if(options.taa){
   C.projectionMatrix.elements[8]+=2*offset.x/src.width
   C.projectionMatrix.elements[9]+=2*offset.y/src.height
   C.projectionMatrixInverse.copy(C.projectionMatrix).invert()
  }
 }
 function restore(){
  if(!active)return
  C.projectionMatrix.copy(savedProjection);C.projectionMatrixInverse.copy(savedProjection).invert()
 }
 function resolve(src){
  if(!active)return src.texture
  motion.static40.value.multiplyMatrices(vp,C.matrixWorld)
  let count=0
  for(const car of [hero,red,gold,...traffic]){
   if(!car.visible||count>=6)continue
   const old=previous.get(car),same=valid&&old&&old.tick===frame-1&&old.id===car.num&&old.pos.distanceTo(car.position)<10
   const entry=old||{world:mat(),pos:new T.Vector3()}
   const skin=car.rig?.shell?.matrixWorld??car.matrixWorld
   inv.copy(skin).invert()
   motion.local40.value[count].multiplyMatrices(inv,C.matrixWorld)
   motion.prior40.value[count].multiplyMatrices(vp,same?entry.world:skin)
   let j=count*4
   for(const w of Object.values(car.rig?.wheels||{}).slice(0,4)){
    const hub=w.userData.hub,a=hub.rotation.x
    const h=motion.hubs40.value[j++]
    localHub.multiplyMatrices(inv,hub.matrixWorld)
    const e=localHub.elements
    h.set(e[12],e[13],e[14],a)
    orient.setFromRotationMatrix(localHub).normalize()
    const prev=spin.get(hub)??{centre:h.clone(),orientation:orient.clone()}
    const radius=(w.userData.restRadius??w.position.y)+.007
    motion.axle493.value[j-1].set(e[0],e[1],e[2],radius*radius)
    motion.oldHubs12.value[j-1].copy(same?prev.centre:h).w=halfWidth[car.rig.index]
    const q=motion.toOld493.value[j-1]
    if(same)q.copy(orient).conjugate().premultiply(prev.orientation)
    else q.identity()
    h.w=same?prev.centre.w-a:0
    prev.centre.set(h.x,h.y,h.z,a);prev.orientation.copy(orient);spin.set(hub,prev)
   }
   while(j<(count+1)*4)motion.hubs40.value[j++].set(99,99,99,0)
   entry.tick=frame;entry.id=car.num;entry.pos.copy(car.position);entry.world.copy(skin)
   previous.set(car,entry);count++
  }
  motion.cars40.value=count;motion.spin40.value=true
  vp.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse)
  const out=buffers[frame%2]
  u.old40.value=buffers[1-frame%2].texture;u.image40.value=src.texture;u.depth40.value=src.depthTexture
  u.pixel40.value.set(1/src.width,1/src.height);u.reuse40.value=valid;u.taa40.value=options.taa
  frame++
  if(!options.taa)return src.texture
  out.setSize(src.width,src.height);R.setRenderTarget(out);R.render(scene,eye)
  return out.texture
 }
 return {motion,options,begin,restore,resolve,reset,get active(){return active},get valid(){return valid},get frame(){return frame}}
}
