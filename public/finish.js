// Damage is continuous in body coordinates, including the trim and the
// liners behind the paint. Keep the rear lighting and number plate rigid.
function dentField(g,index){
 const pos=g.attributes.position
 const field=new Float32Array(pos.count*3)
 let active=false
 for(let j=0;j<pos.count;j++){
  const u=pos.getX(j),v=pos.getY(j),z=pos.getZ(j)
  const edge=max(0,min(1,(abs(u)-.65)*3.2))
  const door=edge*max(0,1-abs(z)*1.01)*max(0,1-((v-.52)*2.65)**2)
  const nose=max(0,min(1,(-z-1.6)/.66))**2
  const rear=index===2?0:max(0,min(1,(z-1.69)/.58))**2
  const fold=.5+.5*cos(u*8.6+v*5)
  field[3*j]=-Math.sign(u)*door*(.042+.018*sin(z*11+v*6))
  field[3*j+1]=(nose*.052+rear*.023)*(fold-.25)-.014*door
  field[3*j+2]=(nose*.126-rear*.065)*(.53+.47*fold)
  active ||= !!(door||rear||nose)
 }
 if(!active)return g
 const geo=g.clone()
 geo.morphAttributes.position=[new T.BufferAttribute(field,3)]
 geo.morphTargetsRelative=true
 return geo
}

function tyreRubber(){
 const m=new T.MeshStandardMaterial({color:0x15151a,roughness:.72,metalness:.035})
 m.userData.roadTyre=true
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 hub;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   hub=transformed;`)
  shader.fragmentShader='varying vec3 hub;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float radius=length(hub.yz);
   float shoulder=smoothstep(.072,.112,abs(hub.x));
   float bands=abs(fract(hub.x*24.)-.5);
   float groove=1.-smoothstep(.032,.16,bands);
   float cut=abs(fract(atan(hub.y,hub.z)*11.46+abs(hub.x)*7.)-.5);
   float tread=max(groove,.69*(1.-smoothstep(.01,.18,cut)));
   float side=.88+.16*cos(radius*387.);
   outgoingLight*=mix(1.-tread*.67,side,shoulder);
   #include <opaque_fragment>`)
 }
 return m
}

// Project the rear trim onto a measured section of concept.bin. Heights
// are in metres. Only the small corner radii need a second curvature term.
function conceptTrim(shell,carbon,lamp,coach=false){
 const trim=new T.MeshPhysicalMaterial({color:0x0c1016,roughness:.23,metalness:.4,clearcoat:1})
 const rows=[[.25,2.216],[.35,2.24],[.4,2.259],[.5,2.267],[.6,2.263],[.65,2.256],[.70,2.246],[.75,2.23],[.80,2.205],[.85,2.166],[.90,2.116]]
 function surface(x,y){
  const i=rows.findIndex(v=>v[0]>=y),a=rows[max(0,i-1)],b=rows[i]
  return a[1]+(b[1]-a[1])*(y-a[0])/max(.001,b[0]-a[0])-.089*x*x-(.066+max(0,y-.55)*1.15)*x**8
 }
 function strip(mat,left,right,bottom,top,offset){
  const geo=new T.PlaneGeometry(1,1,48,5),{position,uv}=geo.attributes
  for(let i=0;i<uv.count;i++){
   const x=left+(right-left)*uv.getX(i),v=uv.getY(i)
   const y=bottom(x)*(1-v)+v*top(x)
   position.setXYZ(i,x,y,surface(x,y)+offset)
  }
  geo.computeVertexNormals();mesh(shell,geo,mat,0,0,0)
 }
 const curve=x=>.772+.112*x**4
 strip(trim,-.872,.872,x=>curve(x)-.071+.058*x**4,x=>curve(x)+.044,.009)
 strip(lamp,-.854,.854,x=>curve(x)+.011,x=>curve(x)+.022,.014)
 const badge=tex(512,80,(g,w,h)=>{
  g.fillStyle='#0a0c11';g.fillRect(0,0,w,h);g.fillStyle='#e2e5e9'
  g.font='900 57px Arial';g.textAlign='center';g.fillText('C O N C E P T   X',w*.5,64)
 })
 badge.anisotropy=8
 strip(new T.MeshBasicMaterial({map:badge}),-.178,.178,()=>.712,()=>.766,.019)
 const vent=tex(512,128,(g,w,h)=>{
  g.fillStyle='#090b0f';g.fillRect(0,0,w,h);g.strokeStyle='#4b4c52';g.lineWidth=2
  for(let j=0;j<10;j++)for(let i=0;i<30;i++){
   g.beginPath()
   for(let k=0;k<=6;k++)g.lineTo(18*i+9*(j%2)+9*sin(k*pi/3),16*j+10*cos(k*pi/3))
   g.stroke()
  }
 })
 vent.anisotropy=8
 const inset=new T.MeshStandardMaterial({map:vent,metalness:.34,roughness:.43})
 for(const s of [-1,1]){
  const lo=s<0?-.866:.33,hi=s<0?-.33:.866
  strip(inset,lo,hi,x=>.432+.042*x*x,x=>.485+.155*x*x,.009)
  strip(lamp,lo,hi,x=>.46+.138*x*x,x=>.472+.138*x*x,.015)
  strip(lamp,s<0?-.818:.28,s<0?-.28:.818,x=>curve(x)-.038,x=>curve(x)-.021,.015)
  if(coach)continue
  const exhaust=group(shell,s*.67,.219,2.158)
  const rim=mesh(exhaust,new T.TorusGeometry(.079,.009,8,32),chrome,0,0,.079)
  rim.scale.y=.74
  const bore=cyl(exhaust,un(0x05060a),0,0,.006,.076,.143,32)
  bore.rotation.x=pi/2;bore.scale.z=.74
  // The door scallop and sill each follow the side profile.
  stroke3(shell,trim,.006,[s*1.022,.654,-.79],[s*1.046,.48,-.62],[s*1.022,.36,-.46],[s*1.007,.361,.07],[s*1.008,.41,.62],[s*1.026,.568,.804])
  stroke3(shell,carbon,.017,[s*.995,.162,-.65],[s*1.013,.16,-.28],[s*.998,.146,.5],[s*.982,.19,1.12])
 }
 if(coach)return
 for(const i of [-2,-1,0,1,2])box(shell,trim,i*.223,.166,2.143,.018,.118,.24).rotation.x=.29
 box(shell,trim,0,.308,2.244,.477,.155,.029)
}

function japanPlate(index){
 const map=tex(512,218,(g,w,h)=>{
  g.fillStyle='#eeeedd';g.fillRect(0,0,w,h)
  g.fillStyle=g.strokeStyle='#142e28';g.lineWidth=6;g.strokeRect(4,4,w-8,h-8)
  g.textAlign='center';g.font='bold 54px sans-serif';g.fillText(['東京 330','品川 399','練馬 302','横浜 331'][index],w/2,67)
  g.font='bold 125px Arial';g.fillText(['86-58','45-80','17-03','20-86'][index],w*.56,188)
  g.font='bold 49px sans-serif';g.fillText(['さ','ほ','き','ゆ'][index],53,163)
  for(const x of [51,461]){g.beginPath();g.arc(x,44,10,0,2*pi);g.fill()}
 })
 map.anisotropy=8;return map
}

// Detail follows the undeformed coordinates of the panel so the mesh can
// crumple without floating decals or a second coplanar surface.
function paintDetails(model){
 if(model===0)return `
  float centre=abs(surfacePoint.x);
  float aa=clamp(fwidth(centre),.001,.016);
  float stripe=1.-smoothstep(.105-aa,.105+aa,abs(centre-.143));
  float piping=1.-smoothstep(.01-aa,.01+aa,abs(centre-.284));
  float top=smoothstep(.35,.68,surfacePoint.y);
  outgoingLight=mix(outgoingLight,outgoingLight*.1+neon*.06,top*stripe);
  outgoingLight+=vec3(.78,1.,.04)*piping*top*.75;
 `
 if(model!==2)return ''
 return `
  float x=abs(surfacePoint.x),y=surfacePoint.y;
  if(surfacePoint.z < -1.72){
   float edge=clamp(fwidth(y)+fwidth(x),.002,.021);
   float centre=max(x-.345-(y-.29)*.29,abs(y-.338)-.078+.033*x*x);
   float side=max(abs(x-.665+.28*(y-.33))-.125,abs(y-.364)-.069-.12*(x-.65));
   float vent=min(side,centre);
   float rim=1.-smoothstep(.009-edge,.009+edge,abs(vent));
   vec2 grill=vec2(x*46.,y*53.);
   grill.x+=.5*mod(floor(grill.y),2.);
   float hole=smoothstep(.24,.5,length(fract(grill)-.5));
   float mask=1.-smoothstep(-edge,edge,vent);
   vec3 mesh=vec3(.005,.007,.011)+hole*(1.-smoothstep(.31,1.,edge*45.))*.038;
   outgoingLight=mix(outgoingLight,mesh,mask)+rim*.041;
   float brow=y-(.618+.21*(x-.42));
   float led=max(abs(brow)-.009,abs(x-.609)-.185);
   float glass=max(abs(brow)-.033,abs(x-.61)-.212);
   outgoingLight=mix(outgoingLight,vec3(.009,.013,.023)+.06*neon,1.-smoothstep(-edge,edge,glass));
   outgoingLight+=vec3(.67,.94,1.2)*(1.-smoothstep(-edge,edge,led));
  }
 `
}

// Wheel-space coordinates survive the different GLB axes and hub transforms.
// The whitewall insert and chrome wires on the Lowrider stay separate.
let sidewallStamp
function finishHubs(wheels,id){
 // The same maps follow the rolling hubs across all three quality levels.
 sidewallStamp??=['ALFA   /   ROAD','RS   •   SEMI SLICK','DRIFT   //   D1'].map(name=>tex(1024,64,g=>{
  g.fillStyle='#000';g.fillRect(0,0,1024,64)
  g.fillStyle='#fff';g.font='italic 900 46px Arial';g.textAlign='center'
  for(const x of [256,768]){
   g.fillText(name,x,48,402)
   for(let j=0;j<3;j++)g.fillRect(x-246+12*j,14,7,36)
  }
 }))
 const width=[.13,.13,.132,.098,.12,.044,.172][id]
 const radius=[.358,.358,.384,.295,.356,.334,.348][id]
 for(const w of Object.values(wheels)){
  const tyre=w.userData.compound={value:0,stamp:{value:sidewallStamp[0]}}
  if(w.userData.fit6){
   Coachwork.tyre(w.userData.casing6.material,w,id,tyre)
   continue
  }
  w.updateWorldMatrix(true,true)
  const inv=w.matrixWorld.clone().invert()
  w.traverse(n=>{
   if(!n.isMesh||!(n.material.userData.roadTyre||/^(Tyre|Wheel|Rim|Moulded rubber|Rubber|Tire|Tires)$/.test(n.material.name)))return
   const m=n.material=n.material.clone()
   const frame=inv.clone().multiply(n.matrixWorld)
   if(w.userData.priora){
    PrioraR5.tyre(m,frame,tyre,w.userData)
    return
   }
   const label=id===5?.899:id===3?.827:.901
   m.customProgramCacheKey=()=> 'wheel-42-'+id
   m.onBeforeCompile=s=>{
    s.uniforms.wet42=weather.u.wet
    s.uniforms.stamp42=tyre.stamp
    s.uniforms.compound=tyre
    s.uniforms.frame42={value:frame}
    s.vertexShader='uniform mat4 frame42; varying vec3 hub42;\n'+s.vertexShader.replace('#include <project_vertex>',`
     hub42=(frame42*vec4(transformed,1.)).xyz;
     #include <project_vertex>`)
    s.fragmentShader='varying vec3 hub42; uniform float wet42,compound; uniform sampler2D stamp42;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     float r42=length(hub42.yz)/${radius};
     float rubber42=smoothstep(${id===3?'.67,.71':id===4?'.776,.804':'.0,.1'},r42);
     float side42=smoothstep(.68,.91,abs(hub42.x)/${width});
     float theta42=atan(hub42.y,hub42.z*sign(hub42.x)+.000001)*.15915494+.5;
     float u42=hub42.x/${width};
     float roll42=atan(hub42.y,hub42.z+.000001)*.15915494;
     bool semi=compound>.5&&compound<1.5,slide=compound>1.5;
     float pattern42=roll42*(slide?42.:68.)+abs(u42)*(slide?2.45:.84);
     float cut42=1.-smoothstep(.055,.175,abs(fract(pattern42)-.5));
     float channels42=1.-smoothstep(.046,.125,abs(fract(u42*2.35)-.5));
     float tread42=max(channels42,cut42*.72);
     if(semi)tread42=1.-smoothstep(.023,.055,abs(abs(u42)-.39));
     if(slide)tread42=max(cut42,1.-smoothstep(.018,.056,abs(u42)));
     float stripe42=(r42-${label})*11.+.5;
     float ink42=texture2D(stamp42,vec2(1.-theta42,clamp(stripe42,0.,1.))).r;
     float relief42=1.-.78*tread42*(1.-side42)*(1.-smoothstep(.22,.85,fwidth(pattern42)));
     relief42+=side42*.08*cos(r42*260.);
     vec3 tone=semi?vec3(.99,.74,.12):slide?vec3(1.,.112,.045):vec3(.22,.24,.28);
     float band=1.-smoothstep(.007,.009+fwidth(r42),abs(r42-${label}-${id===5?".032":".047"}));
     float mark=side42*max(ink42,compound>.5?band:0.)*(1.-smoothstep(.019,.085,fwidth(r42)));
     vec3 casing=vec3(.014,.015,.019)*relief42*(semi?.72:slide?1.32:1.);
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(casing,tone,mark),rubber42);
     metalnessFactor=mix(metalnessFactor,.018,rubber42);
     float water42=wet42*(.83+.17*cos(r42*113.+theta42*31.41593));
     diffuseColor.rgb*=1.-.27*water42*rubber42;
     roughnessFactor=mix(roughnessFactor,(semi?.53:slide?.81:.68)-.15*side42-.24*water42,rubber42);`)
   }
  })
 }
}

// Kept on the current material so imported emissive maps and alpha survive.
function surfaceFinish(m,kind){
 if(!m.isMeshStandardMaterial||m.userData.finish42)return m
 m.userData.finish42=kind
 const lens=kind==='lens',disc=kind==='disc'
 m.roughness=lens?.115:disc?.37:kind==='carpet'?.96:kind==='vinyl'?.62:.74
 m.metalness=lens?.12:disc?.79:0
 const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>key+'-42-'+kind
 m.onBeforeCompile=function(s,r){
  prior.call(this,s,r)
  s.vertexShader='varying vec3 detail42;\n'+s.vertexShader.replace('#include <project_vertex>',`
   detail42=position;
   #include <project_vertex>`)
  s.fragmentShader='varying vec3 detail42;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 st42=detail42.xy+detail42.z*vec2(.43,.79);
   ${lens?`
    vec2 prism42=st42*vec2(132.,85.);
    float fade42=1.-smoothstep(.25,1.,length(fwidth(prism42)));
    float rib42=cos(prism42.x*6.283)*cos(prism42.y*6.283);
    float cell42=smoothstep(.34,.5,abs(fract(st42.x*19.)-.5));
    outgoingLight*=1.+.23*rib42*fade42-.31*cell42*(1.-smoothstep(.02,.07,fwidth(st42.x)));
    outgoingLight+=vec3(.16,.19,.23)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
   `:disc?`
    float ring42=length(detail42.yz);
    float spoke42=atan(detail42.y,detail42.z+.00001)*3.81972;
    float hole42=length(vec2(fract(spoke42+ring42*8.)-.5,(ring42-.168)*25.));
    outgoingLight*=1.+.18*cos(ring42*1650.)*(1.-smoothstep(.001,.005,fwidth(ring42)))
                   -.72*(1.-smoothstep(.07,.135,hole42))*(1.-smoothstep(.15,.65,fwidth(spoke42)));
   `:`
    vec2 weave42=st42*${kind==='carpet'?'460.':kind==='vinyl'?'330.':'158.'};
    float fade42=1.-smoothstep(.28,1.2,length(fwidth(weave42)));
    float grain42=fract(sin(dot(floor(weave42*2.),vec2(36.7,87.1)))*8271.);
    outgoingLight*=1.+(grain42-.5)*${kind==='carpet'?'.76':'.31'}*fade42;
    ${kind==='leather'?'outgoingLight*=1.-.48*fade42*(1.-smoothstep(.09,.24,length(fract(weave42)-.5)));':''}
   `}
   #include <opaque_fragment>`)
 }
 return m
}

function projectorFinish(color){
 const m=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.78})
 return surfaceFinish(m,'lens')
}
