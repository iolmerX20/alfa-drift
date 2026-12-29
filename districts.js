// R8. One layout in first-lap metres, shared by the light baker and the game.
// Neither the pit lane nor the two laps are separate copies of the scenery.
function districtFrame(a,s,r,u=0,h=0,half=8){
 const side=t=>X(t)+(s>0?pitOffset(t):0)
 const lo=a-half,hi=a+half
 const m=(side(hi)-side(lo))/(2*half),mid=(side(hi)+side(lo))*.5
 const g=(hill(hi)-hill(lo))/(2*half),y=(hill(hi)+hill(lo))*.5
 return new T.Matrix4().set(-s*m,0,-s,mid+s*(r-m*u),
  -s*g,1,0,y+h-s*g*u, s,0,0,-a+s*u, 0,0,0,1)
}

// The two advertising grids are offset by 32 m. Keep their respective
// cantilevers clear even on a one-lap restart from the two-lap race.
function districtPoster(a,s){
 for(const lap of [0,LAP]){
  const i=(a+lap-32)/48
  if(i<0||!Number.isInteger(i)||pitAt(a)!==undefined)continue
  const side=i%2?-1:1
  if(s===(cityBank(a,side)>=0?-side:side))return true
 }
 return false
}
function districtEdge(a,s){
 // Low skyline beyond the last corner. Keep the 624 m office on the left.
 return s===1?a>=592:a>=640
}
function districtBlade(a,s){return a===32&&s===-1}
function districtLots(add){
 // East and west use independent shop sequences. Leave space behind
 // the approach to both ends of the pit lane, including the overhead sign.
 const shop=[
  [3,8,1,10,7, 5,0,9,2,6,3,11,4,8,7,2,10,1,3,9,6,2,0,11,1,5,7,4,9],
  [1,11,5,0,2, 8,3,1,11,5,7,2,9,0,4,10,8,6,3,2,1,11,4,7,10,0,6,8,3]]
 for(let a=0;a<=656;a+=16)for(const s of [-1,1]){
  if(a===80){
   // The R2 gateway owns 80–88. Close the other half of the same pool cell.
   add('sleeve',76,districtFrame(76,s,9.756,0,0,4),2)
   add('gateway',76,districtFrame(76,s,12.846,0,0,4),2)
   add('floorLoft',80,districtFrame(80,s,14.4,0,4.48),2)
   add('tower',80,districtFrame(80,s,15.2,0,8.13),2)
   add('gallery',80,districtFrame(80,s,15.49),2)
   continue
  }
  if(a>80&&a<280)continue
  const i=a/16,e=Number(s>0),k=i<5?i:i-13
  const bank=cityBank(a,s),poster=districtPoster(a,s),blade=districtBlade(a,s)
  const pit=s>0&&a>=320&&a<=512
  const tile=bank>=0?12+bank:shop[e][k]
  const lot=(key,r=14.16,u=0,h=0)=>add(key,a,districtFrame(a,s,r,u,h),tile)
  lot('barrier',9.756);lot('railFar',9.756);lot('railFine',9.756)
  const plaza=districtEdge(a,s)
  const high=poster||blade||a===16||a===544
  if(!pit||a<384||a>448){
   const code=high?2:(i+e+Math.floor(i/3))%2
   // The right-hand lamp at 329.3 m covered the arrow at 332.
   // Keep both fixtures and their glow clear even from the outer lane.
   const byEntry=pit&&a===336
   const offset=byEntry?1.8:pit&&a===352?2.45:high?-5.9:6.7
   lot('lamp'+code,byEntry?13.5:11.755,offset*s)
   if(!plaza&&!pit)lot('posts',11.182)
  }
  if(plaza){lot('quay',14.88);continue}
  const setback=poster?2.54:blade?1.67:pit?1.14:0
  const depth=pit?16.05:14.16+[0,.49,.98,.14,.68,.21,.03][(i*5+e*3)%7]
  const type=[0,3,4].includes(tile)?0:[2,5,7].includes(tile)?2:tile===10?3:1
  const canopy=!pit&&!poster&&!blade&&bank<0&&[0,48,304,352,368,496,560].includes(a)
  const corner=!poster&&!pit&&((a===304&&s<0)||(a===560&&s>0))
  const lobby=a===464&&s===-1
  if(setback)lot('setback',depth)
  if(lobby)lot('entrance',depth)
  else{
   lot(bank>=0?'bank':['bistro','gallery','konbini','arcade'][type],depth)
   lot(bank>=0?'bankGlass':'glazing',depth)
  }
  if(bank>=0)lot(bank===1?'redDoor':'whiteDoor',depth,bank===1?.85:0)
  if(blade)lot('sunblade',13.05)
  if(canopy)lot('arcLight',depth+.08)
  if(corner)lot('rotunda',depth+.49)
  if(!pit&&!lobby&&bank<0&&!canopy&&!poster&&!blade){
   if(type===0)lot('lanterns',depth)
   else if(type===2)lot('vend',12.649,5.55)
   else lot('planter',12.526,-5.976)
  }
  if(!pit&&!blade&&!corner&&!canopy)lot('utilities',depth+setback)
  if(!high&&!pit&&!canopy)lot('utilitySmall',depth)
  let floors=2+((3*i+e+Math.floor(i/5))%4)
  if(a>=544)floors=Math.max(1,4-Math.floor((a-544)/22)-e)
  const style=['Night','Loft','Mansion','Night'][type]
  for(let f=0;f<floors;f++)lot('floor'+style,depth+setback+(f>=3?.46:0),0,4.48+f*3.65)
  if(a<560||(a===576&&s<0))lot(type===3?'towerRed':'tower',depth+.81+setback,0,4.48+floors*3.65)
 }
}

// Stable against an arbitrarily large forward step or a switch to the rear
// camera. Every switch of origin is in an intervening, unmodified district.
function districtOrigin(distance){return laps===2&&distance>LAP-400?LAP:0}
// The city is now lit continuously across the timing line. Keep the
// existing R9 origin for streaming, a lap-aligned origin for R3 and R4.
function fieldOrigin(distance){
 return route10?.ready?(distance>=LAP?LAP:0):districtOrigin(distance)
}
function districtPresence(s){
 if(route10?.ready)return route9.ready||s<752||s>=1240&&s<2336||s>=2560
 if(route9?.ready)return s>=-160&&s<2800
 return s>=-160&&s<752||s>=1240&&s<2336
}
function districtAmount(s){
 const fade=(a,b)=>{const u=Math.max(0,Math.min(1,(s-a)/(b-a)));return u*u*(3-2*u)}
 // The timing line has full lighting on both sides even before the
 // waterfront arrives. A missing R9 still uses the stock bay and tunnel.
 if(route10?.ready)return route9.ready?1:
  1-fade(648,672)+fade(1376,1400)*(1-fade(2232,2256))+fade(2728,2752)
 if(route9?.ready)return fade(-8,8)*(1-fade(2728,2752))
 return fade(-8,8)*(1-fade(648,672))+fade(1376,1400)*(1-fade(2232,2256))
}

// The extra modules have a built-in fallback, independent of R2.
function buildDistricts(){
 if(!R.isWebGLRenderer||new URLSearchParams(location.search).get('r8')==='0')return null
 const parts=prepareScene(async()=>{
  try{
   const pack=await readDistrict('west-gate',true)
   for(const name of ['sunblade','arcLight','quay','chevronL','chevronR']){
    const g=pack[name]
    if(!g?.attributes.uv||!g.attributes.fixtureLight||!g.index.count||!Number.isFinite(g.boundingSphere.radius))
     throw Error('Invalid R8 module '+name)
   }
   return pack
  }catch(e){console.warn('Using standard signs',e);return null}
 })
 return {parts}
}

// Put the last right-hand fixture beyond the hilltop entrance arrow.
// Use precisely the same station for the housing and its light.
function okutamaLampAt(a,side){return a+(a===1904&&side>0?14.6:6.7)}
function okutamaLampEdge(a,t,side){
 return side>0?pitOffset(t)+(a===1904?2.1:0):0
}
function okutamaWarm(a,s){
 return (a>=1472&&a<=1584&&s>0)||(a>=1860&&a<1952&&s<0)||a>=2160
}
function districtSources(){
 const all=shinjukuSources(districtLots)
 function fixture(type,a,x,y,color,power,reach,w,h,oldBay=false){
  const side=Math.sign(x)
  const p=[X(a)+x,hill(a)+y,-a]
  const u=[0,0,w*side],v=type==='lamp'?[-side*h,0,0]:[0,h,0]
  all.push({type,at:a,side,p,u,v,color,power,reach,oldBay})
 }
 for(let a=1376;a<2256;a+=16)for(const side of [-1,1]){
  const t=okutamaLampAt(a,side)
  const rgb=okutamaWarm(a,side)?[1,.51,.19]:[.39,.81,1]
  fixture('lamp',t,side*9.8+okutamaLampEdge(a,t,side),7.51,rgb,124,23,.27,.66)
 }
 for(const [a,s] of mountainBanks)fixture('window',a,s*15.46,3.04,[1,.63,.36],148,23,7,1.81)
 for(const a of [416,2000])for(const offset of [-12,-4,4,12])
  fixture('lamp',a+offset,12.42,4.13,a===416?[.44,1,.92]:[1,.61,.25],43,13,1.2,.27,true)
 return all
}

// The last two columns store centre X, elevation, tangent and flare as
// pairs of big-endian bytes. Interpolate the bytes before decoding.
function districtShader(){
 return `
 #ifndef R8_BASIS
 #define R8_BASIS 1
 uniform float r8Fade;
 uniform sampler2D r8Map;
 ${route9?`
 #define R9_BASIS 1
 uniform float r9On;
 uniform sampler2D r9Map;
 float r9Mix(float s){
  return r9On*(smoothstep(648.,672.,s)*(1.-smoothstep(1376.,1400.,s))+smoothstep(2232.,2256.,s));
 }
 float r9Long(float s){return (s<1800.?s-640.:s-1440.)/1344.;}
 float r9Shadow(float s,float x){
  float v=s-.39*x;
  float tower=752.+144.*clamp(floor((v-752.+72.)/144.),0.,3.);
  float t=min(abs(v-1312.),abs(v-tower));
  return smoothstep(676.,704.,s)*(1.-smoothstep(1328.,1368.,s))*(1.-smoothstep(1.46,3.98,t));
 }
 float r9Warm(float s){return smoothstep(0.,72.,min(s-2256.,2736.-s));}
 float r9Tube(float s){return smoothstep(2224.,2277.,s)*(1.-smoothstep(2700.,2752.,s));}
 `:''}
 ${route10?`
 #define R10_BASIS 1
 uniform float r10On,r10End;
 uniform vec4 r10Job,r10Axis;
 vec2 r10Car(vec3 p){
  return mat2(r10Axis.w,r10Axis.z,-r10Axis.z,r10Axis.w)*(p.xz-r10Axis.xy);
 }
 uniform sampler2D r10Map;
 float r10Local(float s){return r10On>0.&&s>3120.?s-3200.:s;}
 float r10City(float s){return s<128.?s+3200.:s;}
 float r10Mix(float s){
  float t=r10City(s);
  float apron=1.-smoothstep(24.,36.,min(abs(s-416.),abs(s-2000.)));
  return r10On*max(apron,smoothstep(2728.,2752.,t)*(1.-smoothstep(3192.,3208.,t)));
 }
 float r10Long(float s){return (s>360.&&s<472.?s+136.:s>1944.&&s<2056.?s-1368.:r10City(s)-2712.)/672.;}
 `:''}
 float r8Weight(float s){
  #ifdef R10_BASIS
   if(r10On>0.){
    if(r9On>0.)return r8Fade;
    return r8Fade*(1.-smoothstep(648.,672.,s)+
     smoothstep(1376.,1400.,s)*(1.-smoothstep(2232.,2256.,s))+smoothstep(2728.,2752.,s));
   }
  #endif
  #ifdef R9_BASIS
   if(r9On>0.)return r8Fade*smoothstep(-8.,8.,s)*(1.-smoothstep(2728.,2752.,s));
  #endif
  return r8Fade*(smoothstep(-8.,8.,s)*(1.-smoothstep(648.,672.,s))+
   smoothstep(1376.,1400.,s)*(1.-smoothstep(2232.,2256.,s)));
 }
 float r8Long(float s){return (s<1024.?s+16.:s-656.)/1616.;}
 vec2 r8Pair(float s,float column){
  vec4 raw;
  #ifdef R10_BASIS
   s=r10Local(s);
   if(r10Mix(s)>.5)
    raw=texture2D(r10Map,vec2(column/98.,r10Long(s)));
   else
  #endif
  #ifdef R9_BASIS
   if(r9On>0.&&((s>662.&&s<1388.)||s>2244.))
    raw=texture2D(r9Map,vec2(column/98.,r9Long(s)));
   else
  #endif
   raw=texture2D(r8Map,vec2(column/98.,r8Long(s)));
  return (raw.rb*256.+raw.ga)*(1./257.);
 }
 vec2 r8Axis(float s){return r8Pair(s,96.5)*vec2(128.,64.)-vec2(64.,0.);}
 vec2 r8Verge(float s){return r8Pair(s,97.5)*vec2(2.,8.)-vec2(1.,0.);}
 float r8Bed(float s){return s>505.&&r8Fade>0.?r8Axis(s).y:0.;}
 #endif`
}
