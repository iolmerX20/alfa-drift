// Two independent subjects share one alpha atlas. UVs stay fixed on each
// cutout, only the actual pole and the subdivided cloth change shape.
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
 const officer=cutout(starter,false,1.94)
 officer.position.set(.103,.90,0)
 const shadow=halo(starter,0,0,.022,0,1.39,.79,true)
 const pivot=group(starter,.334,1.777,-.025)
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
 for(const m of [flag.material,shaft.material])m.transparent=true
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
  shadow.material.opacity=.87*fade
  officer.material.opacity=flag.material.opacity=shaft.material.opacity=fade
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
