// The same room code + round selects the same timetable on all clients.
// Neither graphics settings nor local progress advance a world event.
function tokyoSeed50(room,solo){
 if(!room)return solo>>>0
 // Six base-36 digits fit in an unsigned 32-bit integer.
 return (parseInt(room.code,36)^Math.imul(room.round||1,0x9e3779b9))>>>0
}
function timetable50(seed){
 const sample=n=>{
  let x=(seed+Math.imul(0x9e3779b9,n))|0
  x=Math.imul(x^x>>>16,0x21f0aaad);x=Math.imul(x^x>>>15,0x735a2d97)
  return ((x^x>>>15)>>>0)/4294967296
 }
 const ramp=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 const wrap=(t,period)=>t-period*Math.floor(t/period)
 function rail(t){
  // Nose timings are for the station exit and, in reverse, the west junction.
  // Unequal headways, including for a slow or stopped driver.
  const cycle=Math.floor((t+1)/112),time=t-112*cycle
  const i=time<15?0:time<34?1:time<53?2:time<69?3:time<85?4:time<98?5:6
  const run=cycle*7+i,dir=i%2?-1:1
  const start=[5.15,24,43,62.9,74.8,90,101.65][i]+(sample(run+28)-.5)*(i===0?.73:i===3?2.45:3.5)
  const speed=77+6*sample(119+run)
  return {run,dir,start:112*cycle+start,age:time-start,speed}
 }
 const gust=t=>.48+.23*Math.sin(t*1.94+sample(72)*6)+.19*Math.sin(t*.68)+.096*Math.sin(3.2*t+.45)
 return {seed,sample,ramp,wrap,rail,gust}
}

// Small, pre-batched meshes. Colour, light strips and silhouette detail
// live in one vertex stream. No objects are added when changing lap or LOD.
function cityKit50(){
 const material=new T.ShaderMaterial({
  uniforms:{street50:streetSampler,wet50:weather.u.wet,t50:{value:0},districtTime50},
  side:T.DoubleSide,
  vertexShader:`
   attribute vec4 pigment50;
   uniform float wet50,t50;
   uniform vec4 districtTime50;
   varying vec3 colour50;
   varying vec4 coat50;
   varying vec3 eye50;
   varying float depth50,energy50;
   void main(){
    mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
     m=m*instanceMatrix;
    #endif
    vec3 n=normalize(mat3(m)*normal);
    vec3 p=(m*vec4(position,1.)).xyz;
    if(pigment50.w< -1.5&&pigment50.w> -3.5){
     float sway=sin(p.z*.71-t50*2.82+p.y*.63);
     p.x+=sway*districtTime50.w*.183*smoothstep(1.71,4.55,p.y);
     p.z+=.044*cos(t50*4.2+p.x*4.6+p.z);
    }
    vec3 view=normalize(cameraPosition-p);
    float glow=max(pigment50.w,0.);
    vec3 rgb=pigment50.rgb;
    #ifdef USE_INSTANCING_COLOR
     if(pigment50.w== -1.||pigment50.w== -6.)rgb=instanceColor;
    #endif
    vec3 key=vec3(.39,.55,.72)*(.32+.68*max(0.,dot(n,normalize(vec3(.33,.87,.49)))));
    vec3 bounce=vec3(.17,.18,.18)+vec3(.16,.045,.02)*max(0.,n.x)+vec3(.015,.14,.16)*max(0.,-n.x);
    vec3 rim=vec3(.048,.107,.144)*pow(1.-abs(dot(view,n)),3.)*(.54+.46*wet50);
    float line=smoothstep(.78,.97,dot(reflect(-view,n),normalize(vec3(.36,.78,-.47))));
    colour50=rgb*(bounce+key)+rim*min(1.,.34+rgb.b*3.)+line*vec3(.063,.117,.18);
    if(pigment50.w< -1.5&&pigment50.w> -3.5){
     float shade=mix(.169,.861,step(-2.51,pigment50.w));
     float key=.203+.412*abs(n.y)+.16*abs(n.x)+.365*max(0.,dot(n,normalize(vec3(.64,.42,.71))));
     colour50=rgb*vec3(1.,.945,.94)*shade*key+rim*.17;
    }
    // Paint and curved glazing sample the same street probe as the racers.
    // The probe sampler is unbound during capture, including mirror views.
    float coat=pigment50.w< -3.5?(pigment50.w== -5.?2.:1.):0.;
    coat50=vec4(n,coat);
    eye50=cameraPosition-p;
    if(coat>0.){
     float occlusion=.55+.45*smoothstep(-.46,.86,n.y);
     colour50=rgb*(bounce+key)*occlusion+rim*.36;
    }
    if(glow>0.)colour50=rgb*glow;
    energy50=glow;
    depth50=length(cameraPosition-p)*mix(1.,.352,smoothstep(29.,41.,p.y));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 colour50;
   varying vec4 coat50;
   varying vec3 eye50;
   varying float depth50,energy50;
   uniform float wet50;
   uniform samplerCube street50;
   void main(){
    float d=depth50*(.0072+.0013*wet50);
    float haze=1.-exp(-d*d*(energy50>1.?.43:.92));
    vec3 sky=mix(vec3(.017,.055,.091),vec3(.048,.117,.172),smoothstep(74.,222.,depth50));
    vec3 c=colour50;
    if(coat50.w>.5){
     vec3 n=normalize(coat50.xyz),v=normalize(eye50);
     vec3 bounce=reflect(-v,n);
     float edge=pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
     float glass=step(1.5,coat50.w);
     vec3 base=textureCube(street50,bounce).rgb;
     float f=(.148+.112*wet50+.196*glass)+edge*.48;
     float key=pow(max(0.,dot(bounce,normalize(vec3(.33,.86,.27)))),48.);
     vec3 strip=vec3(.11,.18,.21)*smoothstep(.85,.998,1.-abs(bounce.y-.185));
     c=c*(1.-edge*.42)+f*(base+strip)+key*vec3(.28,.29,.26);
    }
    c=mix(c,sky,haze);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })
 const v=new T.Vector3(),mat=new T.Matrix4(),rotation=new T.Euler(),tint=new T.Color()
 const point=(s,x,y)=>[X(s)+x,hill(s)+y,-s]
 const matrix=(x,y,z,yaw=0,pitch=0,roll=0,w=1,h=w,l=w)=>
  mat.makeRotationFromEuler(rotation.set(pitch,yaw,roll,'YXZ')).scale(v.set(w,h,l)).setPosition(x,y,z)
 function model(){
  const p=[],ink=[],indices=[]
  // Split hard edges at face boundaries; winding is consistent on rounded lofts.
  function face(c,verts,e=0){
   const b=p.length/3
   tint.setHex(c)
   for(let j=0;j<verts.length;j++){
    p.push(...verts[j]);ink.push(tint.r,tint.g,tint.b,e)
    if(j>=2)indices.push(b,b+j-1,b+j)
   }
  }
  function block(c,x,y,z,w,h,l,e=0,yaw=0,pitch=0,roll=0){
   const m=matrix(x,y,z,yaw,pitch,roll,w*.5,h*.5,l*.5)
   const q=[]
   for(let j=0;j<8;j++)q.push(v.set(j&1?1:-1,j&2?1:-1,j&4?1:-1).applyMatrix4(m).toArray())
   for(const f of [[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[2,6,7,3],[0,1,5,4]])face(c,f.map(i=>q[i]),e)
  }
  function beam(c,a,b,w,h=w,e=0){
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
   const l=Math.hypot(dx,dy,dz)
   if(l<1e-5)return
   block(c,a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,w,h,l,e,Math.atan2(dx,dz),-Math.asin(dy/l))
  }
  function skin(c,rings,e=0,cap=true,smooth=false){
   const n=rings[0].length
   if(smooth&&typeof c==='number'){
    const first=p.length/3
    tint.setHex(c)
    for(let i=0;i<rings.length;i++)for(let j=0;j<n;j++){
     p.push(...rings[i][j]);ink.push(tint.r,tint.g,tint.b,e)
     if(!i)continue
     const a=first+(i-1)*n,b=a+(j+1)%n
     indices.push(a+j,b,b+n,a+j,b+n,a+j+n)
    }
   }else for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
    const a=rings[i-1],b=rings[i],k=(j+1)%n
    face(typeof c==='function'?c(i,j):c,[a[j],a[k],b[k],b[j]],e)
   }
   if(cap){const color=typeof c==='function'?c(0,0):c;face(color,rings[0].slice().reverse(),e);face(color,rings.at(-1),e)}
  }
  function round(c,x,y,z,rx,ry,rz,e=0,sides=8,steps=5){
   const rings=[]
   for(let i=0;i<=steps;i++){
    const a=pi*(i/steps-.5),r=Math.max(.001,cos(a)),ring=[]
    for(let j=0;j<sides;j++){
     const b=-2*pi*j/sides
     ring.push([x+rx*r*cos(b),y+ry*sin(a),z+rz*r*sin(b)])
    }
    rings.push(ring)
   }
   skin(c,rings,e,false,true)
  }
  // Tapered round sections around an arbitrary axis, with sharp end caps.
  function tube(c,a,b,r1,r2=r1,e=0,n=8){
   const axis=new T.Vector3().fromArray(b).sub(v.fromArray(a))
   if(axis.lengthSq()<1e-10)return
   axis.normalize()
   const u=new T.Vector3(0,1,0)
   if(abs(axis.y)>.9)u.set(1,0,0)
   u.cross(axis).normalize()
   const t=new T.Vector3().crossVectors(axis,u)
   const ring=(o,r)=>Array.from({length:n},(_,i)=>{
    const theta=i*2*pi/n
    return v.fromArray(o).addScaledVector(u,r*cos(theta)).addScaledVector(t,r*sin(theta)).toArray()
   })
   skin(c,[ring(a,r1),ring(b,r2)],e,true,true)
  }
  function stamp(src,x,y,z,yaw=0,pitch=0,roll=0,w=1,h=w,l=w){
   const m=matrix(x,y,z,yaw,pitch,roll,w,h,l),b=p.length/3
   for(let i=0;i<src.p.length;i+=3)p.push(...v.fromArray(src.p,i).applyMatrix4(m).toArray())
   for(const u of src.ink)ink.push(u)
   for(const i of src.indices)indices.push(b+i)
  }
  function geometry(){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
   geo.setAttribute('pigment50',new T.Float32BufferAttribute(ink,4))
   geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere()
   return geo
  }
  function place(parent,name){
   const o=mesh(parent,geometry(),material,0,0,0);o.name='V50/'+name
   return o
  }
  function pool(parent,name,count){
   const o=new T.InstancedMesh(geometry(),material,count)
   o.name='V50/'+name;o.count=0;o.frustumCulled=false;parent.add(o)
   o.instanceMatrix.setUsage(T.DynamicDrawUsage)
   function start(){o.count=0}
   function push(m,color){
    if(o.count>=count)throw Error('Capacity '+name)
    if(color!==undefined)o.setColorAt(o.count,tint.setHex(color))
    o.setMatrixAt(o.count++,m)
   }
   function end(){
    o.visible=!!o.count
    if(!o.count)return
    o.instanceMatrix.needsUpdate=true
    if(o.instanceColor)o.instanceColor.needsUpdate=true
   }
   return {o,start,push,end}
  }
  return {p,indices,ink,block,beam,tube,round,face,skin,stamp,geometry,place,pool}
 }
 return {material,model,point,matrix}
}

function buildTokyo50(){
 const kit=cityKit50(),root=group(city)
 root.name='V50/Tokyo';root.visible=false
 const scene={kit,root,glow:railLight50,windowHeight:windowHeight50,line:timetable50(1),time:0,station:0,rain:0,wet:0,q:0,lap:0,sim:0}
 const modules=[]
 if(typeof buildRail50==='function')modules.push(buildRail50(scene))
 if(typeof buildAvenues50==='function')modules.push(buildAvenues50(scene))
 if(typeof buildHarbour50==='function')modules.push(buildHarbour50(scene))
 if(typeof buildMeet50==='function')modules.push(buildMeet50(scene))
 if(typeof buildMarquees50==='function')modules.push(buildMarquees50(scene))
 if(typeof buildGardens50==='function')modules.push(buildGardens50(scene))
 if(typeof buildOncoming50==='function')modules.push(buildOncoming50(scene))
 if(typeof buildMetro50==='function')modules.push(buildMetro50(scene))
 if(typeof buildReactions50==='function')modules.push(buildReactions50(scene))
 if(typeof buildRavine50==='function'&&typeof okutamaSection==='function')modules.push(buildRavine50(scene))
 if(typeof buildPuddles50==='function')modules.push(buildPuddles50(scene))
 function step(dt){
  scene.sim=clock
  for(const part of modules)part.step?.(dt)
 }
 function reset(key){
  scene.line=timetable50(key);scene.sim=0
  for(const part of modules)part.reset?.()
 }
 function update(time,station,replay){
  const active=mode==='play'||mode==='photo'
  root.visible=active
  if(!active){railLight50.value.set(0,0,0,0);districtTime50.value.y=0;return}
  const base=Math.min(laps,Math.max(0,Math.floor(station/LAP+.5)))*LAP
  scene.time=time;scene.station=station;scene.local=station-base;scene.base=base
  scene.lap=station>=LAP?1:0;scene.q=metro.quality;scene.replay=replay
  const sky=weatherAt(time)
  scene.wet=sky.wet;scene.rain=sky.rain
  scene.velocity=replay?replay[2]:speed
  const plan=scene.plan=perf51.district
  plan.update(time,station,replay,perf51.stage,perf51.mobile)
  // Cull only branch fans and scree already collapsed by the distance
  // shader. The terrain, crowns, silhouettes and lamps stay resident.
  if(plan.level&&okutama?.root.visible){
   for(const chunk of okutama.chunks){
    const gap=chunk.a-okutama.root.position.z-plan.eye
    if(gap>44+16*scene.q||gap<-(114+16*scene.q))chunk.fans.visible=false
    if(gap>72+18*scene.q||gap<-(142+18*scene.q))chunk.floor.visible=false
   }
  }
  districtTime50.value.set(time,1,scene.line.sample(125),scene.line.gust(time))
  kit.material.uniforms.t50.value=time
  for(const part of modules)part.update()
 }
 function inspect(){
  const info={key:scene.line.seed,t:scene.time,at:scene.station}
  for(const part of modules)Object.assign(info,part.inspect?.())
  return info
 }
 return {scene,update,step,reset,inspect}
}
