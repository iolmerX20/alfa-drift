// v49. The race owns damage, speed and repairs. These contacts are a bounded
// visual history in car metres (+X right, -Z forward), independent of physics.
function damageLedger49(){
 const clip=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
 const marks=[]
 const corner=z=>z<-.88?0:z<.15?1:z<.95?2:3
 function hit(power,push,z,kind,scrape,offset,paint,at,direction=1){
  if(!(power>0))return
  const nose=kind==='nose',s=-Math.sign(push)||1
  const x=nose?clip(offset??s*.49,-.74,.74):s*.83
  const y=nose?.42+.059*power:scrape?.49:.54
  const k=nose?(z<0?8:11)+(x<-.25?0:x>.25?2:1):(s<0?0:4)+corner(z)
  const old=marks.find(m=>m.k===k)
  const energy=power*(scrape?.72:1)
  const mix=old?Math.min(.38,energy/(old.e+energy)):1
  const m=old||{k,x,z,y,e:0,drag:0}
  m.x+=(x-m.x)*mix;m.z+=((nose?Math.sign(z)*2.12:z)-m.z)*mix
  m.y+=(y-m.y)*mix;m.e=clip(m.e+energy,0,1.8)
  if(scrape)m.drag=(direction<0?-1:1)*Math.max(Math.abs(m.drag),kind==='wall'?1:.68)
  m.paint=paint||m.paint||0;m.at=at
  if(!old)marks.push(m)
  return m
 }
 function repair(ratio){
  if(ratio<=0){marks.length=0;return}
  for(const m of marks)m.e*=clip(ratio)
 }
 function zones(scale=1){
  const panel=Array(14).fill(0),lens=[0,0,0,0],bumper=[0,0],side=[0,0],mirror=[0,0]
  const windows=[0,0],windowAt=[0,0],sill=[0,0]
  let glass=0,glassX=0,trunk=0,hood=0
  for(const m of marks){
   const e=m.e*(typeof scale==='number'?scale:scale[m.k]),i=Number(m.x>0),j=Number(m.z>0),l=2*j+i,nose=m.k>=8
   panel[m.k]=e
   if(nose){
    bumper[j]+=e;side[j]+=m.x*e
    const cover=e*(1-.45*Math.abs(m.x))
    if(j)trunk+=cover
    else hood+=cover
    for(let b=0;b<2;b++)lens[2*j+b]+=e*clip(1.37-Math.abs(m.x-(b?.61:-.61))*1.68)
    if(!j&&cover>glass){glass=cover;glassX=m.x}
   }else{
    if(Math.abs(m.z)>1.16){
     lens[l]+=e*clip((Math.abs(m.z)-.9)*.95)
     bumper[j]+=e*.34;side[j]+=m.x*e*.34
    }
    if(Math.abs(m.z)<1.36){
     const heat=e*(m.drag?.67:1)*(1-.48*clip(Math.abs(m.z)-.48))
     if(heat>windows[i]){windows[i]=heat;windowAt[i]=clip(m.z,-.54,.87)}
     sill[i]=Math.max(sill[i],e)
    }
    if(m.z<.12&&m.z> -1.55)mirror[i]+=e*(m.drag?1:.75)
   }
  }
  const roof=clip((Math.max(glass,trunk)-1.04)*1.44)
  return {panel,lens,bumper,side,hood,trunk,glass,glassX,mirror,windows,windowAt,roof,sill}
 }
 return {marks,hit,zones,repair}
}

// Optional appearance snapshot. A clean car sends no field. A full history
// occupies at most 152 ASCII bytes, plus 76 for optional millimetre positions.
// No field here can debit health, move a car or trigger a second impact.
const panels49=(()=>{
 function encode(run){
  const marks=run.ledger.marks
  if(!marks.length)return
  if(run.wire)return run.wire
  let bytes=String.fromCharCode(run.strain.reduce((a,x,i)=>a|(Number(x>=1)<<i),0))
  let locations='',positioned=false
  for(const m of marks){
   const flags=m.k+(Math.abs(m.drag)===1?32:m.drag?16:0)+(m.drag<0?32:0)
   const energy=Math.round(m.e*32000)
   // The old decoder rejects side marks beyond 1.99 m, and a bumper
   // corner can even fall outside the byte. Preserve that wire format.
   const z=m.k<8?Math.max(-1.98,Math.min(1.98,m.z)):m.z
   bytes+=String.fromCharCode(flags,128+Math.round(m.x*150),128+Math.round(z*59),
    energy>>8,energy&255,m.paint>>16,(m.paint>>8)&255,m.paint&255)
   if(Number.isFinite(m.touchX)&&Number.isFinite(m.touchZ)){
    const u=32768+Math.round(m.touchX*1000),v=32768+Math.round(m.touchZ*1000)
    locations+=String.fromCharCode(u>>8,u&255,v>>8,v&255)
    positioned=true
   }else locations+='\0\0\0\0'
  }
  run.points492=positioned?btoa(locations):undefined
  return run.wire=btoa(bytes)
 }
 function decode(value,points){
  if(typeof value!=='string'||value.length<12||value.length>152||value.length%4)return null
  let bytes
  try{bytes=atob(value)}catch{return null}
  const b=i=>bytes.charCodeAt(i)
  if(bytes.length<9||bytes.length%8!==1||b(0)>3||btoa(bytes)!==value)return null
  let locations
  if(points!==undefined){
   if(typeof points!=='string'||points.length>76)return null
   try{locations=atob(points)}catch{return null}
   if(locations.length!==(bytes.length-1)/2||btoa(locations)!==points)return null
  }
  const marks=[]
  let seen=0
  for(let i=1;i<bytes.length;i+=8){
   const k=b(i)&15,mode=b(i)>>4,e=(b(i+3)*256+b(i+4))/32000
   if(k>=14||(seen&(1<<k))||mode>4||e>1.8)return null
   seen|=1<<k
   const x=(b(i+1)-128)/150,z=(b(i+2)-128)/59
   const nose=k>=8
   if(nose?(Math.abs(x)>.75||Math.abs(z-(k<11?-2.12:2.12))>.01):
    (Math.abs(x-(k<4?-.83:.83))>.01||Math.abs(z)>1.99))return null
   const drag=[0,.68,1,-.68,-1][mode]
   marks.push({k,x:nose?x:k<4?-.83:.83,y:nose?.42+.059*Math.min(1,e):drag?.49:.54,
    z:nose?(k<11?-2.12:2.12):z,e,drag,paint:b(i+5)*65536+b(i+6)*256+b(i+7)})
   if(locations){
    const j=(i-1)/2
    const u=locations.charCodeAt(j)*256+locations.charCodeAt(j+1)
    const v=locations.charCodeAt(j+2)*256+locations.charCodeAt(j+3)
    if(u||v){
     const touchX=(u-32768)/1000,touchZ=(v-32768)/1000
     if(Math.abs(touchX)>1.5||Math.abs(touchZ)>2.6)return null
     Object.assign(marks.at(-1),{touchX,touchZ})
    }
   }
  }
  return {marks,bits:b(0)}
 }
 return {encode,decode}
})()

const Damage49=(()=>{
 // Contact locations use the same car coordinates on all profiles. The
 // painted skin, bumper cuts and mirror stems are measured per body in m.
 // half width, front/rear skin, seam height/depth, mirror root x/y/z,
 // dent compliance, exposed substrate and mount load.
 const profiles=[
  [.949,2.19,2.21,.364,1.836,.912,.807,-.436,.77,0x353942,.93], // 458 GT, composite
  [.949,2.19,2.21,.393,1.822,.912,.807,-.436,.98,0xb7c2ce,1],   // Italia
  [1.01,2.17,2.21,.396,1.816,.872,.925,-.192,.84,0x596275,.92], // Concept
  [.830,2.12,2.12,.401,1.705,.794,.819,-.694,1,0x87919b,1],    // Priora
  [.974,2.23,2.26,.359,1.835,.895,.766,-.544,.79,0x4c5664,.94], // Roadster
  [.937,2.31,2.30,.428,2.036,.881,.841,-.602,1.06,0xc3cbd3,1.17],// Lowrider
  [.906,2.18,2.21,.358,1.813,.801,.65,-.554,1.12,0x777e84,.96] // Antons
 ]
 const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 const runs=new WeakMap()
 const id=()=>hero.rig?.damage49
 let last=-100,lastTick=-100
 function create(){
  const ledger=damageLedger49()
  return {ledger,state:ledger.zones(),strain:[0,0],loose:[null,null],lamp:[-100,-100],
   flying:[null,null,null],joints:[null,null,null],changes:[],wire:null}
 }
 const player=create(),ledger=player.ledger,empty=player.state
 const records=o=>o===hero?player:runs.get(o)
 // A profile change can replace the geometry while parts are in flight.
 // Keep the event log, mount loads and free body poses with their owner.
 function remember(r){
  const run=r.run,at=tape43.clip?.at
  run.changes=run.changes.filter((v,i)=>{
   const next=run.changes[i+1]?.t??Infinity
   return next>=clock-6||at!=null&&next>=at-2.9&&v.t<=at+1.4
  })
  const frame={t:clock,z:run.state,marks:run.ledger.marks.map(m=>({...m})),lamp:[...run.lamp],
   paths:[...run.loose,...run.flying].map(b=>b?.track),joints:run.joints.slice(),
   missing:run.strain.map((s,i)=>s>=1||run.state.bumper[i]>=1.26*r.profile[10])}
  const prior=run.changes.at(-1)
  if(prior?.t===clock)run.changes.pop()
  run.changes.push(frame)
  if(run.changes.length>384)run.changes.splice(1,1)
  run.wire=null;run.points492=undefined
 }
 function playback(r,t,v){
  if(r.owner===hero&&effects){effects.root.visible=crew.root.visible=false}
  const frame=r.run.changes.findLast(f=>f.t<=t+.0001)
  const z=frame?.z??empty
  sync(r,z,1,frame?.marks??[])
  for(let i=0;i<2;i++)bumper(r,i,z,0,t,v,!!frame?.missing[i],frame?.paths[i],frame?.joints[i])
  fittings(r,z,0,t,v,frame?.paths||[],frame?.joints[2])
  lights(r,z,t,v,frame?.lamp??r.run.lamp)
  r.preview=true
 }
 function clearRun(o,record=false){
  const run=records(o)
  if(!run)return
  if(!record)run.changes=[]
  if(record&&!run.ledger.marks.length)return
  run.ledger.repair(0);run.state=empty;run.strain.fill(0);run.loose.fill(null)
  run.lamp.fill(-100);run.flying.fill(null);run.joints.fill(null);run.wire=null;run.points492=undefined
  const r=o.rig?.damage49
  if(r){
   if(record)remember(r)
   sync(r,empty,1);restore(r)
  }
 }
 function reset(){
  for(const o of fleet)clearRun(o)
  for(const o of traffic)clearRun(o)
  last=lastTick=-100
  effects?.clear();if(crew)crew.root.visible=false
  speech=null;spoken=-100
 }
 function transition(r,before,remote=false){
  const run=r.run,next=run.state=run.ledger.zones()
  for(let i=0;i<2;i++){
   if(next.lens[i]>=.65&&before.lens[i]<.65)run.lamp[i]=clock
   const snap=1.26*r.profile[10]
   if(next.bumper[i]>=snap&&before.bumper[i]<snap&&!r.loose[i]&&!remote)release(r,i,next)
   if(next.bumper[i]<.79*r.profile[10]){r.strain[i]=0;r.loose[i]=null;run.joints[i]=null}
  }
  if(!remote)breakFree(r,before,next)
  sync(r,next,1);remember(r)
  if(!run.ledger.marks.length)restore(r)
 }
 function contact(r,hit,push,z,kind,scrape,offset,other,point){
  if(!(hit>0))return
  const run=r.run,old=run.state
  const paint=other?.rig?.paint?.color?.getHex()
  const peer=other&&fleet.includes(other)?velocityOf(other):0
  const mark=run.ledger.hit(hit,push,z,kind,scrape,offset,paint,clock,velocityOf(r.owner)-peer)
  if(point&&mark){mark.touchX=point.x;mark.touchZ=point.z}
  transition(r,old)
  if(r.owner===hero){last=clock;impactFX(r,mark,hit,run.state,old,point)}
 }
 function repair(r,before,after){
  if(before<=0)return
  const run=r.run
  if(r.owner===hero){
   if(run.ledger.marks.length&&!after)react("Как с завода!","grin")
   last=clock
  }
  run.ledger.repair(after/before)
  run.flying.fill(null);run.loose.fill(null);run.joints.fill(null)
  transition(r,run.state,true)
 }
 function receive(r,wire,live,points){
  const run=r.run
  if(wire===undefined){clearRun(r.owner,true);return}
  if(run.wire===wire&&run.points492===points)return
  const next=panels49.decode(wire,points)
  if(!next)return
  run.ledger.marks.splice(0,14,...next.marks)
  for(let i=0;i<2;i++){
   const missing=(next.bits>>i)&1
   if(live&&r.level&&missing&&run.strain[i]<1&&!run.loose[i])release(r,i,run.state)
   run.strain[i]=missing
  }
  transition(r,run.state,!live)
  run.wire=wire;run.points492=points
 }

 // Clip long strips where they meet the bumper line. Classifying whole
 // triangles leaves long teeth along the Roadster's ruled front and rear.
 // Each cut gets an identical vertex on each half, including UVs, morph
 // targets and the painted cavity channels. Never edit a shared GLB.
 const lowNose=index=>index===0||index===1||index===4
 function split(g,index,p,wing=false){
  const a=g.attributes.position,indices=g.index?.array
  const count=indices?.length||a.count
  const [,front,rear,height,cut,mx,my,mz]=p
  const rotated=index===3,back=rotated?1.662:cut+rear-front
  const dz=index===2?.194:index===3?.128:.171
  const side=new Float32Array(a.count),plane=new Float32Array(a.count)
  const mirror=new Uint8Array(a.count),tags=new Uint8Array(a.count)
  const ix=new Uint32Array(count),extra=[],more=[],seams=new Map()
  for(let i=0;i<a.count;i++){
   const x=rotated?-a.getZ(i):a.getX(i),y=a.getY(i),z=rotated?a.getX(i):a.getZ(i)
   // The front return wraps upwards under the lamp and then runs
   // diagonally into the wheel arch. Keep the inlet blades on the cover.
   const wrap=lowNose(index)&&z<0
   const lip=wrap?.043*smooth(.52,.9,Math.abs(x))-.031*smooth(1.86,2.1,-z):0
   const end=wrap?cut-.062+.053*smooth(.34,.14,y):cut
   const d=Math.max(y-height-lip-(z>0?.005:0),z<0?z+end:back-z)
   plane[i]=d;side[i]=z
   if(wing)tags[i]=5
   else if(d<0)tags[i]=z<0?1:2
   else if(Math.abs(x)>mx&&y>my&&Math.abs(z-mz)<dz)mirror[i]=x<0?3:4
  }
  function duplicate(u,tag){
   const key=-(u*6+tag)
   if(!seams.has(key)){seams.set(key,a.count+extra.length);extra.push([u,u,0,tag])}
   return seams.get(key)
  }
  function crossing(u,v,tag){
   if(u>v){const temp=u;u=v;v=temp}
   const key=(u*a.count+v)*3+tag
   if(!seams.has(key)){
    const factor=plane[u]/(plane[u]-plane[v])
    seams.set(key,a.count+extra.length);extra.push([u,v,factor,tag])
   }
   return seams.get(key)
  }
  for(let i=0;i<count;i+=3){
   let u=indices?indices[i]:i,v=indices?indices[i+1]:i+1,w=indices?indices[i+2]:i+2
   const tu=tags[u],tv=tags[v],tw=tags[w]
   if(tu===tv&&tv===tw){
    const mask=mirror[u]+mirror[v]+mirror[w]
    if(mask>=6){
     const tag=mirror[u]||mirror[v]
     ix[i]=duplicate(u,tag);ix[i+1]=duplicate(v,tag);ix[i+2]=duplicate(w,tag)
    }else{ix[i]=u;ix[i+1]=v;ix[i+2]=w}
    continue
   }
   // The deck and floor can span both axle lines in an imported mesh.
   // Keep those structural braces in the chassis.
   if(Math.max(side[u],side[v],side[w])-Math.min(side[u],side[v],side[w])>2.65){
    ix[i]=duplicate(u,0);ix[i+1]=duplicate(v,0);ix[i+2]=duplicate(w,0)
    continue
   }
   if(tu===tv){const q=w;w=v;v=u;u=q}
   else if(tu===tw){const q=u;u=v;v=w;w=q}
   const left=crossing(u,v,tags[v]),right=crossing(u,w,tags[v])
   ix[i]=u;ix[i+1]=crossing(u,v,tags[u]);ix[i+2]=crossing(u,w,tags[u])
   more.push(left,v,w,left,w,right)
  }
  const geo=new T.BufferGeometry(),size=a.count+extra.length
  function copy(attr){
   const n=attr.itemSize,buf=new attr.array.constructor(size*n)
   const stride=attr.data?.stride||n,offset=attr.offset||0
   if(stride===n&&!offset)buf.set(attr.array.subarray(0,a.count*n))
   else for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)buf[i*n+j]=attr.array[i*stride+offset+j]
   for(let i=0;i<extra.length;i++){
    const [u,v,f]=extra[i]
    for(let j=0;j<n;j++){
     const source=buf[u*n+j],target=buf[v*n+j]
     buf[(a.count+i)*n+j]=source+f*(target-source)
    }
   }
   return new T.BufferAttribute(buf,n,attr.normalized)
  }
  for(const [name,attr] of Object.entries(g.attributes))geo.setAttribute(name,copy(attr))
  geo.morphTargetsRelative=g.morphTargetsRelative
  for(const [key,attrs] of Object.entries(g.morphAttributes))geo.morphAttributes[key]=attrs.map(copy)
  const parts=new Uint8Array(size)
  parts.set(tags)
  for(let i=0;i<extra.length;i++)parts[a.count+i]=extra[i][3]
  geo.setAttribute('part49',new T.BufferAttribute(parts,1))
  const result=size<65536?new Uint16Array(count+more.length):new Uint32Array(count+more.length)
  result.set(ix);result.set(more,count)
  geo.setIndex(new T.BufferAttribute(result,1))
  return geo
 }

 const common=`
  uniform vec4 dents49[14],surfaces49[14];
  uniform int count49;
  uniform vec4 lamps49,broken49,cover49,windows49,shellShock49;
  uniform vec3 substrate49;
  varying vec3 local49;
 `
 const vertex=`
  attribute float part49;
  uniform mat4 front49,rear49,left49,right49;
  uniform float yield49;
  void press49(inout vec3 p,inout vec3 n){
   vec3 base=p;
   for(int i=0;i<14;i++){
    if(i>=count49)break;
    vec4 mark=dents49[i];
    float e=min(1.28,mark.w);
    // All layers of the stamped plate, including the raised characters,
    // follow the same affine bend. Thin strokes must stay above the paint.
    float plate=shellShock49.w*(1.-smoothstep(.285,.42,abs(base.x)));
    plate*=smoothstep(2.04,2.095,abs(base.z))*
      (1.-smoothstep(.076,.153,abs(base.y-(base.z<0.?.294:.543))));
    vec3 r=mix(base,vec3(0.,base.z<0.?.294:.543,sign(base.z)*2.12),plate)-mark.xyz;
    bool end=abs(mark.z)>1.99;
    vec3 axis=end?vec3(-mark.x*.24,.03,-sign(mark.z)):vec3(-sign(mark.x),.04,0.);
    vec3 inv=end?vec3(1.43,2.1,1.91):vec3(2.27,2.1,1.54);
    inv/=max(.54,.65+.44*e);
    vec3 q=r*inv;
    float t=1.-dot(q,q);
    if(t<=0.)continue;
    vec3 crease=end?vec3(26.,14.,2.):vec3(2.,21.,17.);
    float phase=dot(r,crease)+.7;
    float fold=sin(phase)+.44*sin(phase*2.7+.3);
    float h=(end?.181:.123)*e*(1.-abs(surfaces49[i].w)*.39);
    float depth=h*t*t*(1.+.139*fold);
    vec3 grad=h*t*(-4.*inv*q*(1.+.139*fold)+.139*t*crease*(cos(phase)+1.188*cos(phase*2.7+.3)));
    depth*=1.-plate*(.24+.38*base.x*sign(mark.x));
    p+=axis*depth;
    if(!end&&base.y<.34){
     float low=1.-smoothstep(.16,.34,base.y);
     float sill=base.x<0.?shellShock49.y:shellShock49.z;
     p.y+=low*t*t*min(1.,sill)*.062;
    }
    n-=dot(n,axis)*grad;
   }
   // The leading lip rises off the catch. Leave the scuttle fixed.
   float bonnet=smoothstep(.56,.70,base.y)*smoothstep(1.04,2.07,-base.z)*
     (1.-smoothstep(.53,.69,abs(base.x)));
   p.y+=bonnet*cover49.x*(.91+.2*sin(base.x*14.+base.z*4.));
   p.z+=bonnet*cover49.x*.34;
   n.z+=bonnet*cover49.x*.9;
   if(base.z>1.52&&base.y>.64)p.y-=cover49.y*smoothstep(1.52,2.16,base.z)*.07;
   if(shellShock49.x>0.&&base.y>1.){
    float roof=smoothstep(1.,1.16,base.y)*(1.-smoothstep(.32,.68,abs(base.x)))*
      (1.-smoothstep(.21,.89,abs(base.z-.1)));
    p.y-=shellShock49.x*roof*(.046+.011*sin(21.*base.x+3.*base.z));
   }
   if(part49==3.){p=(left49*vec4(p,1.)).xyz;n=mat3(left49)*n;}
   if(part49==4.){p=(right49*vec4(p,1.)).xyz;n=mat3(right49)*n;}
   if(part49==1.){
    // Flex the plastic at the damaged corner. The moulded upper bead
    // stays closer to the fender than the splitter riding on the road.
    float fold=abs(yield49)*smoothstep(.15,.37,base.y)*
      smoothstep(-.24,.79,base.x*sign(yield49));
    float retain=fold*(.52+.16*cos(8.*base.z+3.*base.x));
    p=mix((front49*vec4(p,1.)).xyz,p,retain);
    p.z+=.043*fold;
    n=mix(mat3(front49)*n,n,retain);
    n.y-=.24*fold;
   }
   if(part49==2.){p=(rear49*vec4(p,1.)).xyz;n=mat3(rear49)*n;}
  }
 `
 const scratches=`
  float grain49(vec2 uv){
   vec3 a=fract(vec3(uv.xyx)*vec3(.1031,.103,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
  }
  // Interpolate along the direction of travel, but keep the grooves
  // separate across it. Seed from the physical mark, not draw or car IDs.
  float streak49(float x,float seed){
   float cell=floor(x);
   return mix(grain49(vec2(cell,seed)),grain49(vec2(cell+1.,seed)),
              smoothstep(0.,1.,fract(x)));
  }
  vec4 scrape49(vec3 p,inout vec3 dye,inout float rough,inout float metalness49,out vec2 loss){
   vec4 finish=vec4(0.);
   loss=vec2(0.);
   bool chrome=metalness49>.81;
   float pixel=max(.0006,fwidth(p.y));
   for(int i=0;i<14;i++){
    if(i>=count49)break;
    vec4 m=dents49[i],s=surfaces49[i];
    bool end=abs(m.z)>1.99;
    vec3 r=p-m.xyz;
    float e=min(1.,m.w);
    float u=(end?r.x:r.z)*(s.a<0.?-1.:1.),v=r.y;
    s.a=abs(s.a);
    float trail=s.a*(end?.33:1.55);
    float l=.16+.39*e+trail;
    float b=(.054+.123*e)*(1.-s.a*.31);
    if(abs(end?r.z:r.x)>.39||abs(u-trail*.71)>l||abs(v)>b*1.52)continue;
    if(!end&&shellShock49.w<.5){
     // Gouges, dry transfer and polished trim respond to street light
     // before the physical BRDF. Reserve a small, premultiplied residue
     // for road dirt over the lacquer reflection.
     float seed=floor(m.z*23.)+sign(m.x)*39.;
     float wall=step(.94,s.a);
     float reach=.22+.29*e+s.a*(1.16-.24*wall);
     float lead=.21+.29*e;
     if(u< -lead||u>reach)continue;
     float bite=smoothstep(-lead,-.054,u)*(1.-smoothstep(.07,reach,u));
     float load=.38+.82*streak49(u*4.12,seed);
     float drift=(grain49(vec2(seed,1.))-.5)*.064;
     float h=v+drift+(.008+.032*grain49(vec2(seed,3.)))*u+
      .022*(streak49(u*3.1,seed+7.)-.5)+.004*(streak49(u*12.,seed+2.)-.5);
     float thick=(.049+.081*e)*(.59+.51*load)*(.52+.48*bite);
     float edge=1.-pow(min(1.,abs(h)/thick),2.);
     float line=floor(h*142.);
     float fibre=streak49(u*4.1,line+seed);
     float grit=grain49(floor(vec2(u*62.,h*192.)));
     float patch49=streak49(u*8.6,floor(h*38.)+seed);
     float scratch=0.,cut=0.;
     for(int k=0;k<3;k++){
      float row=float(k)-1.;
      float y=h+row*(.026+.024*grain49(vec2(seed,row)))+.012*row*u;
      float w=(.0011+.0039*bite*load)*(.57+.59*streak49(9.*u,seed+row));
      float a=1.-smoothstep(.001,pixel+w,abs(y));
      float depth=a*smoothstep(.12,.81,streak49(5.*u,seed+row*13.));
      scratch=max(scratch,depth*(.18+.82*bite));
      cut=max(cut,depth*bite*load);
     }
     float value=.28*edge+.23*load+.22*fibre+.18*patch49+.09*grit;
     float reach49=bite*min(1.,2.05*e);
     // Frayed flakes cling to part of the track. Interrupt them along the
     // rub so isolated steel shows through the deeper sections only.
     float rim=grain49(floor(vec2(u*26.+3.*fibre,h*107.)));
     float split=smoothstep(.57,.87,.49*patch49+.28*fibre+.23*rim);
     float haze=smoothstep(.38,.93,value)*edge*reach49;
     float flake=smoothstep(.58,.934,value)*reach49*edge;
     float shard=split*reach49*smoothstep(.04,.32,edge);
     float scored=max(cut*.89,flake*.85+shard*.85)*min(1.,e*2.3);
     float stroke=scratch*min(1.,2.6*e);
     float scar=clamp(max(stroke,.71*flake+.89*shard)+.27*haze,0.,.98);
     if(scar<.001)continue;
     float deep=smoothstep(.53,.87,scored+.18*grit);
     float paint=dot(s.rgb,s.rgb)>.0001?1.:0.;
     float transfer=paint*smoothstep(.49,.81,patch49*.49+fibre*.51)*(1.-deep);
     // A matte smear of the other car's paint, not a row of metallic
     // highlights. Rubbed-through steel and the chrome moulding are cooler.
     vec3 primer=vec3(.047,.043,.039)*(.63+.48*patch49);
     vec3 dry=mix(s.rgb,vec3(dot(s.rgb,vec3(.21,.72,.07))),.21)*(.32+.19*grit);
     vec3 bare=substrate49*(.31+.31*patch49);
     vec3 pigment=mix(mix(primer,dry,transfer),bare,deep);
     if(chrome)pigment=mix(vec3(.13,.135,.138),vec3(.37,.39,.41),deep);
     dye=mix(dye,pigment,scar);
     rough=mix(rough,chrome?.29+.24*patch49:mix(.79,.48,deep),scar);
     metalness49=mix(metalness49,chrome?.84:mix(.045,.72,deep),scar);
     loss.x=max(loss.x,scar);
     loss.y=max(loss.y,.0007*haze+.0019*scored);
     float residue=scar*(chrome?.32:.56+.19*shard);
     finish=mix(finish,vec4(pigment*.81,1.),residue);
     continue;
    }
    float a=(u-trail*.71)/l;
    float h=v+.023*u+.005*sin(11.*u+float(i))+.0015*sin(44.*u);
    h=mix(h+.041*sin(15.*u+float(i))+.16*u,h,s.a);
    float edge=1.-a*a-h*h/(b*b);
    vec2 grid=vec2(u,h);
    float chip=grain49(floor(grid*vec2(109.,208.)));
    float strip=grain49(floor(grid*vec2(4.,167.)));
    float gouge=grain49(floor(grid*vec2(12.,56.)));
    float score=edge*.48+.41*strip+.32*chip+.16*gouge;
    score*=1.-.24*(1.-s.a)*abs(sin(h*45.+a*4.));
    float scratch=1.-smoothstep(.002,.006+fwidth(h),abs(h-.018));
    float wear=max(smoothstep(.79,1.13,score),scratch*s.a*smoothstep(-.45,.54,edge)*(.26+.58*gouge));
    vec3 metal=substrate49*(.26+.74*chip);
    if(substrate49.r<.12)metal*=.69+.31*step(.5,fract((u+h)*313.));
    vec3 coat=dot(s.rgb,s.rgb)>.0001?mix(s.rgb,metal,.43):metal;
    vec3 pigment=mix(coat,metal,smoothstep(.96,1.32,score));
    finish=mix(finish,vec4(.008,.009,.012,1.),smoothstep(.66,.93,score)*min(.86,e*2.35));
    finish=mix(finish,vec4(pigment,1.),wear*min(.89,e*2.4));
   }
   return finish;
  }
 `
 const cracks=`
  float cracks49(vec2 p,float strength){
   float r=length(p);
   float angle=atan(p.y,p.x+.00001)*1.91;
   float ray=angle+.112*sin(81.*r+floor(angle))+.072*sin(178.*r);
   float star=abs(fract(ray+.5)-.5)*r;
   float ring=abs(fract(r*22.+.18*sin(5.*angle)+.078*sin(14.*angle))-.5)*.042;
   float edge=min(star,ring+.033*smoothstep(.054,.27,r));
   float w=max(.0014,fwidth(r)*.33);
   return (1.-smoothstep(.0005,w+.00065,edge))*(1.-smoothstep(.33,.86,r/max(.001,strength)));
  }
  vec3 window49(vec3 p,vec3 finish,float e,float at){
   if(e<.23)return finish;
   vec2 q=vec2(p.z-at,p.y-.918);
   float star=cracks49(q,e*.82);
   // Lose the centre of a struck side pane first. Keep irregular crumbs
   // along the seal, never an opaque overlay across the driver's sightline.
   float edge=.021*sin(152.*q.x)+.013*sin(181.*q.y+17.*q.x);
   if(e>.75&&length(q*vec2(.77,1.11))+edge<min(.39,(e-.75)*1.42))discard;
   return mix(finish,vec3(.63,.77,.84),.76*star);
  }
 `
 // The moving Priora pane has its own baked coordinate system and morph.
 // Apply fractures after the existing tint pass, without touching its action.
 function pane49(mesh,u){
  const orig=mesh.material,mat=mesh.material=orig.clone()
  const key=orig.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-pane49'
  mat.onBeforeCompile=function(s,r){
   orig.onBeforeCompile.call(this,s,r)
   Object.assign(s.uniforms,u)
   s.vertexShader=common+s.vertexShader.replace('#include <project_vertex>',`
    local49=vec3(position.y,position.z-.048,position.x);
    #include <project_vertex>`)
   s.fragmentShader=common+cracks+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(count49>0)outgoingLight=window49(local49,outgoingLight,windows49.x,windows49.z);
    #include <opaque_fragment>`)
  }
 }
 function finish(part,r,kind){
  const {rig,u}=r,orig=part.material,paint=orig===rig.paint
  const name=orig.name,trim=name.startsWith('R6 / ')
  const glass=kind==='glass'||/^(Carbon tint|Glass|Smoke)$/.test(name)
  const lens=kind==='lamp'||orig===rig.lamp||/^(Headlight|Taillight|Glass reflector|Tail lens|Outer lens|Garnet|Red glass|Signal foil|Prism|Optical polycarbonate|Reflector alloy|Amber|Light cavity)$/.test(name)
  const skin=paint||/^(Hand-lined flames|Obsidian|Polished chrome|Brushed)$/.test(name)
  const effect=trim?'trim':glass?'glass':lens?'lamp':skin?'paint':'base'
  let entries=r.materials.get(orig)
  if(!entries)r.materials.set(orig,entries=new Map())
  if(entries.has(effect)){part.material=entries.get(effect);return}
  const mat=paint||orig===rig.lamp?orig:orig.clone()
  part.material=mat;entries.set(effect,mat)
  const compile=orig.onBeforeCompile,key=orig.customProgramCacheKey()
  const lada=rig.index===3
  mat.customProgramCacheKey=()=>key+'-49-'+effect+(lada?'-r5':'')
  mat.onBeforeCompile=function(s,renderer){
   compile.call(this,s,renderer)
   Object.assign(s.uniforms,u)
   s.vertexShader=common+vertex+(lada?`
    vec3 shell49(vec3 v){return vec3(-v.z,v.y,v.x);}
    vec3 native49(vec3 v){return vec3(v.z,v.y,-v.x);}`:`
    vec3 shell49(vec3 v){return v;}
    vec3 native49(vec3 v){return v;}`)+'\n'+s.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    local49=shell49(position);
    vec3 pos49=local49,n49=shell49(objectNormal);
    if(count49>0&&part49<4.5){
     press49(pos49,n49);
     objectNormal=native49(normalize(n49));
    }
   `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(count49>0)transformed=native49(pos49);
   `)
   let fx=''
   if(skin){
    s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',`
     vec4 trace49=vec4(0.);
     vec2 loss49=vec2(0.);
     if(count49>0){
      trace49=scrape49(local49,diffuseColor.rgb,roughnessFactor,metalnessFactor,loss49);
      // A sub-millimetre ridge beside deeper cuts catches grazing light.
      vec3 dx49=-dFdx(vViewPosition),dy49=-dFdy(vViewPosition);
      vec3 a49=cross(dy49,normal),b49=cross(normal,dx49);
      float det49=dot(dx49,a49);
      vec3 grad49=a49*dFdx(loss49.y)+b49*dFdy(loss49.y);
      normal=normalize(normal+grad49*sign(det49)/max(.000001,abs(det49)));
     }
     #include <lights_physical_fragment>
     #ifdef USE_CLEARCOAT
      material.clearcoat*=1.-.94*loss49.x;
     #endif`)
    fx='outgoingLight=outgoingLight*(1.-trace49.a)+trace49.rgb;'
   }
   if(glass)fx=`
    if(abs(local49.x)>.59&&local49.y>.64&&local49.z>-.86&&local49.z<1.38){
     float e=local49.x<0.?windows49.x:windows49.y;
     float at=local49.x<0.?windows49.z:windows49.w;
     outgoingLight=window49(local49,outgoingLight,e,at);
    }else if(local49.z<-.22&&abs(local49.x)<.68&&cover49.z>.54){
     vec2 q=vec2(local49.x-cover49.w,local49.z+.87);
     float c=cracks49(q,(cover49.z-.54)*.98);
     outgoingLight=mix(outgoingLight,vec3(.56,.69,.8),c*.79);
    }`
   if(lens||trim)fx=`
    if(abs(local49.z)>1.65&&local49.y>.28&&abs(local49.x)>.24${trim?'&&treatment>=3.&&treatment<=7.':''}){
     int lamp49=(local49.z>0.?2:0)+(local49.x>0.?1:0);
     float strength=broken49[lamp49];
     if(strength>.16){
      vec2 q=vec2(abs(local49.x)-.62,local49.y-(local49.z>0.?.56:.51));
      float c=cracks49(q,strength*.46);
      outgoingLight*=.019+.981*lamps49[lamp49];
      outgoingLight+=vec3(.32,.43,.48)*c*min(1.,strength*1.8);
     }
    }`
   if(fx)s.fragmentShader=common+(skin?scratches:cracks)+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(count49>0){${fx}}
    #include <opaque_fragment>`)
  }
 }

 // One draw per exposed end. A folded crash beam, radiator fins, torn
 // mounting ears, bolts and a harness behind the detachable plastic.
 function reinforcement(shell,sign,level,index){
  const sports=sign<0&&lowNose(index),ev=index===4
  const pos=[],rgb=[]
  function part(geo,hex,x=0,y=0,z=0,a=0,b=0,c=0){
   const g=geo.index?geo.toNonIndexed():geo
   g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(a,b,c)))
   const col=new T.Color(hex),p=g.attributes.position
   for(let j=0;j<p.count;j++){
    const u=p.getX(j)+x,v=p.getY(j)+y,w=p.getZ(j)+z
    pos.push(sign*u,v,sign*w)
    const ao=sports?.65+.34*smooth(1.63,2.01,w):.35+.64*smooth(1.76,2.1,w)
    rgb.push(col.r*ao,col.g*ao,col.b*ao)
   }
  }
  const plate=(hex,w,h,d,...args)=>part(new T.BoxGeometry(w,h,d),hex,...args)
  const cord=(hex,r,...v)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(v.map(p=>new T.Vector3(...p))),level?16:7,r,level?6:4,false),hex)
  const dark=0x141820,black=0x080a0b,steel=0x8897a1,lip=0x586776
  // A contoured wheelhouse and stamped strap fill the space between
  // the arch and crash box. Batch the ribs and fasteners into the same
  // buffer as the crossmember, including on the cheaper car LOD.
  function liner(s){
   const x=ev?.737:.662,back=ev?1.718:1.682
   const end=ev?1.917:1.883
   const face=w=>x-(ev?.088:.121)*smooth(back+.078,end,w)
   const wall=[],segments=level?9:5
   function point(w,h,off){
    const lower=.033*smooth(.236,.114,h)
    return [s*(face(w)-lower+off),h,w+.047*smooth(.207,.114,h)]
   }
   const rows=[[.112,-.119],[.131,-.011],[.169,.002],[.324,0],[.347,-.015],[.392,-.023],[.402,-.096]]
   for(let j=1;j<=segments;j++){
    const a=back+(end-back)*(j-1)/segments,b=back+(end-back)*j/segments
    for(let i=1;i<rows.length;i++){
     const v=point(a,...rows[i-1]),w=point(b,...rows[i-1])
     const y=point(a,...rows[i]),z=point(b,...rows[i])
     wall.push(...v,...w,...y,...y,...w,...z)
    }
   }
   const skin=new T.BufferGeometry()
   skin.setAttribute('position',new T.Float32BufferAttribute(wall,3))
   part(skin,0x353c44)
   for(let i=0;i<(level?6:3);i++){
    const w=back+.013+i*(level?.032:.063)
    const y=.165+.075*(w-back),ribs=ev?.13:.31
    plate(i%2?0x515963:0x454c54,.013,.142,.014,s*face(w),y+.066,w,-.09,s*ribs,.04*s)
   }
   const z=back+.092
   plate(0x6a7278,.019,.037,.165,s*(face(z)+.004),.343,z,-.112,s*(ev?.27:.49))
   plate(0xb4b1a7,.014,.006,.16,s*(face(z)+.016),.363,z,-.112,s*(ev?.27:.49))
   for(const w of [z-.072,z+.066]){
    part(new T.CylinderGeometry(.019,.019,.013,10),0x21242a,s*(face(w)+.026),.342,w,0,0,Math.PI/2)
    part(new T.CylinderGeometry(.011,.011,.019,6),0xc0bcb2,s*(face(w)+.031),.342,w,0,0,Math.PI/2)
   }
   // Folded flange under the leading edge of the fender.
   for(let j=0;j<4;j++){
    const x0=ev?.697:.631,w0=ev?1.883:1.824
    const a=ev?.45:.64
    const u=s*(x0-j*.064),v=w0+j*.064*Math.tan(a)
    plate(0x69716e,.087,.033,.024,u,.365,v,0,s*a,.046*s)
    plate(0xb7b5a9,.086,.005,.028,u,.382,v,0,s*a,.046*s)
    part(new T.CylinderGeometry(.009,.009,.009,8),0x212628,u+s*.01,.365,v+.012,Math.PI/2,0,-s*a)
   }
   // The harness follows the return, with a loose loop under the clip.
   const cable=[[s*(x+.021),.356,back+.023],[s*(x+.031),.259,back+.062],
    [s*(face(z)+.034),.21,z],[s*(face(z+.089)+.024),.285,z+.075],[s*.54,.266,end-.02]]
   cord(0x151619,.012,...cable)
   if(level)cord(ev?0xa35027:0x743128,.004,...cable.map(([a,b,c])=>[a+s*.01,b+.008,c]))
   plate(0x968770,.019,.023,.032,s*(face(z)+.044),.21,z,.21,0,.24*s)
  }
  const depth=sign>0?1.942:sports?1.812:2.012
  plate(black,1.31,.328,.11,0,.24,depth-.134)
  plate(dark,.98,.253,.066,0,.25,depth-.049)
  const fins=level?18:8
  for(let i=0;i<fins;i++)plate(i%3?0x34404a:0x687179,.94,.005,.012,0,.14+i*.226/fins,depth-.01)
  for(const s of [-1,1]){
   plate(dark,.176,.32,.195,s*.626,.237,depth-.159,0,s*.46,.058*s)
   if(sports)liner(s)
   else plate(black,.11,.343,.285,s*.716,.233,1.814,0,s*.14)
   plate(lip,.047,.232,.021,s*.47,.226,depth)
   plate(0x394147,.12,.17,.168,s*.532,.228,depth-.071)
   plate(0x333f49,.15,.11,.03,s*.524,.227,depth+.062,0,0,s*.04)
   if(sports){
    // A channel section sits inside the duct. Do not pierce the skin
    // when the opposite fixing is still carrying the cover.
    const z=depth-.044
    plate(0x515c64,.14,.106,.017,s*.579,.253,z,0,.46*s,.095*s)
    for(const y of [.205,.297])
     plate(0x858d91,.155,.012,.044,s*.581,y,z+.016,0,.46*s,.09*s)
    for(const y of [.231,.273]){
     part(new T.CylinderGeometry(.017,.017,.007,10),0x111619,s*.585,y,z+.012,Math.PI/2,0,-.46*s)
     part(new T.CylinderGeometry(.009,.009,.012,6),0x9d9b93,s*.585,y,z+.018,Math.PI/2,0,-.46*s)
    }
   }else{
    plate(steel,.184,.078,.057,s*.664,.225,depth-.002,0,.69*s,.07*s)
    plate(lip,.043,.138,.049,s*.68,.274,depth-.021,0,.43*s,.24*s)
    plate(0x82929a,.053,.08,.019,s*.702,.358,depth-.032,0,.78*s,.49*s)
   }
   for(let k=0;k<2;k++){
    const x=s*(.492+k*.071)
    part(new T.CylinderGeometry(.013,.013,.024,6),0xc7c5b9,x,.221,depth+.084,Math.PI/2)
   }
   if(!sports)cord(black,.016,[s*.666,.319,depth-.051],[s*.616,.292,depth+.049],[s*.643,.142,depth+.044],[s*.47,.12,depth-.095])
  }
  for(const y of [.182,.248]){
   plate(steel,1.29,.018,.074,0,y,depth+.024)
   plate(0xa6a7a5,1.248,.007,.008,0,y+.008,depth+.061)
  }
  plate(lip,1.282,.061,.041,0,.216,depth+.028)
  for(let i=-5;i<=5;i++)plate(0x1d232a,.051,.022,.005,.088*i,.216,depth+.05)
  if(!sports){
   cord(0x392020,.007,[-.62,.36,depth-.036],[-.571,.25,depth+.074],[-.638,.092,depth+.079],[-.703,.126,depth+.046])
   plate(0xb16e38,.034,.022,.047,-.703,.126,depth+.046,.4,0,.28)
  }
  const railCount=pos.length/3
  // Torn mounting points stay on the deck. Hidden until the wing lets
  // go, so the optional kit never leaves studs on an unequipped car.
  if(sign>0&&(index===2||index===6)){
   const block=index===6,p=profiles[index]
   for(const s of [-1,1]){
    const x=(block?.79:.51)*.83/p[0]*s
    const y=(block?.646:.847)*.401/p[3]
    const z=(block?1.934:1.955)*2.12/p[2]
    if(block){
     plate(0x971d20,.137,.054,.31,x,y-.009,z)
     for(const w of [-.09,0,.09]){
      part(new T.CylinderGeometry(.036,.036,.044,12),0xf33124,x,y+.036,z+w)
      part(new T.CylinderGeometry(.021,.021,.005,12),0x78201b,x,y+.057,z+w)
     }
    }else{
     plate(0x212329,.112,.053,.175,x,y-.004,z)
     plate(0x626568,.044,.089,.057,x,y+.042,z-.013,-.27,0,s*.31)
     plate(0xb4b3ad,.043,.009,.056,x-s*.012,y+.084,z-.025,-.27,0,s*.31)
     for(const w of [-1,1])part(new T.CylinderGeometry(.014,.014,.024,6),0x989893,x,y+.031,z+w*.061)
    }
   }
  }
  const g=new T.BufferGeometry()
  g.userData.railCount=railCount
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.36,side:T.DoubleSide})
  streetLight?.finish(mat)
  const frame=mesh(shell,g,mat)
  frame.name='Crash bar '+sign
  frame.visible=false
  return frame
 }
 function mount(o,level){
  const rig=o.rig,{index,shell,wing}=rig
  const body=index===3?shell.getObjectByName('Shell'):null
  if(index===3&&!body)return
  let run=records(o)
  if(!run){run=create();runs.set(o,run)}
  const profile=profiles[index]
  const vec=()=>({value:new T.Vector4()})
  const matrix=()=>({value:new T.Matrix4()})
  const list=()=>({value:Array.from({length:14},()=>new T.Vector4())})
  const u={dents49:list(),surfaces49:list(),count49:{value:0},cover49:vec(),
   yield49:{value:0},front49:matrix(),rear49:matrix(),left49:matrix(),right49:matrix(),
   lamps49:vec(),broken49:vec(),windows49:vec(),shellShock49:vec(),
   substrate49:{value:new T.Color(profile[9])}}
  const r=rig.damage49={owner:o,rig,run,profile,edge:[new T.Vector3(),new T.Vector3()],u,level,
   repair:(...args)=>repair(r,...args),contact:(...args)=>contact(r,...args),
   playback:(...args)=>playback(r,...args),receive:(packet,live=false,points)=>receive(r,packet,live,points),
   reuse:()=>clearRun(o,true),unfit:()=>restPose(r),fit:()=>fit(r),get local(){return !!run.ledger.marks.length},
   strain:run.strain,loose:run.loose,light:[1,1,1,1],drag:[false,false],materials:new Map(),
   glows:[],caps:[],plates:[],mirrors:[false,false],feet:Array(4).fill(null)}
  shell.traverse(part=>{
   if(!part.isMesh)return
   if(part.isInstancedMesh){
    if(part.name==='Projector lenses'||part.name==='Lens bezels')
     r.caps.push([part,part.instanceMatrix.array.slice()])
    return
   }
   if(index===3&&part.name==='DriverWindow'){pane49(part,u);return}
   const m=part.material
   if(m.isMeshBasicMaterial){
    if(part.parent===shell&&m.map&&part.position.z< -1.65)
     r.glows.push([m,Number(part.position.x>0),m.opacity])
    else if(part===rig.plate||part.parent===shell&&part.position.z>2.24&&m.map){
     part.geometry=new T.PlaneGeometry(1,1,16,2)
     r.plates.push({part,base:part.position.clone(),bend:0})
    }
    return
   }
   const aero=part.parent===wing
   const skin=part.userData.skin49||part.parent===body||m===rig.paint||m.name.startsWith('R6 / ')&&!aero||
    ((index===4||index===5)&&(part.parent.name==='Body'&&m.name!=='Interior'||part.name==='Glass'||part.name==='Rear return'))
   if(!skin||!m.isMeshStandardMaterial)return
   part.geometry=split(part.geometry,index,profile,aero)
   const tags=part.geometry.attributes.part49.array
   if(tags.includes(3))r.mirrors[0]=true
   if(tags.includes(4))r.mirrors[1]=true
   // Find the actual lowest lip relative to each opposite mount.
   // The chrome and undertray of the Lowrider sit above the Priora's skirt.
   const pos=part.geometry.attributes.position
   for(let i=0;i<tags.length;i++){
    if(tags[i]!==1&&tags[i]!==2)continue
    const x=index===3?-pos.getZ(i):pos.getX(i)
    if(Math.abs(x)<.31)continue
    const k=2*(tags[i]-1)+Number(x>0),f=r.feet[k]
    const y=pos.getY(i),score=y/(profile[0]-.122+Math.abs(x))
    if(!f||score<f.score)r.feet[k]={x,y,z:index===3?pos.getX(i):pos.getZ(i),score}
   }
   finish(part,r,part.userData.skin49)
  })
  r.materials=null
  r.rails=[-1,1].map(side=>{
   const rail=reinforcement(shell,side,o===hero?level:0,index)
   rail.scale.set(profile[0]/.83,profile[3]/.401,profile[side<0?1:2]/2.12)
   return rail
  })
  if(o===hero){effects??=pool();crew??=pitCrew()}
  sync(r,run.state,1)
 }
 function fit(r){
  const {rig}=r
  r.base=rig.wing.position.clone()
  r.aero=rig.wing.visible
  for(const p of r.plates)p.base.copy(p.part.position)
  sync(r,r.run.state,1)
  if(!r.local)applyLamps(r)
 }
 function sync(r,zones,scale,marks=r.run.ledger.marks){
  const {u,profile:p}=r
  u.count49.value=marks.length
  for(const [i,m] of marks.entries()){
   const nose=m.k>=8
   const x=nose?m.x:Math.sign(m.x)*p[0],z=nose?(m.z>0?p[2]:-p[1]):m.z
   const intensity=typeof scale==='number'?scale:scale[m.k]
   u.dents49.value[i].set(m.touchX??x,m.y,m.touchZ??z,m.e*intensity*p[8])
   const c=new T.Color(m.paint)
   u.surfaces49.value[i].set(c.r,c.g,c.b,m.drag)
  }
  u.broken49.value.fromArray(zones.lens)
  u.windows49.value.set(zones.windows[0],zones.windows[1],...zones.windowAt)
  u.shellShock49.value.set(zones.roof,zones.sill[0],zones.sill[1],r.rig.index===3?1:0)
  u.cover49.value.set(0,Math.min(1,zones.trunk),zones.glass,zones.glassX)
  if(!marks.length){
   u.front49.value.identity();u.rear49.value.identity();u.yield49.value=0
   u.left49.value.identity();u.right49.value.identity()
   r.light.fill(1);u.lamps49.value.set(1,1,1,1)
   for(let i=0;i<2;i++){r.rails[i].visible=false;r.drag[i]=false}
  }
 }
 // A wing in flight can be metres away when a repair or respray calls
 // wear(). Start from the last installed kit, never from that free pose.
 function restPose(r){
  if(r.base){
   r.rig.wing.position.copy(r.base);r.rig.wing.rotation.set(0,0,0)
   r.rig.wing.visible=r.aero
   for(const p of r.plates){
    p.part.position.copy(p.base);p.part.rotation.set(0,0,0);p.part.visible=true
    bendPlate(p,0)
   }
  }
 }
 function restore(r){
  restPose(r)
  applyLamps(r)
 }
 // Record only free rigid parts, at most 96 poses each. A winning clip
 // retains its short path after a repair. Replay never advances physics,
 // creates particles, or plays a second impact while seeking backwards.
 const point49=new THREE.Vector3(),next49=new THREE.Vector3()
 const rotation49=new THREE.Quaternion(),turn49=new THREE.Quaternion(),unit49=new THREE.Vector3(1,1,1)
 const inverse49=new THREE.Matrix4()
 const track=()=>({poses:new Float32Array(96*8),count:0})
 function bodySpace(r,m){
  const shell=r.rig.shell
  shell.updateWorldMatrix(true,false)
  m.premultiply(inverse49.copy(shell.matrixWorld).invert())
 }
 function recordPart(r,path,m,release=false){
  const {count,poses}=path,k=count*8
  if(count<96&&(!count||release||clock-poses[k-8]>=.032)){
   poses[k]=clock
   point49.setFromMatrixPosition(m).toArray(poses,k+1)
   rotation49.setFromRotationMatrix(m).toArray(poses,k+4)
   path.count++
  }
  bodySpace(r,m)
 }
 function seekPart(r,path,m,t){
  if(!path?.count||t>path.poses[(path.count-1)*8]+.11){
   m.makeTranslation(0,-100,0)
   return false
  }
  const a=path.poses
  let k=(path.count-1)*8
  while(k>0&&a[k]>t)k-=8
  point49.fromArray(a,k+1);rotation49.fromArray(a,k+4)
  if(k+8<path.count*8){
   const mix=Math.max(0,Math.min(1,(t-a[k])/(a[k+8]-a[k])))
   point49.lerp(next49.fromArray(a,k+9),mix)
   rotation49.slerp(turn49.fromArray(a,k+12),mix)
  }
  m.compose(point49,rotation49,unit49)
  bodySpace(r,m)
  return true
 }
 // The last fastener is a point in the part's existing local frame.
 // Capture that pose BEFORE wear() refits the kit. No free flight on Low,
 // but the same short bend remains visible on the player's car.
 function joint(r,i,side){
  const block=r.rig.index===6,wing=i===2,end=i?1:-1
  const mount=new T.Vector3(),start=new T.Matrix4(),{rig}=r
  if(wing){
   start.compose(rig.wing.position,rig.wing.quaternion,unit49)
   mount.set(-side*(block?.79:.51),block?0:-.164,-.026)
  }else{
   start.copy(i?r.u.rear49.value:r.u.front49.value)
   mount.set(-side*(r.profile[0]-.132),r.profile[3]-.057,end*(r.profile[i+1]-.266))
  }
  return r.run.joints[i]={start,mount,side,block,at:clock,bend:r.u.yield49.value,
   duration:wing?(block?.164:.257):block?.103:i?.168:.119}
 }
 const shear49=new THREE.Matrix4(),hingeAngle49=new THREE.Euler()
 function strainPose(r,i,j,a,t){
  const {start,mount,side,block,at,duration}=j
  const f=Math.min(1,Math.max(0,(t-at)/duration))
  const flex=smooth(0,.4,f)
  // Two rows of rigid connectors release in turn. A continuous metal
  // bracket first bends under the load, then peels away from the boot.
  const peel=block?.36*smooth(0,.3,f)+.64*smooth(.56,1,f):smooth(.22,1,f)
  if(i===2){
   hingeAngle49.set(block?-.103*peel:.092*flex-.226*peel,
    -side*(block?.096*peel:.061*flex+.127*peel),
    side*(block?.217*peel:.327*peel-.043*flex),'YXZ')
  }else{
   hingeAngle49.set((i?1:-1)*.056*peel,-side*(i?1:-1)*(.034*flex+.103*peel),
    side*(.034*peel-.012*flex),'YXZ')
   if(!i)r.u.yield49.value=j.bend*(1-peel)
  }
  shear49.makeRotationFromEuler(hingeAngle49)
  point49.copy(mount).applyMatrix4(shear49).negate().add(mount)
  point49.y+=(i===2?.06:.02)*peel
  shear49.setPosition(point49)
  a.multiplyMatrices(start,shear49)
  return f<1
 }
 function giveWay(r,i,b,a,t){
  // Bake the *last moving* shell pose, including its pitch and roll.
  // The next sample advances from this exact centre and orientation.
  const held=strainPose(r,i,r.run.joints[i],a,t)
  const {shell}=r.rig
  shell.updateWorldMatrix(true,false)
  a.premultiply(shell.matrixWorld)
  if(!held){
   r.run.joints[i].released=t
   const wing=i===2,origin=wing?b.pos:b.p,v=wing?b.v:b.velocity
   origin.copy(b.center).applyMatrix4(a)
   b.rotation=new T.Quaternion().setFromRotationMatrix(a).normalize()
   v.z-=velocityOf(r.owner)*(wing?.83:i?.79:.92)
   v.applyQuaternion(r.owner.quaternion)
  }
  recordPart(r,b.track,a,!held)
 }
 function release(r,i,next){
  if(!r.level&&r.owner!==hero)return
  const sign=i?1:-1,side=Math.sign(next.side[i])||1
  joint(r,i,side)
  if(!r.level)return
  const heavy=r.rig.index===5
  const center=new T.Vector3(0,.217,sign*(r.profile[i+1]-.12))
  const velocity=new T.Vector3(side*(heavy?3.9:5.7),heavy?1.18:1.63,sign*2.3)
  r.loose[i]={center,p:new T.Vector3(),velocity,at:clock,age:0,turn:0,
   spin:-sign*side*(heavy?1.84:2.64),bounces:0,track:track()}
 }
 function velocityOf(o){
  if(o===hero)return speed
  if(o===red||o===gold){
   const i=Number(o===gold)
   return net?rivals[i]?.pose?.speed||0:drivers[i]?.velocity||0
  }
  return trafficSpeed(o.num)||0
 }

 function bumper(r,i,z,dt,t=clock,vCar=speed,missing=null,path=null,oldJoint=null){
  const a=i?r.u.rear49.value:r.u.front49.value
  const e=z.bumper[i]/r.profile[10],side=Math.sign(z.side[i])||1,sign=i?1:-1
  const wrap=i===0&&lowNose(r.rig.index)
  if(i===0)r.u.yield49.value=0
  a.identity();r.drag[i]=false
  const rail=r.rails[i]
  const torn=i&&r.aero&&z.trunk>=1.08
  rail.visible=e>.55||!!torn
  if(i)rail.geometry.setDrawRange(0,torn?Infinity:rail.geometry.userData.railCount)
  if(wrap){
   const open=missing??(e>=1.26||e>=.79&&r.strain[i]>=1)
   r.rails[i].scale.x=r.profile[0]/.83*(open?1:.927)
  }
  if(missing===null&&!r.healing&&e<.79){r.strain[i]=0;r.loose[i]=null}
  if(missing!==null?!missing:e<1.26&&(r.strain[i]<1||e<.79)){
   const loose=smooth(.49,.85,e)
   if(!loose)return
   const f=Math.min(1,Math.abs(vCar)/22)
   const swing=r.level?Math.sin(t*18.7)*.4+Math.sin(t*31.1)*.6:0
   const foot=r.feet[2*i+Number(side>0)]
   const fall=loose*((foot?.score??.04)+.009+.017*f*swing)
   if(wrap)r.u.yield49.value=side*loose
   a.makeRotationY(-side*sign*loose*(wrap?.064+.014*swing*f:.143+.033*swing*f))
   a.multiply(new T.Matrix4().makeRotationZ(-side*Math.min(.17,fall)))
   const q=new T.Vector3(-side*(r.profile[0]-.122),r.profile[3]-.067,sign*(r.profile[i+1]-.29))
   a.setPosition(q.clone().sub(q.clone().applyMatrix4(a)).add(new T.Vector3(0,-.002*loose,sign*(wrap?.023:.044)*loose)))
   if(!foot)return
   const shell=r.rig.shell
   shell.updateWorldMatrix(true,false)
   const edge=r.edge[i].set(foot.x,foot.y,foot.z).applyMatrix4(a).applyMatrix4(shell.matrixWorld)
   const delta=edge.y-hill(-edge.z)
   if(delta<0){
    a.elements[13]-=delta/Math.max(.5,shell.matrixWorld.elements[5])
    edge.y-=delta
   }
   r.drag[i]=delta<.004&&f>.17
   // Further friction on a single fixing eventually parts it, even
   // without a second strike. This never debits the race a second time.
   if(dt&&e>=.79&&r.drag[i]&&(r.owner===hero?!rules.servicing:!net)){
    r.strain[i]+=dt*(.104+.076*f)
    if(r.strain[i]>=1){
     release(r,i,z)
     remember(r)
     if(r.owner===hero){
      sound45?.damageCue?.('snap',side)
      react('Бампер потом заберём!','puzzled')
      last=clock
     }
    }
   }
   return
  }
  // Peers must agree on missing parts even on Low. Only the free flight
  // is omitted. Never resume an old flight after changing graphics.
  if(!r.level){
   const j=missing?oldJoint:r.run.joints[i]
   if(!j||!strainPose(r,i,j,a,t))a.makeTranslation(0,-100,0)
   return
  }
  const b=r.loose[i]
  if(missing){
   if(oldJoint&&t<(oldJoint.released??oldJoint.at+oldJoint.duration))strainPose(r,i,oldJoint,a,t)
   else seekPart(r,path,a,t)
   return
  }
  if(!b||b.age>2.65||clock-b.at>2.65){a.makeTranslation(0,-100,0);return}
  if(!b.rotation){giveWay(r,i,b,a,t);return}
  b.age+=dt
  const {p,velocity:v}=b
  v.y-=9.81*dt
  p.addScaledVector(v,dt);b.turn+=b.spin*dt
  const floor=hill(-p.z)+.193
  if(p.y<floor&&v.y<0){
   if(v.y<-.53){b.bounces++;if(r.owner===hero)bounceFX(p,v,i)}
   p.y=floor;v.y=v.y<-.46?-v.y*.44:0
   const drag=Math.exp(-dt*3.3)
   v.x*=drag;v.z*=drag;b.spin*=drag
  }
  a.makeRotationFromEuler(new T.Euler(.12*Math.sin(b.age*14)*Math.exp(-b.age*2),b.turn,0,'YXZ'))
  a.multiply(shear49.makeRotationFromQuaternion(b.rotation))
  a.setPosition(p)
  a.multiply(new T.Matrix4().makeTranslation(0,-.217,-sign*(r.profile[i+1]-.12)))
  recordPart(r,b.track,a)
 }
 // The two wrench bursts start at .34 and 1.18 seconds. Pull a cover
 // onto its mounts, straighten the adjacent panels in two passes and
 // reconnect each lamp. Only the race rules commit the repair at 2 s.
 function servicePose(){
  if(!rules.servicing||!damage||!ledger.marks.length)return null
  const share=serviceOffer(choice,damage,fuel).repair/damage
  const t=(clock-rules.pitJob.start)*2/pitSeconds
  const remaining=(a,b)=>1-share*smooth(a,b,t)
  const weights=Array(14)
  for(const m of ledger.marks){
   const start=m.k>=11?1.12:m.k>=8?.39:.67+.12*m.z
   const a=start+(m.x>0?.063:0)
   weights[m.k]=.61*remaining(a,a+.316)+.39*remaining(a+.344,a+.663)
  }
  const z=ledger.zones(weights),state=player.state
  for(let i=0;i<2;i++){
   const lift=i?remaining(1.13,1.58):remaining(.269,.739)
   z.bumper[i]=state.bumper[i]*lift
   z.side[i]=state.side[i]*lift
   const delay=i*.046
   z.lens[i]=state.lens[i]*remaining(.797+delay,1.117+delay)
   z.lens[i+2]=state.lens[i+2]*remaining(1.441+delay,1.776+delay)
  }
  z.hood=state.hood*remaining(.508,.935)
  z.glass=state.glass*remaining(.824,1.279)
  z.glassX=state.glassX
  z.trunk=state.trunk*remaining(1.276,1.723)
  return {z,weights}
 }
 // A separated wing or mirror follows one short ballistic path. The
 // deformed triangle groups are the car's own pieces, never extra copies.
 function breakFree(r,old,z){
  const {owner:o,profile:p,run}=r
  for(let i=0;i<3;i++){
   const wing=i===2
   if(wing?!r.aero:(!r.mirrors[i]||r.level<2))continue
   if(wing?z.trunk<1.08||old.trunk>=1.08:z.mirror[i]<.91||old.mirror[i]>=.91)continue
   const side=wing?Math.sign(z.side[1])||1:i?1:-1
   if(wing&&(r.level||o===hero))joint(r,2,side)
   if(!r.level)continue
   const pivot=wing?r.base.clone():new T.Vector3((p[5]+.093)*side,p[6]+.058,p[7])
   const pos=new T.Vector3(),v=new T.Vector3((wing?3.4:5.2)*side,wing?2.36:1.75,2.4)
   if(!wing){
    pos.copy(pivot).applyQuaternion(o.quaternion).add(o.position)
    v.z-=velocityOf(o)*.76;v.applyQuaternion(o.quaternion)
   }
   const center=wing&&r.rig.index===6?new T.Vector3(0,.303,.065):new T.Vector3()
   run.flying[i]={pos,v,pivot,center,turn:wing?0:o.rotation.y,spin:side*(wing?-4.1:9.1),
    at:clock,age:0,bounces:0,track:track()}
   if(o===hero)sound45?.damageCue?.('snap',side)
  }
 }
 function toss(r,i,a,dt,t,preview){
  const b=r.run.flying[i],wing=i===2
  if(preview)return seekPart(r,preview[i+2],a,t)
  if(!b||b.age>2.36||clock-b.at>2.36){a.makeTranslation(0,-100,0);return false}
  if(wing&&!b.rotation){giveWay(r,2,b,a,t);return true}
  const {pos,v,pivot}=b
  b.age+=dt;v.y-=9.81*dt;pos.addScaledVector(v,dt)
  const floor=hill(-pos.z)+(wing?(r.rig.index===6?.278:.14):.067)
  if(pos.y<floor&&v.y<0){
   if(v.y<-.65){
    b.bounces++
    if(r.owner===hero)bounceFX(pos,v,i)
   }
   pos.y=floor;v.y=v.y<-.43?-v.y*.39:0
   const drag=Math.exp(-dt*5.7)
   v.x*=drag;v.z*=drag;b.spin*=drag
  }
  b.turn+=b.spin*dt
  a.makeRotationFromEuler(new T.Euler(.39*Math.sin(11*b.age)*Math.exp(-b.age*2),b.turn,
   (wing?.36:1.96)*Math.sin(17*b.age)*Math.exp(-b.age*1.7),'YXZ'))
  if(wing)a.multiply(shear49.makeRotationFromQuaternion(b.rotation))
  a.setPosition(pos)
  const center=wing?b.center:pivot
  a.multiply(shear49.makeTranslation(-center.x,-center.y,-center.z))
  recordPart(r,b.track,a)
  return true
 }
 function bendPlate(plate,bend){
  if(plate.bend===bend)return
  plate.bend=bend
  const a=plate.part.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   const x=a.getX(i)*Math.sign(bend)
   a.setZ(i,Math.abs(bend)*(.031*Math.abs(x-.16)-.024*x+.014*x*a.getY(i)))
  }
  a.needsUpdate=true
 }
 function fittings(r,z,dt,t,v,preview=false,oldJoint=null){
  const {u,profile:p,rig:{wing}}=r
  for(let i=0;i<2;i++){
   const matrix=i?u.right49.value:u.left49.value,s=i?1:-1
   const e=z.mirror[i]
   matrix.identity()
   if(!e||!r.mirrors[i])continue
   if(e>=.91){
    if(r.level===2)toss(r,i,matrix,dt,t,preview)
    else matrix.makeTranslation(0,-100,0)
    continue
   }
   const f=smooth(.21,.88,e)
   const q=new T.Vector3(s*p[5],p[6],p[7])
   matrix.makeRotationFromEuler(new T.Euler(0,-s*1.34*f,-s*.28*f,'YXZ'))
   matrix.setPosition(q.clone().sub(q.applyMatrix4(matrix)))
  }
  const side=Math.sign(z.side[1])||1
  const rear=smooth(.18,.93,z.trunk+.113*z.bumper[1])
  if(r.base&&r.aero){
   if(z.trunk>=1.08){
    const m=r.wingPose??=new T.Matrix4()
    const j=preview?oldJoint:r.run.joints[2]
    if(j&&(!r.level||preview&&t<(j.released??j.at+j.duration)))wing.visible=strainPose(r,2,j,m,t)
    else wing.visible=r.level>0&&toss(r,2,m,dt,t,preview)
    if(wing.visible){wing.position.setFromMatrixPosition(m);wing.quaternion.setFromRotationMatrix(m)}
   }else{
    wing.visible=true;wing.position.copy(r.base)
    const vibration=r.level?.019*Math.sin(t*35)*Math.min(1,Math.abs(v)/29):0
    wing.rotation.set(-rear*.11,-side*.156*rear,-side*rear*(.09+vibration))
    wing.position.y-=rear*.091
   }
  }
  for(const plate of r.plates){
   const {part,base}=plate
   bendPlate(plate,rear*side)
   const onBumper=base.y<p[3]
   part.position.copy(base);part.rotation.set(.144*rear,side*rear*.221,-side*.083*rear)
   part.position.z-=rear*.046
   part.visible=true
   if(onBumper){
    const mat=r.u.rear49.value
    part.position.applyMatrix4(mat)
    part.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(mat))
   }
  }
 }
 function applyLamps(r){
  const {rig,light,owner:o}=r
  const brake=rig.shell.parent.userData.brakes
  if(brake){
   const on=rig.shell.userData.stop5?.value??rig.shell.userData.stop6?.value??(o===hero&&brakeLightsOn())
   for(let i=0;i<2;i++)brake[i].opacity=(on?1:.32)*light[i+2]
  }
  for(const [m,i,base] of r.glows)m.opacity=base*light[i]
  for(const [m,i,base] of o.userData.beams49||[])m.opacity=base*light[i]
  if(o.userData.lightPools)for(let i=0;i<2;i++)o.userData.lightPools[i].opacity=.8*light[i]
  // Cap and bezel instances are interleaved by side in projectorCaps.
  const bits=Number(light[0]<.16)+2*Number(light[1]<.16)
  if(bits!==r.hiddenCaps){
   for(const [cap,base] of r.caps){
    const attr=cap.instanceMatrix
    attr.array.set(base)
    for(let i=0;i<cap.count;i++)if(bits&(1<<(i%2)))attr.array[16*i+13]=-100
    attr.needsUpdate=true
   }
   r.hiddenCaps=bits
  }
 }
 function updateCar(r,dt){
  if(!r)return
  const {run,owner:o}=r
  if(r.preview){
   sync(r,run.state,1)
   if(!r.local)restore(r)
   r.preview=false
  }
  if(!r.local)return
  const service=o===hero&&servicePose(),z=service?service.z:run.state
  if(service||r.healing)sync(r,z,service?service.weights:1)
  r.healing=!!service
  const v=velocityOf(o)
  for(let i=0;i<2;i++)bumper(r,i,z,dt,clock,v)
  fittings(r,z,dt,clock,v)
  lights(r,z,clock,v,run.lamp)
  if(o===hero)updateFX(r,z,dt)
 }
 function update(){
  const r=id()
  if(mode==='play'&&speech&&!speech.sent&&clock>=speech.start){
   if(clock<speech.start+.21&&burstAge()>3.78&&!inFilm)sound45?.reply49?.(speech.call)
   speech.sent=true
  }
  if(mode!=='play'){
   if(effects)effects.root.visible=false
   if(crew)crew.root.visible=false
   return
  }
  if(r){
   if(!rules.servicing)crew.prepare()
   if(!ledger.marks.length&&effects.root.visible)effects.clear()
  }
  const dt=Math.max(0,Math.min(.1,clock-lastTick));lastTick=clock
  for(const car of fleet)updateCar(car.rig?.damage49,dt)
  for(const car of traffic)if(car.visible)updateCar(car.rig?.damage49,dt)
  if(r)crew.show(player.state)
 }

 function lights(r,z,t,velocity,lamps){
  const open=smooth(.28,1.1,z.hood)
  const wind=Math.min(1,Math.abs(velocity)/33)
  r.u.cover49.value.x=open*(.142+wind*(.021*Math.sin(t*42)+.011*Math.sin(t*29)))
  for(let i=0;i<4;i++){
   const e=z.lens[i],age=t-lamps[i]
   const flicker=i<2&&e>=.65&&age<.4&&age>=0&&Math.cos(age*53)>.22
   r.light[i]=flicker?.9:1-smooth(.39,.65,e)*(i<2?1:.91)
  }
  r.u.lamps49.value.fromArray(r.light)
  applyLamps(r)
 }
 // Two mechanics share one small suit atlas. All pieces use the same local
 // frame (-X forward, +Y up) and a common pose for each arm/leg joint.
 function requestTeam(){
  if(typeof serviceTeam495==='function'&&R.isWebGLRenderer){
   crew??=serviceTeam495(pitCrew)
   crew.load()
  }
 }
 function pitCrew(){
  const root=group(S)
  root.name='v49 · pit crew'
  const atlas=tex(1024,1024,g=>{
   const navy='#151c25',black='#070a0f',red='#da231f',signal='#ff3b32',white='#eaf3fa'
   const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
   const line=(c,y,w)=>rect(c,0,y,256,w)
   function type(t,x,y,size,c=white){
    g.fillStyle=c;g.font='italic 900 '+size+'px Arial';g.textAlign='center';g.fillText(t,x,y)
   }
   function logo(x,y,s){
    type('A',x,y,s);rect(white,x-s*.34,y+3,s*.65,s*.086)
   }
   for(let j=0;j<12;j++){
    g.save();g.translate(j%4*256,Math.floor(j/4)*256)
    rect(j<3||j===5?red:navy,0,0,256,256)
    if(j===0){
     // Overall with reinforced shoulder yoke, centre zip, side gussets,
     // belt buckle and the same marks on front, sleeves and back.
     line(black,0,34);line(white,36,3)
     for(const x of [64,192]){
      rect(navy,x-14,18,28,234);rect(white,x-14,39,2,172);rect(white,x+12,39,2,172)
      for(let k=0;k<8;k++)rect(black,x-11,62+k*14,22,4)
     }
     rect(black,0,0,2,230);rect('#9b100d',253,0,3,226)
     line(navy,194,62);line(black,198,21);line('#747b82',201,2)
     logo(128,96,60);type('ALFA DRIFT',128,130,15);type('PIT CREW',128,149,10)
     logo(31,92,25);type('RACING',226,83,10);type('TEAM',226,97,9)
     for(let k=0;k<7;k++)rect(white,96+k*10,163,6,2)
    }else if(j===1){
     line(navy,5,39);line(white,47,5)
     for(const x of [64,192]){logo(x,116,43);type('ALFA',x,143,12)}
     line(navy,191,65);line(white,194,3)
    }else if(j===2){
     line(black,0,58);line(navy,164,92);line(white,156,5)
     for(const x of [64,192]){
      rect(navy,x-9,24,18,175);rect(white,x-5,24,2,157)
      type('PIT',x+28,107,14)
     }
    }else if(j===3||j===4){
     for(const x of [64,192]){
      rect(red,x-16,0,32,256);rect(white,x-20,0,3,256)
      if(j===3)type('ALFA',x,113,12)
     }
     if(j===3){line(black,193,63);line('#3e4851',198,2)}
     else{line(black,0,58);line(black,196,60);line(red,187,6)}
    }else if(j===5){
     line(signal,0,64);line(white,51,8);line(navy,61,6)
     line(black,70,75);line(white,150,4);line(black,210,46)
     logo(128,114,42)
     for(const x of [64,192]){type('49',x,188,23);rect(black,x-19,194,38,4)}
    }else if(j===6){
     const f=g.createLinearGradient(0,0,0,256)
     ;['#070f18','#394250','#111821','#24323c','#0a0e12'].forEach((v,i)=>f.addColorStop(i*.25,v))
     rect(f,0,0,256,256);line('#7bafbf',58,3)
    }else if(j===7){
     line(black,158,98);line('#64696f',171,6)
     for(const x of [64,192])rect(red,x-42,137,84,7)
    }else{
     line(black,0,256);line(navy,100,98);line(red,53,19);line(white,50,2)
    }
    g.restore()
   }
  })
  atlas.anisotropy=4
  const cloth=new T.MeshStandardMaterial({map:atlas,roughness:.72,metalness:.035})
  const gloss=new T.MeshStandardMaterial({map:atlas,roughness:.18,metalness:.38})
  const rubber=new T.MeshStandardMaterial({roughness:.42,metalness:.25})
  for(const mat of [cloth,gloss,rubber])streetLight?.finish(mat)
  const batches=[]
  function batch(g,m,n){
   const b=new T.InstancedMesh(g,m,n)
   root.add(b);b.frustumCulled=false;b.count=0
   batches.push(b)
   return b
  }
  // Ring lofts retain tapered cuffs, knee pads and a fitted helmet.
  // Creases are built into the cloth, so they also catch the service lights.
  function loft(tile,profile,n,fold=0){
   const points=[],uv=[],indices=[],steps=tile===5?32:20
   for(let j=0;j<profile.length;j++){
    const [h,rx,rz=rx,off=0]=profile[j]
    for(let i=0;i<=steps;i++){
     const a=i/steps*Math.PI*2
     const wr=1+fold*(Math.sin(j*2.7+Math.sin(a*3)*1.8)+.4*Math.cos(7*a+j))
     const ahead=Math.max(0,Math.cos(a))
     const chin=tile===5?ahead**3*.049*(1-smooth(.22,.53,h)):0
     points.push(off-rx*Math.cos(a)*wr-chin,h,rz*Math.sin(a)*wr)
     uv.push((tile%4*256+3+250*i/steps)/1024,1-(Math.floor(tile/4)*256+4+248*(1-h))/1024)
     if(j&&i){
      const k=j*(steps+1)+i
      indices.push(k-steps-2,k,k-1,k-steps-2,k-steps-1,k)
     }
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(points,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(indices);g.computeVertexNormals()
   return batch(g,tile===5||tile===6?gloss:cloth,n)
  }
  const jacket=loft(0,[[0,.094,.12],[.045,.139,.174],[.125,.144,.171],[.2,.132,.167],[.23,.14,.17],[.31,.124,.161],[.37,.139,.176],[.43,.134,.178],[.52,.144,.185],[.63,.151,.199],[.74,.147,.206],[.819,.127,.208],[.885,.119,.172],[.91,.094,.114],[1,.09,.095]],2,.023)
  const sleeve=loft(1,[[0,.047],[.09,.075],[.18,.083],[.22,.078],[.3,.082],[.34,.075],[.48,.085],[.64,.084],[.75,.093],[.84,.086],[.92,.066],[1,0]],4,.045)
  const lower=loft(2,[[0,.048],[.19,.058],[.23,.062],[.31,.059],[.47,.078],[.56,.071],[.63,.078],[.69,.074],[.8,.081],[.89,.072],[1,.032]],4,.043)
  const thigh=loft(3,[[0,.041],[.064,.079],[.16,.093],[.22,.091],[.28,.096],[.42,.09],[.51,.103],[.72,.114],[.84,.123],[.94,.118],[1,.068]],4,.037)
  const shin=loft(4,[[0,.054],[.18,.062],[.23,.073],[.36,.071],[.58,.086],[.73,.089],[.8,.081],[.89,.088],[1,.06]],4,.034)
  const helmet=loft(5,[[0,.089,.108],[.058,.123,.134],[.139,.143,.143],[.28,.151,.149],[.46,.159,.149],[.61,.156,.148],[.73,.146,.139],[.838,.126,.118],[.915,.095,.089],[.969,.061,.057],[1,0]],2)
  const visor=loft(6,[[0,.103,.119],[.12,.139,.143],[.46,.152,.151],[.83,.148,.144],[1,.119,.133]],2)
  const shoe=loft(7,[[0,.129,.054,-.057],[.06,.159,.069,-.066],[.22,.164,.071,-.065],[.34,.155,.069,-.064],[.5,.117,.071,-.03],[.72,.078,.067],[1,.065,.063]],4)
  const glove=loft(8,[[0,.027,.039],[.16,.046,.054],[.42,.052,.061],[.67,.048,.057],[.73,.051,.056],[.86,.049,.05],[1,.053,.048]],4)
  const round=batch(new T.SphereGeometry(1,14,9),rubber,44),hard=batch(cube,rubber,52)
  const shade=[-1,1].map(()=>halo(root,0,0,.025,0,1.78,1.52,true))
  const contact=Array.from({length:4},()=>halo(root,0,0,.02,0,.74,.41,true))
  const red=0xdf1812,ink=0x141923,boot=0x0b0f13,steel=0x8996a1
  const pose=new T.Object3D(),color=new T.Color(),up=new T.Vector3(0,1,0)
  const dir=new T.Vector3(),workerFrame=new T.Matrix4(),matrix=new T.Matrix4()
  function instance(m,col){
   pose.updateMatrix()
   m.setMatrixAt(m.count,matrix.multiplyMatrices(workerFrame,pose.matrix))
   if(col!=null)m.setColorAt(m.count,color.setHex(col))
   m.count++
  }
  function part(m,x,y,z,h,tilt=0){
   pose.position.set(x,y,z);pose.rotation.set(0,0,tilt);pose.scale.set(1,h,1)
   instance(m)
  }
  function detail(col,x,y,z,w,h,b,tilt=0,m=round){
   pose.position.set(x,y,z);pose.rotation.set(0,0,tilt)
   const k=m===round?1:2
   pose.scale.set(w*k,h*k,b*k);instance(m,col)
  }
  function bone(m,a,b,extra=.03){
   dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
   const length=dir.length()
   dir.normalize()
   pose.position.set(...a).addScaledVector(dir,-extra)
   pose.quaternion.setFromUnitVectors(up,dir);pose.scale.set(1,length+extra*2,1)
   instance(m)
  }
  function worker(j,t,z,work){
   const end=j?1:-1
   const near=z.panel[j?3:0]+z.panel[j?2:1],far=z.panel[j?7:4]+z.panel[j?6:5]
   let side=z.bumper[j]>.2?Math.sign(z.side[j])||end:near>=far?-1:1
   if((x-12.4)*side>.85)side=-side
   const area=z.bumper[j]>.2?1.77:near+far>.1?1.09:.48
   const move=1-work,step=Math.sin(16*t+j)*move
   const offset=end*(area+move*.38)
   const centre=1.387+move*.76,hip=.498+move*.394
   const pitch=.09+.44*work+.028*work*Math.sin(t*9+j)
   const reach=.043*Math.sin(t*11+j)+.008*Math.sin(91*t)
   workerFrame.makeRotationY(side===1?0:Math.PI).setPosition(side*centre,0,offset)
   shade[j].position.set(side*centre,.025,offset);shade[j].material.opacity=.97
   for(const s of [-1,1]){
    const a=s*(.247*work+.143*step)
    const knee=[-(s<0?.394:.146)*work,.47-(s>0?.36:.037)*work,.148*s]
    const ankle=[a,.111+.079*Math.max(0,s*step)+.028*work,.115*s]
    bone(shin,ankle,knee);bone(thigh,knee,[0,hip,.089*s],.074)
    detail(boot,knee[0]-.038,knee[1]-.017,knee[2],.067,.103,.081,.7*work)
    const pivot=s>0?1.19*work:0
    const footX=a+.153*Math.sin(pivot),footY=.012+.215*Math.sin(pivot)+.079*Math.max(0,s*step)
    part(shoe,footX,footY,ankle[2],.174,pivot)
    const sole=contact[j*2+Number(s>0)]
    sole.position.set(side*(a-.047),.03,offset+side*ankle[2])
    sole.material.opacity=.84
   }
   detail(ink,0,hip,0,.131,.109,.167)
   part(jacket,.031,hip-.083,0,.586,pitch)
   const neck=.031-.493*Math.sin(pitch),top=hip-.08+.493*Math.cos(pitch)
   const tilt=.19+.36*work,head=neck-.023
   part(helmet,head,top,0,.329,tilt)
   part(visor,head-.138*Math.sin(tilt)-.025,top+.128*Math.cos(tilt)-.017,0,.104,tilt)
   for(const s of [-1,1]){
    detail(steel,head-.088,top+.114,s*.147,.019,.019,.006)
    const wrist=-.497*work-.19*move
    const y=.462+.049*s+reach*work+.41*move
    const grip=[wrist+.032,y,.11*s]
    const elbow=[neck-.042+.076*move,hip+.063+.03*s+reach*.41,.245*s]
    const arm=[neck+.049,top-.099,.181*s]
    bone(sleeve,elbow,arm,.079)
    bone(lower,grip,elbow,.046)
    bone(glove,[wrist-.046,y-.012,.096*s],[wrist+.063,y,.132*s],.017)
    if(s===1){
     detail(ink,wrist-.015,y-.026,.11,.027,.078,.03,-.21,hard)
     detail(red,wrist-.027,y+.051,.11,.093,.041,.046,0,hard)
     detail(ink,wrist+.065,y+.051,.11,.015,.04,.05,0,hard)
     detail(steel,wrist-.051,y+.051,.11,.008,.043,.048,0,hard)
     for(const edge of [-1,1])detail(ink,wrist+.006,y+.058,.11+.047*edge,.028,.009,.002,0,hard)
     detail(boot,wrist+.017,y-.089,.11,.061,.025,.046,0,hard)
     detail(steel,wrist-.169,y+.052,.11,.059,.022,.021,0,hard)
     detail(ink,wrist-.112,y+.05,.11,.035,.038,.038,0,hard)
    }
   }
  }
  let job=null,plan
  function show(z){
   const entry=rules.pitJob
   if(entry!==job){
    job=entry
    if(entry){plan=z;root.position.copy(hero.position);root.rotation.set(grade(d),-slope(d),0,'YXZ')}
   }
   const t=entry?clock-entry.start:9
   root.visible=!!(job&&t>=0&&t<2.31)
   if(!root.visible)return
   for(const m of batches)m.count=0
   for(let j=0;j<2;j++)worker(j,t,plan,smooth(-.04,.42,t-.038*j)*(1-smooth(1.67,2.24,t+.026*j)))
   for(const m of batches){
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
   }
  }
  // Initialise the two colour attributes before linking. Otherwise
  // the first tool and helmet detail would request a new material variant.
  round.setColorAt(0,color.setHex(ink));hard.setColorAt(0,color)
  // The countdown has two output paths. The reflection and HDR race use
  // linear colour. Low also needs a variant for the direct screen pass.
  let uploaded=false,linear=false,screen=false
  function prepare(){
   if(linear&&(screen||weather.hdr))return
   if(!R.isWebGLRenderer||!R.compile)return
   if(!uploaded){
    R.initTexture?.(atlas)
    uploaded=true
    return
   }
   const target=R.getRenderTarget()
   try{
    if(!linear){
     R.setRenderTarget(reflection)
     primeMaterials(root,mirror,S)
     linear=true
    }
    if(!weather.hdr&&!screen){
     R.setRenderTarget(null)
     primeMaterials(root,C,S)
     screen=true
    }
   }finally{R.setRenderTarget(target)}
  }
  root.visible=false
  return {root,show,prepare}
 }
 let crew=null,effects=null,seed=31415
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function pool(){
  const root=group(S)
  root.name='v49 · contact'
  root.visible=false
  const pose=new T.Object3D(),color=new T.Color(),up=new T.Vector3(0,1,0)
  function batch(geometry,material,n){
   const o=new T.InstancedMesh(geometry,material,n)
   root.add(o);o.frustumCulled=false;o.count=0;o.setColorAt(0,color)
   o.instanceMatrix.setUsage(T.DynamicDrawUsage)
   o.instanceColor.setUsage(T.DynamicDrawUsage)
   return o
  }
  // Wisps are alpha modulated by a smooth fractal density field.
  const cloud=tex(128,128,g=>{
   const field=new Float32Array(128*128)
   for(let size=4;size<=64;size*=2){
    const row=size+1,noise=Float32Array.from({length:row*row},rnd)
    for(let i=0;i<field.length;i++){
     const x=(i%128)*size/128,y=Math.floor(i/128)*size/128
     const j=Math.floor(x)+row*Math.floor(y)
     const u=smooth(0,1,x%1),v=smooth(0,1,y%1)
     field[i]+=((noise[j]*(1-u)+noise[j+1]*u)*(1-v)+(noise[j+row]*(1-u)+noise[j+row+1]*u)*v)/Math.sqrt(size)
    }
   }
   const pixels=g.createImageData(128,128)
   for(let i=0;i<field.length;i++){
    const r=Math.hypot(i%128-63.5,Math.floor(i/128)-63.5)/64
    pixels.data.set([255,255,255,Math.round(245*smooth(.16,.76,field[i])*(1-smooth(.05,.98,r)))],4*i)
   }
   g.putImageData(pixels,0,0)
  })
  const vapor=new T.MeshBasicMaterial({map:cloud,transparent:true,depthWrite:false})
  vapor.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    diffuseColor.a*=vColor.r;
    diffuseColor.rgb=mix(vec3(.045,.054,.072),vec3(.69,.77,.84),vColor.g);`)
  }
  const mist=batch(plane,vapor,38)
  const sparks=batch(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false}),112)
  const shards=batch(new T.TetrahedronGeometry(1),new T.MeshStandardMaterial({metalness:.27,roughness:.29}),56)
  const parts=Array.from({length:206},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}))
  let next=0,puff=0,grind=0
  function spawn(kind,p,v,t,r,shade){
   const a=parts[next++%parts.length]
   a.kind=kind;a.p.copy(p);a.v.copy(v);a.life=a.ttl=t;a.r=r;a.shade=shade;a.spin=rnd()*6.28
  }
  function scatter(p,n,side=0){
   const v=new T.Vector3()
   for(let j=0;j<n;j++){
    v.set(8*(rnd()-.5)+side*1.7,.45+3.6*rnd(),(rnd()-.45)*11-speed*.39).applyQuaternion(hero.quaternion)
    spawn(sparks,p,v,.16+.39*rnd(),.004+.008*rnd(),rnd())
   }
  }
  function chips(p,hit,side,isGlass,coating){
   const v=new T.Vector3()
   for(let j=0;j<hit*19;j++){
    v.set((2+rnd()*3)*side,.65+rnd()*3.65,7*(rnd()-.5)-speed*.66).applyQuaternion(hero.quaternion)
    const shade=isGlass&&j%3===0?0xb7e5ef:coating&&j%5===1?coating:j%4===0?0x818790:0x1b2029
    spawn(shards,p,v,1.52+.78*rnd(),.018+.056*rnd(),shade)
   }
  }
  function emit(r,z,dt){
   const service=rules.servicing?clock-rules.pitJob.start:-1
   const hot=smooth(.56,1.12,z.hood),critical=smooth(.73,.92,damage)*(service>=0?1-smooth(.1,1.19,service):1)
   const vent=smooth(.04,.31,service)*(1-smooth(.56,1.61,service))
   const wet=weather.u.rain.value
   const flow=Math.max(hot*(.55+.18*wet),critical,.48*vent)
   if(flow){
    puff+=dt*(r.level?21:8)*flow
    while(puff>=1){
     puff--
     const side=Math.sign(z.side[0])||-1
     const p=new T.Vector3(.37*side+.38*(rnd()-.5),.71+hot*.12,.2-r.profile[1]+rnd()*.23)
     p.applyQuaternion(hero.quaternion).add(hero.position)
     const v=new T.Vector3(side*.45+rnd()-.5,1.05+1.12*rnd(),.18-speed*.69).applyQuaternion(hero.quaternion)
     const steam=rnd()>critical*.86
     spawn(mist,p,v,steam?.81:1.41,.4+.4*rnd(),steam?.69+.28*wet:.05+rnd()*.21)
    }
   }
   grind+=dt
   if(grind>=(r.level?.028:.062)){
    grind=0
    for(let i=0;i<2;i++)if(r.drag[i]){
     const side=Math.sign(z.side[i])||1
     scatter(r.edge[i],r.level?4:2,side)
    }
   }
  }
  function step(r,z,dt){
   emit(r,z,dt)
   mist.count=sparks.count=shards.count=0
   for(const a of parts){
    if(a.life<=0)continue
    a.life-=dt
    const {p,v,kind,r:size,spin,shade}=a
    if(a.life<=0||kind.count===kind.instanceMatrix.count)continue
    const f=1-a.life/a.ttl
    if(kind===mist){
     v.x*=1-dt*.3;v.z*=1-dt*1.68
     p.addScaledVector(v,dt)
     const radius=size*(.35+2.34*f)
     pose.scale.set(radius,radius,1);pose.quaternion.copy(C.quaternion);pose.rotateZ(spin+f*1.42)
     const fade=smooth(0,.097,f)*(1-smooth(.19,1,f))
     color.setRGB(fade*(shade>.5?.34:.53)*(r.level?1:1.6),shade,0)
    }else{
     v.y-=dt*12.7;p.addScaledVector(v,dt)
     const floor=hill(-p.z)+.007
     if(p.y<floor&&v.y<0){
      p.y=floor;v.y=-v.y*.37;v.x*=.73;v.z*=.72
     }
     if(kind===sparks){
      const w=size*(1-f*f)
      pose.scale.set(w,Math.max(.018,Math.abs(speed+v.z)*.009)*(.53+shade),w)
      up.set(v.x,v.y,v.z+speed).normalize()
      pose.quaternion.setFromUnitVectors(axis49,up)
      color.setRGB(6*(1-f),(.52+shade*1.9)*(1-f)**2,.03+.36*shade*(1-f)**3)
     }else{
      const k=size*(1-smooth(.75,1,f))
      pose.scale.set(k*1.18,k*.61,k*.19)
      pose.rotation.set(spin+Math.min(1,f*2.7)*11,spin*4+f*3,spin)
      color.setHex(shade)
     }
    }
    pose.position.copy(p);pose.updateMatrix()
    kind.setMatrixAt(kind.count,pose.matrix);kind.setColorAt(kind.count++,color)
   }
   for(const o of [mist,sparks,shards]){
    o.visible=!!o.count
    if(o.visible)o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true
   }
   root.visible=!!(mist.count+sparks.count+shards.count)
  }
  const axis49=new T.Vector3(0,1,0)
  function clear(){
   for(const p of parts)p.life=0
   next=puff=grind=0;root.visible=false;seed=31415
  }
  return {root,scatter,chips,step,clear}
 }
 function updateFX(r,z,dt){effects.step(r,z,dt)}
 function impactFX(r,m,e,z,prev,point){
  const x=m.k<8?Math.sign(m.x)*r.profile[0]:m.x
  const p=point?.atX!==undefined?
   new T.Vector3(point.atX,hill(point.atD)+m.y,-point.atD):
   new T.Vector3(x,m.y,m.z).applyQuaternion(hero.quaternion).add(hero.position)
  const windows=r.rig.index!==5&&z.windows.some((v,i)=>v>.75&&prev.windows[i]<=.75)
  const side=Math.sign(m.x),glass=z.lens.some((v,i)=>v>=.65&&prev.lens[i]<.65)
  const torn=z.bumper.some((v,i)=>v>=1.26*r.profile[10]&&prev.bumper[i]<1.26*r.profile[10])
  if(glass||windows)sound45?.damageCue?.('glass',side,e)
  if(windows&&r.level){
   const pane=new T.Vector3(x,.961,z.windowAt[Number(x>0)]).applyQuaternion(hero.quaternion).add(hero.position)
   effects.chips(pane,r.level===2?1.13:.46,side,true)
  }
  if(torn)sound45?.damageCue?.('snap',side)
  if(torn)react('Бампер потом заберём!','puzzled')
  else if(glass&&m.z<0)react('Одной фары хватит!','wink')
  else if(damage>.61)react('Всё, теперь точно в сервис!','sigh')
  else if(m.drag)react('Да это полиролью уберётся!','trill')
  if(point?.axle===undefined&&(e>.21||m.drag)&&!flight)effects.scatter(p,Math.ceil((r.level?26:9)*e),side)
  if(r.level&&e>.38)effects.chips(p,e*(r.level===2?1:.53),side,glass,r.rig.paint.color.getHex())
 }
 function bounceFX(p,v,i){
  effects.scatter(p,7)
  sound45?.damageCue?.('bounce',Math.sign(p.x-hero.position.x),Math.min(1,Math.abs(v.y)*.45))
 }
 let speech=null,spoken=-100
 function react(text,call){
  if(clock-spoken<10||burstAge()<3.78||d>FINISH-190||inFilm)return
  speech={text,call,start:clock+.32,sent:false}
  spoken=clock
 }
 function windscreen(g,w,h,z){
  const f=smooth(.46,.93,z.glass)
  if(!f)return
  const side=z.glassX<0?-1:1,size=Math.min(w,h)
  // The left A-pillar cuts further into the frame in a wide viewport.
  // Keep the entire crack on the pane and leave the sightline clear.
  const dx=side<0?Math.max(.208*w,.5*w-.263*h):Math.min(.824*w,.5*w+.412*h)
  const dy=.478*h
  g.save();g.translate(dx,dy);g.scale(side<0?1:-1,1)
  g.beginPath();g.moveTo(-.26*size,-.31*size);g.lineTo(.11*size,-.31*size)
  g.lineTo(.11*size,.055*size);g.lineTo(-.022*size,.055*size);g.closePath();g.clip()
  const n=hero.rig.damage49.level?15:8
  g.beginPath()
  for(let i=0;i<n;i++){
   const a=6.28*i/n+.16*Math.sin(i*53)
   const length=(.34+.5*Math.sin(i*6.86)**2)*(.16+.27*f)*size
   let x=0,y=0
   g.moveTo(0,0)
   for(let j=1;j<=9;j++){
    const u=a+.24*Math.sin(i*7.7+j*11.4)+.18*Math.cos(j*16.5-i*.75)
    x+=Math.cos(u)*length/9;y+=Math.sin(u)*length/9
    g.lineTo(x,y)
    if((i+j)%4===0){
     g.lineTo(x+Math.cos(u+.54)*length*.16,y+Math.sin(u+.54)*length*.16);g.moveTo(x,y)
    }
   }
  }
  g.lineWidth=2;g.strokeStyle='rgba(6,23,38,'+(.34*f)+')';g.stroke()
  g.translate(.6,-.6);g.lineWidth=.82;g.strokeStyle='rgba(219,248,255,'+(.64*f)+')';g.stroke()
  g.restore()
 }
 function draw(g,w,h){
  if(!id()||paused||inFilm||d>FINISH-85)return
  const z=servicePose()?.z??player.state
  if(view===1)windscreen(g,w,h,z)
  const age=speech?clock-speech.start:-1
  if(age>=0&&age<2.26&&burstAge()>3.78){
   const f=Math.min(18,Math.max(12,w*.016))
   g.save()
   g.globalAlpha=smooth(0,.14,age)*(1-smooth(1.9,2.26,age))
   g.font='italic 800 '+f+'px Arial';g.textAlign='left'
   const span=g.measureText(speech.text).width+f*4.85
   g.translate((w-span)*.5,h*(w<h?.38:.338))
   g.fillStyle='#061320ee';g.fillRect(0,-f*1.22,span,2*f)
   g.fillStyle='#dcff32';g.fillText('ПУШ',.68*f,.12*f)
   g.fillStyle='white';g.fillText(speech.text,4.1*f,.12*f)
   g.restore()
  }
  if(!rules.servicing&&clock-last>3.1)return
  const bounds=$('health').getBoundingClientRect()
  const scale=Math.min(1.28,Math.max(.66,h/762),w/497)
  g.save()
  g.globalAlpha=rules.servicing?1:1-smooth(2.57,3.1,clock-last)
  g.translate(bounds.right+34*scale,bounds.top+16*scale)
  g.scale(scale,scale)
  function shape(path,color,stroke=false){
   const p=new Path2D(path)
   if(stroke){g.strokeStyle=color;g.lineWidth=1.2;g.stroke(p)}
   else{g.fillStyle=color;g.fill(p)}
  }
  const tone=e=>e>.69?'#ff3e30':e>.31?'#ff8931':e>.014?'#ffe75c':'#60828e'
  g.fillStyle='#071421e8';g.beginPath();g.roundRect(-26,-43,52,86,8);g.fill()
  const body='M-14 -30Q-13 -36 0 -36Q13 -36 14 -30L16 -16V26Q16 35 11 35H-11Q-16 35 -16 26V-16Z'
  shape(body,'#192e39');shape(body,'#d7e8ee',true)
  shape('M-10 -25H10L12 -14H-12Z',tone(z.hood))
  shape('M-12 -12L-9 -4H9L12 -12Z','#0a1a29')
  shape('M-8 -2H8V11H-8Z',z.roof?tone(z.roof):'#45606b')
  shape('M-10 20H10V26H-10Z',tone(z.trunk))
  for(let i=0;i<2;i++){
   g.save();if(i)g.scale(-1,1)
   for(let j=0;j<4;j++){
    g.fillStyle=tone(z.panel[4*i+j])
    g.fillRect(-14,[-23,-11,2,14][j],4,[10,11,10,12][j])
   }
   for(let j=0;j<2;j++){
    g.fillStyle=tone(z.panel[8+3*j+i*2]);g.fillRect(-12,j?28:-32,8,4)
    if(z.lens[i+j*2]>.5){
     g.fillStyle='#ff5945';g.fillRect(-14,j?24:-28,6,3)
    }
   }
   g.restore()
  }
  for(let i=0;i<2;i++){
   g.fillStyle=tone(Math.max(z.panel[9+3*i],z.bumper[i]*.78));g.fillRect(-3,i?28:-32,6,4)
  }
  g.restore()
 }

 return {mount,reset,update,draw,ledger,requestTeam,get debris(){return effects?.root},get crew(){return crew},packet:()=>panels49.encode(player),
  get points492(){return player.points492},get zones(){return player.state}}
})()
