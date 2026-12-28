// R6. The original skeleton and damage field are authoritative. Only the
// small matching trim and hub assemblies are transported in this stream.
const Coachwork=(()=>{
 const qs=new URLSearchParams(location.search)
 const enabled=['shinjuku','r3','r4','r5','r6'].every(k=>qs.get(k)!=='0')
 const sizes=[369348,653016,841729]
 const cars=[0,1,2,4,5,6],levels=['Low','Medium','High'],files=new Map()
 const offsets=[
  [.358,.129,.135,.278],[.358,.129,.135,.278],[.384,.142,.148,.291],
  null,[.355,.119,.124,.266],[.333,.087,.096,.226],[.3476,.171,.215,.253]]
 async function decode(data,level){
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw=PrioraR5.unpack(await new Response(stream).arrayBuffer())
  const head=new DataView(raw)
  if(head.getUint32(0,true)!==0x46546c67||head.getUint32(8,true)!==raw.byteLength)throw Error('Damaged coachwork')
  const glb=await new FleetGLTF.GLTFLoader().parseAsync(raw,'')
  const scene=glb.scene,meta=scene.userData
  if(meta.upgrade!==6||meta.level!==levels[level])throw Error('Incompatible coachwork')
  const groups=Array.from({length:7},()=>Object.create(null))
  for(const n of scene.children){
   const {car,mount}=n.userData,g=n.geometry
   if(!cars.includes(car)||typeof mount!=='string'||groups[car][mount]||
      !g?.index||!g.attributes.color||!g.attributes.uv||!g.attributes.normal)throw Error('Bad coachwork part')
   groups[car][mount]=g
   FleetResources.keep(g)
   n.material.dispose()
  }
  for(const i of cars){
   const required=['Tyre','Rim','Carrier','Disc','Trim',i===6?'Fin':'Wing']
   if(i===2)required.push('Left','Right','Hood')
   for(const k of required)if(!groups[i][k])throw Error('Missing '+k)
  }
  return {groups,level,meta}
 }
 function read(level){
  if(!enabled||typeof PrioraR5==='undefined'||typeof DecompressionStream==='undefined')return null
  if(!files.has(level)){
   const url='./art/motors/Coachwork-R6-'+levels[level]+'.glb.pack'
   // Share the fleet queue with the source models. A low-priority fetch
   // sitting behind the street textures used to expire before its first byte.
   const load=collection?fleetPart(url,sizes[level],choice!==3):modelBytes(url,'high',2,sizes[level],30000)
   files.set(level,load.then(raw=>decode(raw,level)).catch(err=>{
    files.delete(level)
    console.warn('Using original vehicle trim',err)
    return null
   }))
  }
  return files.get(level)
 }
 // The profile is constant per triangle. U holds the optical treatment
 // plus the roughness, V its metalness, COLOR_0 the linear swatch.
 const relief=`
  float weave6(vec3 p){
   vec2 st=(p.xy+vec2(.72,.39)*p.z)*265.;
   float frequency=length(fwidth(st));
   vec2 v=vec2(st.x+st.y,st.x-st.y)*.71;
   vec2 pattern=sin(v*3.14159265);
   return (pattern.x*.5+pattern.y*.25+pattern.x*pattern.y*.25)*(1.-smoothstep(.19,1.4,frequency));
  }
 `
 function finish(zone,stop){
  const disc=zone==='Disc'
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.36,metalness:.65})
  m.name='R6 / '+zone
  m.customProgramCacheKey=()=> 'finish-6-'+(disc?'disc':'metal')
  m.onBeforeCompile=s=>{
   s.uniforms.sixStop=stop
   s.uniforms.sixWet=weather.u.wet
   s.uniforms.sixProbe=streetSampler
   const shared='varying vec3 panel6;varying vec2 coat6;\n'
   s.vertexShader=shared+s.vertexShader.replace('#include <project_vertex>',`
    panel6=position;
    coat6=uv;
    #include <project_vertex>`)
   s.fragmentShader=shared+'uniform float sixStop,sixWet; uniform samplerCube sixProbe;\n'+relief+s.fragmentShader
    .replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     float treatment=floor(coat6.x+.001);
     roughnessFactor=max(.075,coat6.x-treatment-.058*sixWet);
     metalnessFactor=coat6.y;`)
    .replace('#include <opaque_fragment>',`
     vec3 eye6=normalize(vViewPosition);
     float fres6=1.-clamp(dot(eye6,normal),0.,1.);
     vec3 dir6=inverseTransformDirection(reflect(-eye6,normal),viewMatrix);
     vec3 reflected6=textureCube(sixProbe,dir6).rgb;
     float sheen6=metalnessFactor*.19+pow(fres6,3.)*.28;
     outgoingLight+=reflected6*(.11+sheen6)*pow(1.-roughnessFactor,2.);
     if(treatment==1.)outgoingLight*=.76+.24*weave6(panel6);
     if(treatment==2.)outgoingLight+=reflected6*(.51+.27*fres6);
     if(treatment==3.)outgoingLight+=diffuseColor.rgb*1.72;
     if(treatment>=4.&&treatment<=7.){
      vec2 flutes=panel6.xy*vec2(176.,141.);
      float fade=1.-smoothstep(.09,.95,length(fwidth(flutes)));
      float facet=cos(6.283*flutes.x)*cos(6.283*flutes.y);
      float drive=treatment==5.?(.91+3.1*sixStop):treatment==6.?(.041+5.66*sixStop):.06;
      outgoingLight=(.62*outgoingLight+diffuseColor.rgb*drive)*(1.+.27*facet*fade)+reflected6*(.12+.32*fres6);
     }
     if(treatment==8.){
      vec2 cell=panel6.xy*vec2(60.,78.);
      float fade=1.-smoothstep(.13,1.11,length(fwidth(cell)));
      cell.x+=.5*mod(floor(cell.y),2.);
      vec2 d=abs(fract(cell)-.5);
      float h=max(d.x*.91+d.y*.52,d.y);
      float edge=smoothstep(.33,.48,h);
      outgoingLight*=.51+fade*(edge*1.32-.46);
     }
     ${disc?`
      float rad6=length(panel6.yz);
      float phi6=atan(panel6.y,panel6.z+.00001)*.15915494;
      float ring6=rad6*24.;
      float phase6=phi6*24.+ring6*.53;
      vec2 holes6=(fract(vec2(phase6,ring6))-.5)*vec2(1.05,1.);
      float holes=1.-smoothstep(.051,.119,length(holes6));
      outgoingLight*=1.+.16*cos(rad6*1540.)*(1.-smoothstep(.0008,.004,fwidth(rad6)))
       -.91*holes*(1.-smoothstep(.13,.74,fwidth(phase6)))*smoothstep(.092,.12,rad6);
     `:''}
     #include <opaque_fragment>`)
  }
  streetLight?.finish(m)
  return m
 }
 function tyre(m,w,id,tread){
  const [radius,width,,flange]=offsets[id]
  m.name='R6 tyre'
  m.customProgramCacheKey=()=> 'wheel-42-r12-'+id
  m.onBeforeCompile=s=>{
   s.uniforms.patch12=w.userData.patch12
   s.uniforms.load12=w.userData.load12
   s.uniforms.stamp6=tread.stamp
   s.uniforms.compound6=tread
   s.uniforms.wet6=weather.u.wet
   const shared=`varying vec3 tread6; varying float modelHand6;
    const float radius6=${radius.toFixed(5)},width6=${width.toFixed(4)};\n`
   s.vertexShader='uniform vec4 patch12;uniform float load12;\n'+shared+s.vertexShader.replace('#include <project_vertex>',`
    tread6=position;
    modelHand6=-sign(dot(cross(modelMatrix[0].xyz,modelMatrix[1].xyz),modelMatrix[2].xyz));
    // Project the road normal into the rolling assembly; preserve the
    // axle radius and compress only the rubber, including under steering.
    vec2 up6=normalize(vec2(dot(patch12.xyz,modelMatrix[1].xyz),dot(patch12.xyz,modelMatrix[2].xyz))+vec2(0.,1e-8));
    float load6=dot(up6,transformed.yz);
    float carcass=smoothstep(radius6-.049,radius6-.008,length(transformed.yz));
    float grounded12=min(1.,load12*4.);
    transformed.yz*=1.+grounded12*carcass*.0045/radius6;
    transformed.yz+=up6*max(0.,-radius6+patch12.w-dot(up6,transformed.yz));
    transformed.x*=1.+.025*load12*smoothstep(radius6-.085,radius6,-load6);
    #include <project_vertex>`)
   s.fragmentShader=shared+'uniform float compound6,wet6; uniform sampler2D stamp6;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    float r=length(tread6.yz),u=tread6.x/width6;
    float theta=atan(tread6.z,tread6.y+1e-7)*.15915494;
    float onFace=smoothstep(.74,.97,u);
    float line6=${id===5?'.303':((radius+flange)*.5+.003).toFixed(4)};
    float print6=(r-line6)*${id===5?'34.':'22.'}+.5;
    float txt=texture2D(stamp6,vec2(fract(.25+(modelHand6)*theta),clamp(print6,0.,1.))).r;
    float fade6=1.-smoothstep(.011,.036,fwidth(r));
    bool semi6=compound6>.5&&compound6<1.5,slide6=compound6>1.5;
    float zig=theta*(slide6?42.:68.)+abs(u)*(slide6?2.45:.84);
    float cut6=1.-smoothstep(.05,.18,abs(fract(zig)-.5));
    float water6=1.-smoothstep(.05,.12,abs(fract(u*2.35)-.5));
    float grooves=semi6?1.-smoothstep(.02,.07,abs(abs(u)-.39)):max(water6,cut6*.82);
    vec3 surface=diffuseColor.rgb*(1.-wet6*.19);
    float edge6=abs(r-line6-.019);
    float band=1.-smoothstep(.0012,.0027+fwidth(r)*.33,edge6);
    float ink6=onFace*max(txt,compound6>.5?band:0.)*fade6;
    float grain6=.085*cos(r*1375.)*(1.-smoothstep(.001,.006,fwidth(r)));
    surface*=1.+grain6-.77*grooves*(1.-smoothstep(.21,.88,fwidth(zig)))*(1.-smoothstep(.67,.84,abs(u)));
    diffuseColor.rgb=mix(surface,semi6?vec3(.92,.56,.052):slide6?vec3(.8,.115,.045):vec3(.134,.146,.162),ink6);
    roughnessFactor=(semi6?.61:slide6?.81:.72)-.119*onFace-.23*wet6;
    metalnessFactor=.018;
   `).replace('#include <opaque_fragment>',`
    float edge493=1.-abs(dot(normal,normalize(vViewPosition)));
    float crown493=smoothstep(radius6-.045,radius6-.009,r)*(1.-smoothstep(.72,.93,abs(u)));
    float ribs493=1.-.74*grooves*(1.-smoothstep(.21,.88,fwidth(zig)));
    outgoingLight+=vec3(.004,.006,.009)*crown493*ribs493*(.32+.86*edge493+.37*wet6);
    #include <opaque_fragment>`)
  }
 }
 // Front projectors are mounted under the existing clear covers. The
 // transparent caps only need to be drawn on the closest vehicle.
 function projectors(id){
  if(id===6)return [[.574,.552,-2.084,.041,.041,0,.82],[.734,.552,-2.084,.041,.041,0,.82]]
  if(id===5)return [[.587,.568,-2.36,.063,.063,0],[.790,.568,-2.36,.063,.063,0]]
  if(id===4)return [[.601,.48,-2.305,.016,.012,.28],[.639,.484,-2.313,.017,.013,.28],[.679,.493,-2.307,.016,.012,.28]]
  if(id<2)return [[.675,.608,-1.913,.033,.033,.14,.41]]
  if(id===2)return [[.546,.635,-2.078,.018,.012,.48],[.632,.654,-2.038,.018,.012,.48]]
 }
 const finishes=[
  // pigment metalness, base lobe, clear lobe, street response, clearcoat weight
  [.39,.288,.137,.82,.83], [.255,.206,.097,1.08,1.],
  [.64,.23,.115,.9,.95], null, [.32,.222,.102,.94,.95],
  [.48,.193,.078,1.21,1], [.12,.29,.176,.73,.77]
 ]
 function wear(rig,loss){
  const {paint,index,lamp,wing}=rig
  // Scale a kit from its actual foot on the rear deck. The stock
  // Roadster and Lowrider deck heights differ by almost 10 centimetres.
  const foot=[.151,.151,.165,0,.266,.273,0][index]
  wing.position.y+=(wing.scale.y-1)*foot
  const [metal,base,clear,,strength]=finishes[index]
  paint.metalness=metal
  paint.clearcoatRoughness=clear+.082*loss
  paint.roughness=base+.144*loss
  paint.clearcoat=strength*(1.-.29*loss)
  lamp.emissiveIntensity=(index===2?.76:.127)*(1.-.52*loss)
 }
 // A marking is pigment under the clear coat. This keeps white light
 // moving across the GT stripes, without bleeding white paint into them.
 function pigment(s,id){
  if(id===0)s.fragmentShader=relief+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float edge6=abs(surfacePoint.x);
    float aa6=clamp(fwidth(edge6),.001,.023);
    float top6=smoothstep(.329,.51,surfacePoint.y);
    float belt6=(1.-smoothstep(.104-aa6,.104+aa6,abs(edge6-.128)))*top6;
    float pin6=(1.-smoothstep(.009-aa6,.009+aa6,abs(edge6-.252)))*top6;
    vec3 graphite6=vec3(.014,.02,.031)*(1.+.42*weave6(surfacePoint));
    diffuseColor.rgb=mix(diffuseColor.rgb,graphite6,belt6);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.669,.897,.033),pin6);
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor+=.156*belt6;
   `)
 }
 function coat(m,id){
  varnish(m,finishes[id][3],id,'lacquer')
 }
 function tint(m){
  m.color.set(0x142230)
  m.roughness=.123
  m.metalness=.21
  m.transparent=true
  m.opacity=.275
  m.depthWrite=false
  m.side=T.DoubleSide
  varnish(m,.78,-1,'glass')
 }
 function fibre(m){
  m.roughness=.34;m.metalness=.27
  m.color.set(0x252932)
  m.customProgramCacheKey=()=> 'woven-6'
  m.onBeforeCompile=s=>{
   s.uniforms.sixWet=weather.u.wet
   s.uniforms.sixProbe=streetSampler
   const shared='varying vec3 mat6;\n'
   s.vertexShader=shared+s.vertexShader.replace('#include <project_vertex>',`
    mat6=position;
    #include <project_vertex>`)
   s.fragmentShader=shared+'uniform float sixWet; uniform samplerCube sixProbe;\n'+relief+s.fragmentShader
    .replace('#include <opaque_fragment>',`
     float twill=weave6(mat6);
     vec3 dir6=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     outgoingLight*=.82+.31*twill;
     outgoingLight+=textureCube(sixProbe,dir6).rgb*(.062+.095*sixWet+.031*twill);
     #include <opaque_fragment>`)
  }
  streetLight?.finish(m)
 }
 // Imported scenes share materials with the legacy path and neighbouring
 // vehicles. Rebind the few upgraded materials on each instance instead.
 function imported(id,shell){
  const special=new Map()
  shell.traverse(part=>{
   if(!part.isMesh)return
   const src=part.material,k=src.name
   if(!['Glass','Smoke','Interior','Trim','Obsidian','Hand-lined flames','Polished chrome','Alloy','Tail lens','Taillight','Glass reflector','Headlight'].includes(k))return
   if(special.has(src)){part.material=special.get(src);return}
   const m=src.clone()
   special.set(src,m);part.material=m
   if(k==='Glass'||k==='Smoke'){
    tint(m);m.opacity=id===4?.225:.19
   }else if(k==='Trim'){
    fibre(m)
   }else if(k==='Interior'){
    if(id===4)m.color.set(0x474852)
    surfaceFinish(m,'leather')
    streetLight?.finish(m)
   }else if(k==='Polished chrome'||k==='Alloy'){
    m.roughness=k==='Alloy'?.233:.142
    m.metalness=.94
    varnish(m,k==='Alloy'?.87:1.28,-1,'bright')
   }else if(k==='Hand-lined flames'||k==='Obsidian'){
    m.metalness=.37;m.roughness=.183
    varnish(m,.98,-1,'candy')
   }else{
    m.emissiveIntensity=k==='Headlight'||k==='Glass reflector'?.42:.155
    surfaceFinish(m,'lens')
    streetLight?.finish(m)
   }
  })
 }
 // Compact only an exact match to the surveyed source index stream.
 // Preserve authored back faces when the normals or other attributes differ.
 const trimmed=new WeakMap()
 function clean(shell,table){
  if(!table||qs.get('r6mesh')==='0')return
  const queue=new Set(Object.keys(table).map(k=>k.slice(0,k.lastIndexOf('.'))))
  let count=0
  shell.traverse(n=>{
   const g=n.geometry,index=g?.index
   if(!n.isMesh||!index||n.isInstancedMesh||g.groups.length)return
   const tag=g.attributes.position.count+'.'+index.count
   if(!queue.has(tag))return
   let data=trimmed.get(g)
   if(!data){
    const src=index.array
    let h=2166136261
    for(let i=0;i<src.length;i++)h=Math.imul(h^src[i],16777619)
    const cut=table[tag+'.'+(h>>>0)]
    if(!cut)return
    const [faces,two,bits]=cut
    const mask=atob(bits)
    if(mask.length!==Math.ceil(index.count/24)||!(faces>0&&faces<index.count/3))return
    const dst=new src.constructor(3*faces)
    let k=0
    for(let i=0,j=0;i<src.length;i+=3,j++){
     if(!(mask.charCodeAt(j>>3)&(1<<(j&7))))continue
     dst[k++]=src[i];dst[k++]=src[i+1];dst[k++]=src[i+2]
    }
    if(k!==dst.length)return
    const geom=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(g.attributes))geom.setAttribute(name,attr)
    geom.morphAttributes=g.morphAttributes
    geom.morphTargetsRelative=g.morphTargetsRelative
    geom.name=g.name
    geom.setIndex(new T.BufferAttribute(dst,1))
    // The compact index shares attributes with its source. A cloned damage
    // mesh belongs to one rig, whereas a cached GLB can serve several rigs.
    FleetResources.derived(g,geom)
    data={geom,two}
    trimmed.set(g,data)
   }
   if(data.two&&n.material.side!==T.DoubleSide){
    const src=n.material
    n.material=src.clone()
    n.material.onBeforeCompile=src.onBeforeCompile
    n.material.customProgramCacheKey=src.customProgramCacheKey
    n.material.side=T.DoubleSide
   }
   count+=(index.count-data.geom.index.count)/3
   n.geometry=data.geom
  })
  shell.userData.removed6=count
 }
 // Half spacing, centre height and depth on the sprung shell. The electric
 // Roadster keeps its arcade boost jets, but has no condensate under load.
 const outlets=[
  [.111,.411,2.299,-.005],[.111,.411,2.299,-.005],[.670,.218,2.27,0],null,
  [.251,.279,2.388,0],[.641,.183,2.344,0],[.144,.210,2.342,0]]
 function outlet(shell,id,flames){
  const [offset,height,depth,centre]=shell.userData.outlet6=outlets[id]
  shell.add(flames)
  flames.position.set(centre,height,depth)
  const blue=new T.MeshBasicMaterial({color:0x1284f4,transparent:true,opacity:.66,
   blending:T.AdditiveBlending,depthWrite:false})
  const width=[.04,.04,.063,0,.048,.035,.053][id]
  for(const s of [-1,1]){
   const x=s*offset
   mesh(flames,new T.ConeGeometry(width,1.16,12),blue,x,0,.58).rotation.x=pi/2
   mesh(flames,new T.ConeGeometry(width*.74,.548,11),0xa7fbff,x,0,.274).rotation.x=pi/2
   halo(flames,0x066bff,x,0,.281,.677,1.38)
  }
 }
 function mount(o,id,car,shell,wheels,paint,lamp,wing,dents){
  const active=collection?.coach
  if(!active||id===3||!fleet.includes(o))return
  const parts=active.groups[id],opt=offsets[id]
  const stop=shell.userData.stop6={value:0}
  if(id<2||id>4)clean(shell,active.meta.thin)
  if(id===4||id===5)imported(id,shell)
  if(id===4)panel(shell,japanPlate(3),0,.498,2.311,.461,.174)
  for(const kind of ['Trim','Wing','Hood','Left','Right','Fin']){
   if(!parts[kind])continue
   if(kind==='Wing')wing.clear()
   const root=kind==='Wing'||kind==='Fin'?wing:shell
   const geom=id<3&&root===shell?dentField(parts[kind],id):parts[kind]
   const item=mesh(root,geom,finish(kind,stop),0,0,0)
   item.name='R6 '+kind
   if(kind==='Trim'&&id===5){
    const bend=shell.userData.flex12={value:new T.Vector3()}
    flexPart12(item.material,bend,true)
   }
   if(item.morphTargetInfluences)dents.push(item)
   if(id===2&&o===hero&&kind!=='Trim'&&kind!=='Wing')item.userData.panel=['Left','Right','Hood'].indexOf(kind)
  }
  const mats={Rim:finish('Rim',stop),Disc:finish('Disc',stop),Carrier:finish('Carrier',stop)}
  for(const [key,w] of Object.entries(wheels)){
   const left=key.endsWith('l'),rear=key.startsWith('wheel_r')
   w.clear()
   w.userData.fit6=opt
   for(const kind of ['Tyre','Disc','Carrier','Rim']){
    const material=kind==='Tyre'?new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}):mats[kind]
    const part=mesh(w,parts[kind],material,0,0,0)
    part.name='R6 '+kind
    part.scale.x=left?-1:1
    part.userData.keep=kind!=='Rim'
    if(kind==='Carrier'){
     part.userData.upright=true
     if(rear)part.rotation.x=pi
    }
    if(kind==='Tyre')w.userData.casing6=part
   }
  }
 }
 return {enabled,read,mount,outlet,tyre,coat,tint,fibre,pigment,wear,projectors}
})()
