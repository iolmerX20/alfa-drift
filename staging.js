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
 // Map the original marshal's face and jacket onto elliptical sections.
 // Each limb below has its own joints, volume and ground contact.
 const V=T.Vector3,body=group(starter)
 const skin=new T.MeshStandardMaterial({map:cast,roughness:.72,emissiveMap:cast,emissive:0xffffff,emissiveIntensity:.3,alphaTest:.3,side:T.DoubleSide})
 const jacket=matte(0xbf1822),cargo=matte(0x191c25),boots=matte(0x131823),hair=matte(0x10111a),stripe=lit(0xc0e7f2)
 function profile(levels){
  const pos=[],uv=[],idx=[],steps=32
  levels.forEach(([y,w,r,cz,px,py,span],j)=>{
   for(let i=0;i<=steps;i++){
    const a=pi*(2*i/steps-1),k=pos.length/3
    pos.push(w*sin(a),y,cz+r*cos(a));uv.push((px+sin(a)*span)/550,1-py/550)
    if(i&&j)idx.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
   }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return mesh(body,g,skin,0,0,0)
 }
 profile([[0,.157,.109,0,112,252,48],[.108,.152,.103,.015,112,222,46],
  [.196,.129,.093,.017,112,193,39],[.323,.146,.11,.029,111,156,40],
  [.438,.17,.116,.039,111,125,43],[.505,.159,.087,.045,111,108,39],
  [.545,.077,.064,.05,110,93,20],[.59,.058,.048,.052,110,85,12]])
 profile([[.563,.035,.065,.08,111,93,12],[.615,.078,.09,.069,111,80,20],
  [.703,.095,.102,.056,111,54,23],[.767,.087,.088,.048,110,36,21],[.799,.028,.034,.046,110,24,7]])
 oval(body,hair,0,.697,.006,.105,.117,.086)
 const pony=group(body,0,.756,-.043)
 oval(pony,hair,0,-.077,-.077,.059,.139,.058).rotation.x=.64
 oval(pony,hair,0,-.177,-.16,.041,.119,.047).rotation.x=.79
 oval(body,cargo,0,.02,0,.157,.113,.108)
 const shadow=halo(starter,0,0,.022,0,1.08,.72,true)
 const downAxis=new V(0,-1,0)
 function bone(parent,mat,radius,taper){
  const root=group(parent)
  const geo=new T.CylinderGeometry(radius,taper,1,18,14)
  const {position,uv}=geo.attributes
  const sleeve=mat===jacket,top=sleeve?(radius>.05?118:190):(radius>.08?253:368)
  for(let i=0;i<position.count;i++){
   const v=.5-position.getY(i),x=position.getX(i)
   const pleat=1+.044*sin(v*42+x*24)+.033*sin(v*23-x*21)
   const u=sleeve?(top===118?59-14*v:46-8*v):(top===253?81-10*v:71-17*v)
   const w=sleeve?10:17
   uv.setXY(i,(u+x/radius*w)/550,1-(top+v*(sleeve?66:109))/550)
   position.setX(i,x*pleat);position.setZ(i,position.getZ(i)*pleat)
  }
  geo.computeVertexNormals()
  const shape=mesh(root,geo,skin,0,-.5,0)
  return {root,shape,set(a,b){
   const axis=b.clone().sub(a)
   root.position.copy(a);root.scale.y=axis.length()
   root.quaternion.setFromUnitVectors(downAxis,axis.normalize())
  }}
 }
 const limbs=[-1,1].map(s=>{
  const thigh=bone(starter,cargo,.098,.067),shin=bone(starter,cargo,.071,.047)
  const shoe=group(starter)
  oval(shoe,boots,0,-.022,.042,.062,.059,.134)
  oval(shoe,cargo,0,-.059,.047,.061,.018,.127)
  oval(shoe,boots,0,.01,0,.059,.068,.07)
  for(let i=0;i<3;i++)box(shoe,stripe,0,.027-i*.006,.072+.019*i,.069,.005,.006)
  const joint=oval(starter,cargo,0,0,0,.07,.073,.069)
  oval(thigh.root,cargo,.065*s,-.62,.01,.026,.188,.072)
  const arm=bone(body,jacket,.063,.045),fore=bone(body,jacket,.049,.036)
  for(const limb of [arm,fore])box(limb.root,stripe,.045*s,-.51,0,.006,.82,.018)
  cyl(shin.root,cargo,0,-.883,0,.056,.073,14)
  const shoulder=oval(body,jacket,s*.159,.453,.046,.069,.078,.072)
  const elbow=oval(body,jacket,0,0,0,.049,.051,.05)
  const fist=oval(body,boots,0,0,0,.048,.067,.048)
  const thumb=oval(body,boots,0,0,0,.019,.042,.022)
  const contact=halo(starter,0,0,.019,0,.28,.4,true)
  return {s,thigh,shin,shoe,joint,arm,fore,shoulder,elbow,fist,thumb,contact}
 })
 const pivot=group(body)
 function run(t,k,fade){
  const period=.63,velocity=1.91,stride=period*velocity,cycle=(t+4)/period
  starter.position.z=-5.14+velocity*t
  const bounce=cos(4*pi*(cycle-.18))
  body.position.set(-.031*cos(2*pi*(cycle-.18)),.9-.034*bounce,0)
  body.rotation.set(.053,.108*sin(2*pi*cycle),.045*cos(2*pi*cycle))
  pony.rotation.z=.38*sin(2*pi*cycle-.39)
  pony.rotation.x=.22*sin(4*pi*cycle)
  for(const {s,thigh,shin,shoe,joint,arm,fore,shoulder,elbow,fist,thumb,contact} of limbs){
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
   thigh.set(hip,knee);shin.set(knee,ankle);joint.position.copy(knee)
   shoe.position.copy(ankle);shoe.rotation.x=.89*lift*(1.28-swing)
   contact.position.set(ankle.x,.021,z+.04);contact.material.opacity=fade*(1-lift)*.96
   const pump=cos(2*pi*(q+.05)),upper=shoulder.position
   const mid=elbow.position,end=fist.position
   if(s>0){
    mid.set(.349,.636-.39*k,.083+.012*k)
    end.set(.331,.853-.48*k,.164+.24*k)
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
   thumb.position.copy(end).add(new V(-.034*s,.01,.028))
   arm.set(upper,mid);fore.set(mid,end)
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
  run(t,k,fade)
  for(const m of fabrics)m.opacity=fade
 }
 function toast(parent){
  const hand=cutout(parent,true,.52)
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
   hand.visible=raise>0
   hand.position.set(min(.37,C.aspect*.249)-min(.184,C.aspect*.084)*raise,-.621+.435*raise+.003*sin(time*4),-.995)
   hand.rotation.z=.09+raise*.136+.016*sin(time*2.7)
  }
 }
 return {starter,signal,toast}
}
