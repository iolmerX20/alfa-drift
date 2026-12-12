// A coastal causeway after the rain. The deck, barriers, tyres and heading
// all use the same bend: a quadratic easing into two straight departures.
function createCrossing(parent,panorama){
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
    vec2 uv=vec2(fract(.617+a*.159155),1.-(.5-h*.26)*1.8285714);
    vec3 sky=texture2D(skyMap,uv).rgb;
    float sun=length(vec2(a+.10,h-.111));
    sky=pow(sky,vec3(1.13))*vec3(1.13,.91,.77)+vec3(.023,.026,.048);
    sky+=vec3(.4,.14,.02)*exp(-sun*4.);
    sky=mix(vec3(.29,.26,.23),sky,smoothstep(-.116,-.036,h));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 })
 const dome=mesh(parent,new T.SphereGeometry(62,48,24),atmosphere,0,0,0)
 dome.frustumCulled=false;dome.renderOrder=-10
 const water=new T.ShaderMaterial({
  uniforms:{time:{value:0},waves:asphalt.uniforms.bumps},vertexShader:`
   varying vec3 w;
   void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`
   varying vec3 w;uniform float time;uniform sampler2D waves;
   void main(){
    vec3 v=normalize(w-cameraPosition);
    vec2 uv=w.xz*vec2(.036,.122);
    vec2 norm=texture2D(waves,uv+vec2(time*.013,0.)).xy-.5;
    norm+=.61*(texture2D(waves,uv*1.67-vec2(0.,time*.022)).xy-.5);
    float wave=dot(norm,vec2(.62,1.3));
    wave+=.16*(texture2D(waves,uv*.36-vec2(time*.03,0.)).g-.5);
    wave=clamp(wave*2.35,-.67,.67);
    float l=exp(-abs(v.x+.1+wave*.62)*11.);
    vec3 sea=mix(vec3(.026,.06,.098),vec3(.39,.34,.33),pow(1.-abs(v.y),5.));
    sea+=vec3(1.,.51,.19)*l*(.32+.54*wave)+wave*.156;
    sea*=1.-.6*exp(-abs(abs(w.x)-max(0.,-w.z-54.)*.32)*.38);
    sea=mix(sea,vec3(.29,.26,.23),smoothstep(74.,183.,length(w-cameraPosition)));
    gl_FragColor=vec4(sea,1.);
    #include <colorspace_fragment>
   }`
 })
 const bay=mesh(parent,new T.PlaneGeometry(620,520),water,0,-5,-80)
 bay.rotation.x=-pi/2
 const uniforms={
  mirrorMap:{value:reflection.texture},vp:{value:reflectedVP},stone:asphalt.uniforms.aggregate,
  normalTex:asphalt.uniforms.bumps,wet:asphalt.uniforms.roughTex,
  carA:{value:new T.Vector2()},carB:{value:new T.Vector2()}
 }
 const paving=new T.ShaderMaterial({
  uniforms,vertexShader:`
   varying vec3 w;varying vec4 projected;uniform mat4 vp;
   void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;projected=vp*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`
   varying vec3 w;varying vec4 projected;
   uniform sampler2D mirrorMap,stone,normalTex,wet;
   uniform vec2 carA,carB;
   float shadow(vec2 c){
    vec2 d=w.xz-c;
    d.x+=d.y*sign(c.x)*clamp((-c.y-34.)*.008,0.,.32);
    return 1.-smoothstep(.59,1.46,length(d/vec2(1.12,2.52)));
   }
   void main(){
    float t=max(0.,-w.z-34.),bend=t<40.?t*t*.004:.32*(t-20.);
    float u=abs(w.x)-bend;
    if(u<0.||u>5.3||t>187.)discard;
    vec2 tex=w.xz*.21;
    float gravel=texture2D(stone,tex).r;
    float wetness=1.-texture2D(wet,tex*.43).r;
    vec2 grain=texture2D(normalTex,tex).rg-.5;
    float track=1.-smoothstep(.14,.41,abs(abs(u-2.65)-.78));
    float pool=smoothstep(.15,.55,wetness+.17*gravel-.084*track);
    float dist=length(w-cameraPosition);
    vec2 uv=projected.xy/projected.w*.5+.5+grain*vec2(.024,.08)*clamp(23./dist,.26,1.);
    vec3 mir=texture2D(mirrorMap,uv).rgb*.54;
    mir+=.23*(texture2D(mirrorMap,uv+vec2(.001,.008)).rgb+texture2D(mirrorMap,uv-vec2(.001,.008)).rgb);
    float border=abs(u-4.91);
    float median=abs(u-.31);
    float marker=mix(step(4.3,mod(-w.z,7.)),1.,smoothstep(18.,31.,-w.z));
    float line=max(1.-smoothstep(.049,.074,border),marker*(1.-smoothstep(.041,.074,median)));
    vec3 col=vec3(.12,.115,.128)*(.38+gravel)*(1.-.32*pool);
    col+=mix(vec3(.68,.42,.12),vec3(.83,.78,.72),step(2.,u))*line*(.54+.5*gravel);
    col+=mir*(.084+pool*.46)*(1.-.6*line);
    col*=1.-.78*max(shadow(carA),shadow(carB));
    col=mix(col,vec3(.49,.39,.33),smoothstep(43.,181.,dist));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 const deck=mesh(parent,new T.PlaneGeometry(198,298),paving,0,0,-113)
 deck.rotation.x=-pi/2
 const steel=lit(0x807d7d),concrete=lit(0x514b48)
 const rim=un(0xffbf79)
 const matrices=[]
 function beam(sign,edge,y,width,height,material,start){
  const pos=[],idx=[]
  for(let t=start;t<=222;t+=2){
   const x=sign*(offset(t)+edge),n=pos.length/3
   for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]])pos.push(x+a*width*.5,y+b*height*.5,-t)
   if(n)for(let k=0;k<4;k++){
    const a=n+k,b=n+(k+1)%4;idx.push(a-4,b-4,b,b,a,a-4)
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx);geo.computeVertexNormals();material.side=T.DoubleSide;mesh(parent,geo,material,0,0,0)
 }
 for(const s of [-1,1])for(const outer of [true,false]){
  const edge=outer?5.22:.075,start=outer?-20:46
  beam(s,edge,-.29,.21,.76,concrete,start)
  beam(s,edge,.57,.126,.22,steel,start)
  beam(s,edge,.683,.137,.018,rim,start)
  for(let t=start;t<222;t+=4){
   const x=s*(offset(t)+edge)
   matrices.push(new T.Matrix4().makeScale(.09,.62,.103).setPosition(x,.32,-t))
   if(t%12===4||t%12===10)box(parent,0xff9836,x,.62,-t+.14,.12,.08,.08)
  }
 }
 // Columns and low shore headlands anchor both remote bridge ends.
 for(const side of [-1,1]){
  for(let t=58;t<220;t+=21){
   matrices.push(new T.Matrix4().makeScale(1.48,5.6,1.92).setPosition(side*(offset(t)+2.6),-2.91,-t))
  }
  for(let j=0;j<7;j++){
   const land=mesh(parent,crag,matte(0x413b41),side*(37+j*14),-6,-219-7*sin(2*j))
   land.scale.set(27,11+6*sin(5*j),19)
  }
 }
 const posts=new T.InstancedMesh(cube,steel,matrices.length)
 matrices.forEach((m,i)=>posts.setMatrixAt(i,m));parent.add(posts)
 // Reflective direction markings on the median crash cushion.
 const marker=tex(128,96,g=>{
  g.fillStyle='#ffae30';g.fillRect(0,0,128,96);g.strokeStyle='#161316';g.lineWidth=15
  for(const s of [-1,1]){g.beginPath();g.moveTo(64+s*8,6);g.lineTo(64+s*38,48);g.lineTo(64+s*8,90);g.stroke()}
 })
 box(parent,concrete,0,.4,-48,1.03,.79,3.8)
 panel(parent,marker,0,.45,-46.08,1.03,.75)
 const nightFog=S.fog,sunFog=new T.FogExp2(0xc29d8c,.0077)
 const lights=S.children.filter(o=>o.isLight)
 const saved=lights.map(o=>[o.color.clone(),o.intensity,o.position.clone()])
 function set(enabled){
  S.fog=enabled?sunFog:nightFog
  if(enabled){
   lights[0].color.set(0xffebdd);lights[0].intensity=1.16
   lights[1].color.set(0xffcc89);lights[1].intensity=3.45;lights[1].position.set(-2,2.3,-7)
   lights[2].color.set(0xb1c8ed);lights[2].intensity=.69;lights[2].position.set(5,6,3)
  }else lights.forEach((o,i)=>{o.color.copy(saved[i][0]);o.intensity=saved[i][1];o.position.copy(saved[i][2])})
  probeReady=false;probeFace=0
 }
 function move(elapsed){
  const t=elapsed*15.3,smooth=a=>{a=clamp(a,0,1);return a*a*(3-2*a)}
  const crane=smooth((elapsed-1.65)/6.7),pull=smooth((elapsed-2.1)/6.6)
  for(const [car,sign] of [[hero,-1],[rivalCar,1]]){
   const s=t+(sign===1?1.18*sin(elapsed*.71)+.37:0)
   car.position.set(sign*(2.49+offset(s)),0,-s)
   car.rotation.set(0,-sign*heading(s),0)
   driveWheels(car,s,sign*(heading(s+2.5)-heading(s)))
  }
  const gap=8.95+pull*44+max(0,1.46/C.aspect-1)*(9+pull*53)
  C.position.set(-1.6*cos(elapsed*.73),1.04+crane*9.15,-t+gap)
  C.lookAt(.35*sin(elapsed),.89+crane*.6,-t-2.35)
  water.uniforms.time.value=elapsed
  uniforms.carA.value.set(hero.position.x,hero.position.z)
  uniforms.carB.value.set(rivalCar.position.x,rivalCar.position.z)
  return 38+crane*4
 }
 function reflectDeck(){
  if(!R.isWebGLRenderer)return
  const forward=C.getWorldDirection(new T.Vector3())
  mirror.position.copy(C.position);mirror.position.y*=-1;forward.y*=-1
  mirror.lookAt(forward.add(mirror.position));mirror.projectionMatrix.copy(C.projectionMatrix);mirror.updateMatrixWorld()
  reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  deck.visible=bay.visible=false
  try{
   if(!probeReady){
    hero.visible=rivalCar.visible=false
    probe.position.copy(hero.position);probe.position.y=1.1
    probe.update(R,S);probeReady=true
    hero.visible=rivalCar.visible=true
   }
   R.setRenderTarget(reflection);R.render(S,mirror)
  }finally{R.setRenderTarget(null);deck.visible=bay.visible=hero.visible=rivalCar.visible=true}
 }
 return {set,move,reflectDeck}
}
