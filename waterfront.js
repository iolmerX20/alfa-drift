// Tokyo Bay and Metro Tunnel. Dimensions in metres, +Y up, -Z forward.
// The offline light baker and the visible batches consume the same geometry.
// No advancing RNG, no copies per lap and no uploads on the first drive.
const harborTowers=[752,896,1040,1184,1312]
const tunnelEnds=[2256,2736]
function tubeWarmth(a){
 const k=Math.max(0,Math.min(1,(a-2256)/72,(2736-a)/72))
 return k*k*(3-2*k)
}
// Only the road dries under cover. Paint and glass use weather's retained film.
function tubeExposure(a){
 const k=Math.max(0,Math.min(1,(a-2256)/46,(2736-a)/21))
 return 1-k*k*(3-2*k)
}
function waterfrontLayout(active50=false,portals=active50){
 const parts=[],lights=[],signs=[],glows=[]
 const V=(x,y,z)=>new T.Vector3(x,y,z),point=(a,x,y)=>V(X(a)+x,hill(a)+y,-a)
 const axes=(u,v,w,p)=>new T.Matrix4().makeBasis(u,v,w).setPosition(p)
 const steel=0x8497a4,iron=0x343e4c,rubber=0x172531,tile=0xb6b7b2,slab=0x8c9497
 const white=0xe0f3ff,aqua=0x69edff,gold=0xffb658,red=0xff491b,teal=0x167987
 // Surface families: concrete, metal, porcelain, light, windows, harbour,
 // road stud and painted navigation. A part's tier affects detail only.
 const part=(key,m,c=0,f=0,k=0,tier=0)=>parts.push({key,m:m.toArray(),c,f,k,tier})
 const prop=(key,p,angle=0,tier=0)=>part(key,new T.Matrix4().makeRotationY(angle).setPosition(p),0,0,0,tier)
 function box(c,f,x,y,z,w,h,d,k=0,tier=0){
  part('box',new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),c,f,k,tier)
 }
 function bar(c,f,a,b,w,h,k=0,tier=0,round=false){
  const dy=b.clone().sub(a),p=a.clone().lerp(b,.5)
  const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),dy.clone().normalize())
  part(round?'pipe':'box',new T.Matrix4().compose(p,q,V(w,dy.length(),h)),c,f,k,tier)
 }
 // Affine chords span *exactly* two station planes. Neighbours meet even
 // when the pavement tilts or a portal coincides with a horizontal bend.
 function run(c,f,a,b,x,y,w,h,k=0,tier=0){
  const u=point(a,x,y),v=point(b,x,y)
  part('box',axes(V(w,0,0),V(0,h,0),u.clone().sub(v),u.lerp(v,.5)),c,f,k,tier)
 }
 function propAt(key,a,x,y,yaw=0,tier=0){
  prop(key,point(a,x,y),yaw-slope(a),tier)
 }
 function beam(c,f,a,x,y,b,u,v,w,k=0,tier=0,round=false){
  bar(c,f,point(a,x,y),point(b,u,v),w,w,k,tier,round)
 }
 function source(a,x,y,rgb,power,reach,w,h){
  const s=Math.sign(x)||1
  lights.push({type:'lamp',at:a,side:s,p:point(a,x,y).toArray(),u:[0,0,w*s],v:[-s*h,0,0],color:rgb,power,reach,waterfront:true})
 }
 function glint(a,x,y,c,w,h,power){
  glows.push({a,p:point(a,x,y).toArray(),c,w,h,power})
 }
 function sign(a,x,y,w,h,type,index=0,angle=0){
  signs.push({a,p:point(a,x,y).toArray(),w,h,type,index,angle:type==='exit'||type==='station'?angle-slope(a):0})
 }
 // Long paired spans. The chord of each stay only touches the bridge
 // at its steel fairlead and its own tensioning saddle.
 for(const a of harborTowers){
  const Y=hill(a),scale=a===1312?.76:1
  prop('Beacon',point(a,0,0))
  for(const s of [-1,1]){
   const x=X(a)+s*13.25
   box(slab,1,x,(Y-4)*.5,-a,3.55,Y+2.55,4.76)
   box(iron,2,x,-1.62,-a,5.25,1.31,6.42)
   box(steel,2,x,-.92,-a,4.31,.27,5.44)
   for(const e of [-1,1]){
    glint(a+e,s*7.85,31.01,red,2.1,2.1,.78)
    for(let i=0;i<6;i++){
     const y=14.5+2.55*i,b=a+e*(11.5+i*9.36)*scale
     // Connect the centres of the two circular ferrules. The tower is
     // plumb in world space even where the deck is climbing.
     const base=point(b,s*11.88,0)
     const top=V(X(a)+s*(13.25-.18*y),Y+y-.3,-a-e*(3.14-.02225*(y-1.7)))
     const yaw=Math.atan2(top.x-base.x,top.z-base.z)
     const foot=base.clone().add(V(sin(yaw),1.81,cos(yaw)))
     prop('Saddle',base,yaw)
     // Two straight segments with a small gravity sag in the long stays.
     const mid=top.clone().lerp(foot,.5);mid.y-=.036+i*.012
     bar(0xa6c8d6,2,top,mid,.115,.115,.17,0,true)
     bar(0xa6c8d6,2,mid,foot,.115,.115,.17,0,true)
     bar(0xc5d5da,2,foot,foot.clone().lerp(mid,.085),.216,.216,0,1,true)
    }
   }
   source(a,s*5.45,17.41,[1,.65,.31],209,29,.46,3.77)
   glint(a,s*5.45,17.4,gold,6,1.05,.41)
   for(const y of [2.67,13.3,25.9])glint(a-2.42,s*(13.25-.18*y),y,aqua,2.94,5.23,.32)
  }
  box(iron,2,X(a),Y-1.41,-a,29.42,1.43,4.28)
 }
 for(let a=664;a<1376;a+=8){
  // Box girder, water drains, marker lights, replaceable parapet panels.
  run(iron,2,a,a+8,0,-.78,24.78,1.22)
  for(const s of [-1,1]){
   run(steel,2,a,a+8,s*11.79,-.08,1.32,.27)
   run(slab,1,a,a+8,s*9.73,.201,.69,.55)
   run(iron,2,a,a+8,s*9.77,.5,.49,.086)
   run(steel,2,a,a+8,s*9.55,.756,.16,.228)
   run(steel,2,a,a+8,s*9.59,1.22,.15,.105)
   run(aqua,4,a+.26,a+7.82,s*9.493,1.19,.042,.034,1.15)
   run(steel,2,a,a+8,s*9.79,.995,.075,.061,0,1)
   run(iron,2,a,a+8,s*11.69,.2,.17,.21)
   run(iron,2,a,a+7.95,s*9.137,.018,.208,.045,0,1)
   for(let j=0;j<4;j++){
    const t=a+j*2+.16
    run(steel,2,t,t+.127,s*9.67,.82,.16,.826)
    run(iron,2,t-.06,t+.18,s*9.682,.56,.27,.25,0,1)
    run(steel,2,t+.18,t+.21,s*9.645,.695,.051,.056,0,2)
    run(steel,2,t,t+.067,s*9.142,.042,.185,.021,0,2)
   }
   run(white,7,a+2.1,a+2.27,s*9.385,.766,.192,.104,1.64)
   run(gold,7,a+4.1,a+4.36,s*8.83,.029,.142,.054,1.86)
   if(a%16===8){
    const t=a+2.55,warm=t<728||t>1230||a%80===24
    const c=warm?0xffcc88:0x9fe5ff
    beam(iron,2,t,s*10.91,0,t,s*10.91,6.91,.158)
    beam(steel,2,t,s*10.91,6.69,t,s*8.02,7.53,.174)
    beam(steel,2,t,s*10.91,5.98,t,s*9.39,7.14,.085,0,1)
    run(iron,2,t-.32,t+.32,s*8.09,7.54,1.91,.2)
    run(c,4,t-.241,t+.241,s*8.09,7.406,1.56,.082,3.33)
    glint(t-.29,s*8.09,7.38,c,3.32,1.38,.47)
    source(t,s*8.09,7.33,warm?[1,.62,.31]:[.43,.78,1],93,22,.231,.78)
   }
  }
 }
 // The water is horizontal. Do not copy the slope of the road to the port.
 const cranes=[[734,-1],[826,-1],[884,1],[932,1],[active50?1069:996,1],[1098,-1],[1158,-1],[1260,1]]
 for(const [a,s] of cranes){
  const x=s>0?101:-71
  // The fifth crane travels down the east quay to serve berth three.
  prop('Portainer',V(x,.41,-a),s>0?0:pi)
  box(0xe19a39,4,x,.38,-a,21,.11,.44,1.7)
 }
 // Four berths with independent headings. The laden pair show the
 // forecastle first. The geared pair expose the bridge and the booms.
 // Derive every running light from the ship, never from the road grade.
 for(const [i,[a,x,angle,scale]] of [
  // Aim the outer two hulls across the line of sight between pylons.
  // Leave the central loading berth and its container transfer untouched.
  [803,52,.33,1.045],[940,-9,Math.PI-.12,1.072],
  [1082,72,.093,1.023],[1251,-34,Math.PI-.137,.976]
 ].entries()){
  const tx=new T.Matrix4().makeRotationY(angle).setPosition(x,-2,-a).scale(V(scale,scale,scale))
  part('Feeder',tx,0,15+i)
  if(i%2)part('Derrick',tx)
  for(const [u,y,z,c,w,f] of [[0,30.84,-27,white,2.25,.51],[-8.33,21.654,-24.33,0xff4323,2.12,.52],[8.33,21.654,-24.33,0x50ffb5,2.12,.52]]){
   const pos=V(u,y,z).applyMatrix4(tx)
   glows.push({a:-pos.z,p:pos.toArray(),c,w,h:w,power:f,berth:i,anchor:[u,y,z]})
  }
 }
 for(const s of [-1,1])for(let i=0;i<23;i++){
  const a=638+i*32,x=s===1?101:-71
  box(0x41525b,6,x+s*36,-1.83,-a,98,4.45,32)
  const h=7+6.6*sin(i*1.49+s)+4*cos(2*i+1.91)
  const ht=12+Math.abs(h)*1.48
  box(0x4b6178,5,x+s*51,ht*.5,-a,19,ht,29.82)
  box(0x344454,5,x+s*69,ht*.73,-a+11.5,26,ht*1.46,12.41)
  // Step back the skyline and break up the warehouse roofline.
  box(0x586371,2,x+s*51,ht+.35,-a,20,.71,30.22)
  box(0x313d4d,6,x+s*54,ht+1.56,-a-2.46,11,2.23,9.52)
  box(0x182b39,2,x+s*45,ht+.93,-a+5.73,2.04,1.83,6.11)
  if(i%2===1){
   box(steel,2,x+s*51,ht+3.99,-a+2.4,.21,7,.21)
   box(red,4,x+s*51,ht+7.61,-a+2.4,.35,.47,.35,4.)
  }
  box(0x79949b,6,x+s*22,3.34,-a,19,6,27.2)
  box(0x293d54,2,x+s*22,6.55,-a,20,.62,28.33)
  for(let j=0;j<6;j++){
   const shift=j*5.18-13.4,c=(j+i)%3?gold:white
   box(c,4,x-s*12.69,1.15,-a+shift,.45,.36,1.24,2.92)
   box(i%2?aqua:gold,4,x+s*12.34,4.21,-a+shift,.42,.49,2.63,1.25)
   if(i%3===1&&j%2)box(0x832f25,6,x+s*6.66,1.61,-a+shift,10,2.39,2.7)
  }
  if(i%3===0){
   box(iron,2,x+s*44,18.3,-a,2.26,36.64,2.26)
   box(red,4,x+s*44,36.92,-a,.62,.34,.62,5.23)
  }
 }
 // Portal planes, shelter test and the baked sky mask all meet at the
 // same station. The route plate sits on the lintel above the driving eye.
 for(const a of tunnelEnds){
  const n=a===2256?1:-1
  const lip=(c,f,l,r,x,y,w,h,k=0)=>run(c,f,Math.min(a+n*l,a+n*r),Math.max(a+n*l,a+n*r),x,y,w,h,k)
  lip(slab,1,0,5.1,0,11.67,43,5.15)
  lip(iron,2,-.035,4.81,0,14.33,44,.28)
  lip(iron,2,-.035,1.12,0,9.61,23,.82)
  lip(white,4,.015,.166,0,9.12,21,.11,2.4)
  for(const s of [-1,1]){
   lip(slab,1,.0,5.32,s*15.87,4.08,10.22,11)
   // Stand the steel reveal off the concrete face at both ends. The
   // hazard inlays sit another 25 mm in front of this plane.
   lip(iron,2,-.03,2.22,s*11.41,4.57,1.81,9.13)
   lip(steel,2,.26,2.44,s*10.51,4.45,.31,9.16)
   lip(0xffc073,4,.16,.54,s*10.3,4.31,.119,8.52,2.54)
   lip(iron,2,-.26,3.54,s*14.37,7.77,3.81,7.58)
   for(let j=0;j<21;j++)lip(steel,2,-.42,-.19,s*14.37,4.12+j*.352,3.68,.112)
   for(let j=0;j<9;j++)beam(j%2?gold:rubber,8,a-n*.055,s*10.81,.53+j*.32,a-n*.063,s*11.58,1.03+j*.32,.265)
   for(let j=0;j<4;j++)lip(steel,2,-.23,-.02,s*(17.18+.86*j),6.17,.26,12.41)
   glint(a-n*.15,s*10.31,5.14,0xffbb79,1.05,6.42,.51)
  }
  if(n===1){
   // Flush, square to the portal face even on the last mountain curve.
   lip(iron,2,-.33,.16,0,11.48,13.32,2.77)
   for(const e of [-1,1]){
    lip(steel,2,-.23,.12,e*7.56,11.54,.18,4.76)
    lip(steel,2,-.21,.06,e*9.71,11.54,.18,4.76)
    lip(iron,2,-.28,.22,e*8.46,10.53,1.88,1.83)
    for(let i=0;i<3;i++)lip(steel,2,-.18,.18,e*8.65,11.95+i*.43,1.91,.094)
   }
   for(const v of [-1,1]){
    lip(steel,2,-.29,.19,0,11.5+v*1.72,22,.114)
    lip(white,4,-.34,-.16,0,11.5+v*1.77,21.64,.046,1.74)
   }
   sign(a-.4,0,11.48,12.94,2.37,'portal')
   for(const s of [-1,1])sign(a-.34,s*8.46,10.53,1.43,1.43,'arrow')
  }else{
   // A narrow destination strip a few bays before daylight. No hanging
   // gantry crossing the follow camera at either boundary.
   run(rubber,2,2706.04,2706.53,0,7.79,11.32,1.73)
   sign(2705.91,0,7.78,11.19,1.61,'city')
  }
 }
 for(let a=2256;a<2736;a+=8){
  const i=(a-2256)/8,warm=tubeWarmth(a+4)
  const open=side=>portals&&typeof serviceSide50==='function'&&serviceSide50(i,side)
  const litTint=new T.Color(0xbde8ff).lerp(new T.Color(0xffd18a),warm).getHex()
  const rgb=[.57+.43*warm,.799-.158*warm,1-.67*warm]
  // Every 8 m socket is flush with the previous one. Boxes cut into
  // elevation-following half cells leave openings for the service passages.
  for(const lo of [a,a+4]){
   run(0x50555e,1,lo,lo+4,0,9.48,22.58,.94)
   for(const s of [-1,1]){
    if(!open(s))run(slab,1,lo,lo+4,s*11.47,4.07,1.24,10.17)
    run(steel,2,lo,lo+4,s*9.54,.56,.45,.226)
    run(slab,1,lo,lo+4,s*9.84,.16,.93,.52)
    run(0x363c43,2,lo,lo+4,s*9.61,.91,.19,.162)
    run(0x767a7c,1,lo,lo+4,s*10.076,.22,1.53,.39)
    run(iron,2,lo,lo+4,s*9.38,8.71,1.91,.54)
    run(0x303636,2,lo,lo+4,s*10.1,7.91,1.42,1.11)
   }
  }
  for(const s of [-1,1]){
   const recess=(i+(s>0?4:9))%11===0
   function lining(l,r){
    run(iron,2,l,r,s*10.655,1.15,.402,2.57)
    run(tile,3,l,r,s*10.742,3.97,.28,7.98)
    run(0x596568,3,l,r,s*10.554,.889,.118,1.22)
    run(0xd57931,8,l,r,s*10.578,2.16,.101,.246)
    run(0x714029,8,l,r,s*10.579,1.918,.102,.069)
    run(iron,2,l,r,s*10.58,6.03,.071,.091)
   }
   if(recess){
    lining(a,a+1.49);lining(a+6.51,a+8)
    propAt('Refuge',a+4,s*10.76,.36,s===1?0:pi)
    sign(a+2.01,s*9.89,4.51,1.29,.88,'exit',s,-s*.59)
    glint(a+3.46,s*10.12,3.75,0x5dffc1,2.71,1.24,.38)
   }else if(!open(s))lining(a,a+8)
   run(rubber,2,a+.015,a+.132,s*10.52,4.15,.232,8.68)
   run(steel,2,a+.061,a+.091,s*10.393,4.33,.038,7.96)
   run(litTint,4,a+1.41,a+6.59,s*10.289,6.64,.184,.073,1.95)
   run(iron,2,a+1.25,a+6.75,s*10.328,6.765,.51,.19)
   for(let j=0;j<2;j++){
    const t=a+j*4
    run(steel,2,t+.18,t+.3,s*9.74,.698,.26,.62)
    run(i%3?0xffba57:0xffe6a8,7,t+.13,t+.292,s*9.387,.604,.133,.16,1.36)
    run(iron,2,t+.22,t+.44,s*9.19,.015,.281,.03,0,1)
    run(steel,2,t+.28,t+.32,s*9.19,.033,.257,.012,0,2)
    beam(steel,2,t+.15,s*9.164,8.92,t+.15,s*10.45,7.44,.127)
   }
   // Ceiling trays, water mains and brackets.
   for(const x of [1.01,2.16,6.79,7.52])run(iron,2,a,a+8,s*x,8.72,.123,.451)
   run(0x1b262f,2,a,a+8,s*1.59,8.573,1.11,.116)
   run(0x41444b,2,a,a+8,s*7.14,8.58,.68,.23)
   for(const [x,c] of [[8.39,teal],[8.72,0xaa4933],[9.09,steel]]){
    beam(c,2,a,s*x,8.16,a+8,s*x,8.16,.197,0,1,true)
    run(iron,2,a+3.89,a+4.1,s*x,8.16,.266,.254,0,1)
   }
   run(slab,1,a+.03,a+.32,s*4.99,8.938,9.34,.283)
   run(steel,2,a+.18,a+.34,s*1.63,8.496,1.6,.095,0,1)
   run(iron,2,a+.82,a+7.18,s*4.38,8.614,.671,.372)
   run(steel,2,a+.993,a+7.007,s*4.38,8.433,.773,.095)
   for(const k of [1.05,4.065])run(litTint,4,a+k,a+k+2.885,s*4.38,8.357,.428,.071,3.52)
   for(const j of [1,6.9])run(steel,2,a+j,a+j+.084,s*4.38,8.844,.21,.38,0,1)
   source(a+4,s*4.38,8.301,rgb,62+10*(1-warm),17,2.938,.204)
   glint(a+3.84,s*4.38,8.262,litTint,1.72,.96,.29)
   if([1,10,19,30,39,48,57].includes(i)){
    propAt('Turbine',a+4,s*2.83,7.852)
    run(steel,2,a+1.88,a+2.94,s*2.84,8.934,1.92,.133)
   }
   if((i+(s>0?0:4))%10===3){
    run(iron,2,a+2.18,a+2.61,s*9.996,4.36,1.58,1.13)
    sign(a+2.07,s*9.922,4.36,1.44,.98,'station',Math.floor(i/5)+1,-s*.35)
   }
  }
  if([4,16,27,42,52].includes(i)){
   run(iron,2,a+3.87,a+4.17,0,7.93,19.86,.34)
   for(const x of [-6.17,0,6.17]){
    run(0x171f20,2,a+3.44,a+4,x,7.403,1.77,1.33)
    sign(a+3.36,x,7.4,1.64,1.25,'arrow')
    glint(a+3.26,x,7.43,0x2dffb2,2.35,1.82,.16)
   }
  }
 }
 return {parts,lights,signs,glows}
}

// One material for the imported modules and the procedural construction.
// Procedural sections and modules share metres, roughness and atmospheric falloff.
function harborMaterial(uniforms){
 return new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,
  vertexShader:`
   attribute vec4 spec9;
   #ifdef QUAY50
    attribute vec2 trolley50;
   #endif
   #ifdef R9_MODEL
    attribute vec4 color,finishData;
   #endif
   uniform float lap9;
   varying vec3 wp,n9,pigment;
   varying vec4 style;
   varying float y9;
   void main(){
    mat4 tx=modelMatrix*instanceMatrix;
    vec3 part9=position;
    #ifdef QUAY50
     // R9: the spreader is at -19.5 m, four cables reach up to y=19.68.
     // Move the existing lower block and cable ends with the cargo.
     bool wire=abs(abs(position.x+19.55)-2.35)<.11&&abs(abs(position.z)-3.71)<.054&&abs(position.y-19.68)<.06;
     bool block=abs(position.x+19.5)<2.7&&abs(position.y-8.96)<.38;
     bool cabin=abs(position.x+17.64)<1.46&&position.z>3.25&&position.z<6.02&&position.y>16.5&&position.y<=19.01;
     if(wire||block||cabin)part9.x+=trolley50.x;
     if(block)part9.y+=trolley50.y;
    #endif
    wp=(tx*vec4(part9,1.)).xyz;
    mat3 m=mat3(tx);
    vec3 n=cross(m[1],m[2])*normal.x+cross(m[2],m[0])*normal.y+cross(m[0],m[1])*normal.z;
    n9=normalize(n);
    y9=wp.y-spec9.w;
    #ifdef R9_MODEL
     pigment=color.rgb*color.rgb;
     // Hull paint and cargo vary by berth. Preserve the navigation
     // lights, windows and white deckhouse on all four vessels.
     if(spec9.x>=15.&&finishData.y<.001&&position.y<14.6){
      if(position.y>5.23&&abs(position.z-2.)<24.6){
       if(spec9.x==16.)pigment=mix(pigment,pigment.bgr,.88);
       if(spec9.x==17.)pigment*=vec3(.69,.95,1.14);
       if(spec9.x==18.)pigment=mix(pigment,pigment.gbr,.76);
      }else if(color.b<.42&&color.r<.21&&position.y<5.1){
       pigment*=spec9.x==18.?vec3(3.,1.7,.6):vec3(1.,1.19,1.26);
      }
     }
     style=vec4(floor(finishData.x*255.+.5),finishData.y*15.9375,finishData.zw);
    #else
     pigment=instanceColor;
     style=vec4(spec9.xy,spec9.z,spec9.x==2.?.39:.73);
    #endif
    vec4 eye9=modelViewMatrix*(instanceMatrix*vec4(part9,1.));
    gl_Position=projectionMatrix*eye9;
   }`,
  fragmentShader:`
   varying vec3 wp,n9,pigment;
   varying vec4 style;
   varying float y9;
   uniform sampler2D patina,nr9;
   uniform float lap9,clock9,rain9,level9,under9;
   uniform vec4 lamps50[3],axes50[3];
   // In the same world frame as each oncoming lamp. Project onto the
   // actual tiles and recessed ribs so the pool precedes the visible car.
   vec3 trafficLight50(vec3 p){
    vec3 fill=vec3(0.);
    for(int i=0;i<3;i++){
     if(lamps50[i].w<=0.)continue;
     vec3 rel=p-lamps50[i].xyz;
     vec2 ray=axes50[i].xy;
     float along=dot(rel.xz,ray);
     if(along<.19||along>39.)continue;
     float side=abs(dot(rel.xz,vec2(-ray.y,ray.x))-axes50[i].z);
     float reach=along*.492+1.463;
     float broad=1.-smoothstep(.694,1.49,side/reach);
     float h=(rel.y-.041*along)/(.668+.094*along);
     float rise=exp(-h*h);
     float beam=broad*rise*smoothstep(1.,6.,along)*(1.-smoothstep(24.,39.,along));
     vec3 colour=mix(vec3(1.,.756,.435),vec3(.511,.882,1.),clamp(axes50[i].w,0.,1.));
     fill+=colour*lamps50[i].w*(2.08/(1.+along*along*.00415))*beam;
    }
    return fill;
   }
   float random9(vec2 s){
    vec3 p=fract(s.xyx*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   vec3 tint9(float s){
    float t=smoothstep(0.,72.,min(s-2256.,2736.-s));
    return mix(vec3(.48,.78,1.),vec3(1.,.648,.338),t);
   }
   void main(){
    if(under9>.5&&wp.y< -2.)discard;
    float s=-wp.z-lap9;
    vec3 V=normalize(cameraPosition-wp),N=normalize(n9);
    if(dot(V,N)<0.)N=-N;
    vec3 major=abs(N);
    vec2 face=vec2(major.z>major.x?wp.x:s,major.y>.71?(major.z>major.x?s:wp.x):y9);
    vec2 st=face/3.2;
    vec2 tile=style.x==2.?vec2(.5,0.):style.x==3.?vec2(0.):vec2(.5);
    vec2 uv=tile+vec2(.003)+fract(st)*.494;
    vec2 dx=dFdx(st)*.494,dy=dFdy(st)*.494;
    float grit=textureGrad(patina,uv,dx,dy).r;
    vec3 nr=textureGrad(nr9,uv,dx,dy).rgb;
    float distance9=distance(cameraPosition,wp);
    float edge=1.-abs(dot(N,V));
    float spec=style.z,rough=style.w;
    vec3 colour=pigment,light;
    float air=1.-smoothstep(100.,230.,distance9);
    float near=1.-smoothstep(18.,65.,distance9);
    bool tube=s>2100.;
    float lightRun=pow(.5+.5*cos((s-4.)*.785398),1.43);
    float lum=style.y;
    if(style.x==5.){
     vec2 window=face*vec2(.48,.343);
     vec2 d=abs(fract(window)-.5);
     float bit=random9(floor(window));
     #ifdef FILTER_QUAY
     // Filter each bank of windows over its projected pixel footprint.
     vec2 halfSample=clamp(.65*fwidth(window),vec2(.055),vec2(.425));
     vec2 extent=vec2(.382,.265);
     vec2 mask=1.-smoothstep(extent-halfSample,extent+halfSample,d);
     float pane=step(.51,bit)*mask.x*mask.y;
     colour=vec3(.028,.053,.085);
     vec3 room=pane*mix(vec3(.24,.74,.98),vec3(1.,.584,.26),step(.82,bit))*(.21+bit*.63);
     float detail=1.-smoothstep(.25,1.04,max(fwidth(window.x),fwidth(window.y)));
     colour+=mix(vec3(.061,.083,.093),room,detail);
     #else
     float pane=step(.51,bit)*(1.-smoothstep(.325,.439,d.x))*(1.-smoothstep(.21,.32,d.y));
     colour+=pane*mix(vec3(.24,.74,.98),vec3(1.,.584,.26),step(.82,bit))*(.21+bit*.63);
     #endif
    }else if(style.x==3.){
     vec2 course=face*vec2(1.25,2.4);
     vec2 seam=abs(fract(course)-.5);
     vec2 aa=clamp(fwidth(course)*.6,vec2(.002),vec2(.25));
     vec2 lines=smoothstep(.488-aa,.488+aa,seam);
     float chip=random9(floor(course));
     float grout=max(lines.x,lines.y);
     float drips=smoothstep(.34,.79,texture2D(patina,fract(vec2(s*.131,y9*.021))*.47+.016).r);
     drips*=smoothstep(3.,7.,y9)*smoothstep(.09,.67,.5+.5*sin(s*4.05));
     float dirt=1.-smoothstep(.23,2.67,y9+.67*grit);
     colour*=.71+.28*grit+.107*chip-.33*grout*near-.28*drips-.48*dirt;
     rough=clamp(.24+grout*.36+nr.b*.26-.18*drips,.17,.88);
     spec=.13;
    }else if(style.x<4.){
     float joint=smoothstep(.487,.499,abs(fract(y9*.44)-.5));
     colour*=.64+.63*grit-.27*joint*near*step(style.x,1.);
     rough=clamp(rough*(.68+.54*nr.b)-.18*rain9,.15,.92);
    }
    vec3 up=major.y<.93?vec3(0.,1.,0.):vec3(0.,0.,1.);
    vec3 U=normalize(cross(N,up));
    N=normalize(N+(.055+.13*rough)*near*((nr.x-.5)*U+(nr.y-.5)*up));
    vec3 glow=vec3(0.);
    if(tube){
     vec3 tint=tint9(s);
     float height=1.-smoothstep(1.6,6.1,abs(y9-4.9));
     float bounce=.5+.5*lightRun;
     float local=exp(-abs(y9-6.57)*1.8);
     light=vec3(.031,.054,.084)+tint*(.144+.47*height*bounce+.59*local*bounce);
     light+=vec3(.061,.108,.13)*(1.-smoothstep(0.,1.,y9));
     float lobe=exp(-abs(y9-2.14)*2.1);
     light+=vec3(.196,.054,.012)*lobe;
     light*=1.-.53*smoothstep(7.21,9.12,y9);
     if(y9<6.66)light+=trafficLight50(wp);
     glow=tint*pow(edge,4.)*(.018+.056*lightRun)+tint*local*bounce*.052;
    }else{
     float sweep=pow(.5+.5*cos((s-10.55)*.392699),3.);
     float key=.5+.5*dot(N,normalize(vec3(-.31,.86,.54)));
     light=vec3(.21,.39,.61)*(.48+.48*key);
     light+=vec3(.49,.27,.12)*max(0.,N.z)*(.12+.46*sweep);
     light+=vec3(.038,.191,.32)*exp(-abs(y9-1.22)*2.36);
     light+=vec3(.17,.28,.37)*smoothstep(2.,21.,y9)*(.5+.5*key);
     light+=vec3(.33,.51,.63)*sweep*exp(-abs(y9-4.)*.23);
     if(style.x==5.)light=vec3(1.);
     glow=vec3(.047,.154,.219)*pow(edge,3.)*spec;
    }
    // A compact clear-sky / tunnel specular lobe with Schlick Fresnel.
    vec3 L=normalize(vec3(-sign(wp.x-cameraPosition.x)*.59,.77,.48*sin(s*.39)));
    vec3 H=normalize(V+L);
    float nh=clamp(dot(N,H),0.,1.),a=max(.065,rough*rough);
    float z=1.+nh*nh*(a*a-1.);
    vec3 f0=mix(vec3(.04),colour,spec);
    vec3 fres=f0+(1.-f0)*pow(1.-clamp(dot(V,H),0.,1.),5.);
    glow+=min(vec3(.44),fres*(.068*a*a/(z*z+.001)))*light*max(dot(N,L),0.);
    vec3 result=colour*light+glow;
    if(lum>0.){
     float pulse=lum>7.?.34+.66*smoothstep(.75,.95,cos(clock9*3.1)):1.;
     result+=colour*lum*pulse;
    }
    float fog=1.-exp(-distance9*distance9*(tube?.000139:.000052)*(1.+rain9*.49));
    vec3 mist=tube?mix(vec3(.022,.098,.144),vec3(.075,.067,.067),smoothstep(0.,62.,min(s-2256.,2736.-s))):vec3(.035,.099,.149);
    if(tube){
     float entrance=smoothstep(2208.,2256.,s)*(1.-smoothstep(2256.,2292.,s));
     float exit9=smoothstep(2695.,2736.,s)*(1.-smoothstep(2736.,2776.,s));
     fog+=.19*max(entrance,exit9)*smoothstep(10.,68.,distance9)*(1.-fog);
     // A short, clear pocket in front of the portal. The normal tunnel
     // attenuation takes over beyond the first two bays and inside.
     float outside=1.-smoothstep(2205.,2256.,-cameraPosition.z-lap9);
     float facade=outside*(1.-smoothstep(2262.,2280.,s));
     float air9=1.-exp(-distance9*distance9*.000029*(1.+rain9*.46));
     fog=mix(fog,air9,facade*(1.-smoothstep(158.,201.,distance9)));
    }
    if(!tube){
     float haze=exp(-abs(wp.y+1.)*.22)*smoothstep(18.,86.,distance9);
     mist+=vec3(.031,.065,.09)*haze;
     fog*=mix(.57,.84,1.-air);
     if(style.x==5.)fog*=.82;
    }
    result=mix(result,mist,fog);
    gl_FragColor=vec4(max(result,vec3(.0001)),1.);
    #include <colorspace_fragment>
   }`
 })
}

// Independent sea-level reflection. The asphalt mirror tilts with the car,
// so projecting its pixels onto the bay would make the horizon climb.
function harborWater(root,bay,uniforms){
 const eye=new T.PerspectiveCamera(),vp=new T.Matrix4(),ray=new T.Vector3(),up=new T.Vector3()
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
 const u={...uniforms,echo9:{value:target.texture},mirror9:{value:vp},hasEcho9:{value:0},
  piers9:{value:harborTowers.map(a=>new T.Vector2(X(a),a))}}
 const material=new T.ShaderMaterial({
  uniforms:u,vertexShader:`
   varying vec3 p;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));
   }`,
  fragmentShader:`
   uniform sampler2D echo9,nr9;
   uniform mat4 mirror9;
   uniform vec2 piers9[5];
   uniform float hasEcho9,clock9,lap9,rain9,level9;
   varying vec3 p;
   void main(){
    vec2 sea=p.xz+vec2(0.,lap9);
    vec3 incoming=normalize(p-cameraPosition);
    float d=distance(p,cameraPosition);
    vec2 phase=vec2(.21,-.37)*clock9;
    vec2 swell=texture2D(nr9,fract((sea+phase)*vec2(.021,.055))*.491+.004).rg-.5;
    swell+=.56*(texture2D(nr9,fract((sea.yx-phase*.83)*vec2(.093,.14))*.491+.004).gr-.5);
    float wave=.7*sin(sea.x*.96+sea.y*2.15+clock9*1.21+.53*sin(sea.y*.84));
    wave+=.39*cos(sea.x*.77-sea.y*3.1+clock9*.73);
    vec2 normal=(swell*.49+vec2(.074*wave,.104*wave))*(1.+rain9*.28);
    vec3 N=normalize(vec3(normal.x,1.,normal.y));
    vec3 r=reflect(incoming,N);
    float fres=pow(1.-clamp(-dot(incoming,N),0.,1.),3.);
    vec3 image=mix(vec3(.027,.079,.118),vec3(.113,.198,.246),fres);
    if(hasEcho9>.5){
     vec4 clip=mirror9*vec4(p,1.);
     vec2 st=clip.xy/max(.01,clip.w)*.5+.5;
     st+=normal*vec2(.048,.151)*clamp(54./d,.23,1.);
     vec2 edge=min(st,1.-st);
     vec3 echo=texture2D(echo9,st).rgb;
     if(level9>1.5){
      vec2 spread=vec2(.0022,.0081);
      echo=echo*.58+.21*(texture2D(echo9,st-spread).rgb+texture2D(echo9,st+spread).rgb);
     }
     image=mix(image,echo,smoothstep(.002,.066,min(edge.x,edge.y)));
    }
    vec3 water=mix(vec3(.006,.038,.061)+vec3(.013,.031,.042)*wave,image,.39+.51*fres);
    float delta=distance(r,normalize(vec3(.26,.185,-1.)));
    water+=vec3(.44,.67,.91)*(.37*exp(-delta*8.)+1.67*exp(-delta*46.));
    float foam=0.,shadow=0.;
    for(int i=0;i<5;i++){
     vec2 q=vec2(abs(sea.x-piers9[i].x)-13.25,sea.y+piers9[i].y);
     float radius=length(max(abs(q)-vec2(2.59,3.21),0.));
     foam=max(foam,(1.-smoothstep(.0,1.08,radius+.42*wave))*(.5+.5*sin(radius*17.-clock9*3.+wave)));
     shadow=max(shadow,exp(-.39*radius));
    }
    water*=1.-.55*shadow;
    water+=vec3(.16,.33,.365)*foam;
    // Low air layer follows the water instead of the summit of the road.
    float haze=smoothstep(29.,155.,d)*(.82+.097*wave);
    water=mix(water,vec3(.056,.136,.178),haze);
    gl_FragColor=vec4(max(water,vec3(.002)),1.);
    #include <colorspace_fragment>
   }`
 })
 const sea=mesh(root,new T.PlaneGeometry(464,836),material,0,-2,-1004)
 sea.rotation.x=-pi/2;sea.name='R9/Sea'
 const sky=nightDome.clone();sky.visible=false;bay.add(sky)
 function reflect(local,q){
  u.hasEcho9.value=0
  if(!q||local<520||local>1392||!city.visible)return
  const w=q===2?576:320
  if(target.width!==w)target.setSize(w,w*9/16)
  eye.position.copy(C.position);eye.position.y=-4-C.position.y
  C.getWorldDirection(ray);ray.y*=-1
  up.set(0,1,0).applyQuaternion(C.quaternion)
  eye.up.set(-up.x,up.y,-up.z)
  eye.lookAt(ray.add(eye.position))
  eye.projectionMatrix.copy(C.projectionMatrix)
  eye.projectionMatrix.elements[0]*=.89;eye.projectionMatrix.elements[5]*=.89
  eye.updateMatrixWorld()
  vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const dest=R.getRenderTarget()
  try{
   root.updateMatrixWorld(true)
   sky.visible=true
   uniforms.under9.value=1
   R.setRenderTarget(target);R.render(bay,eye)
   u.hasEcho9.value=1
  }finally{R.setRenderTarget(dest);sky.visible=false;uniforms.under9.value=0}
 }
 return {sea,reflect,target}
}

function tunnelPanel({type,index},front){
 const long=type==='portal'||type==='city'
 const map=tex(long?1536:384,288,(g,w,h)=>{
  g.fillStyle=type==='city'?'#075446':type==='exit'?'#018661':'#0d2028'
  g.fillRect(0,0,w,h)
  g.textAlign='center'
  g.fillStyle='#e7fcf6'
  if(type==='arrow'){
   g.fillStyle='#64ffac'
   g.beginPath()
   for(const [x,y] of [[-21,-91],[21,-91],[21,17],[72,-34],[101,-6],[0,98],[-101,-6],[-72,-34],[-21,17]])
    g.lineTo(w/2+x,h/2+y)
   g.fill()
   g.fillStyle='#00141e66'
   for(let j=0;j<h;j+=11)g.fillRect(0,j,w,3)
  }else if(type==='exit'){
   g.font='900 83px sans-serif';g.fillText('非常口',192,112)
   g.font='bold 83px Arial';g.fillText(index>0?'EXIT ›':'‹ EXIT',192,226)
  }else if(type==='station'){
   g.fillStyle='#ffad54';g.fillRect(0,0,w,88)
   g.fillStyle='#142332';g.font='bold 65px Arial';g.fillText('T2',192,66)
   g.fillStyle='#ecfff9';g.font='bold 167px Arial';g.fillText(String(index).padStart(2,'0'),192,243)
  }else{
   const portal=type==='portal'
   g.strokeStyle=portal?'#9aeaff':'#ceffed';g.lineWidth=7
   g.beginPath();g.roundRect(11,10,w-22,h-20,25);g.stroke()
   g.fillStyle=portal?'#94efff':'#e5fff4';g.font='bold 140px Arial'
   g.fillText(portal?'T2':'4',184,196)
   g.fillRect(344,37,5,211)
   g.font='bold 98px sans-serif';g.fillText(portal?'奥多摩トンネル':'赤坂　出口',911,115)
   g.font='bold 83px Arial';g.fillText(portal?'METRO  TUNNEL      480 m':'AKASAKA    ↑',911,222)
  }
 })
 map.anisotropy=4
 const mat=new T.MeshBasicMaterial({map,toneMapped:false,fog:!front,transparent:front,depthWrite:!front})
 return mat
}

// Sweep a round wire between the *original* sockets. A single quad covers
// the projected diameter and the reconstruction filter. No extra pass or
// global change to TAA. Evaluate the distance in the current target's pixels
// (the road mirror, the water, the probe and the main view differ in size).
function stayMaterial(rain){
 const rect={value:new T.Vector4()},stable={value:0}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{rect,stable,rain},
  vertexShader:`
   uniform vec4 rect;
   uniform float stable;
   varying vec3 line;
   varying float scale;
   void main(){
    mat4 tx=modelViewMatrix*instanceMatrix;
    vec3 a=(tx*vec4(0.,-.5,0.,1.)).xyz,b=(tx*vec4(0.,.5,0.,1.)).xyz;
    // Clip the axis before projecting it. An endpoint can pass behind
    // the camera while the other endpoint is still on the screen.
    if(max(-a.z,-b.z)<.081){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(a.z>-.081)a=mix(a,b,(-.081-a.z)/(b.z-a.z));
    if(b.z>-.081)b=mix(b,a,(-.081-b.z)/(a.z-b.z));
    vec4 A=projectionMatrix*vec4(a,1.),B=projectionMatrix*vec4(b,1.);
    // Attenuate subpixel jitter on this transparent pass. Its depth
    // is the scenery behind the wire in the temporal history.
    vec2 shift=projectionMatrix[2].xy*(.72*stable);
    A.xy+=shift*A.w;B.xy+=shift*B.w;
    vec2 u=(A.xy/A.w*.5+.5)*rect.zw+rect.xy;
    vec2 v=(B.xy/B.w*.5+.5)*rect.zw+rect.xy;
    vec2 d=v-u;
    vec2 normal=vec2(-d.y,d.x)/max(.0001,length(d));
    line=vec3(normal,-dot(normal,u));
    scale=.5*rect.w*projectionMatrix[1][1]*length(tx[0].xyz);
    vec4 clip=mix(A,B,position.y+.5);
    float width=scale/clip.w;
    // The projected width is convex along the segment. Expand both
    // ends enough to include the last partially covered pixel.
    clip.xy+=normal*position.x*(max(1.52,width)+2.12)*2./rect.zw*clip.w;
    gl_Position=clip;
   }`,
  fragmentShader:`
   uniform float rain;
   varying vec3 line;
   varying float scale;
   void main(){
    float depth=1./gl_FragCoord.w;
    float width=scale/depth;
    float diameter=max(1.52,width);
    float x=dot(line,vec3(gl_FragCoord.xy,1.));
    float pixel=.54*dot(abs(line.xy),vec2(1.));
    float coverage=1.-smoothstep(-pixel,pixel,abs(x)-.5*diameter);
    // Reduce contrast with distance instead of dropping samples or
    // drawing every cable as a bright, equally wide stripe.
    float opacity=coverage*min(1.,.43+.57*width/diameter);
    float rim=clamp(x/diameter*2.,-1.,1.);
    float cylinder=sqrt(max(0.,1.-rim*rim));
    float light=mix(.82,.43+.53*cylinder+.16*rim,smoothstep(1.3,4.,width));
    float fog=1.-exp(-depth*depth*.000052*(1.+rain*.49));
    vec3 c=mix(vec3(.29,.57,.74)*light,vec3(.035,.099,.149),fog*.75);
    gl_FragColor=vec4(c,opacity*(1.-smoothstep(158.,326.,depth)));
    #include <colorspace_fragment>
   }`
 })
 material.forceSinglePass=true
 material.onBeforeRender=(renderer,scene,eye)=>{
  renderer.getCurrentViewport(rect.value)
  stable.value=Number(eye===C&&weather.temporal.active&&weather.temporal.options.taa)
 }
 return material
}

function buildWaterfront(){
 const query=new URLSearchParams(location.search)
 if(!route8||!R.isWebGLRenderer||R.capabilities.maxTextures<14||R.capabilities.maxTextureSize<3232||
    ['r9','r3','shinjuku','bake'].some(k=>query.get(k)==='0'))return null
 const root=group(city),bay=group(root),tube=group(root)
 root.name='R9/Waterfront';bay.name='R9/Tokyo Bay';tube.name='R9/Metro Tunnel';root.visible=false
 const moving=typeof life50!=='undefined'&&life50&&typeof buildHarbour50==='function'
 const passages=typeof life50!=='undefined'&&life50&&typeof buildMetro50==='function'
 const layout9=waterfrontLayout(moving,passages)
 const atlas={value:null},enabled={value:0}
 const beams=()=>Array.from({length:3},()=>new T.Vector4(0,0,0,0))
 const incoming50={lamps:beams(),axes:beams()}
 const u={lamps50:{value:incoming50.lamps},axes50:{value:incoming50.axes},lap9:{value:0},clock9:{value:0},rain9:{value:0},level9:{value:0},under9:{value:0},
  patina:{value:detailV3},nr9:{value:detailV3}}
 const hardware=harborMaterial(u),imported=harborMaterial(u)
 imported.defines={R9_MODEL:1}
 const crane=moving?harborMaterial(u):null
 if(crane)crane.defines={R9_MODEL:1,QUAY50:1}
 const stays=query.get('r10')==='0'||query.get('stays')==='0'?null:stayMaterial(u.rain9)
 if(stays)hardware.defines={FILTER_QUAY:1}
 const batches=[],glints=[],plates=[],signs=new Map()
 let ready=false,failed=false,water,models,haze,local=0
 const preparedPasses=[0,0],harbourSamples=[]
 const prepared=prepareDistrict(async()=>{
  try{
   const [pack,field]=await Promise.all([readDistrict('waterfront',true),readShinjukuLight(9)])
   for(const name of ['Saddle','Beacon','Portainer','Feeder','Derrick','Turbine','Refuge','Caisson']){
    const item=pack[name]
    if(!item?.index?.count||!item.attributes.finishData||!Number.isFinite(item.boundingSphere.radius))throw Error('Missing waterfront module '+name)
   }
   const units=new Map()
   for(const obj of layout9.parts){
    // Keep the entire skyline in front of the driver, including in the
    // water. Group the bay into three 256 m stretches, centred at 736,
    // 992 and 1248 m. The enclosed tunnel can still use shorter cells.
    const a=-obj.m[14],chunk=a<1600?736+256*Math.floor((a-608)/256):Math.floor(a/64)*64+32
    const id=[obj.key,chunk,obj.tier].join('/')
    if(!units.has(id))units.set(id,{key:obj.key,chunk,tier:obj.tier,parts:[]})
    units.get(id).parts.push(obj)
   }
   const primitives={box:cube,pipe:new T.CylinderGeometry(.5,.5,1,6)}
   const mat=new T.Matrix4(),rgb=new T.Color()
   for(const [id,{key,chunk,tier,parts}] of units){
    const stay=stays&&key==='pipe'&&chunk<1600&&tier===0
    const src=stay?plane:primitives[key]||pack[key],g=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(src.attributes))g.setAttribute(name,attr)
    g.setIndex(src.index)
    const detail=new T.InstancedBufferAttribute(new Float32Array(4*parts.length),4)
    g.setAttribute('spec9',detail)
    const rig=crane&&key==='Portainer'
    if(rig)g.setAttribute('trolley50',new T.InstancedBufferAttribute(new Float32Array(2*parts.length),2))
    const o=new T.InstancedMesh(g,rig?crane:stay?stays:pack[key]?imported:hardware,parts.length)
    if(stay)o.renderOrder=-3
    o.name='R9/'+id
    parts.forEach(({m,c,f,k},i)=>{
     o.setMatrixAt(i,mat.fromArray(m))
     if(!pack[key])o.setColorAt(i,rgb.setHex(c))
     detail.setXYZW(i,f,k,f===2?.66:.03,hill(-m[14]))
    })
    o.computeBoundingSphere()
    const port=chunk<1600
    const forward=port?Infinity:tier===2?78:tier?112:217
    const back=port?336:Math.min(forward,210)
    batches.push({o,chunk,tier,forward,back,port,key})
    ;(port?bay:tube).add(o)
   }
   for(const entry of layout9.signs){
    const {p,w,h,angle,type,index,a}=entry,front=a<2256
    const id=(front?'mouth/':'')+type+index
    if(!signs.has(id))signs.set(id,tunnelPanel(entry,front))
    const o=mesh(tube,plane,signs.get(id),...p)
    o.rotation.y=angle;o.scale.set(w,h,1);o.name='R9/Sign/'+type
    plates.push({o,a,front})
   }
   for(const {a,p,c,w,h,power,berth,anchor} of layout9.glows){
    const o=halo(a<1600?bay:tube,c,...p,w,h)
    glints.push({o,a,power,red:c===0xff491b,berth,anchor:anchor&&new T.Vector3(...anchor)})
   }
   // Tie the concrete head to the Okutama cutting. The lip is completely
   // outside the travelled envelope and behind the face of the sign.
   const bluff=new T.InstancedMesh(crag,rock,13)
   bluff.name='R9/Portal cliff'
   for(let j=0;j<13;j++){
    const t=j-6,a=2267+2.2*sin(1.86*t)
    const m=new T.Matrix4().compose(
     new T.Vector3(X(2256)+t*5.16,hill(2256)+17.89+1.48*cos(t*1.7),-a),
     new T.Quaternion().setFromEuler(new T.Euler(.16*sin(t),t*.71,.16*cos(t))),
     new T.Vector3(8.13,5.63+1.73*cos(2*t),7.6))
    bluff.setMatrixAt(j,m)
   }
   bluff.computeBoundingSphere()
   tube.add(bluff)
   // The road mesh is streamed to 196 m. Close the vanishing point with
   // the same fog as the far walls, then reveal the real exit gradually.
   haze=mesh(tube,plane,new T.MeshBasicMaterial({fog:false,toneMapped:false,
    transparent:true,depthWrite:false}),0,0,0)
   haze.name='R9/Tunnel haze'
   haze.scale.set(21.86,9.3,1)
   haze.renderOrder=-2
   water=harborWater(root,bay,u)
   models=pack;atlas.value=field;enabled.value=1;ready=true
   // Loading may have completed after a pooled section was already placed.
   for(const {p} of blocks)if([1,3].includes(zone(p.dist)))p.dist=null
   layout(mode==='home'?0:d)
  }catch(e){ready=false;root.visible=false;enabled.value=0;failed=true;console.warn('Standard bridge and tunnel',e)}
  finally{layout9.parts.length=layout9.glows.length=layout9.signs.length=0}
 })
 function place(distance){
  if(!ready)return
  const base=districtOrigin(distance),q=metro.quality
  local=distance-base
  const coast=clamp(Math.min((local-536)/146,(1398-local)/170),0,1)
  nightDome.material.uniforms.coast.value=coast*coast*(3-2*coast)
  root.visible=local>=416&&local<1664||local>=2016&&local<2800
  if(!root.visible)return
  root.position.z=-base
  bay.visible=water.sea.visible=local<1664;tube.visible=!bay.visible
  haze.visible=local>2102&&local<2640
  if(haze.visible){
   const far=Math.min(local+157,2735),k=tubeWarmth(far),a=clamp((2640-local)/76,0,1)
   haze.position.set(X(far),hill(far)+4.47,-far)
   haze.material.color.setRGB(.022+.053*k,.098-.031*k,.144-.077*k)
   haze.material.opacity=a*a*(3-2*a)
  }
  u.lap9.value=base;u.level9.value=q
  u.nr9.value=metro.normals||detailV3
  for(const {o,chunk,tier,forward,back} of batches){
   const gap=chunk-local
   o.visible=q>=tier&&gap<=forward&&gap>=-back
  }
  for(const {o,a,front} of plates){
   const gap=a-local
   o.visible=gap<(front?197:183)&&gap>-73
   if(front&&o.visible){
    const t=clamp((197-gap)/65,0,1)
    o.material.opacity=t*t*(3-2*t)*Math.exp(-(Math.max(0,gap-12)**2)*.000045*(1+u.rain9.value*.46))
   }
  }
  warningLights(clock)
 }
 function warningLights(time,q=metro.quality){
  for(const {o,a,power,red} of glints){
   const gap=Math.abs(a-local),range=q===0?57:q===1?89:127
   o.visible=gap<range
   if(o.visible)o.material.opacity=power*(red?.65+.35*cos(time*3.1):1)*Math.min(1,(range-gap)*.05)
  }
 }
 function update(){
  if(!ready||!root.visible||mode!=='play'&&!(moving&&mode==='photo'))return
  u.clock9.value=moving&&mode==='photo'?tokyo50.scene.time:clock;u.rain9.value=weather.u.wet.value
  if(moving&&mode==='photo')warningLights(u.clock9.value)
  if(bay.visible)water.reflect(local,metro.quality)
 }
 function prime(){
  const hdr=Number(weather.hdr),warmed=preparedPasses[hdr]
  if(warmed>=2||!ready||!R.compile)return
  const dest=R.getRenderTarget()
  try{
   const group9=new T.Group()
   const sample=[]
   if(!warmed){
    // The sea pass has no scene fog, including for the warning lights.
    group9.traverse=visit=>{visit(glints[0].o);harbourSamples.forEach(visit)}
    R.setRenderTarget(reflection);R.compile(group9,C,bay)
    // The moving cranes use their own material. The wake and both
    // cargo variants are also seen in the sea pass without fog.
    if(moving)sample.push(batches.find(b=>b.key==='Portainer').o,...harbourSamples)
    sample.push(batches.find(b=>b.key==='Beacon').o,batches.find(b=>b.key==='box').o,
     batches.find(b=>b.port&&b.key==='pipe'&&!b.tier).o,water.sea,tube.getObjectByName('R9/Portal cliff'),plates[0].o,haze)
    for(const material of signs.values())R.initTexture?.(material.map)
   }else{
    // The first distant slopes enter the frustum while still on the
    // bridge. Prepare all four material variants before the race starts.
    if(!okutama?.ready)return
    const {land,floor,crowns}=okutama.chunks[0]
    sample.push(land,floor,crowns)
    const bank=spans.find(({p})=>p.userData.bank!==undefined)
    bank?.p.traverse(o=>{if(o.isMesh)sample.push(o)})
    const sign=okutama.root.children.find(o=>o.isInstancedMesh)
    if(sign)sample.push(sign)
   }
   preparedPasses[hdr]++
   group9.traverse=visit=>sample.forEach(visit)
   R.setRenderTarget(reflection);R.compile(group9,C,S)
   if(!weather.hdr){R.setRenderTarget(null);R.compile(group9,C,S)}
  }finally{R.setRenderTarget(dest)}
 }
 return {root,bay,tube,moving,harbourSamples,passages,incoming50,batches,glints,prepared,place,prime,update,atlas,enabled,lights:layout9.lights,
  get water(){return water},get models(){return models},get ready(){return ready},get failed(){return failed}}
}
