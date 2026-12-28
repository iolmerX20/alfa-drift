// Shinjuku, 0–672 m with the R2 reference at 80–280 m. The car, racing line, weather, signs and v3 light atlas
// stay independent of these instanced Blender meshes. No per-frame rebuilding.
function shinjukuMaterial(panes,uniforms,small=false){
 const reflection=panes&&press14?.glass
 if(reflection?.fragment)Object.assign(uniforms,reflection.uniforms)
 return new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,transparent:panes,depthWrite:!panes,
  vertexShader:`
   attribute vec4 finishData,fixtureLight;
   ${small?`
   attribute vec3 r8Reach;
   uniform vec3 r8Profile;
   varying float r8Coverage;`:''}
   attribute vec4 color;
   varying vec3 worldPos, worldNormal, ink, lot, localLight;
   varying vec2 uv0;
   varying vec4 style;
   void main(){
    mat4 part=modelMatrix*instanceMatrix;
    vec4 world=part*vec4(position,1.);
    worldPos=world.xyz;
    ${small?`
    float limit=dot(r8Reach,r8Profile);
    float gap=abs(cameraPosition.z-modelMatrix[3].z+instanceColor.y);
    r8Coverage=1.-smoothstep(limit-21.,limit-1.,gap);`:''}
    vec3 u=part[0].xyz,v=part[1].xyz,w=part[2].xyz;
    worldNormal=normalize(mat3(cross(v,w),cross(w,u),cross(u,v))*normal);
    ink=color.rgb*color.rgb;
    lot=instanceColor;uv0=uv;
    style=finishData;localLight=fixtureLight.rgb;
    ${route8?`
    // Sink the distant skyline behind the haze before the far clip.
    world.y=mix(world.y,min(-7.,world.y),smoothstep(233.,316.,abs(cameraPosition.z-world.z)));`:''}
    gl_Position=projectionMatrix*(viewMatrix*world);
   }`,
  fragmentShader:`
   ${small?'varying float r8Coverage;':''}
   uniform sampler2D facades,rooms,detailMap;
   uniform sampler2D redShop,showroom,kiosk,cafe,redBank,whiteBank;
   uniform vec3 haze;
   uniform float wet,density,lapOrigin;
   uniform vec4 districtTime50;
   ${reflection?.fragment||''}
   ${panes&&route8?'uniform float r8Glass;':''}
   varying vec3 worldPos, worldNormal, ink, lot, localLight;
   varying vec2 uv0;
   varying vec4 style;
   float peak(float v,float sharpness){return pow(max(0.,1.-abs(v)),sharpness);}
   ${streetLight?.city||''}
   float sat(float x){return clamp(x,0.,1.);}
   void main(){
    ${small?`
    // Stagger the last few pixels of narrow details in screen space. They
    // retain their actual position, hue and depth until the final sample.
    float pixel=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(r8Coverage<=pixel)discard;`:''}
    vec3 cell=worldPos;cell.z+=lapOrigin;
    vec3 n=normalize(worldNormal);
    vec3 eye=cameraPosition-worldPos;
    float dist=length(eye);
    vec3 V=eye/max(.01,dist);
    n*=dot(n,V)<0.?-1.:1.;
    vec3 ref=reflect(-V,n);
    float rim=pow(1.-sat(dot(n,V)),3.);
    float fog=1.-exp(-density*density*dist*dist);
    float chip=floor(style.x+.5),gain=style.y/32.;
    float ao=style.z/255.;
    float y=cell.y-lot.z;
    float h=cell.z;
    float along=h+lot.y;
    float warmSide=sin(.127*h+cell.x*.259+1.23);
    vec3 tint=mix(vec3(.15,.55,1.),vec3(1.,.207,.059),smoothstep(-.4,.83,warmSide));
    float pool=.5+.5*cos((along+6.7)*.39269908);
    vec3 col;float alpha=1.;
    ${panes?`
    // A real, recessed second layer. The reflected skyline moves with the eye;
    // there is no second full-resolution reflection camera for shop windows.
    vec2 screenUV=vec2(fract(ref.z*.36+h*.029+cell.x*.011),clamp(.24+ref.y*.84+y*.048,.02,.99));
    vec3 gloss=texture2D(facades,screenUV).rgb;
    float streak=peak(.11-sin(h*.32+y*.13+ref.z*1.7),7.);
    col=.038*vec3(.39,.58,.68)+gloss*(.65+.54*rim)+tint*.095*streak;
    col+=mix(vec3(.18,.27,.39),vec3(.58,.68,.82),streak)*rim*.34;
    alpha=.145+.34*rim+streak*.073;
    if(districtTime50.y>0.){
     float sweep=fract((cell.z+districtTime50.x*34.+y*.57)/145.+districtTime50.z);
     float red=1.-smoothstep(.004,.086,abs(sweep-.5));
     col+=vec3(.69,.055,.021)*red*(.26+rim);
     alpha+=.136*red;
    }
    ${reflection?.fragment?`
    vec3 banner=shopPrint14(worldPos,ref,dist);
    col+=banner*(.91+.84*rim);
    alpha+=.134*max(banner.r,max(banner.g,banner.b));
    `:''}
    ${route8?`
    // At the batch threshold the whole pane is still transparent. Fade
    // the moving reflection by its station, including on the second lap.
    float eyeGap=abs(cameraPosition.z+lot.y+lapOrigin);
    alpha*=1.-smoothstep(r8Glass-25.,r8Glass-1.,eyeGap);`:''}
    `:`
    if(chip==8.){
     float tile=lot.x;
     // Sample the already resident game textures. The eight interiors in
     // districts.webp have unequal gutters, matching the original cuts.
     vec2 st=vec2(.004,.012)+uv0*vec2(.992,.976);
     vec3 indoor;
     if(tile<.5)indoor=texture2D(redShop,st).rgb;
     else if(tile<1.5)indoor=texture2D(showroom,st).rgb;
     else if(tile<2.5)indoor=texture2D(kiosk,st).rgb;
     else if(tile<3.5)indoor=texture2D(cafe,st).rgb;
     else if(tile<11.5){
      float i=mod(tile,4.);
      vec2 interval=i<.5?vec2(.519,.639):i<1.5?vec2(.639,.755):i<2.5?vec2(.755,.875):vec2(.875,1.);
      float u=(tile<7.5?.0:.5)+.0032+.4936*st.x;
      float v=1.-interval.y+.0032+(interval.y-interval.x-.0064)*st.y;
      indoor=texture2D(rooms,vec2(u,v)).rgb;
     }else if(tile<13.5)indoor=texture2D(redBank,st).rgb;
     else indoor=texture2D(whiteBank,st).rgb;
     float jamb=smoothstep(.0,.032,min(uv0.x,1.-uv0.x));
     float shade=mix(.56,1.,jamb)*(.74+.26*smoothstep(.0,.08,min(uv0.y,1.-uv0.y)));
     col=indoor*(tile>11.5?1.19:1.04)*shade;
    }else if(chip==9.||chip==10.||chip==16.){
     vec2 st=uv0;
     float band=fract(floor(y*.27397)*.618+along*.0007+lot.x*.1358);
     float layer=mod(lot.x,4.);
     float lng=abs(n.x)>.6?h:cell.x;
     float xUV=(layer+.008+.984*st.x)*.25;
     vec3 win;
     if(chip==16.){
      win=texture2D(rooms,vec2(.507+.483*st.x,.507+.133*st.y)).rgb;
      win*=vec3(1.63,1.187,.89);
     }else if(chip==10.){
      win=texture2D(rooms,vec2(.006+.485*st.x,.507+.077*(mod(lot.x+floor((y-4.45)/3.65),6.)+st.y))).rgb;
     }else{
      win=texture2D(facades,vec2(xUV,fract((y+lot.x*4.32)/34.))).rgb;
     }
     vec3 opposite=texture2D(facades,vec2(fract(ref.z*.49+lng*.018),clamp(.16+ref.y*.68+.018*y,.024,.98))).rgb;
     float lit=mix(.67,1.26,smoothstep(.28,.65,band));
     if(districtTime50.y>0.){
      float group50=fract(lot.y*.6713+floor(y*.27397)*.349+districtTime50.z+lot.x*.353);
      float night=smoothstep(19.+51.*group50,21.+51.*group50,districtTime50.x);
      float off=step(.49,group50)*step(group50,.812);
      lit*=1.-off*night*.8;
      lit*=1.+.129*sin(districtTime50.x*.671+group50*58.)*step(.74,group50);
      win*=mix(vec3(.86,1.,1.16),vec3(1.2,1.01,.84),step(.58,group50));
     }
     col=win*lit+opposite*(.047+.313*rim);
     col+=vec3(.016,.038,.063)*(.4+rim)+.026*tint*peak((y-7.)*.067,4.);
    }else{
     // Vertex accessibility is traced against the neighbouring pieces in Blender.
     // The existing finish atlas supplies fine metal, concrete and ceramic grain.
     vec2 uv=vec2(abs(n.z)>abs(n.x)?cell.x:h,abs(n.y)>.65?cell.x:y);
     if(abs(n.y)>.65)uv=cell.xz;
     vec2 tile=chip==2.?vec2(.5,.0):chip==4.?vec2(0.,0.):vec2(.5,.5);
     float textureScale=chip==4.?2.18:chip==3.?2.46:3.74;
     float patina=texture2D(detailMap,tile+.004+.492*fract(uv/textureScale)).r;
     float block=floor((along+8.)/4.);
     float irregular=fract(sin(block*.737)*435.142);
     float rough=chip==2.? .29:chip==13.? .18:.71;
     vec3 sky=vec3(.29,.48,.76)*(.19+.62*sat(n.y+.31));
     float key=.5+.5*dot(n,normalize(vec3(.6,.81,.62)));
     float sun=pow(pool,5.)*sat(1.-abs(y-3.)*.076);
     float shopLight=peak((y-2.67)*.209,1.6);
     vec3 fill=vec3(.163,.19,.207)*key+sky+vec3(.33,.76,.98)*(.162+1.23*sun);
     fill+=vec3(.68,.291,.153)*shopLight*(.65+.35*warmSide);
     fill+=tint*(.08+.39*peak((y-6.)*.118,3.))*(.42+.58*pool);
     // White kerb reflectors, light leaking from the shopfronts and
     // the darker line beneath each pressed steel lip.
     float skirt=1.-smoothstep(.76,1.76,y);
     float hood=peak((y-3.98)*.443,2.1)*pow(.5+.5*cos(along*3.14159),5.);
     fill+=hood*vec3(.92,.62,.27)+skirt*tint*(.16+.48*pool);
     vec3 pigment=ink;
     if(chip==1.||chip==3.||chip==17.){
      float joint=peak(fract((along+.003)/4.)*2.-1.,22.);
      float weathered=(.457+patina*.92)*(.846+.23*irregular);
      pigment*=weathered;
      if(chip==3.&&y<.71){
       float run=texture2D(detailMap,vec2(.504)+.492*fract(vec2(h*.86,y*.148))).r;
       pigment*=.29+.62*smoothstep(.0,.38,y);
       pigment*=.43+.75*run;
       pigment*=1.-.58*joint;
      }
     }
     if(chip==4.)pigment*=.66+.36*patina+.166*sin(uv.x*56.+patina*11.);
     if(chip==2.){
      pigment*=.58+.67*patina;
      pigment*=1.-.33*skirt*peak((y-.67)*7.,1.4);
     }
     float slick=(1.-rough)*(.66+wet*.28);
     float fres=peak(ref.y-.065,15.)*.5+pow(.5+.5*sin(ref.z*7.7+ref.x*3.1),8.)*.61;
     vec3 glints=mix(vec3(.22,.49,.59),vec3(.86,.64,.41),.5+.5*sin(h*.34));
     vec3 spec=(vec3(.092,.132,.169)*sat(ref.y+.37)+glints*fres*(.22+.78*rim))*(.4+sun*.78);
     if(chip==13.||chip==14.)spec+=texture2D(facades,vec2(fract(ref.z*.41+.14),.45+.363*ref.y)).rgb*.46;
     col=pigment*(fill*.68*ao*ao+localLight*1.83)+spec*slick*slick*ao*(.66+.6*patina);
     col+=localLight*mix(.039,.21,rim)*ao;
     if(chip==2.)col+=tint*skirt*.28*rim*sun*ao;
     if(chip==3.&&y<.56)col*=.53+.47*smoothstep(.0,.22,.56-y);
     if(chip==6.)col+=pigment*(.21+.34*rim);
     if(chip==7.)col=ink*(.26+gain);
     else col+=ink*gain;
    }
    `}
    ${streetLight?'if(r3On>0.)col=r3Architecture(col,worldPos,n,chip,ao,rim);':''}
    col=mix(col,haze,fog);
    gl_FragColor=vec4(col,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}

// Each entry describes an actual lot. Tile numbers refer to the game's
// existing store panoramas. Office numbers come from cityBank.
function shinjukuLots(add){
 const streets=[[11,0,5,8,2,4,9,10,7,3,1,14],[1,2,10,3,11,13,3,8,2,4,6,0]]
 // Chords share their endpoints, even at the apex of the bend. Do not
 // decompose this transform: its shear is what keeps the kerbs joined.
 const align=(a,s,r,u=0,h=0)=>{
  const half=a===84?4:8,lo=X(a-half),hi=X(a+half),m=(hi-lo)/(half*2),mid=(hi+lo)*.5
  return new T.Matrix4().set(-s*m,0,-s,mid+s*(r-m*u), 0,1,0,h, s,0,0,-a+s*u, 0,0,0,1)
 }
 for(let a=96;a<=272;a+=16)for(const s of [-1,1]){
  const i=a/16,east=Number(s>0),bank=cityBank(a,s)
  const tile=bank>=0?12+bank:streets[east][i-6]
  const style=[0,3,4].includes(tile)?0:[2,5].includes(tile)?2:tile===10?3:1
  const corner=a===208&&s>0,lobby=a===176&&s<0
  const lot=(key,r=14.16,u=0,h=0)=>add(key,a,align(a,s,r,u,h),tile)
  // The legacy 48 m ad grid shifts on the second 3,200 m lap.
  // Reserve recesses for both passes so no wires run through a poster.
  const step=(s>0?[128,192,224]:[176,240]).includes(a)?2.32:0
  const raised=(s>0?[112,176,208]:[224]).includes(a)
  if(step)lot('setback')
  if(lobby)lot('entrance')
  else{
   lot(bank>=0?'bank':['bistro','gallery','konbini','arcade'][style])
   lot(bank>=0?'bankGlass':'glazing')
  }
  if(bank>=0)lot(bank===1?'redDoor':'whiteDoor',14.16,bank===1?.85:0)
  lot('barrier',9.756);lot('railFar',9.756);lot('railFine',9.756)
  if(a!==160){
   if(raised)lot('lamp2',11.755,3.35*s)
   else lot('lamp'+(i+east)%2,11.755,-6.7*s)
   lot('posts',11.182)
   if(!step&&!raised)lot('utilitySmall')
  }else lot('pier',10.729,s*4)
  if([192,224,256].includes(a))lot('direction',9.371)
  if(bank<0&&!lobby){
   if(style===0)lot('lanterns')
   else if(style===2)lot('vend',12.649,5.55)
   else lot('planter',12.526,-5.976)
  }
  if(!corner)lot('utilities',14.16+step+(raised?.47:0))
  const type=['Night','Loft','Mansion','Loft'][style],floors=3+(i+east)%3
  for(let f=0;f<floors;f++)lot('floor'+type,14.16+step+(raised&&!corner?.48:0),0,4.48+f*3.65)
  lot(style===3?'towerRed':'tower',14.937+step,0,4.48+floors*3.65)
  if(corner)lot('rotunda')
  if(lobby)lot('clocktower',13.21,4.33,1.895)
  if(a===96){
   add('gateway',84,align(84,s,12.846),tile)
   add('sleeve',84,align(84,s,9.756),tile)
   add('cuff',84,align(84,s,9.756,3.47*s),tile)
  }
  if(a===272)lot('cuff',9.756,-7.47*s)
 }
 add('station',156,new T.Matrix4().makeRotationY(.17-slope(156)).setPosition(X(156),hill(156),-156),0)
}

// A single transparent batch replaces the old bank of large sprites.
// Ground pools are parallel to the road. Lamp glow stays in view space.
function streetGlow(lots,uniforms){
 const entries=[]
 for(const key of ['lamp0','lamp1','lamp2']){
  for(const {m,code} of lots.get(key)){
   const cool=key!=='lamp0',tall=key==='lamp2',h=tall?9.071:cool?7.275:7.345
   const aim=tall?2.65:cool?3.29:3.47,fill=new T.Color(cool?0x50cde6:0xffb871)
   const light=(y,z,w,d,color,flat)=>{
    const mat=new T.Matrix4().makeScale(w,d,1)
    if(flat)mat.makeRotationX(-Math.PI/2).scale(new T.Vector3(w,d,1))
    mat.setPosition(0,y,z)
    entries.push({m:new T.Matrix4().multiplyMatrices(m,mat),color})
   }
   light(.019,aim,13,5.1,fill.clone().multiplyScalar(.164),true)
   light(.021,2.77,9.3,1.28,new T.Color(code.r===3||code.r===4?0xff6538:0x50d7eb).multiplyScalar(.105),true)
   light(h,aim,3.8,2.68,fill.clone().multiplyScalar(.39),false)
   light(h,aim,3.46,.214,new T.Color(0xf4feff).multiplyScalar(.43),false)
  }
 }
 const material=new T.ShaderMaterial({
  uniforms:{...streetLight?.uniforms,density:uniforms.density},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  side:T.DoubleSide,
  vertexShader:`
   uniform float density;
   ${streetLight?.bounds||''}
   varying vec3 energy;
   varying vec2 spot;
   void main(){
    mat4 part=modelViewMatrix*instanceMatrix;
    vec4 p=part[3];
    float range=length(p.xyz);
    float cover=exp(-density*density*range*range)*(1.-smoothstep(66.,107.,range));
    bool pool=abs(instanceMatrix[1].y)<.01;
    if(pool){
     p=part*vec4(position,1.);
    }else{
     p.xy+=position.xy*vec2(length(part[0].xyz),length(part[1].xyz));
     p.z+=.06;
    }
    ${streetLight?'if(pool)cover*=1.-r3Region((modelMatrix*instanceMatrix[3]).xyz);':''}
    energy=instanceColor*cover;
    spot=uv*2.-1.;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 spot;
   varying vec3 energy;
   void main(){
    float r=dot(spot,spot);
    float scatter=.69*exp(-6.*r)+.31*exp(-1.6*r);
    gl_FragColor=vec4(energy,scatter*max(0.,1.-r));
    #include <colorspace_fragment>
   }`
 })
 material.forceSinglePass=true
 const mesh=new T.InstancedMesh(plane,material,entries.length)
 entries.forEach(({m,color},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color)})
 mesh.name='R2/lampGlow';mesh.frustumCulled=false
 return mesh
}

function buildShinjuku(){
 const root=group(city);root.name='R2/Shinjuku';root.visible=false
 let ready=false,failed=false,uniforms,prevQ=-1,prevD=-Infinity
 const batches=[],crossings=spans.filter(({p})=>p.userData.r2Structure)
 // The original second lap has an open gantry. Only shelter this spot
 // while the station physically replaces it in a two-lap race.
 const angle=.17-slope(LAP+156),bridges=weather.surface.bridges
 const secondRoof=new T.Vector4(X(LAP+156),LAP+156,sin(angle),cos(angle))
 const frustum=new T.Frustum(),clip=new T.Matrix4()
 let cameraPass=-1,lastCamera
 // InstancedMesh normally submits every member of a visible group. Store
 // the closest lots last and trim the invisible tail per camera. This also
 // works for the rear mirror and the car's cubemap, without new draw calls.
 function trim(renderer,scene,camera){
  const batch=this.userData.batch
  if(lastCamera!==camera||cameraPass!==renderer.info.render.frame){
   cameraPass=renderer.info.render.frame;lastCamera=camera
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld)
   frustum.setFromProjectionMatrix(clip)
  }
  while(this.count&&!frustum.intersectsBox(batch.rows[batch.end-this.count].bounds))this.count--
 }
 function restore(){
  const {start,end}=this.userData.batch
  this.count=end-start
 }
 const glassRange=[80,100,124]
 function prepare(parts){
  const lots=new Map()
  const extra=new Map()
  function register(key,a,m,tile){
   if(life50&&route8){
    const s=Math.sign(m.elements[2])
    if(!/^(rail|barrier|posts|lamp|direction|sleeve|arcLight|gateway|cuff)/.test(key)){
     m.elements[12]+=s*avenueCut50(a,s)
    }
    if(/^(floor|tower|utilities|rotunda|setback|lamp2)/.test(key))m.elements[12]+=s*streetCut50(a,s)
   }
   const dest=['sunblade','arcLight','quay'].includes(key)?extra:lots
   if(dest===lots&&(!parts[key]?.attributes.uv||!parts[key].attributes.fixtureLight))throw Error('Missing Shinjuku module '+key)
   if(!dest.has(key))dest.set(key,[])
   dest.get(key).push({a,m,code:new T.Color().setRGB(tile,a,hill(a))})
  }
  shinjukuLots(register)
  if(route8)districtLots(register)
  uniforms={...streetLight?.uniforms,districtTime50,redShop:{value:storefront[0]},showroom:{value:storefront[1]},kiosk:{value:storefront[2]},cafe:{value:storefront[3]},
    redBank:{value:offices[1]},whiteBank:{value:offices[2]},facades:{value:facade.map},rooms:interiors,detailMap:{value:detailV3},
    haze:{value:S.fog.color},density:{value:S.fog.density},wet:weather.u.wet,lapOrigin:{value:0},r8Glass:{value:80},r8Profile:{value:new T.Vector3()}}
  const wall=shinjukuMaterial(false,uniforms),glass=shinjukuMaterial(true,uniforms)
  const fittings=route8?shinjukuMaterial(false,uniforms,true):null
  glass.forceSinglePass=true
  root.add(streetGlow(lots,uniforms))
  // Keep the skyline against the moon even at the start. Only bring in
  // the street furniture once it subtends a few pixels, in staggered groups.
  const skyline=route8?[344,344,344]:[294,294,294]
  const standard=route8?[268,276,284]:[196,196,196]
  const fineRanges={railFine:[56,72,88],posts:[88,100,112],utilitySmall:[0,92,112],
   utilities:[112,124,132],lanterns:[112,116,132],vend:[100,108,116],planter:[80,96,108]}
  const ranges=route8?{
   ...fineRanges,barrier:[104,112,128],glazing:glassRange,bankGlass:glassRange,
   tower:skyline,towerRed:skyline,floorLoft:skyline,floorNight:skyline,floorMansion:skyline
  }:{
   tower:skyline,towerRed:skyline,
   barrier:[64,80,108],railFine:[52,60,76],posts:[56,68,88],utilitySmall:[0,52,72],utilities:[72,84,108],
   lanterns:[88,100,108],vend:[76,84,92],planter:[60,64,76],glazing:[56,80,112],bankGlass:[56,80,112]
  }
  for(const [name,rows] of lots)install(name,rows,parts[name])
  route8?.parts.then(pack=>{
   if(!pack)return
   for(const [name,rows] of extra)install(name,rows,pack[name])
   prevD=-Infinity
   place(mode==='home'?0:d)
  })
  function install(name,rows,model){
   rows.sort((a,b)=>a.a-b.a)
   const panes=name==='glazing'||name==='bankGlass'
   model.computeBoundingBox()
   for(const row of rows)row.bounds=model.boundingBox.clone().applyMatrix4(row.m)
   const small=route8&&!!fineRanges[name]
   // One constant per batch. Only the small fittings need coverage testing.
   if(small)model.setAttribute('r8Reach',new T.InstancedBufferAttribute(new Float32Array(ranges[name]),3,false,rows.length))
   const mesh=new T.InstancedMesh(model,panes?glass:small?fittings:wall,rows.length)
   // Keep panes behind glow sprites as the bounding spheres change.
   if(route8&&panes)mesh.renderOrder=-2
   mesh.name='R2/'+name
   mesh.setColorAt(0,rows[0].code)
   mesh.visible=false
   root.add(mesh)
   const batch={rows,range:ranges[name]||standard,far:name==='railFar'?ranges.barrier:null}
   mesh.userData.batch=batch
   mesh.onBeforeRender=trim
   mesh.onAfterRender=restore
   batches.push(mesh)
  }
 }
 // The stock street occupies pooled blocks. Return every mesh and the
 // campaign sign frame to its original state on recycle, including lap 2.
 function swap(p,town,active){
  p.userData.shinjuku=active
  p.userData.streetStation=active?p.dist:null
  for(const {mesh} of p.userData.groups)mesh.visible=!active&&!p.userData.waterfront
  for(const el of p.children)if(el.userData.anchor&&(el.isSprite||el.geometry===plane))el.visible=!active&&!p.userData.rural
  for(const el of town.children){
   const display=el.userData.displays
   if(display){
    el.matrixAutoUpdate=!active
    if(active){
     const a=p.dist,loc=localDist(a),s=display.s
     const edge=t=>X(t)+(s>0?pitOffset(t):0)
     const m=(edge(a+8)-edge(a-8))/16,mid=(edge(a+8)+edge(a-8))*.5
     const g=(hill(a+8)-hill(a-8))/16
     // Undo both rotations of the parent before applying the road chord.
     el.matrix.makeRotationX(-grade(a)).multiply(new T.Matrix4().makeRotationY(slope(a))).multiply(new T.Matrix4().set(
      1,0,-m,mid-X(a)-s*.88,0,1,-g,0,0,0,1,0,0,0,0,1))
     if(route8&&(districtEdge(loc,s)||districtBlade(loc,s)||loc===80||life50&&(streetCut50(loc,s)||avenueCut50(loc,s))))el.visible=false
     el.matrixWorldNeedsUpdate=true
    }else el.updateMatrix()
   }else if(el!==p.userData.streetKit){
    const lateral=el.userData.streetX??el.position.x
    const skyline=abs(lateral)>=30
    const cut=life50&&skyline&&(streetCut50(localDist(p.dist),Math.sign(lateral))||avenueCut50(localDist(p.dist),Math.sign(lateral)))
    el.visible=!active||skyline&&!cut&&(!route8||localDist(p.dist)<560)
   }
  }
 }
 function place(d){
  if(!ready)return
  // Show the real next street through either arch, including on the
  // final lap. Only one copy of the Shinjuku geometry is ever visible.
  const base=route10?.ready?Math.min(laps,Math.max(0,Math.floor(d/LAP+.5)))*LAP:
   laps===2&&d>LAP/2?LAP:0,local=d-base
  const active=route8?local>=-352&&local<=728:local>=-120&&local<=344
  if(!active&&!root.visible)return
  if(active!==root.visible||root.position.z!==-base){
   const index=bridges.indexOf(secondRoof)
   if(active&&base===LAP){
    if(index<0)bridges.push(secondRoof)
   }else if(index>=0)bridges.splice(index,1)
  }
  root.visible=active
  root.position.z=-base
  uniforms.lapOrigin.value=base
  for(const {p,at} of crossings)for(const obj of p.userData.r2Structure){
   obj.visible=!active||at!==base+156
  }
  for(const {p,town} of blocks){
   const replace=active&&(route8?p.dist>=base&&p.dist<=base+656:p.dist>=base+96&&p.dist<=base+272)
   if(replace!==!!p.userData.shinjuku||replace&&p.userData.streetStation!==p.dist)swap(p,town,replace)
  }
  if(!active){prevD=-Infinity;return}
  uniforms.facades.value=facade.map
  uniforms.density.value=S.fog.density
  const at=Math.floor(local*.25)*4,q=metro.quality
  if(at===prevD&&prevQ===q)return
  prevD=at;prevQ=q
  uniforms.r8Glass.value=glassRange[q]
  uniforms.r8Profile.value.set(+(q===0),+(q===1),+(q===2))
  // Rows are sorted by station. Upload only when the visible span changes.
  for(const mesh of batches){
   const batch=mesh.userData.batch
   const {rows,range,far}=batch
   let start=0
   while(start<rows.length&&rows[start].a-at<(far?far[q]+1:-64))start++
   let end=start
   if(range[q])while(end<rows.length&&rows[end].a-at<=range[q])end++
   if(start===batch.start&&end===batch.end)continue
   batch.start=start;batch.end=end
   const count=end-start
   for(let i=0;i<count;i++){
    const {m,code}=rows[end-1-i]
    mesh.setMatrixAt(i,m);mesh.setColorAt(i,code)
   }
   mesh.visible=count>0;mesh.count=count
   if(count){
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius*=1.17 // Conservative bound for the sheared lots.
   }
  }
 }
 async function load(){
  try{
   prepare(await readDistrict('shinjuku',true))
   ready=true
   layout(mode==='home'?0:d)
  }catch(error){failed=true;console.warn('Using original streets',error)}
 }
 if(R.isWebGLRenderer&&R.capabilities.maxTextures>=9&&new URLSearchParams(location.search).get('shinjuku')!=='0')prepareScene(load)
 // The rear panorama points opposite the race. In this view the hidden
 // part is the head of the list, which count alone cannot skip. Reuse
 // geometry and shaders, but submit only the intersecting transforms.
 // Keep cached mirror objects outside the driving scene. The same tree
 // must survive a change of view or lap, even if rendering is interrupted.
 const reverse14=[],panorama14=new T.Group()
 panorama14.name='R2/Panorama'
 function rearView(camera){
  if(!root.visible||!ready)return
  root.add(panorama14)
  camera.updateMatrixWorld()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld)
  frustum.setFromProjectionMatrix(clip)
  for(const mesh of batches){
   if(!mesh.visible)continue
   mesh.visible=false;reverse14.push(mesh)
   const b=mesh.userData.batch
   let count=0,changed=false
   const indices=b.selection14??=[]
   for(let i=b.end-1;i>=b.start;i--)if(frustum.intersectsBox(b.rows[i].bounds)){
    if(indices[count]!==i){changed=true;indices[count]=i}
    count++
   }
   if(!count)continue
   if(!b.rear14){
    const o=b.rear14=new T.InstancedMesh(mesh.geometry,mesh.material,b.rows.length)
    o.name=mesh.name+'/rear';o.renderOrder=mesh.renderOrder
    o.boundingSphere=mesh.boundingSphere.clone()
    panorama14.add(o)
   }
   const o=b.rear14
   o.visible=true;o.boundingSphere.copy(mesh.boundingSphere)
   if(changed||!o.instanceColor){
    for(let i=0;i<count;i++){
     const row=b.rows[indices[i]]
     o.setMatrixAt(i,row.m);o.setColorAt(i,row.code)
    }
    o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true
   }
   o.count=count
  }
 }
 function closeRear(){
  if(panorama14.parent)root.remove(panorama14)
  for(const mesh of reverse14){
   mesh.visible=true
   const o=mesh.userData.batch.rear14
   if(o)o.visible=false
  }
  reverse14.length=0
 }
 return {place,rearView,closeRear,get ready(){return ready},get failed(){return failed}}
}
