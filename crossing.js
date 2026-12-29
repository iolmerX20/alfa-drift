// A coastal causeway after the rain. The deck, barriers, tyres and heading
// all use the same bend: a quadratic easing into two straight departures.
// Decode from the compressed bytes. Even after img.decode(), creating
// an 8192 px bitmap from the image element can block an entire race frame.
// WebKit may settle createImageBitmap asynchronously but still block
// several animation frames while decoding a large photograph. Transfer the
// result once, without redrawing or resampling the source in a canvas.
async function workerPhoto14(data){
 const work=async event=>{
  try{
   const image=await createImageBitmap(event.data,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
   postMessage(image,[image])
  }catch{postMessage(null)}
 }
 const url=URL.createObjectURL(new Blob(['onmessage=',work.toString()],{type:'text/javascript'}))
 let worker,timeout
 try{
  worker=new Worker(url)
  return await new Promise(resolve=>{
   worker.onmessage=e=>resolve(e.data)
   worker.onerror=e=>{e.preventDefault();resolve(null)}
   worker.onmessageerror=()=>resolve(null)
   timeout=setTimeout(()=>resolve(null),1800)
   worker.postMessage(data)
  })
 }finally{
  clearTimeout(timeout);worker?.terminate();URL.revokeObjectURL(url)
 }
}
async function endingBitmap(path){
 let url
 try{
  if(R.isWebGLRenderer&&typeof createImageBitmap==='function'){
   const response=await fetch(path,{priority:'low'})
   if(!response.ok)throw Error('Image '+response.status)
   const data=await response.blob()
   if(globalThis.navigator?.vendor?.startsWith('Apple')&&typeof Worker==='function'&&data.size>900000){
    const bitmap=await workerPhoto14(data).catch(()=>null)
    if(bitmap?.width&&bitmap?.height)return bitmap
   }
   try{return await textureBitmap(data)}
   catch{url=URL.createObjectURL(data)}
  }
  const image=await new T.ImageLoader().loadAsync(url||path)
  try{await image.decode?.()}catch{if(!image.naturalWidth)throw Error('Missing image')}
  return image
 }finally{if(url)URL.revokeObjectURL(url)}
}
function createCrossing(parent,panorama){
 const revision=typeof route9!=='undefined'&&route9
 const offset=t=>{const a=max(0,t-34);return a<40?a*a*.004:.32*(a-20)}
 const heading=t=>Math.atan(.008*min(40,max(0,t-34)))
 const swell={value:null},ready={value:0},coast=[]
 const atmosphere=new T.ShaderMaterial({
  uniforms:{skyMap:{value:panorama},waves:swell,ready},side:T.BackSide,depthWrite:false,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    gl_Position.z=gl_Position.w*.99998;
   }`,
  fragmentShader:`
   uniform sampler2D skyMap,waves;uniform float ready;
   varying vec3 ray;
   void main(){
    vec3 dir=normalize(ray);
    float h=asin(dir.y),a=atan(dir.x,-dir.z);
    // Keep the photographic ground below the mountains. Preserve the
    // blue sky overhead, grazing tangerine light and a pale solar core.
    float y=h-.082;
    float photoHeight=.099+.58*(y+sqrt(y*y+.00095));
    vec2 uv=vec2(fract(.617+a*.159155),1.-(.5-photoHeight*.26)*1.8285714);
    vec3 sky=texture2D(skyMap,uv).rgb;
    float sun=length(vec2(a+.095,h-.091));
    float edge=exp(-3.1*abs(a+.095));
    float above=smoothstep(.033,.51,h);
    vec3 haze=mix(vec3(.454,.229,.211),vec3(1.15,.481,.207),edge);
    haze*=.66+.34*smoothstep(-.25,.076,h);
    vec3 blue=mix(vec3(.307,.297,.35),vec3(.095,.185,.304),above);
    vec3 col=mix(haze,blue,smoothstep(-.05,.44,h));
    col*=.655+.60*sky;
    // Long, thin traces of cloud in the same breeze as the water.
    vec2 windUV=vec2(a*.55,h*3.65+a*.22);
    vec2 cirrus=texture2D(waves,windUV).rg-.5;
    float band=texture2D(waves,.46*windUV+.034*cirrus).b-.5;
    float veil=clamp(.42+1.95*band+.68*cirrus.r,0.,1.)*ready;
    col+=vec3(.19,.13,.11)*veil*smoothstep(.035,.22,h)*(.55+.65*edge);
    col+=vec3(.67,.29,.065)*exp(-sun*7.)+vec3(.57,.252,.084)*exp(-sun*22.);
    col+=vec3(2.5,2.31,1.7)*(1.-smoothstep(.0155,.018,sun));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 const dome=mesh(parent,new T.SphereGeometry(62,48,24),atmosphere,0,0,0)
 dome.frustumCulled=false;dome.renderOrder=-10
 // The distant shore is a transparent Cycles render. Its waterline sits at y=-5.
 const shoreMaterial=new T.ShaderMaterial({
  uniforms:{shoreMap:{value:null},bounds:{value:new T.Vector2(0,1)}},transparent:true,depthWrite:false,
  vertexShader:`varying vec2 tc;uniform vec2 bounds;
   void main(){tc=vec2(bounds.x+uv.x*bounds.y,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D shoreMap;varying vec2 tc;
   void main(){
    vec4 c=texture2D(shoreMap,tc);
    float haze=.045+.13*exp(-tc.y*6.);
    c.rgb=mix(c.rgb*vec3(.90,.84,.898),vec3(.83,.344,.202),haze);
    gl_FragColor=c;
    #include <colorspace_fragment>
   }`
 })
 // Keep the full-resolution shoreline. Padded tiles let us transfer its
 // 8 million pixels over separate frames without seams in the mip levels.
 async function shoreline(t){
  const image=t.image
  // Prepare a whole set before exposing any tile. A browser can support
  // ImageBitmap but decline cropping it. In that case retain the original.
  const count=image.close&&image.width>=8192?(R.capabilities.maxTextureSize<2080?8:4):1
  const width=image.width/count,tiles=[]
  if(count>1){
   try{
    for(let i=0;i<count;i++){
     const left=i?16:0,right=i<count-1?16:0,span=width+left+right
     const part=await createImageBitmap(image,i*width-left,0,span,image.height,{premultiplyAlpha:'none'})
     tiles.push({map:new T.Texture(part),x:left/span,w:width/span})
    }
   }catch{
    for(const {map} of tiles){map.image.close();map.dispose()}
    tiles.length=0
   }
  }
  if(tiles.length){image.close();t.dispose()}
  else tiles.push({map:t,x:0,w:1})
  tiles.forEach(({map,x,w},i)=>{
   const m=shoreMaterial.clone()
   map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;coast.push(map)
   m.uniforms.shoreMap.value=map;m.uniforms.bounds.value.set(x,w)
   mesh(parent,new T.PlaneGeometry(600/tiles.length,75),m,600*((i+.5)/tiles.length-.5),26.64,-220)
  })
 }
 async function details(){
  let data=await modelBytes('./art/viaduct.glb.gz')
  if(new Uint8Array(data)[0]===31){
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
   data=await new Response(stream).arrayBuffer()
  }
  const {scene}=await new FleetGLTF.GLTFLoader().parseAsync(data,'')
  for(const node of [...scene.children]){
   const root=node.name.startsWith('Below_')?underpass:parent
   root.add(node)
  }
  parent.userData.viaduct=true
 }
 // Load the bridge mesh with the track. Only the ending's background
 // images are deferred until the second half of a race.
 if(R.isWebGLRenderer)prepareDistrict(()=>details().catch(e=>console.warn('Bridge detail',e)))
 let requested=false,pending=0
 // Retry only failed assets on another race, never in every animation frame.
 function retry(){
  if(requested&&!pending&&(!coast.length||!swell.value)){
   requested=false;warmed.clear();step=0;waiting=[]
  }
 }
 function prepare(){
  if(requested||!R.isWebGLRenderer)return
  requested=true
  async function load(path,bind){
   pending++
   let t
   try{
    t=new T.Texture(await endingBitmap(path));t.needsUpdate=true
    await bind(t)
   }catch{t?.dispose()}
   finally{pending--}
  }
  if(!coast.length)load('./art/estuary.webp?v=2',shoreline)
  if(!swell.value)load('./art/swell.webp',t=>{
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;swell.value=t;ready.value=1
  })
 }
 const tidal=new T.WebGLRenderTarget(640,360)
 const water=new T.ShaderMaterial({
  uniforms:{time:{value:0},waves:swell,ready,sceneMap:{value:tidal.texture},fork9:revision?.enabled||{value:0}},
  vertexShader:`
   varying vec3 w; varying vec4 screen;
   void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=screen=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`
   varying vec3 w;varying vec4 screen;
   uniform float time,ready,fork9;uniform sampler2D waves,sceneMap;
   void main(){
    vec3 v=normalize(w-cameraPosition);
    vec2 p=w.xz;
    vec2 n=texture2D(waves,p/29.+time*vec2(.011,.026)).rg-.5;
    n+=.57*(texture2D(waves,p/8.4-time*vec2(.024,.043)).rg-.5);
    n+=.26*(texture2D(waves,p/2.5+time*vec2(.051,.036)).rg-.5);
    // Longer cross-swell modulates the small capillary ripples.
    n+=vec2(.048,.074)*sin(dot(p,vec2(.31,1.58))+time*1.63+.8*sin(p.x*.44));
    n+=vec2(-.024,.048)*cos(dot(p,vec2(-.61,2.4))-time*2.35);
    n*=ready;
    float d=distance(w,cameraPosition);
    float slope=.35+.65*smoothstep(0.,.42,-v.y);
    // The reflected camera's up vector is inverted around the water
    // plane. Screen Y therefore points opposite to the reflection UV.
    vec2 uv=screen.xy/screen.w*vec2(.5,-.5)+.5;
    float farWater=smoothstep(22.,187.,d);
    uv+=n*mix(vec2(.038,.094),vec2(.009,.017),farWater)*slope;
    vec3 echo=texture2D(sceneMap,clamp(uv,.002,.998)).rgb;
    float incidence=clamp(-v.y+n.y*.21,0.,1.);
    float fresnel=.135+.69*pow(1.-incidence,3.2);
    vec3 sea=mix(vec3(.012,.053,.086)+n.y*.048,echo*vec3(.61,.65,.78),fresnel);
    vec3 reflected=reflect(v,normalize(vec3(n.x*.206,1.,n.y*.398)));
    float delta=distance(reflected,normalize(vec3(-.095,.091,-1.)));
    sea+=vec3(1.,.51,.19)*(.32*exp(-delta*9.)+2.7*exp(-delta*43.));
    float t=max(0.,-w.z-34.),bend=t<40.?t*t*.004:.32*(t-20.);
    sea*=1.-.52*exp(-.38*max(0.,abs(abs(w.x)-bend-2.65)-2.65));
    float pier=clamp(58.+21.*floor((-w.z-47.5)/21.),58.,205.);
    float a=pier-34.;
    float radial=length(vec2(abs(w.x)-2.6-(a<40.?a*a*.004:.32*(a-20.)),w.z+pier));
    float foam=1.-smoothstep(1.7,3.8,radial+n.x*.72);
    sea+=vec3(.35,.38,.36)*foam*smoothstep(-.02,.36,n.y+.16*cos(radial*8.-time*2.));
    if(fork9>.5){
     // Fragment the inverted piers into narrow reflections on the swell.
     vec2 chop=vec2(.0016+n.x*.004,.009+n.y*.021)*(1.-.79*farWater);
     vec3 nearEcho=texture2D(sceneMap,clamp(uv+chop,.002,.998)).rgb;
     vec3 farEcho=texture2D(sceneMap,clamp(uv-chop,.002,.998)).rgb;
     vec3 blur=.54*echo+.23*(nearEcho+farEcho);
     float lee=exp(-.51*max(.0,abs(abs(w.x)-bend-2.65)-2.51));
     float radius9=length((vec2(abs(w.x)-2.6-(a<40.?a*a*.004:.32*(a-20.)),w.z+pier))*vec2(1.,.817));
     float curl=sin(10.*radius9+n.x*12.-time*2.7);
     float wake=(1.-smoothstep(1.54,4.38,radius9+.35*curl))*smoothstep(-.16,.41,n.y+curl*.17);
     sea=mix(sea,blur*vec3(.48,.57,.68)+vec3(.006,.026,.032),.18+.26*fresnel);
     sea*=1.-.26*lee-.17*exp(-.4*radius9);
     sea+=vec3(.33,.31,.25)*wake;
     // Keep a broken column of dawn light visible between the two spans.
     float glint=abs(reflected.x+.095);
     float path=exp(-glint*12.)*exp(-abs(reflected.y-.091)*3.);
     sea+=vec3(.88,.342,.071)*path*(.16+.91*smoothstep(-.06,.21,n.y+.16*n.x));
    }
    sea=mix(sea,vec3(.328,.211,.216),.31*smoothstep(72.,217.,d));
    gl_FragColor=vec4(sea,1.);
    #include <colorspace_fragment>
   }`
 })
 const bay=mesh(parent,new T.PlaneGeometry(620,400),water,0,-5,-20)
 bay.rotation.x=-pi/2
 const uniforms={
  swell,ready,mirrorMap:{value:reflection.texture},vp:{value:reflectedVP},stone:asphalt.uniforms.aggregate,
  normalTex:asphalt.uniforms.bumps,wet:asphalt.uniforms.roughTex,
  carA:{value:new T.Vector2()},carB:{value:new T.Vector2()}
 }
 const paving=new T.ShaderMaterial({
  uniforms,vertexShader:`
   varying vec3 w;varying vec4 projected;uniform mat4 vp;
   void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;projected=vp*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`
   varying vec3 w;varying vec4 projected;
   uniform float ready;uniform sampler2D swell,mirrorMap,stone,normalTex,wet;
   uniform vec2 carA,carB;
   float shadow(vec2 c){
    vec2 d=w.xz-c;
    d.x+=d.y*sign(c.x)*clamp((-c.y-34.)*.008,0.,.32);
    return 1.-smoothstep(.59,1.46,length(d/vec2(1.12,2.52)));
   }
   void main(){
    float t=max(0.,-w.z-34.),bend=t<40.?t*t*.004:.32*(t-20.);
    float u=abs(w.x)-bend;
    // The triangular gore is paved until the divider begins.
    if((u<0.&&t>12.)||u>5.3||t>187.)discard;
    vec2 tex=w.xz*.34;
    float patchiness=mix(.5,texture2D(swell,w.xz*.087).b,ready);
    float gravel=texture2D(stone,tex).r;
    float wetness=1.-texture2D(wet,tex*.43).r;
    vec2 grain=texture2D(normalTex,tex).rg-.5;
    float grit=texture2D(stone,tex*3.13).r;
    float track=1.-smoothstep(.14,.41,abs(abs(u-2.65)-.78));
    float pool=smoothstep(.14,.81,.45*wetness+.58*patchiness-.07*track);
    float dist=length(w-cameraPosition);
    vec2 uv=projected.xy/projected.w*.5+.5+grain*vec2(.018,.056)*clamp(23./dist,.26,1.);
    vec3 mir=texture2D(mirrorMap,uv).rgb*.54;
    mir+=.23*(texture2D(mirrorMap,uv+vec2(.001,.008)).rgb+texture2D(mirrorMap,uv-vec2(.001,.008)).rgb);
    float border=abs(u-4.91);
    float median=abs(u-.31);
    float marker=mix(step(4.3,mod(-w.z,7.)),1.,smoothstep(18.,31.,-w.z));
    float aa=clamp(.65*fwidth(u),.004,.34);
    float line=max(1.-smoothstep(.067-aa,.067+aa,border),marker*(1.-smoothstep(.056-aa,.056+aa,median)));
    if(u<.23&&t>0.&&t<12.)line=max(line,.65*step(.6,fract(.69*t-abs(w.x))));
    line*=.43+.57*smoothstep(.21,.54,patchiness*.65+grit*.35);
    vec3 col=vec3(.068,.073,.087)*(.48+.62*gravel+.43*patchiness)*(1.-.30*pool-.28*track);
    float seam=abs(mod(w.z+8.,21.)-10.5);
    float joint=1.-smoothstep(.034,.04+fwidth(w.z),seam);
    col*=.81+.52*grit;
    float stripe=abs(fract(w.z*.24+u*.06)-.5);
    float rumble=(1.-smoothstep(.032,.068,abs(u-4.67)))*(1.-smoothstep(.21,.29,stripe));
    col*=1.-.41*rumble*(1.-smoothstep(5.,29.,dist));
    col+=vec3(.13)*joint;
    col*=1.-.8*(1.-smoothstep(.009,.014+fwidth(w.z),seam));
    col+=mix(vec3(.68,.42,.12),vec3(.83,.78,.72),step(2.,u))*line*(.54+.5*gravel);
    float facing=clamp(abs(cameraPosition.y)/dist,0.,1.);
    col+=mir*(.094+pool*.315)*(1.-.6*line)*(1.-.55*facing);
    col+=vec3(.039,.017,.007)*pow(1.-facing,5.);
    col*=1.-.56*smoothstep(4.62,5.25,u);
    float cut=mod(-w.z+2.,4.)-2.;
    float rail=abs(u-4.25+.14*cut);
    col*=1.-.32*(1.-smoothstep(.008,.08,rail))*(1.-smoothstep(9.,42.,dist));
    col*=1.-.78*max(shadow(carA),shadow(carB));
    col=mix(col,vec3(.31,.244,.21),smoothstep(43.,214.,dist));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 const deck=mesh(parent,new T.PlaneGeometry(198,298),paving,0,0,-113)
 deck.rotation.x=-pi/2
 const steel=lit(0x807d7d),concrete=lit(0x514b48)
 const rim=lit(0xe4c49d)
 const matrices=[],foundations=[],underpass=group(parent)
 underpass.name='Below_structure'
 const rigging=[]
 function beam(sign,edge,y,width,height,material,start,end=222){
  const pos=[],idx=[]
  for(let t=start;t<=end;t+=2){
   const x=sign*(offset(t)+edge),n=pos.length/3
   for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]])pos.push(x+a*width*.5,y+b*height*.5,-t)
   if(n)for(let k=0;k<4;k++){
    const a=n+k,b=n+(k+1)%4;idx.push(a-4,b-4,b,b,a,a-4)
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx);geo.computeVertexNormals();material.side=T.DoubleSide
  mesh(y<0?underpass:parent,geo,material,0,0,0)
 }
 for(const s of [-1,1])for(const outer of [true,false]){
  const edge=outer?5.22:.075,start=outer?-20:46
  beam(s,edge,-.29,.21,.76,concrete,start)
  beam(s,edge,.53,.126,.21,steel,start)
  beam(s,edge,.36,.094,.065,steel,start)
  beam(s,edge,.665,.144,.069,steel,start)
  beam(s,edge,.09,.22,.12,concrete,start)
  beam(s,edge,.701,.131,.018,rim,start)
  for(let t=start;t<222;t+=4){
   const x=s*(offset(t)+edge)
   matrices.push(new T.Matrix4().makeScale(.09,.62,.103).setPosition(x,.32,-t))
   if(t%12===4||t%12===10)box(parent,0xff9836,x,.62,-t+.14,.12,.08,.08)
  }
 }
 // Columns and low shore headlands anchor both remote bridge ends.
 for(const side of [-1,1]){
  for(let t=58;t<220;t+=21){
   foundations.push(new T.Matrix4().makeScale(1.48,5.6,1.92).setPosition(side*(offset(t)+2.6),-2.91,-t))
  }
  // Twin outboard pylons and fan stays. Keep the centre open to the sunrise.
  const cables=[]
  for(const t of [96,174]){
   const x=side*(offset(t)+5.65)
   box(parent,concrete,x,9,-t,.86,18,1.35)
   box(parent,rim,x,9,-t+.69,.21,18,.035)
   box(parent,un(0xff6435),x,18.1,-t,.29,.2,.29)
   box(underpass,concrete,x,-2.61,-t,1.8,5.35,2.4)
   for(const dir of [-1,1])for(let i=0;i<8;i++){
    const anchor=t+dir*(6+i*3.35)
    const start=new T.Vector3(x,10+i*1.04,-t)
    const end=new T.Vector3(side*(offset(anchor)+5.32),.23,-anchor)
    if(revision){
     const delta=end.clone().sub(start),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize())
     rigging.push(new T.Matrix4().compose(start.clone().lerp(end,.5),q,new T.Vector3(.048,delta.length(),.048)))
    }
    cables.push(...start.toArray(),...end.toArray())
   }
  }
  const lines=new T.BufferGeometry()
  lines.setAttribute('position',new T.Float32BufferAttribute(cables,3))
  const legacy=new T.LineSegments(lines,new T.LineBasicMaterial({color:0x584842,transparent:true,opacity:.57}))
  legacy.name='Upper_legacy_stays';parent.add(legacy)
  for(let t=58;t<220;t+=21){
   box(underpass,concrete,side*(offset(t)+2.6),-.95,-t,5.17,.54,2.25)
  }
  beam(side,2.65,-.48,5.15,.84,concrete,46)
 }
 // The mirror must never see columns underneath the wet roadway.
 const piers=new T.InstancedMesh(cube,concrete,foundations.length)
 foundations.forEach((m,i)=>piers.setMatrixAt(i,m));underpass.add(piers)
 const posts=new T.InstancedMesh(cube,steel,matrices.length)
 matrices.forEach((m,i)=>posts.setMatrixAt(i,m));parent.add(posts)
 // The sunrise bridges use their own station system and warm materials.
 // The foot of a support belongs to the water pass only. The deck pass
 // may see the rail, the two cars and cables, never a drowned column.
 if(revision)prepareDistrict(async()=>{
  await revision.prepared
  if(!revision.ready)return
  const bases=new T.InstancedMesh(revision.models.Caisson,new T.MeshStandardMaterial({
   color:0xf7decd,vertexColors:true,metalness:.18,roughness:.72,side:T.DoubleSide
  }),foundations.length+4)
  bases.name='Below_R9_caissons'
  const upper=group(parent),lower=group(underpass)
  upper.name='Upper_R9_rigging';lower.name='Below_R9_bearings'
  const wires=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),lit(0x9c928a),rigging.length)
  rigging.forEach((m,i)=>wires.setMatrixAt(i,m))
  wires.name='Upper_R9_stays';upper.add(wires)
  for(const item of parent.children)if(item.name==='Upper_legacy_stays')item.visible=false
  const bearing=lit(0x384043),galvanised=lit(0x777a76),brass=lit(0xac6533)
  let index=0
  for(const s of [-1,1]){
   // Close the common, pre-split section below the two cars too.
   beam(s,2.65,-.48,5.3,.84,concrete,-34,46)
   for(let t=58;t<220;t+=21){
    const x=s*(offset(t)+2.6)
    bases.setMatrixAt(index++,new T.Matrix4().makeScale(1.39,1.56,1.28).setPosition(x,-4.951,-t))
    for(const n of [-1,1]){
     box(lower,bearing,x+1.69*n,-1.263,-t,.81,.41,1.06)
     box(lower,brass,x+1.69*n,-1.41,-t,.94,.096,1.23)
     box(lower,galvanised,x+2.49*n,-.69,-t,.21,.64,2.1)
     box(lower,bearing,x+.752*n,-3.23,-t,.086,1.58,1.77)
    }
   }
   for(const t of [96,174]){
    const x=s*(offset(t)+5.65)
    bases.setMatrixAt(index++,new T.Matrix4().makeScale(1.31,1.46,1.24).setPosition(x,-4.96,-t))
    for(const near of [-1,1]){
     box(upper,bearing,x,8.36,-t+near*.731,.38,16.56,.127)
     box(upper,0xffd49d,x,8.32,-t+near*.816,.093,16.39,.047)
     box(upper,brass,x,17.41,-t+near*.81,1.08,.41,.19)
    }
    for(const h of [2.41,7.44,12.67,16.63]){
     box(upper,galvanised,x,h,-t,1.38,.198,1.94)
     box(upper,brass,x,h-.14,-t,1.16,.085,1.81)
    }
   }
   for(let t=46;t<197;t+=4){
    const x=s*(offset(t)+.24)
    box(lower,bearing,x,-.89,-t,.31,.165,.49)
    if(t%12===10){
     const pin=box(upper,brass,s*(offset(t)+.131),.443,-t,.176,.78,.139)
     pin.rotation.y=-s*heading(t)
     box(upper,0xffc777,s*(offset(t)+.131),.899,-t,.141,.129,.124)
    }
   }
  }
  batchArchitecture(lower,true);batchArchitecture(upper,true)
  underpass.add(bases)
  // Real depth in front of the painted skyline. These are the cranes
  // and moored vessel already resident for Tokyo Bay. Keep the fairway open.
  const harbour=group(parent)
  harbour.name='Upper_R13_harbour'
  const iron=new T.MeshStandardMaterial({color:0xefcdc2,vertexColors:true,roughness:.68,metalness:.22,side:T.DoubleSide})
  const quay=lit(0x3b414d),fender=lit(0x252a30),light=un(0xffc480)
  const machinery=new T.InstancedMesh(revision.models.Portainer,iron,5)
  const cargo=[lit(0x854237),lit(0x335c62),lit(0x4d5c6c),lit(0x865a38)]
  let crane=0
  for(const side of [-1,1]){
   const depth=side<0?-205:-212
   box(harbour,quay,side*28.5,-4.76,depth,26,1.93,9.4)
   box(harbour,steel,side*28.5,-3.82,depth+4.65,26,.18,.27)
   for(let j=0;j<13;j++){
    const x=side*(16+j*2)
    box(harbour,fender,x,-4.38,depth+4.78,.37,1.4,.21)
    if(j%2)box(harbour,light,x,-3.68,depth+4.74,.29,.14,.13)
   }
   for(let j=0;j<9;j++){
    const x=side*(17.2+j*2.73)
    for(let k=0;k<(j%4===1?2:1);k++)box(harbour,cargo[(j+3*k)%4],x,-3.31+k,depth-2.9,2.57,.97,1.12)
   }
   for(let j=0;j<(side<0?2:3);j++){
    const a=side*(21.5+6.4*j),k=(side<0?.34:.27)+.014*j
    const m=new T.Matrix4().makeRotationY(1.24+side*.08)
    m.scale(new T.Vector3(k,k,k)).setPosition(a,-3.79,depth+1.6)
    machinery.setMatrixAt(crane++,m)
   }
  }
  const vessel=mesh(parent,revision.models.Feeder,iron,-28,-4.98,-197.4)
  vessel.name='Upper_R13_mooring';vessel.rotation.y=1.56;vessel.scale.setScalar(.236)
  // Matte concrete. The reflective street material would turn this
  // entire wharf into a white rectangle under the rising sun.
  batchArchitecture(harbour,true)
  for(const o of harbour.children)if(o.material.isMeshStandardMaterial){
   o.material.roughness=.91;o.material.metalness=.045
  }
  harbour.add(machinery)
 })
 // Reflective direction markings on the median crash cushion.
 const marker=tex(128,96,g=>{
  g.fillStyle='#ffae30';g.fillRect(0,0,128,96);g.strokeStyle='#161316';g.lineWidth=15
  for(const s of [-1,1]){g.beginPath();g.moveTo(64+s*8,6);g.lineTo(64+s*38,48);g.lineTo(64+s*8,90);g.stroke()}
 })
 // Bolted, ribbed crash attenuator. Keep the nose ahead of the split.
 const rubber=lit(0x28282c),orange=lit(0xeb8718)
 box(parent,rubber,0,.395,-46.92,1.08,.786,3.04)
 for(let j=0;j<6;j++)box(parent,orange,0,.404,-45.67-.464*j,1.097,.805,.34)
 panel(parent,marker,0,.41,-45.385,1.045,.747)
 box(parent,steel,0,.821,-46.97,.91,.022,2.94)
 const nightFog=S.fog,sunFog=new T.FogExp2(0xc29d8c,.0077)
 const lights=S.children.filter(o=>o.isLight)
 const saved=lights.map(o=>[o.color.clone(),o.intensity,o.position.clone()])
 // Reapply after the street-light controller clears the night uniforms.
 function daylight(){
  streetSky.color.set(0xffe7da);streetSky.intensity=1.33
  streetKey.color.set(0xffc18a);streetKey.intensity=3.92;streetKey.position.set(-1,1.58,-8)
  streetRim.color.set(0xa6c7ee);streetRim.intensity=.73;streetRim.position.set(4,6,3)
 }
 function set(enabled){
  S.fog=enabled?sunFog:nightFog
  if(enabled){
   prepare();daylight()
  }else lights.forEach((o,i)=>{o.color.copy(saved[i][0]);o.intensity=saved[i][1];o.position.copy(saved[i][2])})
  if(!enabled)streetSampler.value=probeMap.texture
  probeReady=false;probeFace=0
 }
 let distanceToFocus=15
 const smooth=a=>{a=clamp(a,0,1);return a*a*(3-2*a)}
 // Use the inside of each lane beyond the divider. This leaves the
 // outboard lighting brackets clear of the roof even in portrait.
 const lane=s=>2.49+offset(s)-.63*smooth((s-46)/32)*(1-smooth((s-96)/26))
 const steering=s=>Math.atan((lane(s+.25)-lane(s-.25))*2)
 function move(elapsed){
  const t=6+14.2*elapsed
  // The other driver catches up before the divider, then takes a slight lead.
  const lead=-2.9+3.1*smooth(elapsed/1.94)+3.6*smooth((elapsed-2.85)/3.45)
  for(const [car,sign] of [[hero,-1],[rivalCar,1]]){
   const s=t+(sign===1?lead:0)
   car.position.set(sign*lane(s),0,-s)
   car.rotation.set(0,-sign*steering(s),0)
   driveWheels(car,s,sign*(steering(s+2.5)-steering(s)))
  }
  // Begin above the player's left shoulder. Centre the divide on the
  // reply, track both departures and settle before the final piano decay.
  const u=elapsed,narrow=clamp((1.34-C.aspect)/.96,0,1)
  const turn=smooth(u/3.38),open=smooth((u-2.7)/3.32)
  const rise=smooth((u-4.64)/3.33),release=smooth((u-5.41)/2.54)
  const viewAngle=44+4*open-3.5*release+narrow*(21-10*release)
  const altitude=11.55+3.24*smooth((u-1.58)/4.17)+(22.9+9*narrow)*rise
  const trail=6.9+6.2*smooth((u-1.3)/3.79)+(26.8+9*narrow)*smooth((u-3.7)/4.33)
  // Frame a complete car envelope, not just the wheel centres. The soft
  // maximum avoids an abrupt change in camera speed on a narrow display.
  const tail=clamp(u-5.26,0,1.52)
  const spread=6+14.2*(min(u,5.26)+tail-tail*tail/3.04)
  const width=offset(spread+max(lead,0)+2.9)+4.02+.63*(1-turn)
  const slack=width/(C.aspect*Math.tan(viewAngle*pi/360)*.87)+1.5-Math.hypot(altitude,trail)
  const extra=(slack+Math.hypot(slack,2.1))*.5*(1-release)
  const height=altitude+extra*.901,gap=trail+extra*.492
  const yaw=(.32-.16*narrow)*(1-turn)-(.013+.063*narrow)*release
  const coastTime=clamp(u-6.27,0,1.90)
  const station=6+14.2*(min(6.27,u)+coastTime-coastTime*coastTime/3.8)+11.4*smooth((u-5.74)/2.38)
  const focus=station+.5*lead-.72+1.25*turn+1.7*open
  const pitch=Math.atan2(height-.76,gap)*(1-release)+(.043+.026*narrow)*release
  C.position.set(-sin(yaw)*gap,height,-focus+cos(yaw)*gap)
  C.lookAt(C.position.x+sin(yaw)*cos(pitch),height-sin(pitch),C.position.z-cos(yaw)*cos(pitch))
  sunFog.density=.0049*min(1,68/(gap+height*.45))
  distanceToFocus=Math.hypot(height-.73,gap)*(1-release)+145*release
  grade.phase.value=release
  water.uniforms.time.value=elapsed
  uniforms.carA.value.set(hero.position.x,hero.position.z)
  uniforms.carB.value.set(rivalCar.position.x,rivalCar.position.z)
  return viewAngle
 }
 function reflectDeck(){
  if(!R.isWebGLRenderer)return
  daylight()
  const forward=C.getWorldDirection(new T.Vector3())
  mirror.position.copy(C.position);mirror.position.y*=-1;forward.y*=-1
  mirror.lookAt(forward.add(mirror.position));mirror.projectionMatrix.copy(C.projectionMatrix);mirror.updateMatrixWorld()
  reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  deck.visible=bay.visible=underpass.visible=false
  try{
   if(!probeReady&&face14===6&&sunrise&&sunrise.renderTarget.width===probeMap.width){
    streetSampler.value=sunrise.renderTarget.texture;probeReady=true
   }
   if(!probeReady){
    hero.visible=rivalCar.visible=false
    probe.position.copy(hero.position);probe.position.y=1.1
    probe.update(R,S);probeReady=true
    hero.visible=rivalCar.visible=true
   }
   R.setRenderTarget(reflection);R.render(S,mirror)
   // Reflect across y=-5. The underside is visible only in this pass.
   mirror.position.y-=10
   underpass.visible=true
   // The solid underside occludes vehicles from below the split.
   // Preserve the actual two vehicle silhouettes above the outer rail.
   hero.visible=rivalCar.visible=!!revision?.ready
   R.setRenderTarget(tidal);R.render(S,mirror)
  }finally{R.setRenderTarget(null);deck.visible=bay.visible=underpass.visible=hero.visible=rivalCar.visible=true}
 }
 // Reuse the race colour and depth attachments. Focus tracks the shared
 // plane of both cars, then the vanishing point between the two bridges.
 const finishPass=new T.Scene(),grade={
  picture:{value:null},depth:{value:null},pixel:{value:new T.Vector2()},
  lens:{value:new T.Vector4()},phase:{value:0}
 }
 const resolve=new T.ShaderMaterial({uniforms:grade,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D picture,depth;
   uniform vec2 pixel;
   uniform vec4 lens;
   uniform float phase;
   float linearZ(vec2 p){
    return lens.x*lens.y/(lens.y-texture2D(depth,p).r*(lens.y-lens.x));
   }
   void main(){
    float z=linearZ(st);
    float defocus=abs(1.-lens.z/z);
    float radius=clamp((defocus-.28)*2.5,0.,2.7)*lens.w;
    vec3 base=texture2D(picture,st).rgb;
    // A small edge filter on fine cables, an aperture only off the focal plane.
    vec3 sum=vec3(0.);
    float weight=0.;
    vec2 v=vec2(.966,.259);
    for(int i=0;i<8;i++){
     vec2 tap=st+v*pixel*clamp(radius,.62,3.6);
     vec3 c=texture2D(picture,tap).rgb;
     float w=1.+min(dot(c,vec3(.21,.72,.07)),1.5)*.28;
     sum+=c*w;weight+=w;
     v=mat2(.707107,.707107,-.707107,.707107)*v;
    }
    vec3 col=mix(base,sum/weight,mix(.46,.86,smoothstep(.5,1.9,radius)));
    // Keep highlights luminous without clipping the warm edge of the clouds.
    col*=mix(vec3(.99,.98,1.015),vec3(1.06,.997,.955),phase);
    col=max(vec3(0.),col-.006);
    vec3 bright=max(col-.59,vec3(0.));
    col=min(col,vec3(.59))+bright/(1.+bright*1.78);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`})
 mesh(finishPass,new T.PlaneGeometry(2,2),resolve)
 function present(target,eye){
  grade.picture.value=target.texture;grade.depth.value=target.depthTexture
  grade.pixel.value.set(1/target.width,1/target.height)
  grade.lens.value.set(C.near,C.far,distanceToFocus,clamp(target.height/800,.5,1.4))
  R.render(finishPass,eye)
 }
 // Warm the two mirror layers and the final colour pass in small batches
 // during the second half. Reuse the race environment and light counts:
 // otherwise the renderer compiles a second set of vehicle shaders.
 const preview=new T.Scene(),scout=new T.PerspectiveCamera(46,16/9,.1,350)
 preview.fog=sunFog;preview.environment=S.environment
 scout.position.set(0,12,1);scout.lookAt(0,0,-7)
 const uploads=new WeakSet(),warmed=new Set()
 let waiting=[],lastWarm=0,step=0,partyLinked=false
 // R14. The bridge, fog and morning light at t=0 are independent of
 // either driver. Capture the empty crossing a face at a time while both
 // cars are still on the night course. Keep the live paint cube untouched.
 let sunrise=null,face14=0
 function clearSunrise(){
  if(sunrise)streetSampler.value=probeMap.texture
  sunrise?.renderTarget.dispose();sunrise=null;face14=0;probeReady=false
 }
 R.domElement?.addEventListener?.('webglcontextrestored',clearSunrise)
 function prelight(){
  if(sunrise&&sunrise.renderTarget.width!==probeMap.width)clearSunrise()
  if(face14<0||face14>=6||pending||mode!=='play'||!parent.userData.viaduct||
     !coast.length||!swell.value||!probe.updateCoordinateSystem||!R.coordinateSystem)return
  const target=R.getRenderTarget(),density=sunFog.density
  const visible=[parent,bay,deck,underpass].map(o=>o.visible)
  const state=lights.map(o=>[o.color.clone(),o.intensity,o.position.clone()])
  try{
   if(!sunrise){
    const map=new T.WebGLCubeRenderTarget(probeMap.width,{minFilter:T.LinearFilter,generateMipmaps:false})
    sunrise=new T.CubeCamera(.25,96,map)
    sunrise.position.set(-lane(6),1.1,-6)
    sunrise.coordinateSystem=R.coordinateSystem
    sunrise.updateCoordinateSystem()
    sunrise.updateMatrixWorld(true)
   }
   sunFog.density=.0049
   daylight()
   parent.visible=true;bay.visible=deck.visible=underpass.visible=false
   preview.children.push(parent)
   try{
    R.setRenderTarget(sunrise.renderTarget,face14)
    R.render(preview,sunrise.children[face14])
    face14++
   }finally{preview.children.pop()}
  }catch(error){
   // A quick approach or a failed preload still uses the full live probe.
   face14=-1
   sunrise?.renderTarget.dispose();sunrise=null
   console.warn('Crossing preview',error)
  }finally{
   R.setRenderTarget(target)
   ;[parent,bay,deck,underpass].forEach((o,j)=>o.visible=visible[j])
   sunFog.density=density
   lights.forEach((o,i)=>{o.color.copy(state[i][0]);o.intensity=state[i][1];o.position.copy(state[i][2])})
  }
 }

 function warm(){
  if(!requested||!R.isWebGLRenderer||!R.compile||!R.info?.programs)return
  const now=performance.now()
  if(now-lastWarm<25)return
  lastWarm=now
  for(const t of [swell.value,...coast,plateScene.image&&plateScene,staging.toastMap,
    portalEnabled&&filmRequested&&movie.readyState>=2&&portalVideo]){
   if(!t||uploads.has(t))continue
   uploads.add(t)
   if(t===portalVideo)t.needsUpdate=true
   R.initTexture?.(t)
   return
  }
  const hdr=weather.hdr
  // On a short approach, prepare the bridge first. The reserve table
  // can also link during the split if its photograph failed to arrive.
  const spare=patioFailed&&!partyLinked&&(warmed.has(hdr)||mode==='split'&&storyStart!==null)
  if(!spare&&!waiting.length&&(warmed.has(hdr)||pending&&step>=2)){
   if(warmed.has(hdr))prelight()
   return
  }
  if(!preview.children.length)preview.children.push(...S.children.filter(o=>o.isLight))
  if(waiting.length){
   const p=waiting.at(-1)
   if(p.isReady&&!p.isReady())return
   p.getUniforms();p.getAttributes();waiting.pop()
   return
  }
  // A remote rival can stay outside the full-size reflection for the
  // entire approach. On SDR, the road mirror then needs different vehicle
  // shaders from the main view. Queue their already linked programs as well
  // if the grid countdown did not finish priming them.
  let deferred
  if(!hdr&&step===3&&!spare&&R.properties?.get&&R.extensions?.has?.('KHR_parallel_shader_compile')){
   deferred=new Set()
   const visit=o=>{
    if(!o.material)return
    const materials=Array.isArray(o.material)?o.material:[o.material]
    for(const m of materials){
     const variants=R.properties.get(m).programs
     if(variants)for(const p of variants.values())if(!primedBindings.has(p))deferred.add(p)
    }
   }
   for(const actor of [red,gold])if(actor?.visible)actor.traverseVisible(visit)
  }
  const target=R.getRenderTarget(),count=R.info.programs.length
  try{
   if(spare){
    if(!buildSpareParty(true))return
    table.visible=true
    try{R.compile(table,C,preview)}finally{table.visible=false}
    partyLinked=true
    waiting=R.info.programs.slice(count)
    return
   }
   if(step===0){
    R.setRenderTarget(tidal)
    primeMaterials(parent,scout,preview)
   }else if(step===1){
    if(hdr)R.compile(finishPass,scout)
    else primeMaterials(parent,scout,preview)
   }else if(step===2){
    // Include the small lamp in front of the photograph during linking.
    patio.visible=true
    try{R.compile(patio,C,preview)}finally{patio.visible=false}
   }else{
    // On High, warm both the deck and water along with the bridge.
    // They sample the road and tidal mirrors, so the destination must be
    // independent. Other levels keep the lighter structure-only pass.
    const scratch=hdr&&metro.quality===2?new T.WebGLRenderTarget(4,4):null
    const visible=parent.visible
    parent.visible=true;bay.visible=deck.visible=!!scratch
    preview.children.push(parent)
    try{R.setRenderTarget(scratch||tidal);R.render(preview,scout)}
    finally{
     preview.children.pop();parent.visible=visible;bay.visible=deck.visible=true
     if(scratch){R.setRenderTarget(target);scratch.dispose()}
    }
    warmed.add(hdr);step=-1
   }
   step++
   waiting=R.info.programs.slice(count)
   if(deferred?.size)waiting.unshift(...deferred)
  }finally{R.setRenderTarget(target)}
 }
 // Canvas2D uses the same eye, road coordinates, steering and scene clock
 // as the GPU. Do not integrate another animation off performance.now().
 function paint(g,w,h){
  C.updateMatrixWorld()
  const matrix=new T.Matrix4().multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse)
  const v=new T.Vector4(),time=water.uniforms.time.value
  function project(x,y,s){
   v.set(x,y,-s,1).applyMatrix4(matrix)
   return v.w>.15?[(1+v.x/v.w)*w/2,(1-v.y/v.w)*h/2]:null
  }
  function face(color,...points){
   if(points.includes(null))return
   g.beginPath();for(const p of points)g.lineTo(...p)
   g.fillStyle=color;g.fill()
  }
  const sun=project(C.position.x-95,C.position.y+91,1000-C.position.z)
  const horizon=clamp(project(0,-5,220)?.[1]??-h,-h,h)
  const glowX=sun?.[0]??w*.45
  const sea=g.createLinearGradient(0,horizon,0,h)
  sea.addColorStop(0,'#a68277');sea.addColorStop(.38,'#456179');sea.addColorStop(1,'#1d374d')
  g.fillStyle=sea;g.fillRect(0,0,w,h)
  for(let j=1;j<=240;j++){
   const r=(j*.618034)%1,y=horizon+(h-horizon)*r
   if(y<0)continue
   const x=w*((j*.57291+.006*time)%1)
   g.fillStyle='#f5bb791f';g.fillRect(x,y,w*.028,1)
   const dx=h*(.015+.12*r)*cos(17.1*j+.7*sin(2*time+j))
   g.fillStyle='rgba(255,192,115,'+(.8-.69*r)+')'
   g.fillRect(glowX+dx,y,h*(.006+.033*r),1.2+sin(j+time*2))
  }
  if(horizon>0){
   const sky=g.createLinearGradient(0,horizon-h*.76,0,horizon)
   sky.addColorStop(0,'#767e9e');sky.addColorStop(.65,'#f8b582');sky.addColorStop(1,'#d88c78')
   g.fillStyle=sky;g.fillRect(0,0,w,horizon)
   if(sun){
    const disc=g.createRadialGradient(...sun,1,...sun,h*.38)
    disc.addColorStop(0,'#fff4be');disc.addColorStop(.18,'#ffdf75cb');disc.addColorStop(1,'#ffb15600')
    g.fillStyle=disc;g.fillRect(0,0,w,horizon)
    g.beginPath();g.arc(...sun,h*.022,0,pi*2);g.fillStyle='#ffffed';g.fill()
   }
   for(let layer=0;layer<2;layer++){
    g.beginPath();g.moveTo(0,horizon)
    for(let i=0;i<=140;i++){
     const x=i*w/140,f=abs(x-glowX)/w
     const ridge=.043*sin(16*f)+.019*cos(i*.347)+.022*sin(i*.14+layer)+.008*sin(i*3.91)
     const peak=(.106+.27*f+ridge)*(1-layer*.42)
     g.lineTo(x,horizon-h*peak)
    }
    g.lineTo(w,horizon);g.fillStyle=layer?'#976f75':'#bf8880';g.fill()
   }
   for(let i=0;i<85;i++){
    const x=i*w/84,b=h*(.019+.046*(1+sin(i*2.586))*(.68+.28*cos(i*.212)))
    g.fillStyle='#5e5563';g.fillRect(x,horizon-b,w/72,b+1)
    g.fillStyle='#70545d88';g.fillRect(x,horizon,w/72,b*.64)
    g.fillStyle='#ffc988';g.fillRect(x,horizon-b+1,w/240,1.6)
   }
  }
  for(let s=218;s>=-10;s-=2)for(const side of [-1,1]){
   const along=(t,edge,y=0)=>project(side*(offset(t)+edge),y,t)
   const strip=(c,l,r,up=0,top=up)=>face(c,along(s,l,up),along(s,r,top),along(s+2,r,top),along(s+2,l,up))
   strip('#5c5960',0,5.16)
   strip('#ffffff16',1.15,3.76)
   strip('#d8ccbd',4.74,4.84)
   strip('#343642',5.04,5.24,0,.68)
   strip('#d7c1ab',5.04,5.24,.68)
   if(s>=46){
    strip('#494551',0,.23,0,.51);strip('#cab49f',0,.23,.51)
    strip('#f7bc69',.38,.45)
   }else if(s%6===0)strip('#f6d293',.056,.136)
  }
  for(const side of [-1,1])for(const s of [174,96]){
   const x=side*(offset(s)+5.53)
   const tower=project(x,17,s),base=project(x,0,s)
   if(!tower||!base||min(tower[1],base[1])>h)continue
   for(let j=-7;j<=7;j++)if(j){
    const end=s+j*3.7,anchor=project(side*(offset(end)+5.07),.52,end)
    if(!anchor)continue
    g.strokeStyle='#e1cdbc99';g.lineWidth=.85
    g.beginPath();g.moveTo(...tower);g.lineTo(...anchor);g.stroke()
   }
   face('#665956',project(x-.5,0,s),project(x+.5,0,s),project(x+.38,17,s),project(x-.38,17,s))
   g.fillStyle='#ffb276';g.fillRect(...tower,2,2)
  }
  for(const car of [hero,rivalCar]){
   const a=car.rotation.y
   const point=(x,y,z)=>project(car.position.x+x*cos(a)+z*sin(a),y,-car.position.z+x*sin(a)-z*cos(a))
   const quad=(c,r,y,z,r2,y2,z2)=>face(c,point(-r,y,z),point(r,y,z),point(r2,y2,z2),point(-r2,y2,z2))
   const paint='#'+paintHex(car,car===hero?choice:car.choice).toString(16).padStart(6,'0')
   quad('#15172685',1.1,.02,-2.1,1.1,.02,2.55)
   quad(paint,.72,.78,-2.24,.91,.81,-2.06)
   quad(paint,.91,.81,-2.06,.94,.85,1.98)
   quad(paint,.94,.85,1.98,.84,.85,2.16)
   quad('#ffffff30',.78,.85,-2.06,.8,.86,-1.27)
   quad('#fff9e4',.78,.84,-2.12,.78,.84,-2.04)
   quad('#252733',.94,.85,2.16,.88,.29,2.15)
   quad('#242939',.81,.86,-1.18,.83,.86,1.45)
   quad('#5f6772',.81,.86,-1.18,.72,1.41,-.43)
   quad(paint,.72,1.41,-.43,.73,1.42,.81)
   quad('#323444',.73,1.42,.81,.83,.86,1.45)
   quad('#ffc98d',.72,1.42,-.44,.72,1.42,-.39)
   quad('#ffffff96',.3,.67,2.17,.3,.51,2.17)
   quad('#ee5237',.28,.86,1.45,.28,.86,1.52)
   for(const side of [-1,1]){
    face('#ffffff32',point(.9*side,.86,-2),point(.84*side,.86,-2),point(.86*side,.86,2),point(.94*side,.86,1.98))
    face(paint,point(.87*side,.85,-.78),point(1.09*side,.85,-.69),point(1.09*side,.85,-.49),point(.87*side,.85,-.53))
    const light=point(.69*side,.83,2.17),edge=point(.93*side,.83,2.17)
    if(!light||!edge)continue
    g.beginPath();g.arc(...light,max(1,abs(edge[0]-light[0])*.62),0,pi*2);g.fillStyle='#ff3e38';g.fill()
   }
  }
 }
 return {set,move,reflectDeck,prepare,retry,warm,present,paint,get ready(){return !pending}}
}
