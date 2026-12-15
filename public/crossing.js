// A coastal causeway after the rain. The deck, barriers, tyres and heading
// all use the same bend: a quadratic easing into two straight departures.
function createCrossing(parent,panorama){
 const revision=typeof route9!=='undefined'&&route9
 const offset=t=>{const a=max(0,t-34);return a<40?a*a*.004:.32*(a-20)}
 const heading=t=>Math.atan(.008*min(40,max(0,t-34)))
 const atmosphere=new T.ShaderMaterial({
  uniforms:{skyMap:{value:panorama}},side:T.BackSide,depthWrite:false,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    gl_Position.z=gl_Position.w*.99998;
   }`,
  fragmentShader:`
   uniform sampler2D skyMap;
   varying vec3 ray;
   void main(){
    vec3 dir=normalize(ray);
    float h=asin(dir.y),a=atan(dir.x,-dir.z);
    // Keep the horizon of the sky photo behind the distant mountain plate.
    float photoHeight=.099+.5*(h-.099+sqrt((h-.099)*(h-.099)+.0016));
    vec2 uv=vec2(fract(.617+a*.159155),1.-(.5-photoHeight*.26)*1.8285714);
    vec3 sky=texture2D(skyMap,uv).rgb;
    float sun=length(vec2(a+.10,h-.111));
    sky=pow(sky,vec3(1.13))*vec3(1.13,.91,.77)+vec3(.023,.026,.048);
    sky+=vec3(.4,.14,.02)*exp(-sun*4.);
    vec3 haze=mix(vec3(.61,.35,.28),vec3(1.,.58,.27),exp(-3.8*abs(a+.1)));
    haze*=.72+.28*smoothstep(-.28,.074,h);
    sky=mix(haze,sky,smoothstep(-.38,.16,h));
    sky+=vec3(.46,.22,.074)*exp(-sun*8.);
    sky+=vec3(1.,.88,.65)*(1.-smoothstep(.016,.020,sun));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 })
 const dome=mesh(parent,new T.SphereGeometry(62,48,24),atmosphere,0,0,0)
 dome.frustumCulled=false;dome.renderOrder=-10
 // The distant shore is a transparent Cycles render. Its waterline sits at y=-5.
 const shoreMap={value:null},swell={value:null},ready={value:0}
 const shore=mesh(parent,new T.PlaneGeometry(600,75),new T.ShaderMaterial({
  uniforms:{shoreMap},transparent:true,depthWrite:false,
  vertexShader:`varying vec2 tc;
   void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D shoreMap;varying vec2 tc;
   void main(){
    vec4 c=texture2D(shoreMap,tc);
    float haze=.085+.15*exp(-tc.y*6.);
    c.rgb=mix(c.rgb,vec3(.69,.405,.28),haze);
    gl_FragColor=c;
    #include <colorspace_fragment>
   }`
 }),0,26.64,-220)
 shore.visible=false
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
 if(R.isWebGLRenderer)prepareScene(()=>details().catch(e=>console.warn('Bridge detail',e)))
 let requested=false
 function prepare(){
  if(requested||!R.isWebGLRenderer)return
  requested=true
  const loader=new T.TextureLoader()
  loader.load('./art/estuary.webp?v=2',t=>{
   t.colorSpace=T.SRGBColorSpace;shoreMap.value=t;shore.visible=true
  })
  loader.load('./art/swell.webp',t=>{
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
    vec2 uv=screen.xy/screen.w*.5+.5+n*vec2(.046,.124)*slope;
    vec3 echo=texture2D(sceneMap,clamp(uv,.002,.998)).rgb;
    float incidence=clamp(-v.y+n.y*.21,0.,1.);
    float fresnel=.14+.56*pow(1.-incidence,4.);
    vec3 sea=mix(vec3(.016,.075,.103)+n.y*.061,echo*vec3(.51,.57,.67),fresnel);
    vec3 reflected=reflect(v,normalize(vec3(n.x*.206,1.,n.y*.398)));
    float delta=distance(reflected,normalize(vec3(-.10,.111,-1.)));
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
     vec2 chop=vec2(.0016+n.x*.004,.009+n.y*.021);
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
     float glint=abs(reflected.x+.1);
     float path=exp(-glint*12.)*exp(-abs(reflected.y-.11)*3.);
     sea+=vec3(.88,.342,.071)*path*(.16+.91*smoothstep(-.06,.21,n.y+.16*n.x));
    }
    sea=mix(sea,vec3(.31,.235,.22),.48*smoothstep(60.,232.,d));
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
 if(revision)prepareScene(async()=>{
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
 function set(enabled){
  S.fog=enabled?sunFog:nightFog
  if(enabled){
   prepare()
   lights[0].color.set(0xffebdd);lights[0].intensity=1.16
   lights[1].color.set(0xffcc89);lights[1].intensity=3.45;lights[1].position.set(-2,2.3,-7)
   lights[2].color.set(0xb1c8ed);lights[2].intensity=.69;lights[2].position.set(5,6,3)
  }else lights.forEach((o,i)=>{o.color.copy(saved[i][0]);o.intensity=saved[i][1];o.position.copy(saved[i][2])})
  probeReady=false;probeFace=0
 }
 function move(elapsed){
  const smooth=a=>{a=clamp(a,0,1);return a*a*(3-2*a)}
  const t=6+14.2*elapsed
  // The other driver catches up before the divider, then takes a slight lead.
  const lead=-2.9+3.1*smooth(elapsed/1.94)+3.6*smooth((elapsed-2.85)/3.45)
  for(const [car,sign] of [[hero,-1],[rivalCar,1]]){
   const s=t+(sign===1?lead:0)
   car.position.set(sign*(2.49+offset(s)),0,-s)
   car.rotation.set(0,-sign*heading(s),0)
   driveWheels(car,s,sign*(heading(s+2.5)-heading(s)))
  }
  // Bank over the median, open up the bay, then let the cars leave below frame.
  const lift=smooth((elapsed-.55)/7.6),turn=smooth(elapsed/4.6)
  const release=smooth((elapsed-5.12)/3.38)
  const narrow=clamp((1.32-C.aspect)/.88,0,1)
  const viewAngle=43+lift*7+narrow*23
  const altitude=12.3+33.1*lift
  const trail=5.4+30.8*lift
  const distance=Math.hypot(altitude,trail)
  const framing=(offset(t+max(lead,0)+2.6)+4.65+1.35*(1-turn))/(C.aspect*Math.tan(viewAngle*pi/360)*.88)+2
  const extra=max(0,framing-distance)
  const yaw=.37*(1-turn)-.092*release
  const height=altitude+extra*.82
  const gap=trail+extra*.64
  const focus=t+lead*.5+.32+.93*turn
  const pitch=Math.atan2(height-.8,gap)*(1-release)+.053*release
  C.position.set(-sin(yaw)*gap,height,-focus+cos(yaw)*gap)
  C.lookAt(C.position.x+sin(yaw)*cos(pitch),height-sin(pitch),C.position.z-cos(yaw)*cos(pitch))
  sunFog.density=.0043*min(1,65/(gap+height*.45))
  water.uniforms.time.value=elapsed
  uniforms.carA.value.set(hero.position.x,hero.position.z)
  uniforms.carB.value.set(rivalCar.position.x,rivalCar.position.z)
  return viewAngle
 }
 function reflectDeck(){
  if(!R.isWebGLRenderer)return
  const forward=C.getWorldDirection(new T.Vector3())
  mirror.position.copy(C.position);mirror.position.y*=-1;forward.y*=-1
  mirror.lookAt(forward.add(mirror.position));mirror.projectionMatrix.copy(C.projectionMatrix);mirror.updateMatrixWorld()
  reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  deck.visible=bay.visible=underpass.visible=false
  try{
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
 return {set,move,reflectDeck,prepare}
}
