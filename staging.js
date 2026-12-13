// The starter and the toast share the original cast atlas.
function buildStaging(){
 const cast=new T.TextureLoader().load('./art/cast.webp')
 cast.colorSpace=T.SRGBColorSpace;cast.anisotropy=4
 function cutout(parent,right,height){
  const g=new T.PlaneGeometry(height/2,height)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+Number(right))*.5)
  return mesh(parent,g,new T.MeshBasicMaterial({map:cast,transparent:true,alphaTest:.07,depthWrite:false,fog:!right}),0,0,0)
 }
 const starter=group(city,-1.92,0,-6.45)
 // The face is a sculpted surface. Keep the original atlas for the skin,
 // but project only from the front so the cheeks do not wrap onto the hair.
 const V=T.Vector3,body=group(starter),head=group(body,0,.57,.047)
 const cargo=matte(0x1d1c24),boots=matte(0x131823),hair=matte(0x16131e),stripe=lit(0xc0e7f2)
 const leather=matte(0x262633),thread=matte(0x80131c)
 const skin=new T.MeshStandardMaterial({map:cast,roughness:.7,emissiveMap:cast,emissive:0xffffff,emissiveIntensity:.39,side:T.DoubleSide})
 const fabric=skin.clone();fabric.emissiveIntensity=.19
 const fallbacks=[]
 function textured(parent,g,mat,base){
  const o=mesh(parent,g,mat,0,0,0)
  fallbacks.push({o,base,mat})
  return o
 }
 function profile(parent,levels,face=false){
  const pos=[],uv=[],idx=[],steps=face?48:32
  levels.forEach(([y,w,r,cz,py,span],j)=>{
   for(let i=0;i<=steps;i++){
    const a=pi*(2*i/steps-1),k=pos.length/3,dx=sin(a),z=cos(a)
    let depth=cz+r*z
    if(face&&z>0){
     const x=dx*w
     const bump=(u,v,h,b)=>Math.exp(-(((abs(x)-u)/h)**2+((y-v)/b)**2))
     depth+=z*(.018*bump(0,.084,.013,.025)+.009*bump(0,.072,.016,.009)
      +.007*bump(.033,.128,.03,.013)-.008*bump(.033,.108,.021,.013)
      +.006*bump(.048,.076,.028,.022)+.009*bump(0,.043,.028,.014)+.005*bump(0,.015,.022,.012))
    }
    pos.push(w*dx,y,depth)
    uv.push((112+dx*span)/550,1-py/550)
    if(i&&j)idx.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
   }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return textured(parent,g,face?skin:fabric,matte(face?0xb88163:0xbc1523))
 }
 profile(body,[[-.032,.147,.105,0,244,43],[.06,.15,.108,.006,225,42],
  [.085,.145,.111,.008,215,41],[.19,.124,.092,.017,191,37],[.26,.136,.102,.017,175,38],
  [.34,.157,.115,.024,151,43],[.39,.159,.119,.024,138,43],[.45,.177,.105,.026,122,48],
  [.493,.167,.085,.025,110,48],[.52,.111,.073,.025,103,30],[.53,.083,.061,.035,98,22],
  [.568,.081,.064,.035,94,20],[.57,.048,.045,.045,93,13]])
 const complexion=matte(0xba866c)
 cyl(body,complexion,0,.568,.047,.05,.109,24)
 profile(head,[[0,.016,.031,.048,93,5],[.009,.039,.05,.032,90,10],
  [.024,.055,.064,.025,86,14],[.04,.067,.073,.018,82,17],[.051,.071,.077,.014,79,18],
  [.063,.076,.081,.012,76,19],[.072,.079,.084,.01,73,20],[.081,.081,.088,.007,70,21],
  [.096,.084,.093,.003,66,21],[.108,.085,.096,.001,62,21],[.119,.086,.097,.001,59,21],
  [.13,.087,.098,0,55,22],[.145,.088,.099,-.003,51,22],[.164,.087,.094,-.004,45,22],
  [.19,.081,.087,-.009,39,20],[.213,.068,.071,-.011,32,17],[.23,.046,.048,-.011,27,11],
  [.24,.01,.01,-.01,23,3]],true)
 oval(head,hair,0,.136,-.041,.097,.114,.095)
 oval(head,hair,0,.217,-.085,.054,.052,.065)
 const pony=group(head,0,.23,-.098)
 for(let i=0;i<8;i++){
  const u=(i-3.5)/7,flow=matte(i%2?0x211c25:0x10121a)
  stroke3(pony,flow,.017+.005*cos(i),[u*.049,0,0],[-.061+u*.068,.017,-.09],
   [-.115+u*.11,-.048,-.16],[-.198+u*.128,-.127+u*.09,-.228],[-.26+u*.136,-.189+u*.12,-.277])
 }
 for(const s of [-1,1]){
  oval(head,complexion,s*.082,.089,-.001,.012,.026,.014)
  oval(head,stripe,s*.084,.07,.009,.005,.006,.005)
  stroke3(head,hair,.011,[s*.03,.232,.015],[s*.08,.176,.038],[s*.084,.131,.036],[s*.078,.081,.028])
  stroke3(body,thread,.008,[0,.506,.109],[s*.073,.51,.094],[s*.09,.559,.067])
 }
 oval(body,cargo,0,.008,0,.157,.111,.105)
 cyl(body,cargo,0,.048,0,.149,.044,32).scale.z=.76
 box(body,leather,0,.051,.121,.052,.036,.012)
 const shadow=halo(starter,0,0,.022,0,1.08,.72,true)

 // Continuous swept surfaces run over elbows and knees. Tangents are
 // averaged at the bend so no cap or separate joint can show through.
 function garment(parent,s,sleeve){
  const widths=sleeve?[.026,.061,.069,.061,.057,.055,.053,.056,.051,.048,.047,.043,.038,.034,.033]:
   [.068,.09,.095,.092,.082,.075,.069,.07,.065,.069,.068,.063,.056,.053,.05]
  const steps=24,n=widths.length-1
  const g=new T.PlaneGeometry(1,1,steps,n),{position,uv}=g.attributes
  const o=textured(parent,g,fabric,sleeve?thread:cargo)
  o.frustumCulled=false
  const points=widths.map(()=>new V()),side=new V(),front=new V(),tangent=new V()
  for(let i=0;i<=n;i++)for(let j=0;j<=steps;j++){
   const t=i/n,u=sin(2*pi*j/steps)
   const px=sleeve?65-23*t+u*11:112+s*(23+20*t)+u*16
   uv.setXY(i*(steps+1)+j,px/550,1-(sleeve?112+142*t:236+239*t)/550)
  }
  return (a,b,c)=>{
   for(let i=0;i<=n;i++){
    const t=i/n*2
    if(t<=1)points[i].lerpVectors(a,b,t)
    else points[i].lerpVectors(b,c,t-1)
   }
   points[n/2].multiplyScalar(.7).addScaledVector(points[n/2-1],.15).addScaledVector(points[n/2+1],.15)
   for(let i=0;i<=n;i++){
    tangent.subVectors(points[min(n,i+1)],points[max(0,i-1)]).normalize()
    side.set(-tangent.y,tangent.x,0)
    if(side.lengthSq()<.01)side.set(1,0,0)
    side.normalize();front.crossVectors(tangent,side).normalize()
    const p=points[i]
    for(let j=0;j<=steps;j++){
     const a=2*pi*j/steps,k=i*(steps+1)+j
     const w=widths[i]*(1+.045*cos(3*a+1.6*i)+.028*sin(5*a-2.6*i))
     const x=w*sin(a),z=w*(sleeve?1:1.115)*cos(a)
     position.setXYZ(k,p.x+x*side.x+z*front.x,p.y+x*side.y+z*front.y,p.z+z*front.z)
    }
   }
   position.needsUpdate=true;g.computeVertexNormals()
  }
 }
 const limbs=[-1,1].map(s=>{
  const leg=garment(starter,s,false),sleeve=garment(body,s,true)
  const shoe=group(starter)
  oval(shoe,boots,0,-.022,.042,.062,.059,.134)
  oval(shoe,leather,0,-.059,.047,.061,.018,.127)
  oval(shoe,boots,0,.01,0,.059,.068,.07)
  for(let i=0;i<3;i++)box(shoe,stripe,0,.027-i*.006,.072+.019*i,.069,.005,.006)
  const shoulder=new V(s*.139,.453,.024),mid=new V(),fist=group(body)
  oval(fist,boots,0,0,0,.039,.054,.038)
  for(let j=0;j<4;j++)oval(fist,leather,.007*s,(j-1.5)*.018,.024,.033,.011,.022)
  oval(fist,boots,-.026*s,.01,.024,.017,.041,.018).rotation.z=-s*.51
  const contact=halo(starter,0,0,.019,0,.28,.4,true)
  return {s,leg,shoe,sleeve,shoulder,mid,fist,contact}
 })
 const pivot=group(body)
 function run(t,k,fade){
  const period=.63,velocity=1.91,stride=period*velocity,cycle=(t+4)/period
  starter.position.z=-5.14+velocity*t
  const bounce=cos(4*pi*(cycle-.18))
  body.position.set(-.031*cos(2*pi*(cycle-.18)),.9-.034*bounce,0)
  body.rotation.set(.053,.108*sin(2*pi*cycle),.045*cos(2*pi*cycle))
  head.rotation.y=-body.rotation.y*.87-.065
  head.rotation.x=-.04+.04*sin(4*pi*cycle)
  head.rotation.z=-body.rotation.z*.85
  pony.rotation.z=.175*sin(2*pi*cycle-.39)
  pony.rotation.x=.22*sin(4*pi*cycle)
  for(const {s,leg,shoe,sleeve,shoulder,mid,fist,contact} of limbs){
   const q=(cycle+(s>0?.5:0))%1,swing=max(0,(q-.36)/.64)
   const lift=sin(pi*swing)
   // During stance, world-space shoe velocity is exactly zero. The heel
   // folds up on recovery and the knee is solved from both bone lengths.
   const z=q<.36?stride*(.18-q):stride*(-.18+.36*swing-.112*sin(2*pi*swing))
   const ankle=new V(s*.112,.077+.253*lift*(1.17-.8*swing),z)
   const hip=new V(body.position.x+s*.082,body.position.y,0)
   const axis=ankle.clone().sub(hip),length=axis.length()
   const bend=new V(0,axis.z,-axis.y).normalize().multiplyScalar(Math.sqrt(max(0,.444**2-length**2*.25)))
   const knee=hip.clone().lerp(ankle,.5).add(bend)
   leg(hip,knee,ankle)
   shoe.position.copy(ankle);shoe.rotation.x=.89*lift*(1.28-swing)
   contact.position.set(ankle.x,.021,z+.04);contact.material.opacity=fade*(1-lift)*.96
   const pump=cos(2*pi*(q+.05)),upper=shoulder
   const end=fist.position
   if(s>0){
    mid.set(.349,.636-.39*k,.083+.012*k)
    end.set(.412,.85-.48*k,.128+.24*k)
    pivot.position.copy(end)
   }else{
    mid.set(-.212,.262+.046*pump,-.037-.128*pump)
    end.set(-.178,.275-.114*pump,.14-.151*pump)
   }
   const delta=end.clone().sub(upper)
   const reach=delta.length(),axisArm=delta.normalize()
   const hinge=mid.clone().sub(upper)
   hinge.addScaledVector(axisArm,-hinge.dot(axisArm)).normalize()
   mid.copy(upper).lerp(end,.51).addScaledVector(hinge,Math.sqrt(max(0,.271**2-.25*reach**2)))
   fist.rotation.z=s>0?-.19-.86*k:.16*pump
   sleeve(upper,mid,end)
  }
  shadow.material.opacity=.83*fade
 }
 const shaft=cyl(pivot,lit(0x9ca5ae),0,.473,0,.015,1.085,12)
 const clothGeometry=new T.PlaneGeometry(1.09,.685,32,12)
 const checks=tex(512,320,g=>{
  for(let y=0;y<5;y++)for(let x=0;x<8;x++){
   g.fillStyle=(x+y)%2?'#f7faff':'#0a1119';g.fillRect(x*64,y*64,64,64)
  }
  g.strokeStyle='#888888';g.lineWidth=4;g.strokeRect(2,2,508,316)
 })
 const flag=mesh(pivot,clothGeometry,new T.MeshStandardMaterial({map:checks,side:T.DoubleSide,roughness:.83}),0,0,0)
 flag.frustumCulled=false
 const fabrics=new Set()
 starter.traverse(o=>{if(o.isMesh&&o!==shadow&&!o.material.transparent)fabrics.add(o.material)})
 for(const m of fabrics)m.transparent=true
 const {position,uv}=clothGeometry.attributes
 function signal(t){
  starter.visible=t<.63
  if(!starter.visible)return
  const down=clamp((t+.48)/.64,0,1),k=down*down*(3-2*down)
  pivot.rotation.z=-.16+.205*sin(t*4.5)-k*1.04
  for(let i=0;i<position.count;i++){
   const u=uv.getX(i),v=uv.getY(i),wave=8.7*u-10*t+v*1.6
   position.setXYZ(i,.008+u*(1.015+.025*sin(wave)),.303+v*.685+u*(.042*sin(wave*.83)-u*.115+.22*sin(k*pi)),u*(.111*cos(wave)+.038*sin(wave*1.63)))
  }
  position.needsUpdate=true;clothGeometry.computeVertexNormals()
  const fade=clamp((.63-t)/.33,0,1)
  for(const {o,base,mat} of fallbacks)o.material=cast.image?mat:base
  run(t,k,fade)
  for(const m of fabrics)m.opacity=fade
 }
 let hand
 function paintToast(g,w,h){
  if(!hand.visible||!cast.image)return
  const k=h/(2*Math.tan(18*pi/180)*-hand.position.z)
  const {width,height}=cast.image
  g.save();g.translate(w*.5+hand.position.x*k,h*.5-hand.position.y*k)
  g.rotate(-hand.rotation.z)
  g.drawImage(cast.image,width/2,0,width/2,height,-.1225*k,-.245*k,.245*k,.49*k)
  g.restore()
 }
 function toast(parent){
  hand=cutout(parent,true,.49)
  let spare
  hand.renderOrder=5
  const lift={value:0}
  hand.material.onBeforeCompile=shader=>{
   shader.uniforms.lift=lift
   shader.fragmentShader='uniform float lift;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 st=vMapUv;
    float glint=exp(-abs(st.x-.73-.085*lift+.014*st.y)*180.);
    diffuseColor.rgb+=glint*vec3(.21,.149,.061)*smoothstep(.59,.71,st.y);
    diffuseColor.rgb*=.79+.2*lift;
   `)
  }
  return (raise,time)=>{
   lift.value=raise
   hand.visible=raise>0&&!!cast.image
   hand.position.set(min(.43,C.aspect*.254)-min(.145,C.aspect*.082)*raise,-.621+.503*raise+.003*sin(time*4),-.995)
   hand.rotation.z=.09+raise*.136+.016*sin(time*2.7)
   if(raise>0&&!cast.image&&!spare){
    spare=bottle(parent,0,0,0);spare.scale.setScalar(.91)
    spare.traverse(item=>{if(item.material)item.material.fog=false})
   }
   if(spare){
    spare.visible=raise>0&&!cast.image
    spare.position.copy(hand.position);spare.position.y-=.116
    spare.rotation.z=hand.rotation.z
   }
  }
 }
 return {starter,signal,toast,paintToast}
}
