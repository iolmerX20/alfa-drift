// Service roads and the car meet live outside the collision world.
// All sizes in metres. The driving direction of a vehicle model is -Z.
function trafficShape50(kit,type,paint=0x6a91a1){
 const g=kit.model(),dark=0x101822,rim=0x96a7b3,glass=0x0d2535,lens=0xcaffe8,hot=0xff2914
 const bus=type==='bus',truck=type==='truck',van=type==='van'||type==='siren',boxy=truck||bus||van
 const kei=type==='kei',coupe=type==='coupe',tune=type==='tune',cab=type==='taxi',bike=type==='moto'
 const finish=tune?-4:-6
 const luxury=tune||coupe
 function wheel(x,y,z,r,w){
  const n=luxury?20:12,s=x<0?-1:1
  const side=(a,b,c,tint,e=0)=>g.tube(tint,[x+s*w*a,y,z],[x+s*w*b,y,z],r*c,r*c,e,n)
  // Recessed rim, dark barrel, metallic lip and split spokes.
  side(-.5,.51,1,0x0b121a)
  side(.498,.546,luxury?.804:.731,luxury?0xd4e1ea:rim,-4)
  side(.537,.571,luxury?.719:.624,0x1d2634)
  if(bike)side(-.514,-.498,.693,rim)
  if(luxury){
   side(.549,.558,.463,0x586371,-4)
   side(.555,.617,.171,0x1c2a38,-4)
   for(let j=0;j<(tune?5:7);j++){
    const a=2*pi*j/(tune?5:7),k=x+s*w*.608
    for(const d of [-1,1]){
     const b=a+d*.172
     g.face(tune?0xffcd83:0xfffce9,
      [[k,y+r*.135*sin(a-.33),z+r*.135*cos(a-.33)],[k,y+r*.134*sin(a+.33),z+r*.134*cos(a+.33)],
       [k,y+r*.754*sin(b+.055),z+r*.754*cos(b+.055)],[k,y+r*.754*sin(b-.055),z+r*.754*cos(b-.055)]],.67)
    }
   }
  }else side(.559,.618,.436,0x697984,-4)
 }
 if(bike){
  wheel(0,.29,-.69,.294,.136);wheel(0,.29,.69,.294,.177)
  g.beam(rim,[0,.3,-.69],[0,1.05,-.36],.122,.086)
  g.round(paint,0,.62,.04,.255,.241,.624,finish)
  g.block(0x44464e,0,.773,.38,.375,.138,.72,0,0,.21)
  g.round(0x122431,0,1.073,.012,.233,.392,.241)
  g.round(0xeca038,0,1.537,-.094,.171,.178,.174)
  g.block(0x142737,0,1.552,-.213,.276,.102,.127)
  for(const s of [-1,1]){
   g.beam(0x30445e,[s*.172,1.27,0],[s*.23,1,-.38],.115,.143)
   g.beam(0x303845,[s*.14,.83,.11],[s*.2,.654,-.19],.159,.162)
   g.beam(0x273446,[s*.2,.654,-.19],[s*.201,.375,.138],.124,.131)
   g.block(0x121827,s*.2,.345,.096,.155,.119,.275)
  }
  g.round(lens,0,.922,-.545,.137,.127,.056,3.8)
  g.block(hot,0,.795,.771,.24,.093,.13,2.4)
  return g
 }
 const w=bus?1.23:truck?1.18:van?.953:kei?.724:tune?1:.926
 const l=bus?5.39:truck?4.31:van?2.54:kei?1.64:tune?2.197:2.315
 const roof=bus?3.13:truck?2.763:van?2.34:kei?1.74:tune?1.244:coupe?1.386:1.51
 const belt=boxy?1.24:kei?1.055:tune?.755:coupe?.846:.934
 const r=bus||truck?.448:kei?.252:.324
 const near=boxy?-l+.327:kei?-.923:coupe?-.424:-.721,far=truck?-l+2.065:boxy||kei?l-.233:coupe?.931:1.132
 const floor=tune?.134:.192
 const shell=(z,u,y)=>[[-u*.846,floor,z],[u*.846,floor,z],[.98*u,floor+.062,z],
  [u,.362,z],[u,y-.139,z],[.973*u,y-.049,z],[.896*u,y-.009,z],[.579*u,y,z],
  [-.579*u,y,z],[-.896*u,y-.009,z],[-.973*u,y-.049,z],[-u,y-.139,z],[-u,.362,z],[-.98*u,floor+.062,z]]
 const t=boxy?.088:.194
 g.skin(paint,[shell(-l,.852*w,belt-.104),shell(-l+t*.46,.961*w,belt-.088),shell(-l+t*1.72,w,belt-.06),
  shell(-l+.81,w,belt-.035),shell(-l*.34,w*.984,belt-.007),shell(.33*l,w*.994,belt),
  shell(l-.65,w,belt),shell(l-.148,w,belt-.025),shell(l-.037,.946*w,belt-.059),shell(l,.871*w,belt-.081)],finish,true,true)
 const front=boxy?-l+.114:kei?-1.31:-1.435,back=truck?far+.027:boxy||kei?l-.033:1.803
 const canopy=(z,u,h)=>[[-u,belt-.076,z],[u,belt-.076,z],[u*.99,Math.max(belt-.035,h-.189),z],
  [.918*u,h-.02,z],[.672*u,h,z],[-.672*u,h,z],[-.918*u,h-.02,z],[-u*.99,Math.max(belt-.035,h-.189),z]]
 g.skin(glass,[canopy(front,.884*w,belt),canopy(near,.836*w,roof-.044),canopy(far,.828*w,roof-.044),canopy(back,.88*w,belt)],-5,true,true)
 const panel=(z,h,u)=>[[-u*w,h-.076,z],[u*w,h-.076,z],[u*w,h-.036,z],[.89*u*w,h-.014,z],[.34*u*w,h,z],[-.34*u*w,h,z],[-.89*u*w,h-.014,z],[-u*w,h-.036,z]]
 g.skin(paint,[panel(near-.078,roof-.041,.762),panel(near+.034,roof,.811),panel(.5*(near+far),roof+.029,.814),
   panel(far-.054,roof+.01,.819),panel(far+.076,roof-.035,.747)],finish,true,true)
 const axle=[-l+(bus?2.08:truck?1.19:kei?.591:.854),l-(bus?2.06:truck?1.37:kei?.577:.873)]
 for(const s of [-1,1]){
  const x=s*w
  for(const z of axle){
   wheel(s*(w-.036),r,z,r,.212)
   const steps=luxury?12:7
   for(let i=0;i<steps;i++){
    const p=(j,k)=>[x+s*.018,r+k*r*sin(j*pi/steps),z+k*r*cos(j*pi/steps)]
    g.face(0x161e29,[p(i,.961),p(i,1.072),p(i+1,1.072),p(i+1,.961)])
   }
  }
  g.beam(paint,[x*.878,belt-.037,front],[x*.75,roof,near],.087,.092,finish)
  g.beam(paint,[x*.883,belt-.013,back],[x*.75,roof,far],.115,.138,finish)
  g.beam(luxury?0xacc5cf:dark,[x*.889,belt+.002,front],[x*.89,belt+.007,back],.027,.023,-4)
  g.block(dark,x*.944,.213,0,.129,.11,(axle[1]-axle[0])-.59)
  if(!boxy){
   for(const z of [axle[0]+r+.085,luxury?.736:.17]){
    g.beam(0x273446,[x*.996,.226,z+.081],[x*1.004,belt-.12,z],.013,.018)
   }
   g.block(rim,x*.996,belt-.167,luxury?.569:.009,.037,.034,.169,-4)
   g.block(paint,x*.996,.254,0,.061,.092,axle[1]-axle[0]-.703,finish)
  }
  const n=bus?8:van?4:truck?1:2
  for(let i=1;i<=n;i++){
   const a=near+(far-near)*i/n
   g.beam(0x252f3a,[x*.885,belt,a],[x*.776,roof,a],.08,.08)
   if(bus||van){
    g.block(0xffda8c,s*w*.77,roof-.32,a-.47,.048,.215,.73,1.27)
   }
  }
  g.beam(0x141f29,[x*.823,belt+.088,near-.179],[x*1.082,belt+.132,near-.198],.04)
  g.round(paint,x*1.072,belt+.14,near-.2,.111,.066,.094,finish,7,4)
  g.block(0x44596b,x*1.08,belt+.145,near-.136,.162,.076,.022,-5)
  g.block(0x131d29,x*.928,.249,0,.094,.149,l*1.41)
  if(!luxury)g.block(rim,x*1.008,belt-.18,.66,.03,.042,.216,-4)
  g.block(dark,x*.676,belt-.258,-l-.008,w*.414,.161,.071)
  g.block(lens,x*.683,belt-.256,-l-.046,w*.341,.079,.025,tune?1.03:1.88)
  g.block(0xff9a38,x*.85,belt-.262,-l-.041,w*.054,.084,.046,1.13)
  g.block(hot,x*.666,belt-.24,l+.012,w*.472,.117,.05,tune?1.2:1.77)
  if(coupe){
   g.beam(rim,[x*.87,belt+.02,front+.066],[x*.887,belt+.022,back-.08],.029,.023,1.057)
   g.block(lens,x*.678,belt-.19,-l-.061,w*.452,.035,.057,2.455)
   g.block(hot,x*.41,belt-.2,l+.017,w*.928,.052,.044,2.02)
   g.block(dark,x*.634,.29,-l-.036,w*.462,.14,.037)
   g.block(rim,x*.62,.277,l+.047,.239,.116,.129)
   g.block(dark,x*.62,.28,l+.058,.191,.083,.137)
  }
  if(cab)g.block(0xb49857,x*1.006,.671,0,.018,.051,l*1.691,.97)
  if(type==='siren')g.block(0xed3127,x*1.005,belt-.16,0,.021,.164,l*1.906,.94)
 }
 g.block(0x131f29,0,tune?.532:.568,-l-.034,w*.876,tune?.134:.192,.078)
 for(let i=0;i<3;i++)g.block(0x667380,0,.496+i*.037,-l-.077,w*.79,.01,.009)
 g.block(0x0a1019,0,.312,-l-.035,w*1.28,.116,.061)
 for(const s of [-1,1])g.block(kei?0xffd350:0xd9e4dc,0,.421,s*(l+.07),.36,.174,.025,.78)
 if(cab){
  g.block(0xffb03d,0,roof+.124,.03,.543,.227,.232,1.92)
  g.block(dark,0,roof+.023,.03,.67,.054,.36)
 }
 if(type==='siren'){
  g.block(0x671921,0,roof+.109,-1.647,1.41,.2,.39,-4)
  g.block(0xdcdfe0,0,roof+.11,-1.647,.778,.182,.399,-4)
  g.block(hot,0,.849,-l-.03,1.416,.139,.043,1.05)
  for(const s of [-1,1]){
   const x=s*w
   // Fire brigade stripe, six-point rescue insignia and high marker lights.
   g.block(paint,x*.871,1.754,1.026,.092,1.094,2.552,finish)
   g.block(0xff2914,x*.878+.045*s,2.201,1.886,.059,.141,.493,1.447)
   for(let j=0;j<3;j++)g.block(0x377c97,x*.973,1.744,1.276,.036,.545,.138,.855,0,j*pi/3)
   g.block(0xe4f6ff,x*.995,1.744,1.276,.025,.392,.041,.978)
   g.block(0x344656,x*.995,.899,-1.39,.048,.045,.244)
   g.block(0xff2914,x*.837,.959,-l-.045,.168,.184,.076,1.18)
   g.block(0x921b19,x*.801,1.978,l-.057,.213,.129,.169,1.77)
  }
 }
 if(truck){
  g.block(0xe4ddca,0,1.962,1.02,2.354,2.415,6.43,.57)
  for(let i=0;i<17;i++)g.block(0xb1bec2,0,1.95,4.099-i*.38,2.392,2.286,.062)
  for(const s of [-1,1])g.block(0xffb457,s*1.1,.664,1, .17,.066,6.45,.92)
 }
 if(bus){
  g.block(0x1e2d38,0,roof-.355,-l+.025,w*1.59,.48,.126)
  for(let i=-5;i<=5;i++)g.block(0xffbf4f,i*.127,roof-.36,-l-.046,.08,.173,.018,1.15)
 }
 if(tune){
  // Open bonnet pivots at the cowl; belt drive, induction and strut brace below.
  g.block(0x152330,0,.715,-1.781,1.569,.144,.757)
  g.block(dark,0,.144,-2.066,1.958,.06,.484)
  for(const s of [-1,1]){
   const x=s*.682
   g.block(0x0c141b,x,.331,-2.221,.37,.14,.087)
   g.beam(0x9fbdcc,[x,.74,-2.006],[x,1.364,-1.747],.016)
   g.tube(0x657988,[x,.837,-1.873],[s*.423,.86,-1.717],.078)
   g.round(0x8197af,s*.454,.828,-1.613,.157,.097,.129,-4,9,4)
   g.tube(0x354357,[s*.594,.245,2.139],[s*.594,.245,2.277],.092,.089,-4,12)
   g.tube(0x0b1118,[s*.594,.245,2.277],[s*.594,.245,2.28],.067)
   g.block(hot,s*.553,.578,2.233,.428,.079,.024,1.54)
   g.block(rim,s*.752,1.285,-1.728,.037,.039,.47,-4,0,1.027)
   g.beam(0x8b9b9e,[s*.553,.56,-2.209],[s*.886,.58,-2.154],.022)
  }
  g.block(0x9ca9b0,0,.836,-1.752,.554,.165,.437)
  for(let j=0;j<4;j++)g.block(hot,j*.117-.142,.93,-1.713,.064,.03,.33)
  g.block(0xf7cb49,0,.942,-1.98,1.358,.045,.054)
  g.block(paint,0,1.174,-1.646,1.76,.067,.944,-4,0,1.027)
  g.block(0x243249,0,1.173,-1.696,1.33,.047,.741,0,0,1.027)
  g.block(dark,0,1.252,1.92,1.902,.064,.301)
  for(const s of [-1,1]){
   g.beam(dark,[s*.69,.744,1.96],[s*.69,1.253,1.92],.061,.12)
   g.block(0x72ffff,s*.883,.173,0,.047,.029,2.77,1.47)
  }
 }
 return g
}

// Reserve openings in the R8 perimeter. All existing bank lots stay intact.
function avenueCut50(a,s){
 if(s>0&&[16,32,48,96,112,288,304,320,560,576].includes(a))return 26
 if(s<0&&[336,352,368,384,400,416,432,448].includes(a))return 32
 if(s<0&&[96,112,128].includes(a))return 19
 return 0
}

function people50(kit,root,count){
 const skin=0xd79c7a,hair=0x211c22,cloth=0x263953
 const body=kit.model(),leg=kit.model(),canopy=kit.model(),fan=kit.model(),phone=kit.model()
 // Heights and sections follow the spine, with separate limbs at the hips
 // and shoulders. The cuffs and hands stay attached to their own props.
 function form(g,c,rings,e=0,n=9){
  g.skin(c,rings.map(([y,w,d,z=0])=>Array.from({length:n},(_,i)=>{
   const a=-2*i*pi/n
   return [w*cos(a),y,z+d*sin(a)]
  })),e,true,true)
 }
 form(body,cloth,[[.731,.193,.139,.017],[.769,.201,.141,.02],[.933,.179,.119,.012],
  [1.029,.168,.111],[1.196,.195,.133,-.016],[1.302,.216,.114],[1.355,.189,.104],[1.398,.102,.091]],-1,12)
 form(body,0x243243,[[.718,.186,.134,.017],[.742,.194,.141,.017]])
 body.tube(skin,[0,1.343,.02],[0,1.515,-.019],.074,.065)
 form(body,skin,[[1.445,.042,.063,-.059],[1.484,.075,.092,-.041],
  [1.551,.104,.104,-.03],[1.632,.104,.103,-.022],[1.696,.074,.098,-.018]])
 form(body,hair,[[1.603,.111,.124,-.023],[1.669,.118,.128,-.023],[1.723,.089,.092,-.016],[1.742,.034,.052,-.011]])
 body.round(hair,0,1.587,.044,.112,.128,.097)
 body.round(skin,0,1.539,-.134,.016,.027,.02,0,6,3)
 for(const s of [-1,1]){
  body.round(skin,s*.106,1.552,-.001,.018,.036,.021,0,6,3)
  body.round(hair,s*.04,1.567,-.131,.013,.008,.006,0,6,3)
  body.beam(hair,[s*.025,1.59,-.133],[s*.066,1.595,-.119],.009)
  body.beam(0x1d2536,[s*.169,.991,-.057],[s*.124,.879,-.095],.011)
 }
 body.beam(0x3c4652,[0,1.022,-.117],[0,1.235,-.151],.013)
 body.beam(0x3c4652,[0,1.235,-.151],[0,1.361,-.106],.013)
 form(body,cloth,[[1.305,.129,.124,.04],[1.36,.157,.153,.045],[1.418,.113,.108,.023]],-1)
 const scarf=kit.model(),long=kit.model(),hat=kit.model()
 form(long,0x2d2025,[[1.324,.114,.046,.09],[1.431,.14,.088,.071],[1.529,.127,.133,.037],[1.638,.121,.133,-.003],[1.676,.11,.11,-.023]])
 long.round(0x30222a,0,1.719,.075,.078,.073,.085)
 form(scarf,0xc37845,[[1.343,.163,.151,.02],[1.39,.159,.156,.016],[1.436,.109,.116,.01]])
 scarf.beam(0xbb6530,[.062,1.373,-.113],[.09,1.064,-.127],.077,.036)
 form(hat,0x172b38,[[1.603,.123,.14,-.018],[1.65,.132,.146,-.016],[1.749,.083,.086],[1.779,.022,.031]])
 form(hat,0x3b5968,[[1.607,.134,.149,-.016],[1.644,.135,.149,-.016]])
 form(leg,0x1b2b40,[[-.755,.054,.06,-.013],[-.654,.061,.071],[-.452,.065,.074,.039],
  [-.383,.074,.084,.036],[-.246,.077,.091,.022],[-.042,.089,.119,.014],[.037,.078,.093]])
 form(leg,0x222531,[[-.808,.061,.135,-.07],[-.778,.063,.133,-.074],[-.745,.056,.076,-.023],[-.712,.052,.059,-.014]])
 leg.round(0xacafac,0,-.806,-.074,.066,.016,.142,0,8,4)
 const arms=kit.model()
 function sleeve(g,a,b,c){
  g.round(cloth,...a,.079,.081,.078,-1,7,4)
  g.tube(cloth,a,b,.077,.063,-1,7)
  g.round(cloth,...b,.065,.067,.067,-1,7,4)
  g.tube(cloth,b,c,.063,.048,-1,7)
  g.round(skin,...c,.046,.057,.044,0,6,4)
 }
 sleeve(arms,[0,.004,0],[0,-.287,.037],[0,-.546,-.115])
 for(let j=0;j<10;j++){
  const p=(u,r,y)=>[r*cos(u*pi/5),y,r*sin(u*pi/5)]
  const e=[p(j,0,2.088),p(j,.344,2),p(j+.5,.531,1.866),p(j+1,.344,2)]
  for(let i=0;i<4;i++)canopy.face(0xc9d2dc,[e[i],e[(i+1)%4],p(j+.5,.342,2.02)],j%3===0?.73:-1)
  canopy.face(cloth,[p(j,.344,2),p(j,.53,1.83),e[2]],-1)
  canopy.face(cloth,[p(j+1,.344,2),p(j+1,.53,1.83),e[2]],-1)
  canopy.beam(0x534b47,e[0],e[1],.006)
  canopy.beam(0x554843,e[1],p(j,.533,1.831),.008)
  canopy.beam(0xa6b1b8,p(j,.23,2.02),p(j,.01,1.846),.006)
 }
 canopy.tube(0x56606d,[0,1.128,0],[0,2.126,0],.011)
 canopy.tube(0x442d26,[0,1.061,0],[0,1.258,0],.019)
 const handle=kit.model()
 sleeve(handle,[.192,1.283,.211],[.249,1.063,.127],[.011,1.223,.001])
 phone.block(0x172432,0,1.535,-.364,.216,.124,.023)
 phone.block(0xacebff,0,1.541,-.345,.19,.101,.016,1.63)
 phone.round(0x8bc3ff,.061,1.547,-.378,.031,.03,.015,2.1,6,3)
 for(const s of [-1,1])sleeve(phone,[s*.196,1.305,0],[s*.232,1.205,-.189],[s*.101,1.524,-.356])
 fan.stamp(phone,0,0,0)
 fan.block(0x0c1424,0,1.53,-.42,.235,.159,.124)
 fan.tube(0x283344,[0,1.53,-.44],[0,1.53,-.571],.079,.088)
 fan.tube(0x374555,[0,1.53,-.57],[0,1.53,-.601],.094,.088,-4)
 fan.round(0x65b3de,0,1.53,-.593,.052,.05,.024,1.46)
 const pools=[body,leg,arms,canopy,phone,fan,long,scarf,hat,handle].map((g,i)=>g.pool(root,
  ['Pedestrians','Legs','Sleeves','Umbrellas','Phones','Cameras','Buns','Scarves','Caps','Hands'][i],count*(i===1||i===2?2:1)))
 const m=new T.Matrix4(),local=kit.matrix
 const clothes=[0x881e25,0x405370,0xe8c08f,0x146977,0xd7d1bc,0x2a2533,0x6b6483]
 const umbrellas=[0xdb342c,0x173051,0xe4c4a0,0x29647a,0x4e2c47]
 function person(x,y,z,yaw,index,phase,prop=0){
  const height=.904+(index*7%11)*.016
  const lift=.022*abs(phase)
  const color=clothes[index%clothes.length]
  m.copy(local(x,y+lift,z,yaw,0,0,height))
  pools[0].push(m,color)
  if(index%4<3)pools[6+index%4].push(m)
  for(const s of [-1,1]){
   const k=s*.47*phase
   pools[1].push(local(s*.089,.82,0,0,k).premultiply(m))
   if(prop<2&&(s<0||!prop))pools[2].push(local(s*.212,1.296,0,0,-k*.68).premultiply(m),color)
  }
  if(prop===1){
   const grip=local(0,0,-.213,0,.038,.048*sin(index)).premultiply(m)
   pools[3].push(grip,umbrellas[index%umbrellas.length])
   pools[9].push(grip,color)
  }
  if(prop>1)pools[prop+2].push(m,color)
 }
 return {person,start(){for(const q of pools)q.start()},end(){for(const q of pools)q.end()}}
}

// A single, depth-tested cloud per neighbourhood. Sizes are in world metres.
function vapour50(root,capacity,name){
 const geo=new T.BufferGeometry(),v=new T.Float32BufferAttribute(new Float32Array(capacity*3),3)
 const rgba=new T.Float32BufferAttribute(new Float32Array(capacity*4),4)
 geo.setAttribute('position',v);geo.setAttribute('puff',rgba)
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{size50:{value:600}},
  vertexShader:`
   attribute vec4 puff;
   varying vec4 tint;
   uniform float size50;
   void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(size50*puff.x/max(.4,-eye.z),1.,480.);
    tint=vec4(puff.z,puff.w,1.,puff.y*(1.-smoothstep(66.,138.,-eye.z)));
   }`,
  fragmentShader:`
   varying vec4 tint;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float a=max(0.,1.-dot(p,p));
    gl_FragColor=vec4(tint.rgb,tint.a*a*a);
    #include <colorspace_fragment>
   }`
 })
 const o=new T.Points(geo,m),size=new T.Vector4()
 o.name='V50/'+name;o.frustumCulled=false;o.visible=false;o.renderOrder=1;root.add(o)
 o.onBeforeRender=(renderer,scene,camera)=>{
  m.uniforms.size50.value=renderer.getCurrentViewport(size).w*camera.projectionMatrix.elements[5]*.5
 }
 let n=0
 function add(x,y,z,diameter,opacity,r=.54,g=.74){
  if(opacity<.001||n>=capacity)return
  v.setXYZ(n,x,y,z);rgba.setXYZW(n,diameter,opacity,r,g);n++
 }
 function end(){
  o.visible=n>0;geo.setDrawRange(0,n)
  if(n)v.needsUpdate=rgba.needsUpdate=true
  n=0
 }
 return {o,add,end}
}

function cityLift50({model}){
 const white=0xe0f3ff,red=0xff412a
 const lift=model()
 lift.block(0x162739,0,1.18,0,1.32,2.352,1.96)
 for(const x of [-.666,.666]){
  lift.block(0xffcb72,x,1.267,0,.027,1.883,1.806,.962)
  for(const z of [-.876,0,.876])lift.block(0x335064,x*1.04,1.15,z,.067,2.2,.044)
 }
 for(const x of [-.698,.698])for(const z of [-.433,.236]){
  lift.round(0x172b3a,x,1.597,z,.069,.153,.127)
  lift.block(0x1b2a34,x,.93,z,.133,1.072,.317)
 }
 lift.block(white,0,2.296,0,1.491,.093,2.015,2.34)
 lift.block(red,0,.021,0,1.533,.09,2.156,1.55)
 return lift
}

function buildAvenues50(scene){
 const {kit}=scene,{model,point,matrix}=kit,street=group(scene.root)
 street.name='V50/Side streets'
 const gray=0x5d7480,steel=0x344656,black=0x101f2a,neon=0x5edfea,red=0xff412a,gold=0xffb354,white=0xe0f3ff
 const g=model(),people=people50(kit,street,70),vapour=vapour50(street,124,'Steam')
 const rides={},types=['sedan','kei','taxi','van','moto','bus','truck','siren']
 for(const type of types)rides[type]=trafficShape50(kit,type).pool(street,type,type==='sedan'?48:24)
 const paint=[0x86a1bb,0x652638,0x192a3b,0x227e88,0xe5c997,0x596373,0xde7138,0xc0cfcb]
 const colours={bus:0x17878f,truck:0x2559a1,taxi:0x0b1219,siren:0xf9fcf5,van:0xd9e4dc}
 const station=(s,side,offset,h=0)=>point(s,side*offset,h)
 const land=(a,b,s,l,r,h,c)=>{
  const at=t=>station(t,s,l,h),edge=t=>station(t,s,r,h)
  for(let i=a;i<b;i+=4){
   const f=[at(i),edge(i),edge(Math.min(i+4,b)),at(Math.min(i+4,b))]
   g.face(c,s>0?f:f.reverse())
  }
 }
 const lanes=[[8,56,1],[88,120,1],[88,136,-1],[280,328,1],[328,456,-1],[552,672,1]]
 const lifts=[]
 for(const [a,b,s] of lanes){
  land(a,b,s,10,39,-.07,0x324354)
  land(a,b,s,10.05,13.07,.126,gray)
  for(let i=a;i<b;i+=4){
   g.beam(0xd0d5bf,station(i,s,17.4,.01),station(i+1.79,s,17.4,.01),.126,.04,.64)
   for(const k of [13,21.51])g.beam(0x899ca1,station(i,s,k,-.01),station(i+4,s,k,-.01),.159,.33)
   if(i%16!==0)continue
   const x=X(i)+s*21.56,h=hill(i)
   g.block(gray,x,h+3.377,-i,.106,6.82,.121)
   g.block(black,x-s*.89,h+6.78,-i,2.04,.139,.454)
   g.block(i%32?white:gold,x-s*1.25,h+6.66,-i,1.22,.082,.351,2.5)
  }
  if(a===328||a===88&&s<0||a===280){
   // A through lane at ground level, three open decks above it.
   const h=a===328?4:3
   for(let left=a;left<b;left+=16){
    const t=left+8
    for(const z of [0,1,2,3]){
     const y=h+3.36*z,c=z%2?neon:gold
     for(const x of [14.21,23.32]){
      g.beam(gray,station(left,s,x,y),station(left+16,s,x,y),.51,.56)
      if(z===0)g.beam(steel,station(left,s,x,0),station(left,s,x,14.4),.563,.67)
     }
     land(left,left+16,s,13.81,30,y+.24,0x374658)
     g.beam(c,station(left,s,13.934,y-.16),station(left+16,s,13.934,y-.16),.042,.059,1.104)
     for(const m of [t-5,t,t+5]){
      g.beam(steel,station(m,s,14.04,y+.83),station(m,s,14.04,y+.18),.063)
      if(z<3)g.beam(white,station(m-1.42,s,16.85,y+3.11),station(m+1.42,s,16.85,y+3.11),.086,.072,1.57)
     }
     g.beam(gray,station(left,s,14.04,y+.83),station(left+16,s,14.04,y+.83),.071)
    }
   }
   const t=a+12
   lifts.push([t,s,12.58])
   for(const w of [-1.17,1.17]){
    g.beam(steel,station(t+w,s,12.58,.2),station(t+w,s,12.58,15.2),.23,.25)
    g.beam(neon,station(t+w,s,12.442,.5),station(t+w,s,12.442,15.1),.064,.067,1.22)
   }
  }
 }
 const lift=cityLift50(kit)
 const cabs=lift.pool(street,'Lift cars',6)
 const food=[[40,1],[111,-1],[318,1],[573,1]]
 for(const [t,s] of food){
  const at=(u,h,dx=0)=>station(t+u,s,12.28+dx,h)
  for(const u of [-1.86,1.86]){
   g.beam(black,at(u,.13),at(u,2.981),.058)
   g.block(0x75392e,...at(u*.63,.871),1.136,.069,1.223)
   g.block(steel,...at(u*.63,.483),.109,.742,.109)
   g.block(0xffdb94,...at(u*.63,1.095),.135,.391,.131,1.96)
  }
  for(let j=0;j<12;j++)g.block(j%2?0xa72a22:0xffe6cb,...at((j-5.5)*.352,3.126),2.741,.123,.36,.83,0,0,s*.138)
 }
 // Expressway crossing and a curving freight approach down to water level.
 const roads=[{a:540,y:9.91,angle:.17-slope(540),half:26},{a:632,y:11.376,angle:-.22,half:107}]
 const over=roads[1],bridge=model()
 bridge.block(0x3f5060,0,-.52,0,214,1.02,9.24)
 for(let i=-105;i<107;i+=6)bridge.block(0xe1dfd1,i,.006,0,3.012,.025,.133,.69)
 for(const s of [-1,1]){
  bridge.block(0xcfd4d9,0,.009,s*3.93,214,.03,.105,.619)
  bridge.block(gray,0,.24,s*4.417,214,.531,.312)
  bridge.block(neon,0,.236,s*4.591,214,.06,.044,.76)
  for(let i=-96;i<=96;i+=24){
   bridge.block(steel,i,2.914,s*4.12,.112,5.832,.13)
   bridge.block(white,i,5.921,s*3.23,.272,.16,2.11,1.87)
   bridge.block(gold,i,.534,s*4.43,.17,.13,.177,1.82)
  }
  for(const i of [17,49,82]){
   bridge.block(0x5b6876,s*i,-10,0,1.55,18,1.63)
   for(const z of [-3,3])bridge.beam(gray,[s*i,-4.73,0],[s*i,-.98,z],1,1)
  }
 }
 g.stamp(bridge,X(over.a),hill(over.a)+over.y,-over.a,over.angle)
 for(let i=592;i<766;i+=6){
  const at=t=>[X(t)+24,Math.max(.78,hill(t)-.065-(t-592)*.059),-t]
  const p=at(i),u=at(i+6)
  g.beam(steel,p,u,7.53,.61)
  for(const s of [-1,1])g.beam(gray,[p[0]+s*3.77,p[1]+.53,p[2]],[u[0]+s*3.77,u[1]+.53,u[2]],.19,.7)
  if(i%24===16)g.block(gray,p[0],p[1]/2-1,p[2],1.321,p[1]+2,1.08)
 }
 g.place(street,'Alleys, decks and interchange')
 const highlights=model()
 for(const s of [-1,1])highlights.block(s>0?red:gold,s*.65,.72,0,.21,.115,.084,2.141)
 const lamps=highlights.pool(street,'Distant lamps',48)
 const equipment=[[77,-1,5.04],[126,1,5.04],[215,-1,4.7],[255,1,4.93],[309,-1,4.69],[534,-1,4.78]]
 const ambulance=model()
 for(const s of [-1,1]){
  ambulance.block(0xff3e19,s*.555,2.468,-1.647,.355,.225,.427,6.21)
  ambulance.block(0xff332a,s*.922,2.201,1.886,.079,.157,.557,5.5)
  ambulance.block(0xff442a,s*.72,.958,-2.61,.183,.209,.081,5.6)
 }
 const warning=halo(street,0xff361b,0,0,0,5.47,3.195)
 const flash=ambulance.pool(street,'Emergency beacons',2)
 const roadUsers=[]
 let crowd=0
 function update(){
  const {local:at,time:t,line:q,base,rain,wet,q:quality}=scene
  street.visible=at>-275&&at<1010
  if(!street.visible){scene.siren=null;return}
  street.position.z=-base
  const nearby=(s,far=148)=>s-at<far&&s-at> -62
  const ride=(type,x,y,z,yaw,index,pitch=0)=>{
   const m=matrix(x,y,z,yaw,pitch)
   rides[type].push(m,colours[type]??paint[index%paint.length])
   if(type==='siren'){
    if(q.wrap(t*3.5,1)<.47){
     flash.push(m);warning.visible=quality>0
     warning.position.set(x-1.621*sin(yaw),y+2.552,z-1.621*cos(yaw))
     warning.material.opacity=.87
    }
    scene.siren={x,y:y+2,s:-z,time:t}
   }
   roadUsers.push(type)
  }
  warning.visible=false;scene.siren=null;crowd=0;roadUsers.length=0
  for(const r of Object.values(rides))r.start()
  people.start();lamps.start();flash.start();cabs.start()
  for(const [i,[a,b,s]] of lanes.entries()){
   if(b<at-64||a>at+172)continue
   for(const dir of [-1,1]){
    const n=Math.ceil((b-a+12)/23),offset=(dir===s?19.43:15.523)+(a===328?4.232:0)
    const v=dir*(9.6+q.sample(i+113+dir)*4)
    for(let j=0;j<n;j++){
     const id=i*13+2*j+Number(dir>0)
     const pos=a-5+q.wrap(v*t+q.sample(282+i)*27+j*(b-a+10)/n,b-a+10)
     if(!nearby(pos))continue
     const type=['kei','van','taxi','sedan','moto','sedan','taxi'][id%7]
     ride(type,...station(pos,s,offset,-.043),-slope(pos)+(dir<0?pi:0),id,dir*grade(pos))
    }
   }
   if(a===328||a===88&&s<0||a===280)for(let j=0;j<=(quality?2:0);j++){
    for(let pos=a+5;pos<b-4;pos+=13.79){
     const idx=Math.round(pos)+j*2
     if((idx%5)===0||!nearby(pos,quality?109:64))continue
     ride(idx%2?'kei':'sedan',...station(pos,s,16.72,(a===328?4:3)+3.36*j+.246),s*pi/2-slope(pos),idx)
    }
   }
  }
  for(const [i,b] of roads.entries())if(nearby(b.a,215)){
   const h=hill(b.a)+b.y
   for(const dir of [-1,1]){
    const n=i?9:3
    for(let j=0;j<n;j++){
     const raw=dir*t*(i?16.73:12.45)+(2*b.half*j/n)+q.sample(535+i+dir)*75+(i&&dir<0?28.61:0)
     const dx=q.wrap(raw,2*b.half)-b.half
     const z=dir*(i?2.36:2.73)
     const x=X(b.a)+cos(b.angle)*dx+sin(b.angle)*z
     const at=b.a+sin(b.angle)*dx-cos(b.angle)*z
     const run=-Math.floor(raw/(2*b.half))
     const type=i&&j===3&&dir<0&&q.sample(815+(run-1)*11)<.29?'siren':j===1&&dir>0?'bus':['taxi','kei','van','sedan','truck'][j%5]
     ride(type,x,h,-at,b.angle-dir*pi/2,j)
     if(type==='siren'){scene.siren.age=-dx/16.73;scene.siren.run=run}
     if(i&&quality)lamps.push(matrix(x,h,-at,b.angle-dir*pi/2))
    }
   }
  }
  if(at>434&&at<810)for(let j=0;j<6;j++){
   const k=596+q.wrap(t*13.4+j*28,168)
   ride(j%2?'truck':'van',X(k)+24,Math.max(.78,hill(k)-.065-(k-592)*.059)+.31,-k,-slope(k),j,grade(k)-.058)
  }
  if(quality)for(const [i,[a,side,r]] of lifts.entries()){
   if(!nearby(a))continue
   const f=q.wrap(t*.041+i*.327,1)
   const level=q.ramp(.07,.43,f)*(1-q.ramp(.55,.93,f))
   cabs.push(matrix(...station(a,side,r,level*10.1+.23),-slope(a)))
  }
  if(quality){
   for(const [i,[a,b,s]] of lanes.entries()){
    if(b<at-27||a>at+75)continue
    for(let j=0;j<(quality===1?2:5);j++){
     const k=8*i+j,dir=j%2?1:-1,v=1.09+q.sample(k+50)*.43
     const pos=a+q.wrap(v*t*dir+(b-a)*j/5+q.sample(k+900)*8,b-a)
     if(!nearby(pos,87))continue
     const phase=sin(t*v*5.34+k),dx=10.812+(dir>0?.775:0)
     people.person(...station(pos,s,dx,.136),-slope(pos)+(dir<0?pi:0),k,phase,rain>.17?1:0)
     crowd++
    }
   }
   for(const [i,[a,s]] of food.entries())if(nearby(a,74))for(const j of [-1,1]){
    people.person(...station(a+j*1.36,s,12.911,.119),pi*.5*s+.13*sin(t*.71+j),j+4*i+3,0)
    crowd++
   }
   for(const [i,[a,s,h]] of equipment.entries())if(nearby(a,80)){
    for(let j=0;j<(quality>1?13:6);j++){
     const f=q.wrap(t*.43+j/13+q.sample(i),1)
     vapour.add(X(a)+s*(12.364-f*.89),hill(a)+h+f*2.08,-a+f*q.gust(t)*2+.223*sin(j),.386+1.516*f,.081*(1-f))
    }
   }
  }
  vapour.end();people.end();lamps.end();flash.end();cabs.end()
  for(const r of Object.values(rides))r.end()
 }
 return {update,inspect:()=>({avenues:street.visible?{crowd,siren:scene.siren,lifts:cabs.o.count,rides:roadUsers.slice()}:null})}
}

// The meet is on the west apron. It cannot change the racing lane,
// service detector, opponent decisions or the time spent with the crew.
function buildMeet50(scene){
 const {kit}=scene,{model,point,matrix}=kit
 const root=group(scene.root),lot=model()
 root.name='V50/Midnight meet'
 const parts=[],lights=[],camera=[],fans=people50(kit,root,32)
 const paints=[0xe44317,0x346cc7,0xf5ebd4,0x75398a,0xe68c10,0x529284,0xc4323e,0x3a78a4]
 const accents=[0x31ffda,0xc75eff,0xff483a,0x50c8ff]
 const exhaust=vapour50(root,32,'Cold exhaust')
 const indices=[352,363,374,385,398,413,425,441]
 for(const [i,s] of indices.entries()){
  const x=X(s)-14.157,y=hill(s)+.128
  const yaw=-.974-slope(s)-.14*cos(3.2*i)
  const car=trafficShape50(kit,'tune',paints[i])
  if(i%3===0)car.block(0x1c2633,0,1.275,.035,1.21,.036,1.28)
  if(i%2)for(const d of [-1,1])car.block(0xffedc4,d*.809,.586,.36,.078,.073,2.38)
  lot.stamp(car,x,y,-s,yaw)
  const color=accents[i%4]
  const shade=halo(root,0,x,y+.021,-s,5.27,8.912,true)
  shade.rotation.z=yaw;shade.material.opacity=.93
  const strip=halo(root,color,x,y+.039,-s,4.686,8.261,true)
  strip.rotation.z=yaw;lights.push(strip)
  parts.push({x,y,s,yaw})
  for(const z of [-2.7,2.7]){
   const edge=point(s+z,-10.711,.49),far=point(s+z,-15.771,.48)
   lot.beam(0xdac5ac,edge,far,.047,.048,.921)
   lot.block(0x242f3b,edge[0],.531,edge[2],.109,.832,.117)
   lot.block(color,edge[0],.97,edge[2],.143,.16,.152,2)
  }
  for(const k of [-1,1]){
   const px=X(s+3.16*k)-11.25
   const c=halo(root,0xeaffff,px,1.651,-s-3.16*k,1.42,1.42)
   c.material.opacity=0;camera.push(c)
  }
 }
 for(const a of [354,383,412,439]){
  lot.beam(0x81dffa,point(a-2.6,-14.13,3.396),point(a+2.6,-14.13,3.396),.139,.249,2.63)
  for(const d of [-1,1]){
   const x=X(a+3*d)-14.214
   lot.block(0x162638,x,2.129,-a-3*d,.178,3.796,.184)
   lot.block(0xf53f34,x+.1,2.066,-a-3*d,.07,3.319,.099,1.79)
  }
 }
 lot.place(root,'Open bonnets')
 const signs=tex(1024,128,(g,w,h)=>{
  g.fillStyle='#101d33';g.fillRect(0,0,w,h)
  g.font='900 italic 70px Arial';g.fillStyle='#e2fefe';g.fillText('深夜会   /   TOKYO',47,88,632)
  g.fillStyle='#e93829';g.fillRect(751,0,273,h)
  g.fillStyle='#fff4de';g.fillText('23:50',769,88,231)
 })
 for(const a of [352,415]){
  const o=panel(root,signs,X(a)-13.369,3.949,-a,6.27,.819)
  o.rotation.y=1.38-slope(a)
 }
 function update(){
  const {time:t,local,base,line,q}=scene
  root.visible=local>162&&local<511
  if(!root.visible){scene.meet=null;return}
  root.position.z=-base
  const phase=line.wrap(t+line.sample(720)*2.59-1.719,7.49)
  const rev=Math.max(0,sin(phase*4.77))*line.ramp(2.121,1.811,phase)
  scene.meet={s:385,x:parts[3].x,y:parts[3].y+.61,rev,phase}
  fans.start()
  for(let i=0;i<parts.length;i++){
   const {x,y,s,yaw}=parts[i],near=s-local<93&&s-local>-34
   lights[i].visible=q>0&&near
   lights[i].material.opacity=.423+(i===3?.34*rev:.08*sin(4*t+i))
   for(let j=0;j<2;j++){
    const a=2*i+j,k=j*2-1
    const flash=near&&q&&a%5===1&&line.wrap(t+a*1.173,6.44)<.076
    camera[a].visible=!!flash
    camera[a].material.opacity=flash?.883:0
    if(!near||!q&&j)continue
    const v=s+3.16*k
    fans.person(X(v)-11.27,.133,-v,.981-slope(s)+k*.65+.051*sin(t+a),a,0,j?2:3)
    if(q>1)fans.person(X(v)-12.55,.137,-v+.49*k,1.272-slope(s)+.34*sin(.63*t+a),a+11,.034*sin(t*4.32+a))
   }
   if(!near||q===0)continue
   for(let j=0;j<4;j++){
    const f=line.wrap(t*1.5+j*.25,1),dist=2.277+f*1.15
    exhaust.add(x+sin(yaw)*dist,y+.267+.256*f,-s+cos(yaw)*dist,.24+f*.676,(1-f)*(.058+(i===3?.32*rev:0)))
   }
  }
  fans.end();exhaust.end()
 }
 return {update,inspect:()=>({meet:root.visible?{...scene.meet,count:parts.length}:null})}
}
