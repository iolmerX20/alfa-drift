// Gusts are shared by tree crowns, rippling flags, grass and the sound
// field. The short pressure wave is local to the actual racing vehicles.
function buildRavine50(scene){
 const {model,matrix}=scene.kit,root=group(scene.root),cars=Array.from({length:3},()=>new T.Vector4())
 root.name='V50/Okutama pass'
 const flow=`
  uniform vec4 districtTime50,wake50[3];
  float pressure50(vec3 world){
   float total=0.;
   for(int i=0;i<3;i++){
    vec2 gap=world.xz-wake50[i].xy;
    float tail=gap.y;
    float fan=abs(gap.x+clamp(tail,0.,15.)*wake50[i].w);
    float power=smoothstep(-5.,2.8,tail)*(1.-smoothstep(4.,24.,tail));
    total+=power*(1.-smoothstep(1.4,14.,fan))*wake50[i].z;
   }
   return min(1.41,total);
  }
  float ridge50(vec3 p){
   float t=districtTime50.x;
   float roll=sin(.311*p.z+t*2.35)+.384*sin(.896*p.z+t*3.1+.71*p.x);
   return roll*districtTime50.w;
  }`
 const uniforms={districtTime50,wake50:{value:cars},wet50:weather.u.wet}
 const poles=model(),grass=model()
 const pick=timetable50(810).sample
 const sites=[[1402,1],[1420,1],[1497,-1],[1511,-1],[1569,1],[1586,1],[1621,-1],[1636,-1],
  [1714,1],[1733,1],[1814,-1],[1836,-1],[1916,-1],[1941,-1],[2109,1],[2123,1],[2181,-1],[2200,-1]]
 for(const [a,s] of sites){
  const pt=okutamaSection(a,s)[1],yaw=-s*.51-slope(a)
  const x=pt[0]-.583*cos(yaw),z=pt[2]+.583*sin(yaw)
  const y=pt[1]
  poles.block(0x5c7285,x,y+2.286,z,.071,4.575,.073)
  poles.block(0x9aacb1,pt[0],y+4.47,pt[2],1.372,.055,.061,0,yaw)
  poles.block(0xd38c34,x,y+4.609,z,.096,.144,.101,1.127)
 }
 poles.place(root,'Banner frames')
 const fabric=tex(256,768,(g,w,h)=>{
  g.fillStyle='#dd2c16';g.fillRect(0,0,w,h)
  const bands=g.createLinearGradient(0,0,w,h)
  bands.addColorStop(0,'#2d0b1c');bands.addColorStop(.71,'#a3152b');bands.addColorStop(1,'#ff5533')
  g.fillStyle=bands;g.fillRect(13,0,230,745)
  g.fillStyle='#ffe2a8';g.fillRect(26,35,3,643);g.fillRect(220,35,3,643)
  g.textAlign='center';g.fillStyle='#fff5db';g.font='800 52px sans-serif';g.fillText('峠',126,91)
  g.font='900 157px sans-serif'
  Array.from('奥多摩').forEach((a,i)=>g.fillText(a,126,262+170*i))
  g.fillStyle='#ffcb6e';g.font='800 34px sans-serif';g.fillText('TOKYO',126,687)
 })
 const flagMat=new T.ShaderMaterial({uniforms:{...uniforms,cloth:{value:fabric}},side:T.DoubleSide,
  vertexShader:`
   ${flow}
   varying vec2 st;
   varying float shade,distance50;
   void main(){
    vec3 p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    st=uv;
    float t=districtTime50.x;
    float loose=uv.x*pow(1.-uv.y,.39);
    float pressure=pressure50(p);
    float phase=t*6.4-uv.x*4.86+uv.y*2.17+p.z*.861;
    float fold=sin(phase)+.31*sin(phase*2.45);
    float wave=.071+.126*districtTime50.w+.173*pressure;
    float pull=(.12*ridge50(p)+.81*pressure)*loose;
    p.z+=loose*wave*fold-pull;
    p.x-=loose*(.324*pressure+.068*fold);
    p.y+=loose*(.142*pressure+.091*fold);
    shade=.72+.242*cos(phase)+.117*cos(phase*2.45);
    distance50=distance(cameraPosition,p);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform sampler2D cloth;
   varying vec2 st;
   varying float shade,distance50;
   void main(){
    vec3 c=texture2D(cloth,st).rgb*shade;
    gl_FragColor=vec4(mix(c,vec3(.024,.068,.107),1.-exp(-distance50*distance50*.000087)),1.);
    #include <colorspace_fragment>
   }`
 })
 const flags=new T.InstancedMesh(new T.PlaneGeometry(1.03,3.431,9,23),flagMat,sites.length)
 flags.name='V50/Pass flags'
 for(const [i,[a,s]] of sites.entries()){
  const [x,y,z]=okutamaSection(a,s)[1]
  flags.setMatrixAt(i,matrix(x,y+2.71,z,-s*.51-slope(a)))
 }
 root.add(flags)
 for(let j=0;j<79;j++){
  const side=(j%3===0?1:-1),x=pick(j+1)*.52-.26,z=(pick(j+370)-.5)*4.41,y=.34+.721*pick(j+84)
  const w=.026+.044*pick(j+9),c=[0x4a7034,0x849044,0x3c5631,0x9b822e][j%4]
  const u=x+side*.124,v=z+.081*sin(j)
  grass.face(c,[[x-w,0,z],[x+w,0,z],[u+w,y*.689,v],[u-w,y*.689,v]])
  grass.face(c,[[u-w,y*.689,v],[u+w,y*.689,v],[u+side*.091,y,v+.086]])
 }
 const verge=grass.pool(root,'Sedge',86)
 verge.o.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`
   ${flow}
   attribute vec4 pigment50;
   varying vec3 tint;
   void main(){
    vec3 p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    float pressure=pressure50(p);
    float h=position.y;
    float breeze=ridge50(p);
    p.x+=h*h*(breeze*.169+sign(p.x-wake50[0].x)*.244*pressure);
    p.z-=h*h*(pressure*.973+.152*breeze);
    p.y-=h*h*min(.73,pressure*.677+abs(breeze)*.041);
    float falloff=smoothstep(56.,131.,distance(p,cameraPosition));
    tint=mix(pigment50.rgb*(.163+1.02*h),vec3(.017,.048,.077),falloff);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec3 tint;
   void main(){gl_FragColor=vec4(tint,1.);
   #include <colorspace_fragment>
   }`
 })
 const tufts=[],shrink=new T.Matrix4()
 for(const s of [-1,1])for(let a=1386;a<2250;a+=4.717){
  if(terrace(a,s)>0||s>0&&pitOffset(a)>.28)continue
  const p=okutamaSection(a,s)[1]
  tufts.push([a,matrix(p[0]-.32*s,p[1]-.12,p[2],-slope(a),grade(a),0,1,.883+.487*pick(Math.round(a)),1).clone()])
 }
 const falls=[],mist=vapour50(root,228,'Valley banks'),drops=vapour50(root,240,'Rock spray')
 const water=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  vertexShader:`varying vec2 st;
   varying float gap;
   void main(){
    st=uv;
    vec4 p=modelMatrix*vec4(position,1.);
    gap=distance(cameraPosition,p.xyz);
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float gap;
   uniform vec4 districtTime50;
   uniform float wet50;
   void main(){
    float t=districtTime50.x;
    float f=st.y-1.49*t;
    float u=st.x+.038*sin(5.1*st.y+1.46*t);
    float channel=u+.033*sin(17.2*u+st.y*.583)+.016*cos(f*1.94+6.1*u);
    float r=sin(28.49*channel+f*.42)+.72*cos(17.*u+f*4.71)+.51*sin(113.*channel+f);
    r+=.367*sin(131.*u+f*15.22)+.39*sin(177.*channel-1.42*f);
    float c=sin(f*6.+u*2.7)+.5*sin(f*12.1+3.*r);
    float center=1.-smoothstep(.15,.55,abs(u-.5));
    float foam=clamp(.431+.41*r+.17*c,0.,1.);
    float a=(.067+.327*foam)*center*(.34+.66*wet50)*smoothstep(.0,.96,st.y)*(1.-smoothstep(53.,126.,gap));
    gl_FragColor=vec4(mix(vec3(.073,.22,.27),vec3(.7,.862,.94),foam),a);
    #include <colorspace_fragment>
   }`
 })
 for(const [a,s] of [[1451,-1],[1551,1],[1687,-1],[1766,1],[1857,-1],[2111,1],[2221,-1]]){
  const p=[],st=[],ix=[]
  for(let n=0;n<=12;n++){
   const k=n/12,station=a+2.641*(k-.5)
   const cut=okutamaSection(station,s)
   const path=[cut[11],cut[10],cut[9],cut[8],cut[7],cut[5],cut[4],cut[3],cut[2]]
   for(const [i,[x,y,z]] of path.entries()){
    const b=p.length/3,dx=i===0?.018:i<5?.814:.325
    p.push(x-dx*s,y+(i>=7?.084:.061),z)
    st.push(k,i)
    if(i>0&&n>0)ix.push(b-10,b-1,b,b-10,b,b-9)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));geo.setIndex(ix)
  const fall=mesh(root,geo,water,0,0,0);fall.name='V50/Stream '+a
  const cut=okutamaSection(a,s)
  falls.push({a,s,fall,x:cut[3][0]-s*.348,h:cut[3][1],rise:cut[4][1]-cut[3][1]})
 }
 const valleys=[[1427,1],[1548,-1],[1658,1],[1809,-1],[1902,1],[2138,-1]]
 function update(){
  const {q,time:t,station,wet,line}=scene
  const base=station>3200?LAP:0,at=station-base
  root.visible=!!(okutama?.ready&&at>1154&&at<2374)
  if(!root.visible)return
  root.position.z=-base
  for(const [i,c] of cars.entries()){
   const o=fleet[i],v=i===0?scene.velocity:o.userData.wetSpeed||0
   const drift=i===0?scene.replay?scene.replay[3]:slip:0
   const side=clamp(-sin(o.rotation.y)-sin(slope(-o.position.z)), -.63,.63)
   const power=(i===0||o.visible)?Math.min(1.41,Math.abs(v)/47+Math.abs(drift)*.81):0
   c.set(o.position.x,o.position.z,power,side)
  }
  verge.start()
  const budget=scene.plan.level,forward=scene.plan.forward
  for(const [a,m] of tufts){
   const gap=a-at
   if(gap>=(q?111:56)||gap<=-53)continue
   if(!budget||!forward){verge.push(m);continue}
   // Fade the last few metres of sub-pixel sedge below the shoulder.
   // Preserve the near range and the geometry used by the cockpit mirror.
   const end=gap<0?43:q?111-budget*9:56
   const fade=(end-Math.abs(gap))/12
   if(fade>=1)verge.push(m)
   else if(fade>0){
    shrink.copy(m)
    for(let i=4;i<7;i++)shrink.elements[i]*=fade
    verge.push(shrink)
   }
  }
  verge.end()
  for(const {a,s,fall,x,h,rise} of falls){
   fall.visible=a>at-41&&a<at+141
   if(!fall.visible||!q)continue
   for(let j=0;j<49;j++){
    const seed=a*13+j,v=line.sample(seed),r=line.sample(seed+77)
    const phase=line.wrap(t*(1.027+r*.44)+v,1)
    if(j<26&&rise>.41)drops.add(x-s*.134,h+rise*(1-phase*phase),-a+.814*(r-.5),.084+.071*r,.292+.325*wet,.74,.951)
    else drops.add(x-s*(.138+.91*phase),h+.119+1.32*phase*(1-phase),-a+(r-.5)*(1.12+phase),.34+.42*phase,.21*(1-phase),.64,.883)
   }
  }
  for(const [a,s] of valleys){
   if(a<at-49||a>at+158)continue
   for(let j=0;j<(q?34:9);j++){
    const key=j+Math.round(a)*2,v=line.sample(key),r=line.sample(key+416)
    const phase=t*.364+6.283*r
    const station=a+66*(v-.5)+3.4*cos(phase)
    // Keep the low cloud on the hillside behind the lit pavilion.
    // Large, overlapping puffs in front of the fascia bleach the letters.
    const bank=a===1548?line.ramp(36,10,Math.abs(station-1536)):0
    const x=X(station)+s*(18.744+6.63*r+1.18*sin(phase*.94)+9*bank)
    const y=hill(station)+4.82+3.89*r+.723*sin(phase+v*5)+1.2*bank
    mist.add(x,y,-station,11+8*r,(.038+.068*wet)*(q?1:1.824)*(1-.52*bank),.348,.556)
   }
  }
  mist.end();drops.end()
 }
 return {update,inspect:()=>({mountain:root.visible?{tufts:verge.o.count,streams:falls.filter(b=>b.fall.visible).length,
  fog:mist.o.visible?mist.o.geometry.drawRange.count:0,wind:districtTime50.value.w}:null})}
}
