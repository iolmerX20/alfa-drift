// Okutama is continuous in the race's metre coordinate, not in pool indices.
// Shared section samples are also consumed by scripts/bake-districts.py.
function okutamaEase(lo,hi,s){
 const v=Math.max(0,Math.min(1,(s-lo)/(hi-lo)))
 return v*v*(3-2*v)
}
function okutamaSection(a,s){
 const rise=okutamaEase(1256,1394,a)
 const apron=(s>0?pitOffset(a):0)+terrace(a,s)
 const run=Math.min(1,terrace(a,s)/13)
 const lip=(1-rise)*32+apron
 const h=-.04-(a<1376?13*((1376-a)/136)**2:0)
 const grade=hill(a),axis=X(a)
 // Short walls alternate sides with the line of sight. At each lookout
 // on the valley side, let a second ridge show through behind the cedars.
 const pulse=(at,r,fall)=>1-okutamaEase(r,r+fall,Math.abs(a-at))
 const wall=s<0?pulse(1450,29,18)+pulse(1684,54,24)+pulse(1994,65,21)+pulse(2223,13,16):
   pulse(1558,42,21)+pulse(1786,27,19)+pulse(2012,63,18)+pulse(2116,15,12)
 const face=wall*(2.15+.49*Math.sin(a*.059+s)+.38*Math.sin(a*.122))*(1-run)
 const hollow=s<0?pulse(1545,49,39)+pulse(1810,68,31)+pulse(2135,51,28):
   pulse(1431,24,44)+pulse(1658,37,44)+pulse(1904,43,32)
 const rim=rise*(1-.89*hollow)*(1-.47*run)
 const crest=3.4+rim*(15+6.8*Math.sin(.024*a+s*2)+4.8*Math.cos(.052*a-s)+3.6*Math.sin(.11*a+s*4)+1.2*Math.sin(.49*a+s))
 const base=11.94+lip+.46*Math.cos(a*.073+s)
 const row=[]
 const p=(x,y,k=0)=>row.push([axis+s*x,grade+h+y,-a,k])
 p(9.91+lip,-.26);p(10.49+lip,.164);p(base-.28,.21+.08*Math.sin(a*2.7))
 p(base,.08,1);p(base+.19,.18+face,1)
 p(base+.35,.2+face,1);p(base+.5,.12+face)
 const slope=.21+.13*Math.cos(a*.031+s)
 for(let j=0;j<=12;j++){
  const t=j/12,y=t*crest+face
  const joint=Math.sin(.34*a+.37*y+s)+.37*Math.cos(a*1.41-y*.24)+.23*Math.sin(a*2.4+y*4)
  const strata=Math.floor(y*.39+.29*Math.sin(a*.09+s))*.51
  const fold=(.76+rim)*joint+.84*Math.cos(a*.11+y*.63)
  p(base+3.46+fold*(.51+.49*t)+slope*y+strata+7*t**5,
    .22+y+.32*Math.sin(y*2.11+a*.33)+.14*Math.sin(a*1.43+j),2+t)
 }
 // Interrupted, overlapping silhouettes. Their heights and horizontal
 // distances vary independently of the foreground road cutting.
 p(42+lip,crest-5,3.2);p(66+lip,-15,3.52)
 for(let i=0;i<2;i++){
  const q=(s+3)*11+i*37
  const peak=rise*(24+i*24+11*Math.cos(.021*a+q)+7*Math.sin(.057*a+2*q)+
   3*Math.sin(.14*a+q)+1.32*Math.sin(.55*a+q)+.64*Math.cos(1.7*a))
  const far=76+lip+i*54+7*Math.sin(a*.046+q)
  p(far-8,.43*peak-6,3.84+i);p(far,peak,4+i);p(far+14,-19,4.35+i)
 }
 return row
}

// A continuous height function alone is insufficient on folded faces. The
// rendered strip is triangulated on a metre grid. Intersect its two actual
// triangles at this station and plant the trunk below the uppermost hit.
function okutamaSample(a,s,cache){
 const key=a*s
 let row=cache.get(key)
 if(!row){row=okutamaSection(a,s);cache.set(key,row)}
 return row
}
function okutamaRoot(a,s,x,y,cache){
 const k=Math.floor(a),v=a-k,u=1-v
 const A=okutamaSample(k,s,cache),B=okutamaSample(k+1,s,cache)
 let surface=-Infinity
 function hit(x1,y1,x2,y2){
  if(x1!==x2&&(x-x1)*(x-x2)<=0)surface=Math.max(surface,y1+(y2-y1)*(x-x1)/(x2-x1))
 }
 for(let j=0;j<20;j++){
  const p=A[j],q=A[j+1],r=B[j],t=B[j+1]
  const mx=u*q[0]+v*r[0],my=u*q[1]+v*r[1]
  hit(u*p[0]+v*r[0],u*p[1]+v*r[1],mx,my)
  hit(mx,my,u*q[0]+v*t[0],u*q[1]+v*t[1])
 }
 if(!Number.isFinite(surface))throw Error('Missing ground at '+a)
 return Math.min(y,surface-.31)
}

// Every draw uses one of these anchor sets on both laps. A tree keeps its
// lean, crown, ground contact and variant as it approaches the camera.
function okutamaTrees(start,s,visit,cache=new Map()){
 let state=721361+start*731+s*163
 function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 for(let i=0;i<64;i++){
  const a=start+i+rand()
  if(a<1350||a>2243||terrace(a,s)>.2)continue
  const density=.47+.24*Math.cos(a*.062+s*2)+.18*Math.sin(a*.148+s)+.094*Math.cos(a*.33-3*s)
  const row=okutamaSection(a,s)
  for(let layer=0;layer<3;layer++){
   if(rand()>(.23+.82*density)*[.34,.66,.85][layer])continue
   const j=layer===0?6:layer===1?10+Math.floor(rand()*7):18
   const [x,y,z]=row[j]
   const height=(.65+rand()*.63)*[7.7,9.3,12.1][layer]+density*2.31
   const radius=height*(.131+.096*rand()),turn=.16+rand()*1.27
   const lean=height*(rand()-.5)*.212,variant=Math.floor(rand()*4)
   // Near roots sit on the berm immediately behind the retaining edge.
   // Push branches towards the hillside on the inside of a bend.
   const ax=X(a),pit=s>0?pitOffset(a):0
   const lateral=Math.max(10.57+pit+radius*1.35+Math.abs(lean),Math.abs(x-ax)+rand()*.65)
   const root=ax+s*lateral
   visit({a,x:root,y:okutamaRoot(a,s,root,y-(layer?.91:.22),cache),
    z,height,radius,turn,lean,variant,layer,tone:rand()})
  }
 }
}

// Scattered broadleaf clumps at the toe of the cutting. Their furthest
// branches stay behind the signs. The seed belongs to this 64 m strip,
// independent of traffic, camera, lap count and the order of asset loads.
function okutamaThickets(start,s,visit,cache=new Map()){
 let state=1449701+start*777+s*231
 const r=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 for(let i=0;i<64;i+=4){
  const a=start+i+4*r()
  if(a<1373||a>2232||terrace(a,s)>.1||s>0&&pitAt(a)!==undefined)continue
  const spread=.58*Math.sin(a*.078-2*s)+.39*Math.cos(a*.213+s)
  if(spread<-.14||r()>.32+.62*spread)continue
  const [x,y,z]=okutamaSection(a,s)[6]
  const height=2.18+3.68*r(),radius=height*(.278+.18*r())
  const lean=height*(r()-.5)*.177
  const dx=Math.max(11.57+radius*1.54+Math.abs(lean),Math.abs(x-X(a))+1.68)
  const russet=Math.sin(a*.039+2*s)>.56||Math.abs(a-1550)<27
  const root=X(a)+s*dx
  visit({a,x:root,y:okutamaRoot(a,s,root,y-.26,cache),z,height,radius,lean,layer:-1,broad:true,
   turn:r()*Math.PI,variant:Math.floor(4*r()),tone:(russet?.68:0)+r()*.32})
 }
}

// The continuous strip includes the retaining face, fractured stone, soil
// and two much more distant ridges. Each 64 m chunk owns both shoulders.
// Two guard rows give adjacent chunks identical boundary normals.
function okutamaTerrain(start,cache){
 const v=[],meta=[],ix=[]
 for(const s of [-1,1]){
  const grid=[]
  for(let i=-1;i<=65;i++){
   const a=start+i,row=okutamaSample(a,s,cache)
   grid.push(row)
   for(let j=0;j<row.length;j++){
    const [x,y,z,k]=row[j]
    v.push(x,y,z);meta.push(k,y-hill(a),s)
   }
  }
  const stride=grid[0].length,base=v.length/3-grid.length*stride
  for(let i=1;i<=64;i++)for(let j=0;j<stride-1;j++){
   const k=base+i*stride+j
   ix.push(k,k+1,k+stride,k+1,k+stride+1,k+stride)
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(ix)
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('strata',new T.Float32BufferAttribute(meta,3))
 const n=new Float32Array(v.length),width=v.length/(3*2*67)
 const along=new T.Vector3(),across=new T.Vector3(),vertices=g.attributes.position
 const direction=(out,i,j)=>out.set(vertices.getX(j)-vertices.getX(i),vertices.getY(j)-vertices.getY(i),vertices.getZ(j)-vertices.getZ(i))
 for(let i=0;i<vertices.count;i++){
  const j=i%width
  if(i<width||i>=vertices.count-width)continue
  direction(along,i-width,i+width)
  direction(across,i-(j===0||j===3||j===5?0:1),i+(j===width-1||j===4?0:1))
  along.cross(across).normalize().toArray(n,i*3)
 }
 g.setAttribute('normal',new T.BufferAttribute(n,3))
 g.computeBoundingSphere()
 return g
}

// The three cameras have different clip distances. Fold the last part of
// the skyline below the road, still in the haze, before releasing a chunk.
// Use the same absolute Z for roots and rock, including the second lap.
const okutamaHorizon=`
 float span=abs(cameraPosition.z-p.z);
 p.y=mix(p.y,min(-25.,p.y),smoothstep(222.,319.,span));
`

// A shallow bank in the trees, above the retaining wall. Evaluate it in
// station coordinates so its motion is independent of the camera or lap.
const okutamaMist=`
 uniform float summit10,t10;
 varying float mist10;
 void bank10(vec3 pt,float dist){
  mist10=0.;
  float q=-pt.z-2000.;
  if(summit10>0.&&abs(q)<126.){
   float wind=sin(q*.152+pt.x*.17+t10*.249)+.48*cos(pt.x*.33-q*.31+t10*.195);
   float trail=abs(pt.y-39.2-1.6*wind+q*.015);
   mist10=(1.-smoothstep(41.,126.,abs(q)))*(1.-smoothstep(.85,7.36,trail));
   mist10*=smoothstep(6.,46.,dist)*(1.-smoothstep(102.,204.,dist));
  }
 }`

function okutamaStone(uniforms){
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`
   attribute vec3 strata;
   ${okutamaMist}
   varying vec3 rockPos,rockNormal,bed;
   void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    rockPos=vec3(position.xy,position.z);
    bed=strata;rockNormal=normal;
    bank10(position,distance(cameraPosition,p.xyz));
    ${okutamaHorizon}
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 rockPos,rockNormal,bed;
   uniform sampler2D basalt,grain;
   uniform vec3 haze;
   uniform float wet,density,origin;
   varying float mist10;
   void main(){
    vec3 p=rockPos;
    vec3 view=cameraPosition+vec3(0.,0.,origin)-p;
    float dist=length(view);
    vec3 V=view/max(.01,dist);
    vec3 n=normalize(rockNormal);
    if(dot(n,V)<0.)n=-n;
    float along=-p.z,alt=bed.y;
    float pool=.5+.5*cos((along-6.7)*.39269908);
    pool*=pool;pool*=pool;
    float light=(.42+.58*pool)*(.48+.52*clamp(1.-abs(alt-4.)*.093,0.,1.));
    vec3 moon=normalize(vec3(.41,.84,.35));
    vec3 col;
    float fog=density*dist;
    if(bed.x>=3.2){
     // A continuous haze gradient from the valley floor to each crest.
     float high=smoothstep(3.6,5.,bed.x);
     float slope=.57+.28*max(0.,dot(n,moon))+.1*sin(p.z*.17+p.y*.041);
     float veil=smoothstep(-8.,36.,alt);
     float grainy=texture2D(basalt,vec2(p.z*.039,p.y*.052+p.z*.016)).g;
     vec3 stone=vec3(.036,.086,.128)*(.69+grainy)*slope;
     col=mix(haze,stone,veil*.84)+vec3(.027,.036,.043)*high;
     fog=.26+.26*high+max(0.,dist-146.)*.013;
    }else{
     vec3 axis=pow(abs(n),vec3(4.));
     axis/=max(.01,dot(axis,vec3(1.)));
     vec3 q=p*.16;
     vec3 stone=texture2D(basalt,q.zy).rgb*axis.x+texture2D(basalt,q.xz).rgb*axis.y+texture2D(basalt,q.xy).rgb*axis.z;
     float fracture=texture2D(basalt,vec2(p.z*.037,p.y*.064+p.z*.016)).g;
     vec2 st=vec2(p.z,alt);
     float grime=texture2D(grain,vec2(.504)+.492*fract(st*vec2(.205,.063))).r;
     float rib=sin(alt*2.7+.17*p.z+fracture*9.1);
     float moss=smoothstep(.19,.62,n.y*.48+fracture+.28*grime);
     vec3 base=stone*mix(vec3(.51,.68,.85),vec3(.34,.54,.39),moss*.87);
     float sun=.17+.66*max(0.,dot(n,moon));
     col=base*(.79+.24*rib+.52*fracture)*(sun+.61*light);
     col+=vec3(.006,.013,.022);
     if(bed.x<1.935){
      vec2 uv=st/vec2(2.94,1.08);
      uv.x+=.5*mod(floor(uv.y),2.);
      vec2 f=abs(fract(uv)-.5);
      float joint=1.-smoothstep(.47,.5,max(f.x,f.y));
      float hole=smoothstep(.036,.054,length((f-vec2(.31,.18))*vec2(2.94,1.08)));
      float run=texture2D(grain,vec2(.504)+.492*fract(st*vec2(.227,.044))).g;
      vec3 wall=vec3(.118,.152,.162)*(.16+.96*grime)*(.23+.94*run)*(.31+.69*joint)*(.12+.88*hole);
      float streak=texture2D(grain,vec2(.504)+.492*fract(st*vec2(.94,.073))).r;
      wall*=(.34+1.01*light)*(.47+1.13*streak);
      wall+=vec3(.03,.033,.026)*smoothstep(.42,.49,f.y)*joint;
      wall*=mix(vec3(.64,.77,.48),vec3(1.),smoothstep(.3,1.43,alt+.27*streak));
      vec3 soil=stone*vec3(.43,.354,.24)*(.28+.62*light);
      col=mix(soil,wall,smoothstep(.87,.99,bed.x)*(1.-smoothstep(1.01,1.22,bed.x)));
      col=mix(col,base,smoothstep(1.25,1.94,bed.x));
     }
     float slick=pow(max(0.,dot(n,normalize(V+moon))),13.)*wet;
     col=col*(1.-.24*wet)+vec3(.054,.095,.15)*slick*(.58+grime);
     col*=.55+.45*smoothstep(-.2,.89,alt);
     fog*=.81;
    }
    col=mix(col,vec3(.113,.225,.264),mist10*(.048+.34*wet));
    col=mix(col,haze,1.-exp(-fog*fog));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}

// Low planting on the stone aprons at both mountain branches. The central
// 32 m remain clear for the steps, the two glass fronts and the sight line.
// Append to the scree geometry so both laps share the same draw and fade.
function okutamaGardens(start,put,ix){
 for(const [branch,s] of mountainBanks)for(const wing of [-1,1]){
  const lo=branch+(wing>0?16:-27)
  if(lo<start||lo>=start+64)continue
  let seed=branch*47+wing*71
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const v=(t,r,z,c)=>put(branch+wing*t,s*r,z,c)
  // Two offset planted beds, the outer one in the lee of the bank wall.
  for(const [t0,t1,r0,r1,h] of [[16.9,25.9,12.76,15.59,.48],[16.4,22.94,18.83,23.36,.62]]){
   const outline=(k,y,c)=>{
    const a=t0+k,b=t1-k,l=r0+k,r=r1-k
    return [[a,l+.45],[a+.45,l],[(a+b)/2,l],[b-1.6,l],[b,l+1.6],[b,r-.59],
     [b-.59,r],[(a+b)/2,r],[a+.56,r],[a,r-.56]].map(([t,w])=>v(t,w,y,c))
   }
   const edge=[.15,.167,.187],slate=[.025,.032,.047],soil=[.044,.033,.015]
   let last=outline(.08,-.13,slate)
   for(const [k,y,c] of [[.08,.12,slate],[0,.14,edge],[0,h-.14,edge],
    [0,h-.13,[4.7,2.1,.58]],[0,h-.086,[4.7,2.1,.58]],[0,h-.08,slate],
    [-.04,h-.065,edge],[-.04,h,edge],[.18,h,edge],[.18,h-.11,soil]]){
    const row=outline(k,y,c)
    for(let i=0;i<row.length;i++){
     const j=(i+1)%row.length
     ix.push(last[i],last[j],row[i],row[i],last[j],row[j])
    }
    last=row
   }
   for(let i=2;i<last.length;i++)ix.push(last[0],last[i-1],last[i])
   // Bent tufts of sasa and copper sedge in mixed heights.
   const amber=.19+.33*rand()
   for(let i=0;i<54;i++){
    const t=t0+.58+(t1-t0-1.16)*((i%9+.19+.62*rand())/9)
    const r=r0+.49+(r1-r0-.98)*((Math.floor(i/9)+.84*rand())/6)
    if(t1-t+r-r0<2.1)continue
    const rust=(t-t0)/(t1-t0)+.213*cos(1.7*r+.6*t)<amber
    const color=rust?[.39,.185,.054]:[.089,.187,.055]
    const height=.18+rand()**1.5*(h>.5?1.12:.66)
    const core=v(t,r,h-.13,[.016,.031,.011])
    for(let j=0;j<9;j++){
     const phase=j*2.39996+rand(),size=.23+rand()*.41,lift=height*(.45+.73*rand())
     const dx=cos(phase),dz=sin(phase),w=.043+rand()*.076
     const blade=f=>[color[0]*f,color[1]*f,color[2]*f]
     const mid=(q,f)=>v(t+.5*size*dx+q*w*dz,r+.5*size*dz-q*w*dx,h+lift*.71,blade(f))
     const left=mid(-1,.58),right=mid(1,.87)
     const tip=v(t+size*dx,r+size*dz,h+lift*(.48+.65*rand()),blade(1.34+.44*rand()))
     ix.push(core,left,right,left,tip,right)
    }
   }
  }
 }
}

// Broken blocks on the talus, clumps of sasa grass and curled fern fronds.
// The first two metres behind the outside rail remain free of overhangs.
function okutamaShoulder(start){
 const v=[],colors=[],sinks=[],ix=[]
 let sink
 let state=start*1243+7839
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 function add(x,y,z,c){v.push(x,y,z);colors.push(...c);sinks.push(y-sink);return v.length/3-1}
 for(const s of [-1,1])for(let i=0;i<64;i++){
  const a=start+i+rand()
  if(a<1355||a>2245||terrace(a,s)>.1)continue
  const row=okutamaSection(a,s)
  const [x,y,z]=row[6],edge=X(a)+s*(10.65+(s>0?pitOffset(a):0))
  sink=hill(a)-1.4
  const mass=.5+.24*Math.cos(a*.34+s)+.26*Math.sin(.133*a+s)
  for(let j=0;j<2+mass*2;j++){
   const h=(.34+.87*rand())*(.53+1.31*mass),w=.33+.52*h,d=w*(.73+.82*rand())
   const cx=x+s*(1.11+w+rand()*1.97),cy=y-.18,cz=z+rand()-.5
   const skew=rand()-.5,gray=.042+.085*rand()
   const color=t=>[gray*.73*t,gray*.9*t,gray*1.03*t]
   const top=add(cx+w*skew,cy+h,cz-d*.15,color(1.54))
   let prev
   for(let k=0;k<=5;k++){
    const t=k*1.25663706+skew
    const px=cx+w*cos(t),pz=cz+d*sin(t),lift=.48+.27*cos(3*t+a)
    const b=add(px,cy-h*.39,pz,color(.27))
    const e=add(px+skew*.17,cy+lift*h,pz-.15,color(.7+.4*cos(t)))
    if(k)ix.push(prev,b,e,prev,e,prev+1,prev+1,e,top)
    prev=b
   }
  }
  if(mass>.83)continue
  for(let j=0;j<2;j++){
   const cx=j?edge+s*(.54+rand()*.46):x+.23*s,cy=j?hill(a)+.11:y-.066
   const cz=z+rand()-.5
   const m=(.76+.57*rand())*(1.-mass*.63)
   for(let k=0;k<8;k++){
    const t=2.39996323*k+rand(),w=.053+.119*rand(),r=(.21+rand()*.58)*m
    const h=(.39+rand()*.72)*m,dx=cos(t),dz=sin(t),green=rand()
    const o=add(cx,cy,cz,[.007,.019,.016])
    add(cx+.47*r*dx-w*dz,cy+h*.75,cz+.47*r*dz+w*dx,[.018,.06+.05*green,.039])
    add(cx+.47*r*dx+w*dz,cy+h*.75,cz+.47*r*dz-w*dx,[.022,.083+.07*green,.053])
    add(cx+r*dx,cy+h*(.38+.69*rand()),cz+r*dz,[.066,.13+.07*green,.063])
    ix.push(o,o+1,o+2,o+1,o+3,o+2)
   }
  }
 }
 okutamaGardens(start,(a,x,y,c)=>{
  sink=hill(a)-1.4
  return add(X(a)+x,hill(a)+y,-a,c)
 },ix)
 const g=new T.BufferGeometry()
 g.setIndex(ix)
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('depth8',new T.Float32BufferAttribute(sinks,1))
 g.computeVertexNormals()
 return g
}

// Give the broken rock the same wet mineral finish as the cutting. The
// lower edge of each clump is below the local soil, so a progressive height
// fade can remove the small details without a line across the shoulder.
function okutamaDebris(uniforms){
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`
   attribute vec3 color;
   attribute float depth8;
   varying vec3 tint,local,side;
   varying float separation;
   uniform float quality;
   void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    separation=distance(cameraPosition,p.xyz);
    float fade=smoothstep(39.+quality*11.,66.+quality*18.,separation);
    p.y-=depth8*fade;
    local=position;side=normal;
    tint=color*(.47+.64*pow(.5+.5*cos((position.z+6.7)*.392699),3.));
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 tint,local,side;
   varying float separation;
   uniform sampler2D basalt;
   uniform float density,wet;
   uniform vec3 haze;
   void main(){
    vec3 n=normalize(side);
    float lobe=abs(dot(n,normalize(vec3(.41,.84,.35))));
    vec3 albedo=texture2D(basalt,.28*vec2(local.z+.58*local.x,local.y+.712*local.x)).rgb;
    float moss=smoothstep(1.33,2.1,tint.g/max(.0001,tint.r));
    vec3 grain=mix(.41+3.26*albedo,vec3(.67,.92,.72),moss);
    vec3 col=vec3(.007,.013,.017)+tint*grain*(.41+.97*lobe)*(1.-wet*.27);
    col+=.062*wet*pow(lobe,19.)*vec3(.53,.87,1.);
    float d=density*separation*.81;
    gl_FragColor=vec4(mix(col,haze,1.-exp(-d*d)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}

// The atlas silhouette remains in place. Approach adds radial fans of
// alpha-tested boughs and a tapered trunk, never an entire replacement tree.
function okutamaForest(start,cache){
 const crowns={v:[],uv:[],data:[],ix:[],spread:[],height:[]},fans={v:[],uv:[],data:[],ix:[],spread:[],height:[]}
 const trees=[]
 function leaf(g,t,u,v,rise,angle,lateral,kind,shade,depth=0){
  const shift=t.radius*lateral,co=cos(angle),si=sin(angle)
  g.v.push(t.x+t.lean*rise+shift*co-depth*si,t.y+t.height*rise,t.z+shift*si+depth*co)
  const extra=kind===1||kind===2
  g.spread.push(extra?shift*co-depth*si:0,extra?shift*si+depth*co:0)
  g.uv.push(t.variant*.25+.003+.244*u,.002+.996*v)
  g.data.push(shade,kind,t.tone);g.height.push(Math.max(0,rise))
 }
 for(const s of [-1,1])okutamaTrees(start,s,t=>{
  trees.push(t)
  for(const a of [t.turn,t.turn+pi/2]){
   const g=crowns,o=g.v.length/3
   for(const u of [0,.5,1]){
    const f=u*2-1
    for(const v of [0,1])leaf(g,t,u,v,v,a,f,0,.68+.31*v+.14*f,u===.5?.22*v:0)
   }
   for(const i of [o,o+2])g.ix.push(i,i+2,i+1,i+1,i+2,i+3)
  }
  if(t.layer>0)return
  const g=fans
  for(let j=0;j<9;j++){
   const fraction=j/9
   const y=.058+.71*fraction,turn=t.turn+j*2.399963
   const size=(1.-fraction*.63)*(.83+.16*cos(j*2.6+t.z))
   for(let b=0;b<3;b++){
    const a=turn+b*2.0944
    const o=g.v.length/3
    for(let k=0;k<2;k++){
     const v=k?.46:.135
     leaf(g,t,.11,v,y+.17*k,a,-size*.51,1,.82+.12*k,.97*size*(1-k))
     leaf(g,t,.5,v,y+.035+.19*k,a,0,1,.96+.19*k,1.12*size*(1-k))
     leaf(g,t,.89,v,y+.17*k,a,size*.51,1,.73+.22*k,.97*size*(1-k))
    }
    for(const i of [o,o+1])g.ix.push(i,i+1,i+3,i+1,i+4,i+3)
   }
  }
  for(let i=0;i<6;i++){
   const o=g.v.length/3
   for(const a of [i*pi/3,(i+1)*pi/3]){
    leaf(g,t,.5,0,-.029,a,.074,2,.61+.43*cos(a))
    leaf(g,t,.5,1,.78,a,.027,2,.71+.43*cos(a))
   }
   g.ix.push(o,o+2,o+1,o+1,o+2,o+3)
  }
 },cache)
 for(const s of [-1,1])okutamaThickets(start,s,t=>{
  trees.push(t)
  const g=crowns
  for(let i=0;i<5;i++){
   const o=g.v.length/3
   for(const a of [i*2*pi/5,(i+1)*2*pi/5]){
    leaf(g,t,.5,0,-.071,a,.074,4,.72+.26*cos(a))
    leaf(g,t,.5,1,.69,a,.034,4,.88+.29*cos(a))
   }
   g.ix.push(o,o+2,o+1,o+1,o+2,o+3)
  }
  // Stagger the outer lobes. Use the existing high-frequency needle
  // detail as a cutout inside an elliptical, wider leaf silhouette.
  for(let i=0;i<9;i++){
   const a=t.turn+2.39996323*i,f=i/8
   const h=.406+.442*f+.084*cos(719*t.a+i)
   const size=.41+.244*(.5+.5*cos(i*3+t.a*35))
   const centre=.56-.36*f+.09*sin(t.a*4+i)
   const chunk={...t,x:t.x+t.radius*centre*cos(a),z:t.z+t.radius*centre*sin(a),variant:(t.variant+i)%4}
   for(const turn of [a,a+pi/2]){
    const o=g.v.length/3
    for(const u of [0,.5,1])for(const v of [0,1]){
     const rise=h+(v-.5)*size*.62+(u-.5)*.084
     leaf(g,chunk,u,v,rise,turn,(u*2-1)*size,3,.54+.31*f+.43*v,u===.5?.24:0)
    }
    for(const j of [o,o+2])g.ix.push(j,j+2,j+1,j+1,j+2,j+3)
   }
  }
 },cache)
 function geometry(data){
  const g=new T.BufferGeometry()
  g.setIndex(data.ix)
  g.setAttribute('position',new T.Float32BufferAttribute(data.v,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
  g.setAttribute('bough',new T.Float32BufferAttribute(data.data,3))
  g.setAttribute('spread8',new T.Float32BufferAttribute(data.spread,2))
  g.setAttribute('rise50',new T.Float32BufferAttribute(data.height,1))
  return g
 }
 return {trees,crowns:geometry(crowns),fans:geometry(fans)}
}
function okutamaLeaves(uniforms){
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`
   attribute vec3 bough;
   attribute float rise50;
   uniform vec4 districtTime50;
   ${okutamaMist}
   attribute vec2 spread8;
   varying vec2 st;
   varying vec3 tint;
   varying vec3 leaf;
   uniform float quality;
   void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    float d=distance(cameraPosition,p.xyz-vec3(spread8.x,0.,spread8.y));
    float lamp=pow(.5+.5*cos((position.z+6.7)*.392699),3.);
    bank10(position,d);
    float fade=smoothstep(0.,1.,(d-18.-quality*7.)/(17.+quality*9.));
    p.xz-=fade*spread8;
    if(districtTime50.y>0.){
     float clock=districtTime50.x;
     float gust=sin(position.z*.311+clock*2.35)+.384*sin(position.z*.896+clock*3.1+.71*position.x);
     float flex=rise50*rise50*districtTime50.w;
     float tip=(bough.y==1.||bough.y==3.)?sin(position.z*1.471+clock*5.2)*.098:0.;
     p.x+=flex*(gust*.454+tip);
     p.z+=flex*cos(position.x*.684+clock*1.736)*.174;
    }
    ${okutamaHorizon}
    leaf=vec3(d,bough.y<.5||bough.y>2.5?1.:1.-fade,bough.y);
    st=uv;
    tint=mix(vec3(.24,.51,.44),vec3(.56,.76,.63),bough.z)*bough.x*(.52+.58*lamp);
    if(bough.y==3.)tint=mix(vec3(.267,.45,.137),vec3(.986,.162,.042),
      smoothstep(.232,.922,bough.z))*bough.x*(.51+.74*lamp);
    if(bough.y==2.||bough.y==4.)tint=-vec3(.096,.056,.029)*(.62+.54*lamp)*bough.x;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 st;
   varying vec3 tint;
   varying vec3 leaf;
   varying float mist10;
   uniform sampler2D sugi;
   uniform vec3 haze;
   uniform float density,wet;
   uniform bool textured;
   void main(){
    vec3 col;
    if(tint.x<0.){
     if(leaf.y<=0.)discard;
     col=-tint;
    }else{
     bool shrub=leaf.z>2.5;
     vec4 needle=texture2D(sugi,shrub?vec2(st.x,.05+st.y*.602):st);
     if(!textured){
      float a=abs(fract(st.x*4.)-.5)*2.;
      needle=vec4(.072,.139,.108,1.-smoothstep(.76,1.,a+st.y*.93));
     }
     if(needle.a<.32+.2*(1.-leaf.y))discard;
     if(shrub){
      float shape=length(vec2(fract(st.x*4.),st.y)*2.-1.);
      if(shape>.879+.412*needle.g)discard;
      col=tint*(.08+1.63*needle.g)+vec3(.006,.009,.014);
     }else col=needle.rgb*tint+vec3(.005,.012,.018);
     // Cool, wet tips on the lit side. The interior of a thicket is
     // darker, with warmer ochre toward the crown of the broad leaves.
     float lift14=smoothstep(.15,.84,st.y);
     float tip14=smoothstep(.24,.76,needle.g+needle.r*.37)*lift14;
     col*=mix(.69,1.078,lift14)*(1.-wet*.21);
     if(shrub)col*=mix(vec3(.87,.97,.88),vec3(1.11,1.013,.91),lift14);
     col+=wet*tip14*vec3(.042,.076,.068);
    }
    col=mix(col,vec3(.113,.225,.264),mist10*(.048+.34*wet));
    float d=density*leaf.x*.84;
    gl_FragColor=vec4(mix(col,haze,1.-exp(-d*d)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}

function okutamaSigns(root,pack,uniforms){
 const material=new T.ShaderMaterial({uniforms:{...uniforms,...streetLight?.uniforms},side:T.DoubleSide,
  vertexShader:`
   attribute vec4 finishData,color;
   varying vec3 ink,ws,n;
   varying float chip;
   void main(){
    mat4 part=modelMatrix*instanceMatrix;
    ws=(part*vec4(position,1.)).xyz;n=mat3(part)*normal;
    ink=color.rgb*color.rgb;chip=finishData.x;
    gl_Position=projectionMatrix*viewMatrix*vec4(ws,1.);
   }`,
  fragmentShader:`
   varying vec3 ink,ws,n;
   varying float chip;
   uniform vec3 haze;
   uniform float density;
   ${streetLight?.city||''}
   void main(){
    vec3 col=ink*(chip==6.?1.62:.47);
    ${streetLight?'col=r3Architecture(col,ws,normalize(n),chip,1.,.15);':''}
    float d=density*distance(cameraPosition,ws);
    gl_FragColor=vec4(mix(col,haze,1.-exp(-d*d)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 // Sample both tangents instead of assuming that left and right alternate.
 for(const direction of [-1,1]){
  const key=direction<0?'chevronL':'chevronR',poses=[]
  for(let a=1394;a<2232;a+=16){
   const s=-direction
   if((slope(a+16)-slope(a-16))*direction<.116||terrace(a,s)>0||s>0&&pitAt(a)!==undefined)continue
   if([0,LAP].some(base=>{
    const i=Math.round((base+a-32)/48)
    return i%3===0&&(i%2?-1:1)===s&&Math.abs(32+48*i-base-a)<6
   }))continue
   const x=X(a)+s*10.91
   const angle=Math.atan2(X(a-28)-x,28)
   poses.push(new T.Matrix4().makeRotationY(angle).setPosition(x,hill(a)-.04,-a))
  }
  if(!poses.length)continue
  const signs=new T.InstancedMesh(pack[key],material,poses.length)
  signs.name='R8/'+key;poses.forEach((m,i)=>signs.setMatrixAt(i,m))
  root.add(signs)
 }
}

function buildOkutama(){
 const root=group(city);root.name='R8/Okutama';root.visible=false
 const chunks=[],uniforms={
  districtTime50,haze:{value:S.fog.color},density:{value:S.fog.density},wet:weather.u.wet,
  summit10:route10?.enabled||{value:0},t10:weather.u.timeWet,
  basalt:{value:stoneMap},grain:{value:detailV3},sugi:{value:null},
  origin:{value:0},quality:{value:0},textured:{value:false}}
 const stone=okutamaStone(uniforms),leaves=okutamaLeaves(uniforms)
 const verge=okutamaDebris(uniforms)
 let ready=false,failed=false
 const attach=(geometry,material,name)=>{
  const item=new T.Mesh(geometry,material)
  item.name='R8/'+name;root.add(item)
  return item
 }
 // Yield between sections so the loading screen remains responsive.
 prepareDistrict(async()=>{
  try{
   for(let a=1256;a<2280;a+=64){
    const cache=new Map(),forest=okutamaForest(a,cache)
    const land=attach(okutamaTerrain(a,cache),stone,'cliff/'+a)
    const floor=attach(okutamaShoulder(a),verge,'scree/'+a)
    const crowns=attach(forest.crowns,leaves,'grove/'+a)
    const fans=attach(forest.fans,leaves,'branches/'+a)
    const lamps=okutamaLamps(a)
    root.add(lamps)
    chunks.push({a,land,floor,crowns,fans,lamps,trees:forest.trees})
    await new Promise(resolve=>setTimeout(resolve,0))
   }
   ready=true
   for(const {p,ridge} of blocks)if(ridge.visible||zone(p.dist)===2)p.dist=undefined
   layout(mode==='home'?0:d)
  }catch(e){failed=true;ready=false;root.visible=false;console.warn('Using standard mountains',e)}
 })
 route8.parts.then(pack=>{if(pack)okutamaSigns(root,pack,uniforms)})
 function place(distance){
  if(!ready)return
  const base=districtOrigin(distance),local=distance-base,q=metro.quality
  root.visible=local>=910&&local<=2376
  if(!root.visible)return
  root.position.z=-base
  uniforms.origin.value=base;uniforms.density.value=S.fog.density
  uniforms.quality.value=q
  uniforms.sugi.value=needles.map
  uniforms.textured.value=!!needles.map
  for(const {a,land,floor,crowns,fans,lamps} of chunks){
   const gap=a-local
   lamps.visible=gap>=-134&&gap<=190
   land.visible=crowns.visible=gap>=-224&&gap<=344
   floor.visible=gap>=-156&&gap<=[76,99,128][q]
   fans.visible=q>0&&gap>=-144&&gap<=(q===2?81:64)
  }
 }
 return {place,root,chunks,get ready(){return ready},get failed(){return failed}}
}

// One lit batch and one luminous batch per bank of 16 fixtures. The beam
// direction follows the outside lane, not the tangent of an entire bend.
function okutamaLamps(start){
 const rack=new T.Group()
 rack.name='R8/lighting/'+start
 const metal=lit(0x485463),enamel=lit(0x172637)
 for(let a=start+8;a<start+64;a+=16)if(zone(a)===2)for(const s of [-1,1]){
  const t=okutamaLampAt(a,s),x=X(t)+s*11.17+okutamaLampEdge(a,t,s),y=hill(t),z=-t
  const warm=okutamaWarm(a,s),rgb=warm?0xffb662:0xc2ecff
  box(rack,metal,x,y+3.62,z,.146,7.99,.146)
  box(rack,enamel,x,y+.77,z,.254,1.66,.25)
  box(rack,metal,x-s*.704,y+7.73,z,1.74,.15,.13)
  box(rack,metal,x-s*.601,y+7.27,z,1.58,.077,.092).rotation.z=-s*.626
  box(rack,enamel,x-s*1.37,y+7.69,z,1.4,.22,.59)
  box(rack,metal,x-s*1.37,y+7.567,z,1.48,.06,.65)
  box(rack,rgb,x-s*1.37,y+7.512,z,1.32,.08,.54)
  box(rack,warm?0xff9726:0x82e0ff,x-s*.088,y+1.64,z+.11,.126,.42,.032)
  const flare=halo(rack,warm?0xffac43:0x6adbff,x-s*1.37,y+7.45,z+.21,3.8,1.66)
  flare.material.opacity=.47
 }
 batchArchitecture(rack)
 return rack
}
