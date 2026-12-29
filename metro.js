// The Blender v3 modules use glTF 2.0, metres, +Y up, -Z forward.
// Indexed triangles share a single finish shader. _SURFACE holds the material
// family and emission strength. Project detail in metres to avoid UV stretching.
async function readDistrict(name,prelit=false){
 const revision=['urban','summit','akasaka','waterfront'].includes(name)?'?v=42.19':''
 let bytes=await packedModel51('./art/metro/'+name+'.glb.gz'+revision)
 if(new Uint8Array(bytes)[0]===31){
  bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 const v=new DataView(bytes),u=i=>v.getUint32(i,true)
 if(u(0)!==0x46546c67||u(4)!==2||u(8)!==bytes.byteLength||u(16)!==0x4e4f534a||u(24+u(12))!==0x004e4942)throw Error('Invalid GLB '+name)
 const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,u(12))))
 const base=28+u(12)
 const data={}
 function attr(i){
  const a=gltf.accessors[i],b=gltf.bufferViews[a.bufferView]
  const size={VEC2:2,VEC3:3,VEC4:4,SCALAR:1}[a.type],ArrayType={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType]
  if(!ArrayType||!size||b.byteStride||b.byteLength!==a.count*size*ArrayType.BYTES_PER_ELEMENT)throw Error('Unsupported attribute '+name)
  return new T.BufferAttribute(new ArrayType(bytes,base+b.byteOffset,size*a.count),size,!!a.normalized)
 }
 for(const item of gltf.meshes){
  const p=item.primitives[0],g=new T.BufferGeometry(),a=p.attributes
  g.setIndex(attr(p.indices));g.setAttribute('position',attr(a.POSITION));g.setAttribute('normal',attr(a.NORMAL))
  g.setAttribute('color',attr(a.COLOR_0));g.setAttribute('finishData',attr(a._SURFACE))
  if(a._GLOW!==undefined)g.setAttribute('fixtureLight',attr(a._GLOW))
  if(a.TEXCOORD_0!==undefined)g.setAttribute('uv',attr(a.TEXCOORD_0))
  g.computeBoundingSphere();g.name=item.name
  if(!prelit)bakeDistrict(g)
  data[item.name]=g
 }
 return data
}

// Bake smooth, diffuse fill once per shared GLB module. Group emissive vertices
// into small light sources so tessellation does not amplify their radiance.
// Periodic modules use the nearest copy of each source at either seam.
function bakeDistrict(g){
 const {position:p,normal:n,color:c,finishData:f}=g.attributes
 const indirect=new T.BufferAttribute(new Uint8Array(p.count*3),3,true)
 g.setAttribute('indirect',indirect)
 const emitters=new Map()
 for(let i=0;i<p.count;i++){
  const strength=f.getY(i)
  if(!strength)continue
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const key=[Math.round(x/2),Math.round(y/2),Math.round(z/2)].join('/')
  const e=emitters.get(key)||[0,0,0,0,0,0,0]
  e[0]+=x;e[1]+=y;e[2]+=z;e[3]+=strength*c.getX(i);e[4]+=strength*c.getY(i);e[5]+=strength*c.getZ(i);e[6]++
  emitters.set(key,e)
 }
 const sources=Array.from(emitters.values(),a=>a.slice(0,6).map(v=>v/a[6]))
 const facade=['shop','office','balcony'].includes(g.name)
 if(facade)sources.push([0,2,-2,2.4,1.3,1],[8,3,-2,.6,1.5,2])
 if(!sources.length)return
 const periodic=g.name==='tunnel'||g.name==='parapet'
 for(let i=0;i<p.count;i++){
  if(f.getY(i))continue
  let r=0,b=0,green=0
  for(const light of sources){
   let x=light[0]-p.getX(i),y=light[1]-p.getY(i),z=light[2]-p.getZ(i)
   if(periodic)z-=16*Math.round(z/16)
   if(facade)x-=16*Math.round(x/16)
   const r2=x*x+y*y+z*z
   if(r2>81)continue
   const lambert=Math.max(0,(x*n.getX(i)+y*n.getY(i)+z*n.getZ(i))/Math.sqrt(.01+r2))
   const scale=(.18+.82*lambert)*(1-r2/81)**2/(2+r2)
   r+=scale*light[3];green+=scale*light[4];b+=scale*light[5]
  }
  indirect.setXYZ(i,r/(1+r),green/(1+green),b/(1+b))
 }
}

function metroFinish(normals,gi){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48,metalness:.18})
 mat.customProgramCacheKey=()=>gi?'metro-gi35':'metro-v34'
 mat.onBeforeCompile=shader=>{
  if(gi){
   shader.uniforms.bakedMap={value:gi.map}
   shader.vertexShader='attribute vec2 bounceUV; varying vec2 uvLight;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n uvLight=bounceUV;')
   shader.fragmentShader='uniform sampler2D bakedMap; varying vec2 uvLight;\n'+shader.fragmentShader
  }
  shader.uniforms.nrAtlas={value:normals}
  shader.uniforms.basalt={value:stoneMap}
  shader.uniforms.micro={value:detailV3}
  const link='varying vec3 bakedFill; varying vec2 coat; varying vec3 street; varying vec3 sideNormal;\n'
  shader.vertexShader=link+'attribute vec3 indirect; attribute vec4 finishData;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   coat=finishData.xy;bakedFill=indirect;
   street=(modelMatrix*vec4(transformed,1.)).xyz;
   sideNormal=normalize(mat3(modelMatrix)*normal);
  `)
  shader.fragmentShader=link+'uniform sampler2D nrAtlas, basalt, micro;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float family=floor(coat.x+.5);
    vec3 n=normalize(sideNormal);
    vec3 major=abs(n);
    vec3 tangent=major.x>major.z?vec3(0.,0.,1.):vec3(1.,0.,0.);
    vec3 bitangent=normalize(cross(n,tangent));
    vec2 uvM=vec2(dot(street,tangent),dot(street,bitangent));
    vec2 tile=vec2(.5,.5);
    if(family==2.)tile=vec2(0.,.5);
    if(family==3.)tile=vec2(0.,0.);
    if(family==6.)tile=vec2(.5,0.);
    vec2 coord=fract(uvM/3.2)*.494+.003;
    vec3 nr=texture2D(nrAtlas,tile+coord).rgb;
    float texel=texture2D(micro,(family==2.?vec2(.5,0.):tile)+coord).r;
    if(family==1.||family==2.||family==3.)diffuseColor.rgb*=.32+1.04*texel;
    if(family==4.){
     vec3 w=pow(major,vec3(5.));w/=max(.001,w.x+w.y+w.z);
     vec3 p=street*.24;
     diffuseColor.rgb=.033+1.54*(texture2D(basalt,p.zy).rgb*w.x+texture2D(basalt,p.xz).rgb*w.y+texture2D(basalt,p.xy).rgb*w.z);
    }
    if(family==5.)diffuseColor.rgb*=vec3(.54,.91,.94);
    if(family==6.)diffuseColor.rgb*=.55+nr.r;
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(family>0.)roughnessFactor=clamp(nr.b,.16,.91);
    if(family==5.)roughnessFactor=.86;
   `)
   .replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    if(family>0.)metalnessFactor=family==2.?.72:.025;
   `)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(family>0.&&family!=5.){
     vec2 slopes=(nr.rg-.5)*.57;
     normal=normalize(normal+mat3(viewMatrix)*(tangent*slopes.x+bitangent*slopes.y));
    }
    totalEmissiveRadiance+=diffuseColor.rgb*coat.y*.68;
   `)
   .replace('#include <opaque_fragment>',`
    float band=pow(.5+.5*cos(street.z*.392699),6.);
    float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    vec3 tint=mix(vec3(.18,.57,1.),vec3(1.,.19,.085),.5+.5*sin(street.z*.145+street.x*.15));
    ${gi?`
    if(uvLight.y>0.){
     vec2 at=uvLight*vec2(1.,.5);
     vec3 L=texture2D(bakedMap,at).rgb;
     float access=texture2D(bakedMap,at+vec2(0.,.5)).r;
     float opaqueWeight=1.-clamp(coat.y,0.,1.);
     outgoingLight*=1.-.52*(1.-access)*opaqueWeight;
     outgoingLight+=L*L*.63*(diffuseColor.rgb+.012)*opaqueWeight;
    }else` : ''}
    outgoingLight+=bakedFill*(.04+.21*diffuseColor.rgb);
    if(family==5.)outgoingLight+=diffuseColor.rgb*.14*max(0.,-sideNormal.y);
    outgoingLight+=tint*(.048+.25*band)*(.36+.77*edge)*exp(-abs(street.y-4.)*.18);
    if(family==3.)outgoingLight*=.68+.46*band;
    if(family==2.)outgoingLight+=vec3(.12,.21,.27)*edge;
    #include <opaque_fragment>
   `)
 }
 return mat
}

function buildMetro(){
 const select=$('worldDetail'),status=$('worldStatus')
 let quality=matchMedia('(pointer:coarse)').matches?1:2
 try{const x=localStorage.getItem('drift-world');if(['0','1','2'].includes(x))quality=Number(x)}catch{}
 select.value=String(quality)
 const models={}
 let mat,probes,normals,ready=false,loading=false,error=false
 function report(){
  status.textContent=!R.isWebGLRenderer?'Включён упрощённый режим.':!quality?'Дождь, дворники и отражения 128 px.':error?'Модели недоступны. Работает базовый режим.':!ready?'Загружаем окружение…':quality===2?'Капли с преломлением, отражения машин 512 px и дороги 1280 × 720.':'Капли, дымка, отражения кузова 256 px и дороги 960 × 540.'
 }
 function profile(){
  const w=[768,960,1280][quality]
  reflection.setSize(w,w*9/16)
  report()
 }
 async function load(){
  if(!quality||loading||ready||!R.isWebGLRenderer)return
  loading=true;error=false;report()
  try{
   const [core,work,forest,nr,gi]=await Promise.all([
    readDistrict('tokyo'),readDistrict('service'),
    route8&&typeof buildOkutama==='function'?null:readDistrict('ridge'),
    new Promise((ok,fail)=>loadStartTexture('./art/metro/finish-nr.webp',ok,fail)),
    new URLSearchParams(location.search).get('bake')==='0'?null:districtLighting().catch(e=>{console.warn('Lighting fallback',e);return null})
   ])
   normals=nr
   nr.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy())
   Object.assign(models,core,work,forest)
   if(gi){
    for(const g of Object.values(models)){
     gi.bind(g)
     if(!g.attributes.bounceUV)g.setAttribute('bounceUV',new T.BufferAttribute(new Uint16Array(2*g.attributes.position.count),2,true))
    }
    probes=gi.probes
   }
   mat=metroFinish(nr,gi);ready=true
   layout(mode==='home'?0:d)
  }catch(e){error=true;console.warn('Environment fallback',e)}
  finally{loading=false;report()}
 }
 function prop(parent,key,x=0,y=0,z=0){
  const o=mesh(parent,models[key],mat,x,y,z)
  o.name='v3/'+key;return o
 }
 // Warp each imported cable and kerb to the game's road spline in world
 // space. The static maps on the second lap share all non-deformed meshes.
 function conform(parent,key,a,offset=0,width=1){
  const o=prop(parent,key),src=o.geometry.getAttribute('position')
  const g=o.geometry=new T.BufferGeometry()
  g.index=models[key].index
  for(const [k,v] of Object.entries(models[key].attributes))g.setAttribute(k,k==='position'?v.clone():v)
  const dst=g.attributes.position
  for(let i=0;i<src.count;i++){
   const at=a-src.getZ(i),x=offset+width*src.getX(i)
   dst.setXYZ(i,X(at)+x,hill(at)+src.getY(i),-at)
  }
  g.computeBoundingSphere()
  return o
 }
 const fixed=new Map()
 function fixedPart(key,a,build){
  const id=key+a
  if(!fixed.has(id)){
   const root=group(city);root.name=id;build(root)
   fixed.set(id,root)
  }
  fixed.get(id).visible=true
 }
 function place(d){
  if(!ready)return
  const range=[0,68,124][quality]
  for(const root of fixed.values())root.visible=false
  for(const {p,at,pit} of spans)if(pit){
   if(route10?.hasBay(at))continue
   const active=quality>0&&p.visible
   p.userData.stockBay.visible=!active
   if(active)fixedPart('pit',at,root=>{
    for(const delta of [-6,10])conform(root,'service',at+delta,12.46,.75)
   })
  }
  for(const {p,town,bay,tube,ridge} of blocks){
   const a=p.dist,dist=a-d
   const near=quality>0&&dist>=-24&&dist<range
   const active=near&&p.visible
   if(!p.userData.streetKit){
    const kit=group(town);kit.name='v3/street'
    p.userData.streetKit=kit
    for(const s of [-1,1]){
     const facade=group(kit);facade.userData.side=s;facade.rotation.y=-s*pi/2
     prop(facade,'shop')
     prop(facade,'balcony');prop(facade,'office')
    }
   }
   const kit=p.userData.streetKit
   kit.visible=active&&town.visible&&!p.userData.shinjuku
   if(kit.visible)for(const side of kit.children){
    const s=side.userData.side
    side.position.x=s*13.81+(s>0?max(pitOffset(a-8),pitOffset(a),pitOffset(a+8)):0)
    const style=(Math.floor(a/16)+(s>0?1:0))%3===0
    side.children[0].visible=cityBank(a,s)<0
    side.children[1].visible=style
    side.children[2].visible=!style
   }
   const tower=quality>0&&bay.visible&&bay.userData.tower&&dist>=-48&&dist<=175
   if(bay.userData.tower){
    for(const old of bay.userData.tower)old.visible=!tower
    if(tower)fixedPart('span',a,root=>{
     prop(root,'pylon',X(a),hill(a),-a)
     conform(root,'stays',a)
    })
   }
   if(active&&bay.visible)fixedPart('rail',a,root=>conform(root,'parapet',a))
   const metro=active&&tube.visible
   for(const old of tube.userData.lining)old.visible=!metro
   if(metro)fixedPart('vault',a,root=>{
    conform(root,'tunnel',a)
    if(a%32===0)conform(root,'alarm',a)
   })
   if(active&&models.basalt&&ridge.visible&&zone(a)===2)fixedPart('ridge',a,root=>{
    for(const sign of [-1,1]){
     if(terrace(a,sign)>0||pitAt(a)!==undefined)continue
     const px=sign*12.98
     const rocks=prop(root,'basalt',X(a)+px,hill(a)-.14,-a)
     rocks.rotation.y=-slope(a);rocks.scale.x=.75
    }
   })
   if(active&&quality===2&&models.cedar&&ridge.visible&&zone(a)===2&&dist<43)fixedPart('cedar',a,root=>{
    for(const s of [-1,1]){
     const at=a+3*s
     if(terrace(at,s)>0||pitAt(at)!==undefined)continue
     const o=prop(root,'cedar',X(at)+s*13.38,hill(at)-.22,-at)
     o.rotation.y=a*.412;o.scale.setScalar(.78+.18*sin(a*.17+s))
    }
   })
  }
  for(const p of adGroups.values())if(p.visible){
   const board=p.children[0],spec=board.userData.panel
   const active=quality>0&&(spec.station??-p.position.z)-d<range
   if(!spec.kit){
    const k=spec.kind
    const width=[8.4,3.68,5,11.3,4.8][k]
    spec.original=board.children.filter(o=>!o.material.map||o.isSprite)
    spec.kit=prop(board,'frame'+k,0,0,-.54*spec.width/width)
    spec.kit.scale.setScalar(spec.width/width)
   }
   spec.kit.visible=active
   for(const o of spec.original)o.visible=!active
  }
 }
 select.onchange=()=>{
  quality=Number(select.value)
  try{localStorage.setItem('drift-world',String(quality))}catch{}
  profile();load();layout(mode==='home'?0:d)
 }
 profile()
 prepareScene(load)
 return {place,get normals(){return normals},get probes(){return probes},get ready(){return ready},get quality(){return quality},models}
}
