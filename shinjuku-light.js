// World-space light sources shared by the R3 bake, paint and mist. Positions
// are in the first lap's frame. U and V are the half extents of the emitter.
function shinjukuSources(layout=shinjukuLots){
 const sources=[]
 const lampTints=[[1,.515,.196],[.37,.78,1],[.62,.84,1]]
 const rooms=[[1,.19,.085],[1,.77,.53],[.44,1,.87],[1,.28,.082],
  [1,.378,.155],[.29,.85,1],[.45,.68,1],[1,.52,.225],[.53,.67,1],
  [1,.716,.454],[.35,.17,1],[1,.64,.412],[1,.125,.043],[1,.034,.012],[1,.593,.384]]
 layout((key,at,m,tile)=>{
  const side=Math.sign(m.elements[2])
  function emit(type,x,y,z,w,h,color,power,reach,down=false){
   const p=new T.Vector3(x,y,z).applyMatrix4(m)
   const u=new T.Vector3(1,0,0).transformDirection(m).multiplyScalar(w*.5)
   const v=new T.Vector3(0,down?0:1,down?1:0).transformDirection(m).multiplyScalar(h*.5)
   sources.push({type,at,side,p:p.toArray(),u:u.toArray(),v:v.toArray(),color,power,reach})
  }
  if(key.startsWith('lamp')){
   const k=+key.slice(-1)
   emit('lamp',0,[7.382,7.306,9.077][k],[3.41,3.17,2.639][k],
    [.34,.69,.91][k],[1.36,1.51,1.28][k],lampTints[k],[101,108,136][k],21,true)
  }else if(key==='station'){
   for(const x of [-8.16,-4.75,-1.62,1.62,4.75,8.16]){
    emit('strip',x,8.377,0,.15,11.632,Math.abs(x)>7?[.25,.78,1]:[1,.53,.215],14,13,true)
   }
   emit('board',-3.557,12.11,7.345,4.2,2.84,[1,.143,.093],33,19)
   emit('blade',2.065,12.136,7.36,6.21,1.78,[1,.846,.59],42,18)
  }else if(key==='sunblade'){
   emit('blade',0,8.74,.94,1.77,8.93,[1,.32,.11],119,24)
  }else if(key==='arcLight'){
   emit('strip',0,4.07,2.77,15.46,.27,[.24,.8,1],36,15,true)
  }else if(key==='quay'){
   emit('blade',0,1.24,.1,15.8,.12,[.27,.85,1],18,12)
  }else if(key==='redDoor'){
   for(const side of [-1,1])emit('blade',side*2.18,1.88,.973,.064,3.44,[1,.019,.007],22,13)
  }else if(key==='entrance'){
   emit('window',.45,3.32,2.61,12,1.4,[.38,.83,1],92,19)
   emit('blade',-4.8,4.1,2.94,1.21,1.73,[1,.63,.1],29,14)
  }else if(['bistro','gallery','konbini','arcade','bank'].includes(key)){
   const bank=key==='bank',bar=key==='bistro'
   emit('window',0,2.37,bar?2.16:1.75,13.3,2.53,rooms[tile],bank?103:bar?86:69,20)
   if(bank)emit('board',0,4.479,2.223,15.78,.24,[1,.032,.011],tile===13?136:85,24)
   else if(bar)emit('blade',0,3.38,2.32,11,.6,[1,.145,.032],52,16)
   else if(key==='arcade')emit('blade',0,3.88,1.91,12,.44,[.28,.21,1],44,18)
  }
 })
 return sources
}


// The atlas follows the same bend as X() between 76 and 284 m. The road
// spans 22 m. Two directional lobes at car height and two higher levels
// span 36 m. Values are sqrt(linear irradiance / 3), plus sky visibility.
async function readShinjukuLight(extend=false){
 const [url,width,height,magic]=extend===10?['akasaka.bin.gz?v=42.19',98,1344,0x52414431]:
  extend===9?['waterfront.bin.gz?v=42.16',98,2688,0x52394431]:extend?['districts.bin.gz?v=42.13',98,3232,0x52384431]:
  ['shinjuku-light.bin.gz?v=42.8',128,2048,0x52334431]
 let raw=await modelBytes('./art/metro/'+url)
 if(new Uint8Array(raw)[0]===31)
  raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const header=new DataView(raw)
 if(raw.byteLength!==8+width*height*4||header.getUint32(0)!==magic||header.getUint16(4,true)!==width||header.getUint16(6,true)!==height)
  throw Error('Shinjuku light atlas version or size')
 // Restore lossless vertical and horizontal differences in place.
 const pixels=new Uint8Array(raw,8),stride=width*4
 for(let i=stride;i<pixels.length;i++)pixels[i]+=pixels[i-stride]
 for(let row=0;row<pixels.length;row+=stride)
  for(let i=row+4;i<row+stride;i++)pixels[i]+=pixels[i-4]
 const tex=new T.DataTexture(pixels,width,height)
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

function buildShinjukuLight(){
 const query=new URLSearchParams(location.search)
 if(!R.isWebGLRenderer||typeof shinjukuLots!=='function'||R.capabilities.maxTextures<12||
   ['r3','shinjuku','bake'].some(name=>query.get(name)==='0'))return null
 const off=new Set((query.get('r3no')||'').split(','))
 const uniforms={}
 const field=(k,value)=>{uniforms[k]={value};return value}
 const vectors=(k,n)=>field(k,Array.from({length:n},()=>new T.Vector4()))
 field('r3Map',null);field('r3On',0);field('r3Origin',0);field('r3Stop',0)
 Object.assign(uniforms,drivingLights.uniforms)
 const keys=vectors('r3Keys',16),hulls=vectors('r3Hulls',4)
 const incoming=field('r3Traffic',new T.Vector4()),hubs=field('r3Hubs',new T.Vector4())
 const others=vectors('r3Others',3),outputs=vectors('r3Outputs',3)
 const fixtures=vectors('r3Fixtures',16),radiance=vectors('r3Radiance',16),shape=vectors('r3Shape',16)
 const glow=vectors('r3Glow',6),stopAt=vectors('r3BrakeAt',4)
 const street=vectors('r3Street',8)
 const expanded=!!route8&&R.capabilities.maxTextures>=13&&R.capabilities.maxTextureSize>=3232
 const basis=expanded?districtShader():''
 const sources=shinjukuSources()
 field('r8Fade',0)
 const fade=uniforms.r8Fade
 let loadedAt=null,extraFailed=false
 if(expanded){
  field('r8Map',null)
  if(route9){
   uniforms.r9Map=route9.atlas
   uniforms.r9On=route9.enabled
   sources.push(...route9.lights)
  }
  prepareScene(async()=>{
   try{
    uniforms.r8Map.value=await readShinjukuLight(true)
    if(mode==='play')loadedAt=clock
    else fade.value=1
   }catch(error){extraFailed=true;console.warn('Using reference lighting',error)}
  })
  sources.push(...districtSources())
  if(route10){
   uniforms.r10Map=route10.atlas
   uniforms.r10On=route10.enabled
   uniforms.r10End=route10.end
   uniforms.r10Job=route10.show.job
   uniforms.r10Axis=route10.show.axis
   sources.push(...route10.lights)
   // Keep the same physical neighbours for the selection before and
   // after the lap change, including the near part of the next street.
   for(const lamp of sources.slice()){
    const shift=lamp.at>=3090?-LAP:lamp.at<=110?LAP:0
    if(shift)sources.push({...lamp,akasaka:true,at:lamp.at+shift,p:[lamp.p[0],lamp.p[1],lamp.p[2]-shift]})
   }
  }
 }
 const lamps=sources.filter(s=>s.type==='lamp')
 const overhead=sources.filter(s=>s.type==='lamp'||s.type==='strip'||s.type==='board')
 for(const src of sources){
  src.width=Math.hypot(...src.u)
  src.height=Math.hypot(...src.v)
  src.down=src.type==='lamp'||src.type==='strip'||src.v[1]===0
 }
 // Look up only the neighbouring sections for a light selection. The
 // source list within each bin keeps the bake's stable ordering, including
 // fixtures reaching around the corner or across the line on lap two.
 const bins=new Map(),empty=[]
 if(expanded)for(const list of [sources,lamps,overhead]){
  const buckets=new Map(),pad=list===lamps?38:list===sources?13:0
  for(const s of list){
   const z=s.p[2],r=s.reach+pad
   for(let j=Math.floor((z-r)/64);j<=Math.floor((z+r)/64);j++){
    if(!buckets.has(j))buckets.set(j,[])
    buckets.get(j).push(s)
   }
  }
  bins.set(list,buckets)
 }
 const nearby=(list,z)=>expanded?bins.get(list).get(Math.floor(z/64))||empty:list
 const lerp=(a,b,t)=>a+(b-a)*t
 const smooth=(a,b,t)=>{const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k)}
 const reference=s=>smooth(80,91,s)*(1-smooth(269,280,s))
 const region=s=>Math.max(reference(s),fade.value?districtAmount(s)*fade.value:0)
 function extension(){
  if(loadedAt!==null){
   if(mode!=='play'||clock<loadedAt||clock>=loadedAt+.42){fade.value=1;loadedAt=null}
   else fade.value=smooth(0,.42,clock-loadedAt)
  }
  return fade.value
 }
 let ready=false,failed=false,weight=0,pending=false,introduced=-1
 prepareScene(async()=>{
  try{
   uniforms.r3Map.value=await readShinjukuLight()
   ready=true
  }catch(error){failed=true;console.warn('Using standard street lights',error)}
 })
 // Evaluate both vertical lobes for the interior and for the environment fill.
 const left=new T.Vector4(),right=new T.Vector4(),band=new T.Vector3()
 function skyProbe(){
  // First-order, continuous left/right fill in the two existing probes.
  // The maps never allocate another light or a shadow pass in the race.
  for(const light of [weather.irradiance.env,weather.irradiance.inside]){
   if(!light.intensity)continue
   const c=light.sh.coefficients
   band.set(left.x+right.x,left.y+right.y,left.z+right.z).multiplyScalar(.185)
   c[0].lerp(band,weight)
   c[1].lerp(band.multiplyScalar(.47),weight)
   band.set(right.x-left.x,right.y-left.y,right.z-left.z).multiplyScalar(.183)
   c[3].lerp(band,weight)
   for(let j=2;j<9;j++)if(j!==3)c[j].multiplyScalar(1-weight)
  }
 }
 function sample(x,z,i,out){
  // Outside the reference street, blend the new probes against the
  // stock illumination only. The clamped edge of R3 is not a mountain.
  if(route10?.ready&&z>3120)z-=LAP
  const blend=fade.value?1-reference(z):0
  const t=z<128?z+LAP:z
  const cityMix=route10?.ready?Math.max(1-smooth(24,36,Math.min(Math.abs(z-416),Math.abs(z-2000))),
   smooth(2728,2752,t)*(1-smooth(3192,3208,t))):0
  const position10=z>360&&z<472?z+136:z>1944&&z<2056?z-1368:t-2712
  function read(extended,alpha){
   const harbor=extended===9
   const image=(extended===10?uniforms.r10Map:harbor?uniforms.r9Map:extended?uniforms.r8Map:uniforms.r3Map).value.image
   const w=extended?48:64,h=image.height/4,stride=image.width*4
   const px=clamp((x-X(z)-(extended?3:0))/(extended?42:36)*w+w*.5-.5,0,w-1.0001)
   const py=clamp((extended===10?position10/672:harbor?(z<1800?z-640:z-1440)/1344:extended?(z<1024?z+16:z-656)/1616:(z-76)/208)*h-.5,0,h-1.0001)
   const u=Math.floor(px),v=Math.floor(py),tx=px-u,ty=py-v
   const idx=(2*h+v)*stride+(u+w*i)*4,data=image.data
   for(let j=0;j<4;j++){
    const k=idx+j,l=k+stride
    const c=lerp(lerp(data[k],data[k+4],tx),lerp(data[l],data[l+4],tx),ty)/255
    const value=j===3?c:3*c*c
    out.setComponent(j,alpha===1?value:lerp(out.getComponent(j),value,alpha))
   }
  }
  if(blend<1)read(false,1)
  if(blend>0){
   const f=route9?.ready?smooth(648,672,z)*(1-smooth(1376,1400,z))+smooth(2232,2256,z):0
   if(cityMix<1){
    if(f<1)read(true,blend)
    if(f>0)read(9,f)
   }
   if(cityMix>0)read(10,cityMix)
  }
  return out
 }
 // Smooth only the optical response of airborne water near the edge
 // of the canopy. Actual shelter and glass droplets keep the race rules.
 function air(x,s,cover,fallback){
  if(route9?.ready&&localDist(s)>2200&&localDist(s)<2780){
   const a=localDist(s)
   return 1-smooth(2243,2261,a)*(1-smooth(2730,2749,a))
  }
  const nearRoof=Math.abs(localDist(s)-156)<=19||route10?.ready&&Math.abs(localDist(s)-2844)<=19
  if(!ready||!shinjuku?.ready||mode!=='play'||!nearRoof||Math.abs(cover.y-s)>25)return fallback
  return smooth(2.15,10.64,Math.abs((x-cover.x)*cover.z+(cover.y-s)*cover.w))
 }
 function cabin(blue,spill){
  spill.position.x=.5
  if(!weight)return
  const balance=right.x+right.y+right.z-left.x-left.y-left.z
  const side=smooth(-1.6,1.6,balance)
  spill.position.x=lerp(.5,side*1.6-.8,weight)
  spill.color.r=lerp(spill.color.r,lerp(left.x,right.x,side),weight)
  spill.color.g=lerp(spill.color.g,lerp(left.y,right.y,side),weight)
  spill.color.b=lerp(spill.color.b,lerp(left.z,right.z,side),weight)
  spill.intensity=lerp(spill.intensity,.33,weight)
  blue.intensity*=lerp(1,.17+.78*left.w,weight)
  if(route9?.ready){
   const a=localDist(d)
   if(a>664&&a<1376){
    const t=Math.min(...harborTowers.map(v=>Math.abs(a-v)))
    const cover=smooth(1.4,4.2,t)
    spill.intensity*=.42+.58*cover;blue.intensity*=.55+.45*cover
   }
   if(a>2224&&a<2752){
    const roof=smooth(2224,2277,a)*(1-smooth(2700,2752,a))
    const pool=.5+.5*Math.cos((a-4)*Math.PI/4)
    spill.intensity+=roof*(.07+.42*pool)
    blue.intensity*=1-roof*.51
   }
  }
 }

 // Pick area lights by incident energy, cross-fading the last candidate
 // against the first omitted one. A change in sort order is continuous.
 function rank(list,x,z,y,pad,back=pad){
  const selected=[]
  for(const s of nearby(list,z)){
   if(s.waterfront&&!route9.ready||s.akasaka&&!route10.ready||s.oldBay&&route10?.hasBay(s.at))continue
   const dx=s.p[0]-x,dz=s.p[2]-z,dy=s.p[1]-y
   const range=s.reach+(dz<0?pad:back)
   if(Math.abs(dz)>=range)continue
   const dist=Math.sqrt(dx*dx+dy*dy+dz*dz)
   if(dist>=range)continue
   const fade=1-smooth(range*.64,range,dist)
   let energy=s.power*fade/(7+dist*dist)
   if(!pad)energy*=s.type==='strip'?1.48:s.type==='board'?.4:1
   selected.push({s,energy,fade})
  }
  return selected.sort((a,b)=>b.energy-a.energy)
 }
 function keep(list,i,n){
  return list[n]?smooth(list[n].energy,list[n].energy*1.35+.00001,list[i].energy):1
 }
 function shadows(car,i){
  const h=hulls[i]
  const on=car===hero||car.visible,brake=i===0?uniforms.r3Stop.value:i===3?0:weather.u.brakes.value.getComponent(i)
  stopAt[i].set(car.position.x,car.position.z,brake,on?1:0)
  if(car.rig?.index===3&&on){
   const amount=uniforms.r3On.value*region(-car.position.z-uniforms.r3Origin.value)
   const power=car.rig.damage49?.light
   const lenses=car.rig.shell.parent.userData.brakes
   for(let j=0;j<2;j++)lenses[j].opacity=lerp(.32+.68*brake,.115+.35*brake,amount)*(power?.[j+2]??1)
  }
  if(car!==hero&&!car.visible){h.w=0;return}
  const pos=car.position,sedan=car.choice===3,ground=hill(-pos.z)
  h.set(sedan?.858:.975,sedan?2.14:2.21,sedan?1.31:1.16,Math.max(0,pos.y-ground))
  const list=rank(overhead,pos.x,pos.z+uniforms.r3Origin.value,ground+.54,0)
  for(let j=0;j<4;j++){
   const light=list[j],k=keys[i*4+j]
   k.w=0
   if(!light)continue
   const {s,energy}=light
   const power=Math.min(.76,energy*.56)*keep(list,j,4)
   k.set(s.p[0],s.p[1]-ground,s.p[2]-uniforms.r3Origin.value,s.color[0]>s.color[2]?-power:power)
  }
 }
 // Traffic is spaced 158 m apart. Only one oncoming car can enter
 // this 116 m lighting window. Its original plane glows stay elsewhere.
 function approach(){
  let best=58,actor=null
  for(const car of traffic){
   if(!car.visible)continue
   const gap=Math.abs(car.position.z+d)
   if(gap<best){best=gap;actor=car}
   const active=(1-smooth(41,58,gap))*uniforms.r3On.value*region(-car.position.z-uniforms.r3Origin.value)
   for(const [j,mat] of (car.userData.lightPools||[]).entries())
    mat.opacity=.8*(1-active)*(car.rig?.damage49?.light[j]??1)
  }
  incoming.w=stopAt[3].w=0
  for(let i=0;i<3;i++){
   const car=i===2?actor:fleet[i+1],pose=others[i]
   pose.w=0
   if(!car?.visible)continue
   const s=car.position
   const scale=(1-smooth(41,58,Math.abs(s.z+d)))*region(-s.z-uniforms.r3Origin.value)
   pose.set(s.x,s.z,-car.rotation.y,scale)
   const lamp=car.rig?.damage49?.light
   outputs[i].set(lamp?.[1]??1,lamp?.[0]??1,0,0)
   if(i!==2)continue
   shadows(car,3)
   incoming.copy(pose)
   const {wheel_fl:front,wheel_rl:rear}=car.rig.wheels
   hubs.set(Math.abs(front.position.x),front.position.z,Math.abs(rear.position.x),rear.position.z)
  }
 }
 // Reuse the two studio directionals for the dominant lobes. Averaging
 // the vectors avoids jumps in the specular response at light boundaries.
 function aim(light,side){
  const rgb=light.color.clone(),start=light.position.clone(),energy=light.intensity
  const to=new T.Vector3(),tint=new T.Color()
  return function(x,z,field){
   if(weight<=0.){
    light.color.copy(rgb);light.position.copy(start);light.intensity=energy
    return
   }
   to.set(side*.41,.47,0)
   const roadY=hill(z)
   for(const s of nearby(sources,-z)){
    if(s.waterfront&&!route9.ready||s.akasaka&&!route10.ready||s.oldBay&&route10?.hasBay(s.at))continue
    const dx=s.p[0]-x,dz=s.p[2]+z,dy=s.p[1]-roadY-.65
    if(Math.abs(dz)>s.reach)continue
    const dist=Math.sqrt(dx*dx+dy*dy+dz*dz)
    const w=s.power*(1-smooth(.6*s.reach,s.reach,dist))*smooth(-1.5,2.,dx*side)/(8+dist*dist)
    to.x+=dx*w;to.y+=dy*w;to.z+=dz*w
   }
   to.setLength(6)
   tint.setRGB(.069*field.w+field.x,.101*field.w+field.y,.134*field.w+field.z)
   const level=Math.max(.22,tint.r,tint.g,tint.b)
   light.color.copy(rgb).lerp(tint.multiplyScalar(1/level),weight)
   light.position.copy(start).lerp(to,weight)
   light.intensity=lerp(energy,.13+Math.min(1.34,.69*level),weight)
  }
 }
 const setKey=aim(streetKey,1),setRim=aim(streetRim,-1)
 function update(){
  const wide=extension()>0
  const base=wide?fieldOrigin(d):laps===2&&d>LAP/2?LAP:0,z=d-base
  const visible=ready&&shinjuku?.ready&&mode==='play'&&(wide?districtPresence(z):z>=-120&&z<344)
  // Joining a race over a slow connection should never switch the
  // entire street between two lighting states in a single frame.
  if(!visible){pending=mode==='play'&&(!ready||!shinjuku?.ready);introduced=-1}
  else if(pending){pending=false;introduced=clock}
  if(clock<introduced)introduced=-1
  const factor=introduced<0?1:smooth(0,.35,clock-introduced)
  uniforms.r3Origin.value=base
  uniforms.r3On.value=visible?factor*(wide?1:smooth(-70,16,z)*(1-smooth(300,344,z))):0
  weight=uniforms.r3On.value*region(z)
  if(weight){
   sample(hero.position.x,z,0,left)
   sample(hero.position.x,z,1,right)
   skyProbe()
  }
  streetSky.intensity=1.38*lerp(1,.23+.57*left.w,weight)
  setKey(hero.position.x,z,right)
  setRim(hero.position.x,z,left)
  weather.bounce.intensity*=1-weight
  if(!uniforms.r3On.value){
   for(const car of traffic)for(const [i,mat] of (car.userData.lightPools||[]).entries())
    mat.opacity=.8*(car.rig?.damage49?.light[i]??1)
   return
  }
  uniforms.r3Stop.value=brakeLightsOn()&&!flight?1:0
  const intensity=off.has('head')?0:lerp(48,1.75,weight)
  const power=hero.rig?.damage49?.light
  drivingLights.lamp.intensity=intensity*(power?.[0]??1)
  drivingLights.right.intensity=intensity*(power?.[1]??1)
  fleet.forEach(shadows)
  approach()
  const roadY=hill(z),list=rank(sources,hero.position.x,-z,roadY+1,13,6)
  for(let j=0;j<16;j++){
   const light=list[j],f=fixtures[j]
   f.w=0
   if(!light)continue
   const {s,fade}=light
   // The station lettering occupies a small fraction of its panel.
   // The fine shapes are already present in the reflected game geometry.
   const strength=s.akasaka&&s.type==='blade'?3.76:s.p[1]-roadY>10?.048:s.type==='strip'?2.17:s.type==='lamp'?3.5:s.type==='board'?2.34:.91
   const canopy=s.akasaka&&s.down&&s.at<2100&&s.at>300
   const gain=strength*fade*keep(list,j,16)*(canopy?.097+.213*uniforms.r10Job.value.x:1)
   f.set(s.p[0],s.p[1],s.p[2]-base,gain)
   radiance[j].set(...s.color,s.down?-s.height:s.height)
   shape[j].set(...s.u,s.width)
  }
  const mist=rank(lamps,hero.position.x,-z-15,roadY+4,22,5)
  const streetList=rank(lamps,hero.position.x,-z-19,roadY+4,38,18)
  for(let j=0;j<8;j++){
   const src=streetList[j],light=street[j]
   light.w=0
   if(!src)continue
   const {s,fade}=src
   const power=s.power*.01*fade*keep(streetList,j,8)
   light.set(s.p[0],s.p[1],s.p[2]-base,s.color[0]>s.color[2]?-power:power)
  }
  for(let j=0;j<6;j++){
   const light=mist[j],g=glow[j]
   g.w=0
   if(!light)continue
   const {s,fade}=light
   const energy=fade*keep(mist,j,6)
   g.set(s.p[0],s.p[1],s.p[2]-base,s.color[0]>s.color[2]?-energy:energy)
  }
 }

 // Three's fallback environment is a fixed cyan studio panorama. Keep
 // its fine gloss, but replace its overall colour and intensity by the
 // incident light where the surface actually is, including the wheels.
 function irradiance(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',`
   #include <lights_fragment_maps>
   #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
    if(r3On>0.){
     vec3 pos=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
     float k=r3Region(pos);
     if(k>0.){
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec4 field=r3Irradiance(pos,n.x);
      float foot=smoothstep(.02,.43,r3Relative(pos));
      vec3 energy=vec3(.11,.18,.27)*field.a+(.12+.46*field.rgb);
      vec3 response=energy*(.17+.83*foot);
      vec3 luma=vec3(.25,.62,.13);
      iblIrradiance=mix(iblIrradiance,vec3(dot(iblIrradiance,luma))*.26*response,k);
      radiance=mix(radiance,mix(radiance,vec3(dot(radiance,luma)),.89)*response*.73,k);
      #ifdef USE_CLEARCOAT
       clearcoatRadiance=mix(clearcoatRadiance,vec3(dot(clearcoatRadiance,luma))*response*.52,k);
      #endif
     }
    }
   #endif
  `)
 }
 function finish(m){
  if(m.userData.r3Finish||!m.isMeshStandardMaterial)return
  m.userData.r3Finish=true
  const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-r3-metal'
  m.onBeforeCompile=function(s,renderer){
   prior.call(this,s,renderer)
   Object.assign(s.uniforms,uniforms)
   s.fragmentShader=atlas+'\n'+s.fragmentShader
   irradiance(s)
  }
 }
 // The compact Priora stores the whole shell in a colour atlas. At High
 // the lenses and reflectors are distinct meshes. Work in the same car
 // space for both, preserving the existing ribbed glass and metal finish.
 function optics(m,compact){
  if(m.userData.r3Lens||!m.isMeshStandardMaterial)return
  m.userData.r3Lens=true
  const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
  const glass=m.name==='Glass'
  m.customProgramCacheKey=()=>key+'-r3-lamp-'+Number(compact)+'-'+Number(glass)
  m.onBeforeCompile=function(s,renderer){
   prior.call(this,s,renderer)
   Object.assign(s.uniforms,uniforms)
   s.vertexShader='varying vec3 r3Lens,r3World;\n'+s.vertexShader.replace('#include <project_vertex>',`
    r3Lens=${compact?'position.yzx':'vec3(-position.z,position.y,position.x)'};
    r3World=(modelMatrix*vec4(transformed,1.)).xyz;
    #include <project_vertex>`)
   if(glass)Object.assign(s.uniforms,streetRoad?.uniforms)
   s.fragmentShader=(glass?(streetRoad?.coat||'')+paint:atlas)+`
    varying vec3 r3Lens,r3World;
    uniform vec4 r3BrakeAt[4];
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
    float region=r3Region(r3World);
    if(region>0.){
     float stop=0.;
     for(int i=0;i<4;i++){
      vec4 c=r3BrakeAt[i];
      if(c.w>0.&&distance(c.xy,r3World.xz)<2.78)stop=max(stop,c.z);
     }
     vec3 q=vec3(abs(r3Lens.x),r3Lens.yz);
     vec3 color=outgoingLight;
     ${glass?`
      vec3 sight=normalize(vViewPosition);
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 ref=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
      float fres=pow(1.-clamp(dot(normal,sight),0.,1.),3.);
      color=r3Coat(color,r3World,n,ref,vec3(.002,.006,.008),fres,0.,.86);
      ${streetRoad?.coat?'color=r4Film(color,r3Lens,r3World,color,1.);':''}
     `:`
      if(q.z>1.865&&q.y>.41&&q.y<.785&&q.x>.474&&q.x<.832){
       float top=smoothstep(.633,.652,q.y+.103*(q.x-.55));
       float bottom=1.-smoothstep(.525,.54,q.y+.023*(q.x-.53));
       float flank=smoothstep(.711,.765,q.x);
       float lens=max(flank,max(top,bottom));
       ${compact?'lens*=smoothstep(.016,.09,diffuseColor.r-diffuseColor.g);':''}
       float cell=cos(461.*(q.y+.021*q.x))*(1.-smoothstep(.006,.013,fwidth(q.y)));
       float bar=1.-smoothstep(.014,.047,abs(q.y-.48+.036*(q.x-.56)));
       vec2 bulb=(q.xy-vec2(.584,.69))/vec2(.114,.071);
       float core=exp(-dot(bulb,bulb));
       float burn=(.031+.53*bar+.029*top+.065*core+(1.97*core+.35*top+.38*bar)*stop);
       vec3 red=vec3(1.,.005+.022*stop*core,.003+.013*stop*core);
       color*=mix(vec3(.67),vec3(.59,.18,.19),lens);
       color+=red*lens*burn*(.84+.16*cell);
      }
      if(q.z< -1.94&&q.x>.421&&q.x<.78&&q.y>.403&&q.y<.631){
       vec2 bulb=(q.xy-vec2(.645,.517))/vec2(.062,.063);
       vec2 inner=(q.xy-vec2(.535,.487))/vec2(.045,.044);
       float hot=exp(-dot(bulb,bulb)*1.12);
       float low=exp(-dot(inner,inner)*1.54);
       float spill=exp(-dot(bulb,bulb)*.25);
       color+=vec3(.69,.88,1.)*(.44*spill+6.6*hot+1.35*low);
       color*=vec3(1.-.025*hot,1.,1.);
      }
     `}
     outgoingLight=mix(outgoingLight,color,region);
    }
    #include <opaque_fragment>`)
   irradiance(s)
  }
 }

 const bounds=`
 ${basis}
 uniform float r3On,r3Origin;
 float r3Relative(vec3 p){
  #ifdef R8_BASIS
   return p.y-r8Bed(-p.z-r3Origin);
  #else
   return p.y;
  #endif
 }
 float r3Region(vec3 p){
  float s=-p.z-r3Origin;
  float k=smoothstep(80.,91.,s)*(1.-smoothstep(269.,280.,s));
  #ifdef R8_BASIS
   k=max(k,r8Weight(s));
  #endif
  return r3On*k;
 }`
 const atlas=bounds+`
 uniform sampler2D r3Map;
 vec2 r3Coord(vec3 p,float width){
  float s=-p.z-r3Origin;
  #ifdef R10_BASIS
   s=r10Local(s);
  #endif
  float x=p.x-21.*(1.-cos((s-35.)*.01495996502));
  return clamp(vec2(x/width+.5,(s-76.)/208.),vec2(.008,.002),vec2(.992,.998));
 }
 vec4 r3Field(vec3 p,vec2 offset,bool road){
  vec2 scale=road?vec2(1.,.5):vec2(.5,.25);
  vec4 a=vec4(0.);
  float blend=0.;
  #ifdef R8_BASIS
   float s=-p.z-r3Origin;
   #ifdef R10_BASIS
    s=r10Local(s);
   #endif
   if(r8Fade>0.)blend=1.-smoothstep(80.,91.,s)*(1.-smoothstep(269.,280.,s));
  #endif
  if(blend<1.)a=texture2D(r3Map,r3Coord(p,road?22.:36.)*scale+offset);
  #ifdef R8_BASIS
   if(blend>0.){
    float x=(p.x-r8Axis(s).x-3.)/(road?30.:42.)+.5;
    vec2 uv=vec2(clamp(x,.011,.989),r8Long(s))*scale+offset;
    vec4 b=vec4(0.);
    #ifdef R10_BASIS
     float city10=r10Mix(s);
     if(city10<1.){
    #endif
    #ifdef R9_BASIS
     float harbor=r9Mix(s);
     if(harbor<1.)
    #endif
     b=texture2D(r8Map,uv*vec2(96./98.,1.));
    #ifdef R9_BASIS
     if(harbor>0.){
      uv.y=r9Long(s)*scale.y+offset.y;
      b=mix(b,texture2D(r9Map,uv*vec2(96./98.,1.)),harbor);
     }
    #endif
    #ifdef R10_BASIS
     }
     if(city10>0.){
      uv.y=r10Long(s)*scale.y+offset.y;
      b=mix(b,texture2D(r10Map,uv*vec2(96./98.,1.)),city10);
     }
    #endif
    a=mix(a,b,blend);
   }
  #endif
  return vec4(3.*a.rgb*a.rgb,a.a);
 }
 vec4 r3Irradiance(vec3 p,float nx){
  return mix(r3Field(p,vec2(0.,.5),false),r3Field(p,vec2(.5,.5),false),.5+.5*nx);
 }`
 const beams=`
 uniform vec4 r3Others[3],r3Outputs[3];
 // Opposing traffic and the two rivals also light the road. Use the
 // bearing of each actor, including its yaw while passing or spinning.
 float r3Secondary(vec3 p){
  float energy=0.;
  for(int j=0;j<3;j++){
   vec4 lamp=r3Others[j];
   if(lamp.w==0.)continue;
   vec2 delta=p.xz-lamp.xy;
   vec2 forward=vec2(sin(lamp.z),-cos(lamp.z));
   float dist=dot(forward,delta)-2.15;
   if(dist<.1||dist>27.)continue;
   float x=dot(vec2(-forward.y,forward.x),delta);
   float width=.23+.22*dist;
   vec2 offset=(vec2(x)+vec2(-1.,1.)*(.642+.047*dist))/width;
   vec2 power=exp(-offset*offset*1.52);
   float taper=smoothstep(.15,2.7,dist)*(1.-smoothstep(14.,27.,dist));
   float height=1.-smoothstep(.41-.012*dist,.57-.009*dist,r3Relative(p));
   energy+=lamp.w*taper*dot(power,r3Outputs[j].xy)*height/(1.+dist*dist*.0075);
  }
  return energy;
 }
 ${drivingLights.glsl}`
 const road=atlas+beams+`
 uniform vec4 r3Keys[16],r3Hulls[4],r3Street[8],r3Traffic,r3Hubs;
 // Signed distance to a ray-swept box. The third separating axis is
 // essential when the shadow falls diagonally across a lane.
 float r3Box(vec2 p,vec2 extent,vec2 v,vec2 perp){
  vec2 dist=abs(p)-extent-abs(v);
  return max(max(dist.x,dist.y),abs(dot(p,perp))-dot(extent,abs(perp)));
 }
 vec3 r3Shade(vec2 w,vec2 q,mat2 rot,int i){
  vec4 h=r3Hulls[i];
  vec3 shade=vec3(1.);
  for(int j=0;j<4;j++){
   vec4 k=r3Keys[i*4+j];
   if(k.w==0.)continue;
   vec2 dir=rot*(k.xz-w)/max(.4,k.y);
   vec2 side=normalize(vec2(-dir.y,dir.x)+vec2(.0001));
   vec2 p=q+dir*h.w;
   float skirt=r3Box(p+dir*.447,h.xy-vec2(.034,.12),dir*.291,side);
   float roof=r3Box(p+dir*(h.z-.287)-vec2(0.,.105),vec2(h.x*.84,h.y*.545),dir*.279,side);
   float trunk=r3Box(p+dir*.73-vec2(0.,.55),vec2(h.x*.96,h.y*.68),dir*.16,side);
   float blur=.078+.055*length(dir)+h.w*.16;
   float hit=max(1.-smoothstep(-blur,blur,skirt),1.-smoothstep(-blur*1.9,blur*1.9,min(roof,trunk)));
   vec3 tint=k.w<0.?vec3(1.,.82,.52):vec3(.62,.91,1.);
   shade*=1.-hit*abs(k.w)*tint;
  }
  return shade;
 }
 // Microfacet response from the actual overhead sources. Anisotropy is
 // across / along the reflection axis. The underlying normals, paint,
 // water and tyre marks remain those of the original road.
 vec3 r3Glint(vec3 p,vec2 dent,float rough,float grain,float water,vec3 bedNormal){
  vec3 v=cameraPosition-p;
  float dist=length(v);
  if(dist>=54.)return vec3(0.);
  v/=max(dist,.001);
  vec2 a=normalize(v.xz+vec2(.0001));
  vec3 energy=vec3(0.);
  float spread=(.098+.081*rough-.063*water);
  vec2 tilt=dent*(.46-.18*water)+vec2(grain*.022);
  #ifdef R8_BASIS
   if(abs(bedNormal.y)>.5)tilt-=bedNormal.xz/bedNormal.y;
  #endif
  for(int j=0;j<8;j++){
   vec4 lamp=r3Street[j];
   if(lamp.w==0.)continue;
   vec3 d=lamp.xyz-p;
   float l=max(.1,length(d));
   vec3 h=d/l+v;
   vec2 slope=h.xz/max(.01,h.y)+tilt;
   vec2 d2=vec2(dot(slope,vec2(a.y,-a.x)),.58*dot(slope,a))/spread;
   float gloss=1./(1.+dot(d2,d2));
   vec3 tint=lamp.w<0.?vec3(1.,.51,.19):vec3(.39,.75,1.);
   energy+=tint*(abs(lamp.w)*gloss*gloss/(1.+.0022*l*l));
  }
  return energy*(1.-smoothstep(27.,54.,dist))*(.118+.39*water)*(.96+.48*grain-.41*rough);
 }
 vec3 r3Road(vec3 old,vec3 base,vec3 mirror,vec3 p,vec2 dent,float grain,float rough,float paint,float water,float stone,float damp,float k,vec3 bedNormal){
  vec4 baked=r3Field(p,vec2(0.),true);
  vec3 sky=vec3(.092,.188,.29)*baked.a+vec3(.028,.036,.055);
  vec3 direct=baked.rgb*(.47+.2*baked.a);
  #ifdef R10_BASIS
   // Paint directly into the asphalt so rain, roughness, cast shadows,
   // tyres and the actual timing line all share one depth sample.
   float along10=-p.z,delta10=min(abs(along10-3200.),abs(along10-6400.));
   vec2 aa10=clamp(fwidth(p.xz),vec2(.004),vec2(1.));
   if(r10Job.x+r10Job.w>0.){
    vec2 car10=r10Car(p);
    vec2 dist10=abs(car10);
    float field10=(1.-smoothstep(1.19,3.11,dist10.x))*(1.-smoothstep(3.57,6.78,dist10.y));
    direct+=r10Job.x*field10*vec3(.37,.545,.6);
    float line10=abs(car10.y+.39-(r10Job.y-.5)*6.06);
    float paint10=r10Job.y<0.?0.:1.-smoothstep(.049,.125+aa10.y,line10);
    direct+=field10*paint10*vec3(.068,2.26,2.71);
    float lamp10=exp(-.618*abs(car10.y+3.)-.47*dist10.x);
    direct+=r10Job.w*lamp10*vec3(.031,.892,.336);
   }
   if(r10On>0.&&delta10<11.){
    vec2 grid=vec2(p.x,along10)*1.25;
    vec2 odd=smoothstep(vec2(-.04),vec2(.04),sin(3.14159265*grid));
    float cells=abs(odd.x-odd.y);
    float keep=1.-smoothstep(.15,.83,max(aa10.x,aa10.y));
    float lip=1.-smoothstep(.077-aa10.y,.077+aa10.y,abs(delta10-.967));
    float stripe=1.-smoothstep(.78-aa10.y,.78+aa10.y,delta10);
    float mask=max(lip,stripe)*(1.-smoothstep(8.02,8.19,abs(p.x)));
    float white=max(lip,mix(.5,cells,keep));
    vec3 dye=mix(vec3(.012,.017,.024),vec3(.764,.77,.734),white);
    base=mix(base,dye*(.9+.38*grain+.07*stone),mask);
    paint=max(paint,mask);
    vec3 signal=abs(along10-r10End)<11.?vec3(.98,.056,.031):vec3(.048,.83,.68);
    direct+=signal*.411*exp(-abs(abs(p.x)-8.55)*.47-.181*delta10);
   }
  #endif
  vec3 casts=vec3(1.),tail=vec3(0.);
  float contact=1.;
  for(int i=0;i<4;i++){
   vec4 car=i==3?r3Traffic:footprints[min(i,2)];
   vec2 delta=p.xz-car.xy;
   if(car.w<=0.||dot(delta,delta)>110.)continue;
   mat2 rot=mat2(cos(car.z),-sin(car.z),sin(car.z),cos(car.z));
   vec2 local=rot*delta;
   vec4 hull=r3Hulls[i];
   float strength=i==3?car.w:1.;
   ${off.has('cast')?'':'casts*=mix(vec3(1.),r3Shade(p.xz,local,rot,i),strength);'}
   if(abs(local.x)<2.1&&abs(local.y)<3.15){
    vec4 axle=i==3?r3Hubs:axles42[min(i,2)];
    vec2 tire=local.y<0.?axle.xy:axle.zw;
    vec2 patchD=(vec2(abs(local.x),local.y)-tire)/(vec2(.13,.236)*contactSize12(i,local));
    float tyre=(1.-smoothstep(.41,2.,length(patchD)))*car.w*car.w;
    vec2 shell=abs(local)-hull.xy+vec2(.22,.38);
    float sd=length(max(shell,0.))+min(max(shell.x,shell.y),0.)-.19;
    float floorAO=(1.-smoothstep(-.28,.51,sd))*(1.-smoothstep(.02,1.3,hull.w));
    ${off.has('contact')?'':'contact*=mix(1.,(1.-.961*floorAO)*(1.-.98*tyre),strength);'}
   }
   if(local.y>1.75){
    float brake=i==0?stopGlow:i==3?0.:brakes[min(i,2)];
    float back=local.y-hull.y;
    float spread=abs(abs(local.x)-.674);
    float n=grain*(.034+.03*max(0.,back));
    float lobe=exp(-1.66*abs(back-.34)-2.9*spread);
    float width=.092+max(0.,back)*(.085+.08*rough);
    float longGlow=exp(-pow(abs(spread+n)/width,2.)-abs(back-.65)*mix(1.59,.48,damp));
    float trail=smoothstep(-.34,.51,back)*(lobe*(.65+.54*damp)+longGlow*(.29+1.32*water));
    tail+=vec3(1.,.015,.004)*(.052+.41*brake)*trail*car.w*(i==0?tail49(local.x):1.);
   }
  }
  float beams=r3Beam(p)+.37*r3Secondary(p);
  vec3 headlights=vec3(.108,.145,.164)*beams*(.54+.81*stone+.26*grain+.62*paint);
  float fres=1.-abs(dot(normalize(cameraPosition-p),bedNormal));
  float shine=fres*fres*(.22+.24*water)*(1.-paint*.78)*(.92-.53*rough+.26*grain);
  vec3 glossy=mirror*shine*(.36+.64*casts);
  ${off.has('glint')?'':'glossy+=r3Glint(p,dent,rough,grain,water,bedNormal)*casts*(1.-paint*.78)*smoothstep(.07,.53,baked.a);'}
  #ifdef R9_BASIS
   float s9=-p.z-r3Origin;
   if(r9On>0.&&s9>=640.){
    float shade=r9Shadow(s9,p.x-r8Axis(s9).x);
    sky*=1.-.7*shade;direct*=1.-.64*shade;glossy*=1.-.38*shade;
    float tunnel=r9Tube(s9);
    sky+=tunnel*vec3(.046,.05,.06);
    direct*=1.+.33*tunnel;
   }
  #endif
  vec3 col=base*(sky+direct*casts+vec3(.08*paint))+glossy+headlights;
  col+=tail*(.96+.62*grain+.29*stone);
  return mix(old,max(vec3(.00031,.00061,.00092),col*contact),k);
 }`

 // Reflect the luminous rectangles themselves in the clear coat. The rough
 // lobe spans the emitter's edges so narrow fixtures stay stable in motion.
 const paint=atlas+beams+`
 uniform vec4 r3Fixtures[16],r3Radiance[16],r3Shape[16];
 vec3 r3Coat(vec3 old,vec3 p,vec3 n,vec3 ref,vec3 base,float fres,float wet,float gloss){
  float k=r3Region(p);
  if(k<=0.)return old;
  vec4 fill=r3Irradiance(p,n.x);
  float sky=fill.a;
  vec3 spec=vec3(0.);
  float localRange=1.-smoothstep(14.,29.,length(p-cameraPosition));
  if(localRange>0.)for(int j=0;j<16;j++){
   vec4 lamp=r3Fixtures[j];
   if(lamp.w==0.)continue;
   vec3 d=lamp.xyz-p;
   if(dot(d,ref)<=0.)continue;
   vec4 shape=r3Shape[j],light=r3Radiance[j];
   vec3 u=shape.xyz/shape.w;
   vec3 v=light.w<0.?vec3(-u.z,0.,u.x):vec3(0.,1.,0.);
   vec3 face=cross(u,v);
   float cosine=-dot(face,ref);
   float distanceToPlane=-dot(face,d);
   if(cosine<=0.||distanceToPlane<=0.)continue;
   float t=distanceToPlane/max(.016,cosine);
   vec3 off=ref*t-d;
   // Clamp the closest approach to the two finite edges, including at a
   // grazing angle, then test distance to the reflected ray.
   vec3 to=d+u*clamp(dot(off,u),-shape.w,shape.w)+v*clamp(dot(off,v),-abs(light.w),abs(light.w));
   vec3 miss=to-ref*dot(ref,to);
   float blur=.032+t*(.011+.028*(1.-gloss));
   float r=dot(miss,miss)/(blur*blur);
   float fall=1./(1.+r);
   float highlight=fall*fall+.058/(1.+.048*r);
   if(light.w< -4.)highlight*=smoothstep(-.14,1.58,-light.w-abs(dot(off,v)));
   if(light.w>1.&&shape.w>5.){
    // Leave room for the dark shop mullions and window transoms in the
    // broad lobe. Fine reflections still come from the live cubemap.
    float x=dot(off,u),y=dot(off,v);
    float gap=abs(fract(x*.52+.5)-.5);
    float bays=smoothstep(.01,.13,gap);
    float rail=smoothstep(.028,.172,abs(y-.61));
    highlight*=.34+.51*bays*rail;
   }
   float side=smoothstep(-.082,.16,dot(n,d)/max(.1,t))*smoothstep(.0,.32,cosine);
   spec+=light.rgb*(lamp.w*highlight*side/(1.+.0022*t*t));
  }
  vec3 white=vec3(.39,.55,.72)*sky;
  float elevation=r3Relative(p);
  float upper=smoothstep(.15,.83,elevation);
  vec3 ambient=fill.rgb*vec3(.83,.78,.74)+white;
  vec3 lit=old*(.44+.4*sky+.24*fill.rgb)+base*ambient*(.06+.21*upper);
  float edge=smoothstep(.15,1.,abs(n.x))+.23*max(0.,n.y)+.42;
  lit+=ambient*edge*(.0035+.039*fres)*(.14+.86*upper);
  ${off.has('spec')?'':'lit+=spec*localRange*(.112+.79*fres+.065*wet)*gloss;'}
  if(elevation<1.){
   float beam=r3Beam(p)*max(0.,-dot(n.xz,r3Head.xz));
   float signal=beam+.57*r3Secondary(p);
   float whitePaint=max(max(base.r,base.g),base.b);
   lit+=(base+.09)*vec3(.49,.65,.79)*signal/(1.+.62*whitePaint*signal);
  }
  #ifdef R9_BASIS
   float s9=-p.z-r3Origin;
   if(r9On>0.&&s9>640.){
    float t=r9Tube(s9);
    if(t>0.){
     float band=pow(.5+.5*cos((s9-4.)*.785398),2.);
     vec3 tint=mix(vec3(.47,.78,1.),vec3(1.,.61,.26),r9Warm(s9));
     lit*=1.+t*(band*.38-.17);
     lit+=t*tint*band*(.036+.19*fres)*gloss;
    }else if(s9<1400.){
     lit*=1.-.56*r9Shadow(s9,p.x-r8Axis(s9).x)*smoothstep(.07,.87,elevation);
    }
   }
  #endif
  #ifdef R10_BASIS
   if(r10Job.x+r10Job.w>0.){
    vec2 body10=r10Car(p);
    float local10=1.-smoothstep(1.34,2.16,abs(body10.x));
    local10*=1.-smoothstep(2.87,3.91,abs(body10.y));
    float lobe10=.0028+.019*fres+.031*max(0.,ref.y)+.017*max(0.,n.y);
    vec3 fill10=mix(vec3(.47,.917,1.),vec3(1.,.693,.323),step(1000.,-p.z-r3Origin));
    lit+=local10*(gloss*.43+.57)*lobe10*(r10Job.x*fill10+r10Job.w*vec3(.02,.821,.33));
    if(r10Job.y>=0.){
     // Tilt the light sheet so that even a vertical tail is swept from
     // top to bottom. At road height its trace is the one in r3Road.
     float band10=abs(body10.y+.39-.516*elevation-(r10Job.y-.5)*6.06);
     float stripe10=1.-smoothstep(.043,.106,band10);
     float flare10=exp(-6.48*band10);
     float tint10=stripe10*.954+.215*flare10;
     lit*=1.-vec3(.996,.54,.48)*local10*max(stripe10,flare10);
     lit+=vec3(.002,.91,.722)*local10*tint10*(.618+.38*gloss+.49*fres);
    }
   }
  #endif
  return mix(old,lit,k);
 }`
 const city=atlas+beams+`
 vec3 r3Architecture(vec3 col,vec3 p,vec3 n,float chip,float ao,float rim){
  float k=r3Region(p);
  if(k<=0.||chip==7.)return col;
  float elevation=r3Relative(p);
  if(elevation>14.)return col;
  k*=1.-smoothstep(8.,14.,elevation);
  vec4 env;
  if(elevation<3.54){
   float side=r3Coord(p,36.).x;
   #ifdef R8_BASIS
    if(r8Fade>0.)side=.5+p.x-r8Axis(-p.z-r3Origin).x;
   #endif
   env=r3Field(p,vec2(.5*step(.5,side),.5),false);
   if(elevation>1.13)env=mix(env,r3Field(p,vec2(0.,.75),false),smoothstep(1.13,3.54,elevation));
  }else{
   env=r3Field(p,vec2(.5,.75),false);
   if(elevation<7.23)env=mix(r3Field(p,vec2(0.,.75),false),env,smoothstep(3.54,7.23,elevation));
  }
  vec3 scope=vec3(.51,.54,.56)+env.a*vec3(.14,.19,.31)+env.rgb*.316;
  vec3 light=col*scope+env.rgb*(.015+.054*rim)*ao;
  if(chip==8.||chip==11.)light=mix(col,light,.36);
  // The retroreflective chevrons are taller than the kerb studs.
  // Keep the entire enamel border in one lobe, including on an incline.
  float limit=1.4;
  #ifdef R8_BASIS
   if(-p.z-r3Origin>1370.&&chip==6.)limit=2.86;
  #endif
  if(elevation<limit){
   float incident=.16+.64*abs(dot(n.xz,r3Head.xz));
   float beam;
   if(chip==6.){
    vec3 incoming=normalize(r3Bulbs[0].xyz-p);
    float alignment=dot(incoming,normalize(cameraPosition-p));
    float retro=smoothstep(.845,.991,alignment);
    light*=.61+.17*rim;
    beam=(r3Project(p,0,retro)+r3Project(p,1,retro))*(.43+2.28*retro);
   }else beam=r3Beam(p)*(incident+.09);
   light+=(col+.13)*vec3(.78,.93,1.)*(beam+.25*r3Secondary(p));
  }
  return mix(col,light,k);
 }`
 const mist=bounds+beams+`
 uniform vec4 r3Glow[6];
 vec3 r3Scatter(vec3 p,float t,float rain){
  vec3 sum=vec3(0.);
  for(int j=0;j<6;j++){
   vec4 src=r3Glow[j];
   vec3 v=src.xyz-p;
   float height=max(0.,v.y);
   float radius=.33+.43*height;
   float f=1./(1.+dot(v.xz,v.xz)/(radius*radius));
   vec3 tint=src.w<0.?vec3(1.,.51,.196):vec3(.38,.76,1.);
   float cone=f*f*smoothstep(-.8,.29,v.y)*(1.-smoothstep(6.6,9.,v.y));
   // Backlit spray around each bulb disappears in dry air and under
   // shelter. The broader skirt uses the same six culled sources.
   ${query.get('mist14')==='0'?'':`float cloud=rain*rain/(1.+.53*dot(v,v));
   cone+=cloud*(.64+.65*f)*smoothstep(-2.1,.38,v.y);`}
   sum+=tint*abs(src.w)*cone;
  }
  float beam=r3Relative(p)<1.36?r3Beam(p):0.;
  vec3 fogTint=vec3(.023,.055,.091);
  #ifdef R9_BASIS
   float s9=-p.z-r3Origin;
   if(r9On>0.&&s9>2200.){
    float portal=1.-smoothstep(4.,35.,min(abs(s9-2256.),abs(s9-2736.)));
    fogTint=mix(fogTint,vec3(.07,.052,.034),r9Warm(s9));
    fogTint*=1.+portal*(.63+.75*rain);
   }
  #endif
  return sum*(.31+.46*rain)+fogTint*smoothstep(4.,38.,t)
   +vec3(.67,.83,1.)*beam*exp(-.039*t)*(.087+.84*rain);
 }`
 return {uniforms,road,paint,city,mist,bounds,basis,extension,get extraFailed(){return extraFailed},update,cabin,air,optics,finish,irradiance,
  get ready(){return ready},get failed(){return failed},get weight(){return weight}}
}
