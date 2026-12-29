// R10. A single set of station-space drawings drives the mesh batches,
// first-bounce lighting and road probes. The origin only moves off camera.
function streetKit10(){
 const parts=[],lights=[],panels=[],glints=[]
 const v=(...p)=>new T.Vector3(...p),pt=(a,x,y)=>v(X(a)+x,hill(a)+y,-a)
 function part(key,m,c=0,f=0,k=0,tier=0,zone='core'){
  parts.push({key,m:m.toArray(),c,f,k,tier,zone})
 }
 const pose=(a,x,y,yaw=0)=>new T.Matrix4().makeRotationY(yaw).setPosition(pt(a,x,y))
 const lot=(a,s,r,y=0)=>districtFrame(a,s,r,0,y,8)
 const at=(m,x,y,z)=>m.clone().multiply(new T.Matrix4().makeTranslation(x,y,z))
 function box(m,c,f,x,y,z,w,h,d,k=0,tier=0,zone='core'){
  part('box',at(m,x,y,z).scale(v(w,h,d)),c,f,k,tier,zone)
 }
 function run(c,f,l,r,x,y,w,h,k=0,tier=0,zone='core'){
  const lo=pt(l,x,y),hi=pt(r,x,y)
  const m=new T.Matrix4().makeBasis(v(w,0,0),v(0,h,0),lo.clone().sub(hi))
  part('box',m.setPosition(lo.lerp(hi,.5)),c,f,k,tier,zone)
 }
 function pane(m,x,y,z,w,h){
  part('pane',at(m,x,y,z).scale(v(w,h,1)),0x4c8296,0,0,0,'glass')
 }
 function panel(m,x,y,z,w,h,type,index=0){
  panels.push({m:at(m,x,y,z).scale(v(w,h,1)).toArray(),type,index})
 }
 function lamp(m,type,x,y,z,w,h,color,power,reach,down=false){
  const origin=v(x,y,z).applyMatrix4(m),a=-origin.z
  const side=Math.sign(origin.x-X(a))||1
  const u=v(1,0,0).transformDirection(m).multiplyScalar(w*.5)
  const b=v(0,down?0:1,down?1:0).transformDirection(m).multiplyScalar(h*.5)
  lights.push({type,at:a,side,p:origin.toArray(),u:u.toArray(),v:b.toArray(),color,power,reach,akasaka:true})
 }
 function glow(m,x,y,z,c,w,h,power){
  const p=v(x,y,z).applyMatrix4(m)
  glints.push({p:p.toArray(),c,w,h,power})
 }
 return {parts,lights,panels,glints,v,pt,part,pose,lot,at,box,run,pane,panel,lamp,glow}
}

// Maintenance galleries on the upper storeys. Metres in the same local
// frame as the lobby. All brackets stay behind the shop awning lip.
function serviceDeck14({at,part,v,box},m,floors,hand){
 const steel=0x758795,black=0x162536,alloy=0x94a1a6,rust=0xb38c6c
 const plate=(c,x,y,z,w,h,d,f=2,l=0)=>box(m,c,f,x*hand,y,z,w,h,d,l,1,'utility')
 function rod(x,y,x1,y1,z,g,c){
  const a=at(m,hand*(x+x1)*.5,(y+y1)*.5,z)
  a.multiply(new T.Matrix4().makeRotationZ(Math.atan2(y1-y,hand*(x1-x))))
  part('box',a.scale(v(Math.hypot(x1-x,y1-y),g,g)),c,2,0,1,'utility')
 }
 // Twin condensers, return risers and the service door in shadow.
 plate(black,-3.96,7.89,.095,5.18,3.23,.31)
 for(const x of [-4.96,-3.11]){
  plate(steel,x,7.74,.59,1.66,1.85,.84,12)
  plate(black,x,7.84,1.03,1.37,1.34,.14)
  for(let n=0;n<5;n++)plate(alloy,x,7.36+n*.24,1.11,1.38,.096,.144)
  plate(rust,x,6.74,.55,1.79,.158,1.27,12)
 }
 for(const x of [-6.8,-6.53])plate(steel,x,6.19+floors*1.91,.29,.165,floors*3.82,.21)
 for(let n=0;n<7;n++){
  const sag=k=>9.47-.59*Math.sin(k*Math.PI/7)
  rod(-6.66+.97*n,sag(n),-5.69+.97*n,sag(n+1),1.21,.079,black)
 }
 const decks=Math.min(3,floors)
 for(let k=0;k<decks;k++){
  const y=6.22+3.83*k,sg=k%2===0?1:-1
  const x=3.29-2.44*sg
  plate(black,x,y+1.39,.129,1.64,2.71,.27)
  plate(steel,x,y+1.282,.262,1.34,2.46,.13)
  plate(0xffda91,x,y+2.67,.372,.725,.173,.292,2,1.17)
  plate(steel,x,y,1.13,1.769,.186,2.26)
  plate(black,x,y+.937,2.21,1.77,.092,.103)
  for(const e of [-1,1])plate(steel,x+e*.844,y+.47,2.21,.082,.983,.109)
  if(k+1===decks)break
  const a=x+.844*sg,b=x+4.04*sg
  for(const z of [.931,2.16]){
   rod(a,y,b,y+3.83,z,.174,steel)
   rod(a,y+.937,b,y+4.767,z,.098,black)
  }
  for(let j=1;j<=14;j++){
   const t=j/15
   plate(alloy,a+(b-a)*t,y+t*3.83,1.535,.298,.129,1.26)
   if(j%3===0)plate(steel,a+(b-a)*t,y+t*3.83+.46,2.16,.079,.99,.094)
  }
 }
}

function akasakaLayout(){
 const kit=streetKit10()
 kit.lifts50=[]
 const {part,lot,pose,at,box,run,pane,panel,lamp,glow}=kit
 const dark=0x253343,zinc=0x81939e,edge=0xc6cecc,brass=0xb49163
 const ice=0xbce9ff,white=0xe6f4ff,honey=0xffce81,red=0xff3428
 const cool=[.5,.798,1],warm=[1,.622,.314],ruby=[1,.042,.022]
 // Both rails start at the actual concrete mouth and meet the first R8
 // rail at 3192. The two shorter end cells also close the pavement.
 for(let a=2736;a<3192;a+=8)for(const s of [-1,1]){
  const rail=(c,f,x,y,w,h,k=0,tier=0)=>run(c,f,a,a+8,s*x,y,w,h,k,tier)
  rail(0x78838d,1,18.16,-.237,16.33,.719)
  rail(0x566370,1,9.85,.181,.944,.51)
  rail(zinc,2,9.632,.596,.417,.312)
  rail(edge,2,9.558,.974,.187,.178)
  rail(0x3e4956,2,9.41,.63,.074,.115,0,1)
  rail(0xc9d2cd,2,10.43,.17,.22,.07,0,1)
  for(const z of [1.73,5.73]){
   const m=pose(a+z,s*9.645,.784,-slope(a+z))
   box(m,dark,2,0,0,0,.138,.416,.18)
   box(m,honey,2,-s*.287,-.166,0,.065,.132,.276,1.8)
  }
  if(a<3080&&a%16===0)run(ice,2,a+.35,a+7.82,s*9.405,.767,.081,.069,.71)
 }
 // Diagonal, low first skyline. Offices rise in several steps after the
 // bank. Blocks near the line step back down to the scale of Shinjuku.
 const tints=[0x304558,0x263957,0x34565d,0x47586d,0x4e5063,0x294556]
 for(const s of [-1,1]){
  for(let i=0;i<15;i++){
   const a=2752+32*i,style=(i*5+(s<0?2:1))%6
   const first=a<2848,plaza=a>=3120
   const level=first&&s>0?8+3*(i%2):first?13+7*(i%2):plaza?17+(i%3)*3.58:27+((i*3+(s>0?4:1))%7)*7.21
   const start=a===3200?3184:a
   if(a>3184)continue
   const delay=(i%2?1:-1)*s*1.7
   const back=first&&s>0?42:25.7+3.16*(style%2)
   const m=districtFrame(start,s,back,delay,0,14)
   const w=22.2+style%3*3.1,d=14.55
   const hotel=m.clone().multiply(new T.Matrix4().makeRotationY(.07*(style%3-1)))
   const accent=style===0?red:style%2?ice:honey
   if(!(s===1&&a===2848)){
    box(hotel,tints[style],3,0,level*.5,0,w,level,d,0,0,'sky')
    for(const sign of [-1,1]){
     box(hotel,style%2?zinc:dark,2,sign*(w*.5-.42),level*.5,d*.5,.92,level,.57,0,0,'sky')
     box(hotel,accent,2,sign*(w*.5-.44),level*.5,d*.5+.32,.114,level,.13,1.1,0,'sky')
    }
    const crown=style===3||style===4
    if(crown){
     box(hotel,0x345066,3,1.67,level+4.4,-1,w*.69,8.8,d*.736,0,0,'sky')
     box(hotel,accent,2,1.67,level+8.65,-1,w*.7,.22,d*.747,1.4,0,'sky')
    }
    for(const h of [level,level-1.11])box(hotel,zinc,2,0,h,0,w+.55,.39,d+.38,0,0,'sky')
    box(hotel,accent,2,0,level-.778,0,w+.38,.178,d+.23,1.39,0,'sky')
    if(!first||s<0)part('Mechanical',at(hotel,-.3,level+(crown?8.8:.13),0),0,0,0,1,'roof')
   }
   const bg=pose(a-4.1,s*(55+2.32*(i%4)),0,.16*(i%4))
   const sky=first?14+i*4:29+9.85*((i*5+(s<0?1:3))%8)
   box(bg,tints[(style+1)%6],3,0,sky*.5,0,21,sky,21,0,0,'sky')
   box(bg,dark,2,0,sky+1.66,0,16,3.54,16,0,0,'sky')
   for(const tip of [-1,1])box(bg,red,2,tip*7.26,sky+3.75,7.56,.53,.73,.47,6,0,'sky')
   if(i%3===0)box(bg,ice,2,0,sky-.51,0,21.1,.38,21.1,1.37,0,'sky')
  }
 }
 // The crown and the lower relief use separate sight lines, so the A
 // stays in view as the car descends from the tunnel lintel.
 const tower=pose(2834,28.58,-.12,-.115)
 part('AkasakaTower',tower,0,0,0,0,'sky')
 panel(tower,0,15.31,11.576,13.16,2.52,'brand')
 const flank=at(tower,-11.634,0,0).multiply(new T.Matrix4().makeRotationY(-Math.PI/2))
 lamp(flank,'blade',8.62,13.13,0,.49,23.28,ruby,205,36)
 lamp(tower,'board',0,23.61,12.26,8.14,12.33,ruby,92,38)
 glow(tower,0,23.61,12.37,red,14,18,.17)
 glow(tower,-8.6,22.91,12.18,red,4.2,38,.44)
 // Independent east and west podiums. Every office is a real open room
 // behind a second, reflective skin. Keep campaign hoardings clear.
 for(let a=2736;a<=3184;a+=16)for(const s of [-1,1]){
  const i=(a-2736)/16,j=i+(s<0?1:4),first=a<2832
  const bank=cityBank(a,s),poster=districtPoster(a,s)
  const side=s>0,foyer=[2768,2864,3008,3088,3136].includes(a)!==side
  const flagship=side&&a===2816
  const parking=bank<0&&[2912,3008,3120].includes(a)&&side===(i%3===2)
  const motor=side?[2768,2960,3168].includes(a):[2864,3088].includes(a)
  const tea=side?[2928,3040].includes(a):[2752,2848,2992,3072].includes(a)
  const alcove=side&&a>=2816&&a<=2848
  const corner=(a===2848||a===2976)
  const depth=alcove?16.2:poster?17.42:corner?17.08:15.56+(j%3)*.51
  const m=lot(a,s,depth)
  const brassLit=(j%3===0||bank>=0||foyer)&&!parking
  const color=bank>=0?red:brassLit?honey:ice
  const garden=side&&[2752,2784,3024].includes(a)||!side&&[2800,2896,3040].includes(a)
  if(garden){
   // Cut through the podium in six places. The slotted side walls and
   // illuminated planting beds lead back to a quieter second frontage.
   const wall=at(m,0,0,-6.5)
   box(wall,0x35485b,3,0,4.84,0,16,9.78,.44)
   for(const e of [-1,1]){
    box(wall,dark,2,7.89*e,3.017,4.28,.22,6.08,8.52)
    for(let n=0;n<6;n++)box(wall,n===4?color:brass,2,7.701*e,2.95,1.52+n*1.12,.28,5.92,.17,n===4?1.13:0)
    const offset=.19*Math.sin(1.69*j+e),bed=at(m,e*4.29+offset,.125,.33)
    const tall=(i%3===1)===(e>0)
    const turn=(j+(e>0?1:0))%2*Math.PI+.139*Math.sin(i+e*1.74)
    bed.multiply(new T.Matrix4().makeRotationY(turn))
    bed.scale(new T.Vector3(.937+.051*Math.sin(j+e),.931+.124*Math.cos(1.82*j-e),.951))
    part(tall?'Garden':'Crown',bed,0,0,0,0,'lobby')
    // Recessed stone sleeve, darker where the pot meets the pavement.
    box(bed,0x78838d,15,0,.008,0,6.17,.084,2.77,0,1)
    lamp(m,'lamp',e*4.29+offset,1.133,1.298,2.97,.237,[.94,.775,.499],12,6,true)
   }
   if(typeof life50!=='undefined'&&life50&&typeof buildGardens50==='function'&&a<3030&&a!==2784){
    // Recessed behind the garden steps. This pane uses the same filtered
    // reflections as the adjoining lobbies, including the red light sweep.
    pane(m,0,5.08,-2.674,2.51,8.76)
    for(const hand of [-1,1]){
     box(m,zinc,2,hand*1.253,5.03,-2.73,.147,8.88,.263)
     box(m,honey,2,hand*1.258,5.03,-2.591,.049,8.851,.036,.863)
    }
    for(const h of [.72,4.213,7.143,9.52])box(m,zinc,2,0,h,-2.725,2.583,.104,.121)
    kit.lifts50.push({a,m:at(m,0,.891,-3.509)})
   }
   for(let q=0;q<5;q++)box(m,zinc,1,0,.07+.105*q,-2.62-.65*q,7.24,.19+.21*q,.68)
   lamp(m,'strip',0,2.19,1.31,13,.31,warm,34,16)
  }else if(a!==2736){
   if(bank>=0){
    box(m,dark,2,0,2.912,-1.052,15.99,5.928,2.28)
    panel(m,0,2.934,.134,15.58,5.193,'bank',bank)
    for(const k of [-1,1])box(m,zinc,2,7.895*k,2.99,.18,.218,5.96,.233)
    box(m,red,2,0,5.621,.221,15.82,.15,.198,2.62)
   }else if(flagship){
    part('BusinessHall',m,0,0,0,0,'lobby')
    panel(m,0,5.44,3.659,10.256,.703,'lobby')
    pane(m,0,2.05,1.081,3.589,3.592)
    for(const e of [-1,1])pane(m,e*4.673,2.721,.121,5.514,5.018)
    lamp(m,'strip',0,4.942,2.456,14.281,2.376,warm,85,22,true)
    lamp(m,'board',0,5.418,3.727,12.194,.712,ruby,39,19)
    glow(m,0,5.33,3.69,red,14.56,1.94,.21)
   }else{
    const model=parking?'Parking':motor?'Gallery14':tea?'Teahouse':brassLit?'Atrium':'DealingRoom'
    part(model,m,0,0,0,0,'lobby')
    if(!parking)pane(m,0,2.72,.121,15.04,5.01)
   }
   lamp(m,'window',0,2.846,.62,13.12,3.34,bank>=0?[1,.32,.184]:motor?cool:tea||brassLit?warm:cool,bank>=0?108:72,22)
   if(!flagship&&(brassLit||j%3===2)){
    box(m,dark,2,0,5.86,1.29,15.83,.572,3.12)
    box(m,brassLit?brass:zinc,2,0,5.992,2.884,15.86,.24,.191)
    box(m,color,2,0,5.675,2.892,15.71,.135,.205,1.94)
    lamp(m,'strip',0,5.504,2.721,14.61,.3,bank>=0?ruby:brassLit?warm:cool,37,17,true)
   }
   const floors=alcove||first&&side?0:corner?2:1+(j*3+Math.floor(i/4))%4
   if(floors){
    const h=floors*3.83
    box(m,tints[(i+(side?1:4))%6],3,0,6.03+h*.5,-4.76,15.93,h,9.43)
    box(m,dark,2,0,6.06+h,-4.7,16,.47,9.73)
    for(const q of [-1,1]){
     const x=q*7.746
     box(m,j%2?zinc:brass,2,x,6.02+h*.5,.068,.407,h,.59)
     if(j%3===1){
      box(m,color,2,x,6.02+h*.5,.417,.224,h,.14,2.44)
      lamp(m,'blade',x,6.02+h*.5,.51,.261,h,brassLit?warm:cool,58,27)
     }
    }
    if(j%4===0)for(let k=-2;k<3;k++)box(m,zinc,2,2.49*k,6+h*.5,.241,.15,h,.74,0,1)
    if(j%3===2)for(let k=1;k<=floors;k++)box(m,edge,2,0,5.971+k*3.83,.31,15.7,.215,.817,0,1)
    if(j%5===1)part('Mechanical',at(m,.23,6.26+h,-5),0,0,0,1,'roof')
    if(!poster&&bank<0&&!corner&&j%4!==0&&(j%3===0||parking))serviceDeck14(kit,m,floors,s)
   }
   if(!poster&&!corner&&!alcove&&!parking&&!(side&&a===2768)){
    if(j%7===1){
     const bus=lot(a,s,12.637,.127)
     part('Shelter',bus,0,0,0,0,'lobby')
     pane(bus,-1.02,1.71,-.994,6.01,2.39)
    }else if(j%5===1)part('TrafficEye',lot(a,s,11.34,.116),0,0,0,1,'lobby')
    else if(j%3===0){
     box(m,0x667587,2,5.26,.953,1.82,1.636,1.69,.67,0,1)
     for(let q=0;q<7;q++)box(m,dark,2,5.26,.509+.15*q,2.177,1.35,.067,.117,0,1)
    }
   }
  }
  if(poster||side&&a<=2784||!side&&a===2752)continue
  const station=a+(side?5.48:1.55)
  if([2900,3000,3100].some(face=>station>=face-16&&station<face+1))continue
  if(station<2740||Math.abs(station-2844)<9||Math.abs(station-2972)<5)continue
  const p=pose(station,s*11.119,.123,-slope(station))
  const h=7.84
  const tint=(a>=2880&&a<3056?j%4===2:j%3===0)
  box(p,dark,2,0,h/2,0,.215,h,.263)
  box(p,zinc,2,0,.623,0,.42,1.23,.42)
  box(p,edge,2,-s*1.646,h,0,3.48,.175,.332)
  box(p,dark,2,-s*3,h-.012,0,2.121,.262,.652)
  box(p,tint?honey:white,2,-s*3,h-.184,0,1.878,.102,.492,4.5)
  lamp(p,'lamp',-s*3,h-.257,0,1.87,.48,tint?warm:cool,118,22,true)
  glow(p,-s*3,h-.281,0,tint?honey:ice,4.5,2.33,.45)
  glow(p,-s*3,h-.263,0,tint?honey:white,4.87,.38,.55)
 }
 const lobby=pose(2844,0,0,.17-slope(2844))
 part('Concourse',lobby)
 for(const i of [-1,1]){
  pane(lobby,0,11.43,i*6.33,40,2.07)
  for(let k=0;k<4;k++)lamp(lobby,'strip',i*(1.73+k*3.29),7.984,0,.265,11.44,k%2?cool:warm,24,16,true)
 }
 const walk=pose(2972,0,0,-slope(2972))
 part('Passerelle',walk)
 panel(walk,0,9.575,1.984,12.28,1.927,'business')
 // The three pairs are centred on the remaining distance, not on a
 // rounded pool cell. The screen and rain shield face the local tangent.
 for(const remain of [300,200,100])for(const side of [-1,1]){
  const a=LAP-remain
  const p=pose(a,side*11.74,0,-slope(a)-side*.104)
  part('Marker',p)
  panel(p,0,3.555,.125,3.154,1.54,'metres',remain)
  lamp(p,'strip',0,4.355,.354,3.14,.186,cool,14,12,true)
 }
 for(const s of [-1,1]){
  for(let a=3080;a<3192;a+=4){
   run(white,14,a+.139,a+3.803,s*9.434,.97,.16,.089,2.52)
   if(a%8===0){
    const p=lot(a,s,9.73)
    box(p,dark,2,0,.672,.31,2.34,.392,.186)
    for(const n of [-1,0,1]){
     const beam=at(p,n*.663,.673,.434)
     beam.multiply(new T.Matrix4().makeRotationZ(s*.6))
     box(beam,white,2,0,0,0,.293,.334,.088,1.68)
    }
   }
  }
  for(const a of [3106,3128,3154,3180]){
   const p=pose(a,11.322*s,.159,-slope(a))
   box(p,dark,2,0,4.72,0,.29,9.77,.27)
   box(p,white,14,-s*.047,4.94,.163,.136,7.99,.115,1.945)
   box(p,zinc,2,-s*1.22,9.54,0,2.777,.245,.47)
   for(let j=0;j<3;j++){
    box(p,dark,2,-s*(1.16+j*.629),9.676,.389,.568,.664,.626)
    box(p,white,2,-s*(1.16+j*.629),9.606,.738,.401,.347,.148,4.08)
   }
   lamp(p,'lamp',-s*1.76,9.247,.456,1.84,.76,cool,145,24,true)
   glow(p,-s*1.76,9.612,.951,white,5.08,2.24,.57)
  }
 }
 const bridge=pose(LAP,0,0)
 part('TimingBridge',bridge,0,0,0,0,'arch')
 for(const s of [-1,1]){
  for(const k of [1,3,5])lamp(bridge,'lamp',1.694*k*s,5.971,.4,.89,.45,cool,68,16,true)
  lamp(bridge,'board',s*3.46,7.031,.561,4.84,1.81,[1,.92,.78],63,17)
 }
 serviceLots(kit)
 summitLots(kit)
 return kit
}

// Linear colour. Project facade detail in metres. Each room has a stable
// light, sill, mullions and blind height. Filter the repeating edges in
// screen space before TAA so distant window strips resolve to their mean.
function akasakaFinish(uniforms,mode){
 const glass=mode==='glass'
 const reflection=glass&&press14?.glass
 if(reflection?.fragment)Object.assign(uniforms,reflection.uniforms)
 return new T.ShaderMaterial({
  // The Blender foliage has individual two-sided leaves. The opaque
  // shells are solids, so the hidden wall faces can be culled.
  uniforms,side:mode?T.DoubleSide:T.FrontSide,transparent:glass,depthWrite:!glass,forceSinglePass:true,
  defines:mode==='model'?{FROM_BLENDER:1}:glass?{PANE10:1}:{},
  vertexShader:`
   #ifdef FROM_BLENDER
    attribute vec4 color,finishData;
   #endif
   attribute vec4 drawing;
   varying vec3 wp,nrm,paint;
   varying vec4 coat;
   varying vec2 face;
   varying float datum;
   void main(){
    mat4 m=modelMatrix*instanceMatrix;
    wp=(m*vec4(position,1.)).xyz;
    nrm=normalize(cross(m[1].xyz,m[2].xyz)*normal.x+cross(m[2].xyz,m[0].xyz)*normal.y+cross(m[0].xyz,m[1].xyz)*normal.z);
    #ifdef FROM_BLENDER
     paint=color.rgb*color.rgb;
     coat=vec4(floor(finishData.x*255.+.5),finishData.y*15.9375,finishData.zw);
    #else
     paint=instanceColor;
     coat=vec4(drawing.xy,drawing.z,drawing.x==2.?.325:.68);
    #endif
    face=vec2(abs(normal.x)>.71?position.z*length(m[2].xyz):position.x*length(m[0].xyz),wp.y);
    if(coat.x==11.)face.x=position.x;
    if(coat.x==15.)face=position.xz;
    datum=drawing.w;
    // Apply the camera translation before projection. Multiplying the
    // projections first lost depth precision between the LED and its case.
    vec4 eye10=modelViewMatrix*(instanceMatrix*vec4(position,1.));
    gl_Position=projectionMatrix*eye10;
   }`,
  fragmentShader:`
   ${reflection?.fragment||''}
   ${!glass&&streetLight?streetLight.city:''}
   #ifdef PANE10
    uniform vec4 r10Job,r10Axis;
   #endif
   uniform sampler2D patina10,sky10;
   uniform float time10,rain10,base10,level10;
   uniform vec4 districtTime50;
   varying vec3 wp,nrm,paint;
   varying vec4 coat;
   varying vec2 face;
   varying float datum;
   float random10(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
   }
   vec3 panes10(vec2 q,float r,vec3 ray,vec3 reflection,float glancing){
    vec2 grid=(q-vec2(0.,6.05))*vec2(.615,.2611);
    vec2 fp=clamp(fwidth(grid),vec2(.002),vec2(.8));
    vec2 size=clamp(fp*.54,vec2(.01),vec2(.462));
    vec2 id=floor(grid),uv=fract(grid);
    float choice=random10(vec2(floor(id.x*.25),id.y)+floor(paint.rg*78.));
    float light=random10(vec2(floor(id.x*.5),id.y-13.));
    vec2 gaps=vec2(.451,.364);
    vec2 inset=abs(uv-.5);
    vec2 pane=1.-smoothstep(gaps-size,gaps+size,inset);
    float opening=pane.x*pane.y;
    float fillet=(1.-smoothstep(.007,.018+size.x,abs(uv.x-.951)))*max(0.,1.-fp.x*4.);
    float blind=light*.31+.57;
    float even=1.-smoothstep(.083,.31,max(fp.x,fp.y));
    float screen=1.-smoothstep(blind-size.y,blind+size.y,uv.y);
    float slats=.37+.13*cos(uv.y*117.)*(1.-smoothstep(.018,.064,fp.y));
    // The light strip and the desks sit behind the front panes.
    vec2 back=uv+vec2(ray.x+ray.z,ray.y)*vec2(.58,.42);
    float table=(1.-smoothstep(.25,.284+size.y,back.y))*step(.42,light);
    float tube=1.-smoothstep(.013,.036+size.y,abs(back.y-.761));
    float divider=smoothstep(.04,.18,abs(fract(back.x)-.5));
    float level=step(.54,choice)*(.24+.67*light)*(.12+.37*uv.y);
    level*=mix(slats,1.,screen)*mix(1.,.32,table*even);
    level+=tube*divider*even*step(.49,choice)*.47;
    level=mix(.088,level,1.-smoothstep(.24,.74,max(fp.x,fp.y)));
    if(districtTime50.y>0.){
     float late=random10(vec2(floor(id.x*.25)-14.,id.y+12.)+districtTime50.z);
     float closed=smoothstep(53.+late*27.,55.+late*27.,districtTime50.x);
     level*=1.-closed*step(.67,late)*.891;
    }
    vec3 lamp=mix(vec3(.48,.75,1.),vec3(1.,.713,.424),step(.59,choice));
    vec3 steel=paint*vec3(.36,.51,.73)+vec3(.009,.013,.024);
    vec3 inner=paint*.24+lamp*level+reflection*(.24+.42*glancing);
    return mix(steel,inner,opening)+vec3(.091,.134,.167)*fillet;
   }
   void main(){
    float s=-wp.z-base10,y=wp.y-datum,r=distance(cameraPosition,wp);
    // The next service wing can enter the far plane while the finish
    // remains in the rear-view probe. Both share this material.
    if(s>3456.)s-=3200.;
    vec3 V=normalize(cameraPosition-wp),N=normalize(nrm);
    if(dot(V,N)<0.)N=-N;
    vec3 ray=reflect(-V,N);
    float rim=pow(1.-abs(dot(N,V)),3.);
    vec2 st=vec2(.46+ray.z*.426+.077*ray.x,.45+.37*ray.y);
    vec3 reflected=texture2D(sky10,st).rgb;
    float flare=pow(max(0.,.5+.5*cos(s*.131+ray.z*16.-ray.x*.81)),9.);
    reflected+=mix(vec3(.014,.093,.162),vec3(.39,.052,.043),flare)*(.54+rim);
    #ifdef PANE10
     float tint=(.116+.424*rim)*(1.-smoothstep(66.,119.,r));
     vec3 pane=reflected*.71+vec3(.016,.082,.131);
     if(districtTime50.y>0.&&s>2720.&&s<3016.){
      float pulse=fract((-s+districtTime50.x*31.+y*.81)/126.+districtTime50.z);
      float band=(1.-smoothstep(.014,.092,abs(pulse-.5)))*(1.-smoothstep(2980.,3016.,s));
      pane+=vec3(.828,.037,.014)*band*(.26+rim);
      tint+=band*.178;
     }
     if(abs(s-416.)<17.){
      // Reflect the two ceiling rails in their actual height plane.
      float dh=(5.4-y)/max(.002,ray.y);
      float band=abs(abs(dh*ray.x+3.719)-2.761);
      float line=(1.-smoothstep(.067,.153,band))*(1.-smoothstep(11.,16.,dh));
      pane+=vec3(.42,.93,1.)*line;
      tint=.135+.246*rim+.263*line;
      float station=abs(wp.z-r10Axis.y);
      float halo=exp(-station*.194)*r10Job.x;
      float trace=r10Job.y<0.?0.:exp(-5.*abs(wp.z-r10Axis.y-(r10Job.y-.5)*5.));
      pane+=vec3(.11,.84,.943)*halo*(.48+line+trace);
      tint+=halo*.096;
     }
     ${reflection?.fragment?`
     vec3 banner=shopPrint14(wp,ray,r);
     pane+=banner*(1.03+.83*rim);
     tint+=.146*max(banner.r,max(banner.g,banner.b));
     `:''}
     gl_FragColor=vec4(pane,tint);
    #else
     float f=coat.x,lum=coat.y;
     vec2 q=vec2(abs(N.x)>abs(N.z)?s:wp.x,abs(N.y)>.71?abs(N.x)>abs(N.z)?wp.x:s:y);
     vec2 tile=q/3.2;
     vec2 coord=vec2(.503,f==2.?.003:.503)+fract(tile)*.494;
     vec3 dust=textureGrad(patina10,coord,dFdx(tile)*.494,dFdy(tile)*.494).rgb;
     float access=1.-smoothstep(25.,103.,r);
     float daylight=.42+.31*max(0.,dot(N,normalize(vec3(.32,.68,.43))));
     vec3 sun=vec3(.49,.77,1.08)*daylight;
     vec3 pool=mix(vec3(.36,.7,.96),vec3(1.,.58,.29),.5+.5*cos(s*.237));
     float cell=pow(max(.002,.5+.5*cos(s*.393)),2.);
     vec3 result;
     if(f==3.&&abs(N.y)<.8){
      result=panes10(face,r,ray,reflected,rim);
     }else{
      vec3 albedo=paint;
      float grain=(dust.r-.47)*(.43+.2*rain10)*access;
      if(f==6.){
       // The broad canopy remains matte. Wet glints are confined to
       // upturned needle tips instead of every planar core triangle.
       float upper=max(0.,N.y),green=dust.g*.38+.11*dust.b;
       albedo*=vec3(.84,1.053,.87)*(.57+upper*.32+green);
       albedo+=vec3(.019,.049,.021)*green*(.35+.65*upper);
      }
      if(f==4.)grain+=.071*sin(q.x*1.41+4.*cos(q.y+4.*dust.g));
      if(f==5.)grain+=.115*cos(face.x*27.+dust.g*8.);
      if(f==8.||f==12.){
       // The decay is fixed to each piece, stretched vertically by water.
       vec2 drip=vec2(q.x*.74,q.y*.116);
       vec3 leak=textureGrad(patina10,vec2(.503)+fract(drip)*.494,dFdx(drip)*.494,dFdy(drip)*.494).rgb;
       float run=smoothstep(.294,.68,leak.r+.112*dust.g);
       float damp=1.-smoothstep(.65,2.52,y+.756*leak.b);
       if(f==8.){
        albedo*=vec3(1.,.959,.86)*(.53+.52*run-.236*damp);
        albedo+=vec3(.039,.071,.024)*damp*(1.-run);
       }else{
        float oxide=smoothstep(.42,.82,leak.r*.54+dust.g*.73);
        albedo=mix(albedo,vec3(.174,.063,.029),oxide*.73);
       }
       grain+=(dust.g-.47)*.33-rain10*(1.-run)*.18;
      }
      if(f==15.){
       vec2 falloff=smoothstep(vec2(.41,.32),vec2(.5),abs(face));
       albedo*=.17+.76*max(falloff.x,falloff.y);
      }
      if(f==1.||f==2.){
       // Splashes and runnels collect at the bases of posts and plinths.
       float foot=1.-smoothstep(.18,1.27,y);
       float line=smoothstep(.422,.77,.46*dust.b+.6*dust.r);
       albedo*=1.-foot*(.13+.37*line)*access;
      }
      albedo*=1.+grain;
      float ambient=.57+.43*smoothstep(-.11,1.38,y);
      float indoor=.77*max(0.,1.-abs(y-3.)*.293);
      vec3 field=sun+pool*((.153+.271*cell)*exp(-abs(y-4.)*.23)+indoor*.59);
      if(abs(s-2000.)<21.)field=field*vec3(1.462,.981,.618)+vec3(.162,.069,.023)*indoor;
      float gloss=coat.z*(1.-coat.w*.67);
      vec3 spec=reflected*gloss*(.123+.37*rim);
      float hot=max(0.,dot(ray,normalize(vec3(.314,.51,-.61))));
      spec+=vec3(.68,.81,1.)*pow(hot,36.)*.61*gloss;
      if(f==6.){
       vec3 sunleaf=vec3(.58,.86,.67);
       float tip=smoothstep(.57,.79,dust.g)*smoothstep(.2,.88,N.y);
       spec=rain10*sunleaf*tip*(.013+.106*rim);
       field*=vec3(1.067,1.043,.91);
      }
      result=albedo*field*ambient+spec;
     }
     ${!glass&&streetLight?'if(y<14.&&lum<.01&&r3On>0.)result=r3Architecture(result,wp,N,1.,1.,rim);':''}
     if(lum>0.){
      float blink=lum>7.?.31+.69*smoothstep(.63,.97,cos(time10*2.7)):1.;
      vec3 led=f==14.?(abs(wp.z+r10End)<480.?vec3(1.,.026,.018):vec3(.026,.89,.703)):paint;
      result+=led*lum*blink;
      if(f==9.){
       float gain=r10Job.x*(1.-smoothstep(3.,11.,abs(wp.z-r10Axis.y)));
       result=paint*(.391+.112*rim+.051*cell+gain*.651)+reflected*.037;
      }
      if(f==10.){
       vec3 idle=mix(vec3(.39,.17,.013),vec3(.967,.081,.017),r10Job.x);
       result=mix(idle,vec3(.002,1.036,.123),r10Job.w)+reflected*.031;
      }
      if(f==11.){
       float segment=floor((face.x+.5295)/.153)+1.;
       float on=smoothstep(-.075,.07,r10Job.z*10.-segment+.137);
       result=mix(paint*.046,paint*2.381,on)+reflected*.04;
      }
     }
     float fog=1.-exp(-r*r*.000050*(1.+rain10*.66));
     vec3 haze=mix(vec3(.039,.099,.154),vec3(.006,.021,.051),smoothstep(5.,68.,y));
     haze+=vec3(.029,.039,.037)*exp(-abs(y-6.)*.23)*smoothstep(39.,140.,r);
     // Decrease the contrast of fine office lighting before the
     // entire distant block reaches the culling boundary.
     result=mix(result,haze,max(fog,smoothstep(162.,342.,r)));
     gl_FragColor=vec4(max(result,vec3(.0001)),1.);
    #endif
    #include <colorspace_fragment>
   }`
 })
}

function akasakaGlints(entries){
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
   varying vec3 power;
   varying vec2 st;
   void main(){
    vec4 clip=modelViewMatrix*instanceMatrix[3];
    float d=length(clip.xyz);
    power=instanceColor*(1.-smoothstep(38.,123.,d));
    st=uv*2.-1.;
    clip.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
    clip.z+=.12;
    gl_Position=projectionMatrix*clip;
   }`,
  fragmentShader:`
   varying vec3 power;
   varying vec2 st;
   void main(){
    float r=dot(st,st);
    gl_FragColor=vec4(power,exp(-4.2*r)*(1.-smoothstep(.55,1.,r)));
    #include <colorspace_fragment>
   }`
 })
 const glow=new T.InstancedMesh(plane,mat,entries.length)
 entries.forEach(({p,c,w,h,power},i)=>{
  glow.setMatrixAt(i,new T.Matrix4().makeScale(w,h,1).setPosition(...p))
  glow.setColorAt(i,new T.Color(c).multiplyScalar(power))
 })
 glow.name='R10/Glow'
 glow.computeBoundingSphere()
 return glow
}

function akasakaSign(type){
 if(type==='lobby'){
  const t=tex(1536,108,(g,w,h)=>{
   g.fillStyle='#da261b';g.fillRect(0,0,w,h)
   g.fillStyle='#fff8f1';g.font='bold 75px Arial';g.fillText('Альфа-Бизнес',96,79,561)
   g.fillRect(728,18,4,72)
   g.font='600 58px sans-serif';g.fillText('赤 坂    /    AKASAKA',833,76,624)
  })
  t.anisotropy=8
  return t
 }
 const tower=type==='brand'
 const t=tex(1536,256,(g,w,h)=>{
  g.fillStyle=tower?'#161c29':'#172633';g.fillRect(0,0,w,h)
  if(!tower){
   g.fillStyle='#ff3e30';g.fillRect(0,0,31,h)
   g.fillStyle='#ffe2ad';g.font='600 108px sans-serif';g.fillText('赤 坂',74,169,353)
   g.fillStyle='#8499a8';g.fillRect(437,47,5,162)
  }
  g.fillStyle='#fff5ed';g.font='bold '+(tower?196:132)+'px Arial'
  g.textAlign='center';g.fillText('Альфа-Бизнес',tower?w/2:977,tower?193:174,tower?1466:993)
 })
 t.anisotropy=8
 return t
}

// Batch opaque and transparent parts separately. Shared attributes point
// into the original GLB. The split in station space also culls reflections.
function buildAkasaka(){
 const query=new URLSearchParams(location.search)
 if(!route9||typeof serviceLots!=='function'||typeof buildShinjukuLight!=='function'||query.get('r10')==='0'||R.capabilities.maxTextures<15)return null
 const root=group(city)
 root.name='R10/Akasaka';root.visible=false
 const kit=akasakaLayout()
 const bays=[416,2000].map(a=>{
  const root=group(city);root.visible=false;root.name=a===416?'R10/Shinjuku service':'R10/Okutama service'
  return {a,root}
 })
 const atBay=a=>bays.find(b=>Math.abs(a-b.a)<80)
 const hasBay=a=>ready&&!!atBay(localDist(a))
 const atlas={value:null},enabled={value:0},end={value:LAP}
 const u={districtTime50,patina10:{value:detailV3},time10:{value:0},rain10:{value:0},base10:{value:0},level10:{value:0},sky10:{value:wins}}
 const show=serviceShow()
 const materials={}
 const batches=[],signs=[],textures=new Map(),warmed=new Set()
 let ready=false,failed=false,models,glare,arch
 // Outside walls, hidden rooms and rooftop machinery share buffers.
 // Group by station once, then discard the invisible end of each batch
 // separately for the driver, asphalt reflection and rotating paint probe.
 const frustum=new T.Frustum(),clip=new T.Matrix4()
 let lastCamera,lastGroup,lastFrame
 function shorten(renderer,scene,camera){
  const frame=renderer.info.render.frame
  if(frame!==lastFrame||camera!==lastCamera||this.parent!==lastGroup){
   lastFrame=frame;lastCamera=camera;lastGroup=this.parent
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(lastGroup.matrixWorld)
   frustum.setFromProjectionMatrix(clip)
  }
  const spans=this.userData.spans
  let i=spans.length
  while(i&&!frustum.intersectsBox(spans[i-1].bounds))i--
  this.count=i?spans[i-1].end:0
 }
 function restore(){
  this.count=this.instanceMatrix.count
 }
 function assemble(pack){
  Object.assign(u,streetLight?.uniforms)
  materials.frame=akasakaFinish(u)
  materials.model=akasakaFinish(u,'model')
  materials.glass=akasakaFinish(u,'glass')
  const groups=new Map()
  for(const item of kit.parts){
   const {key,zone,tier,m}=item
   const site=atBay(-m[14])
   const gap=site?44:zone==='sky'?256:96,chunk=site?site.a:gap*(Math.floor(-m[14]/gap)+.5)
   const id=[key,zone,tier,chunk].join('/')
   if(!groups.has(id))groups.set(id,{key,zone,tier,chunk,gap,parts:[]})
   groups.get(id).parts.push(item)
  }
  const mat=new T.Matrix4(),rgb=new T.Color()
  for(const [id,{key,zone,tier,chunk,gap,parts}] of groups){
   const asset=pack[key],src=asset||(key==='pane'?plane:cube),g=new T.BufferGeometry()
   for(const [name,attr] of Object.entries(src.attributes))g.setAttribute(name,attr)
   g.setIndex(src.index)
   const data=new T.InstancedBufferAttribute(new Float32Array(4*parts.length),4)
   g.setAttribute('drawing',data)
   const material=asset?materials.model:key==='pane'?materials.glass:materials.frame
   const o=new T.InstancedMesh(g,material,parts.length)
   o.name='R10/'+id
   const spans=[],stride=asset?1:12
   const trim=parts.length>1&&key!=='pane'
   const bounds=new T.Box3()
   if(trim){
    parts.sort((p,q)=>p.m[14]-q.m[14])
    if(!src.boundingBox)src.computeBoundingBox()
   }
   parts.forEach(({m,c,f,k},i)=>{
    o.setMatrixAt(i,mat.fromArray(m))
    if(trim){
     if(i%stride===0)spans.push({end:Math.min(i+stride,parts.length),bounds:new T.Box3()})
     spans[spans.length-1].bounds.union(bounds.copy(src.boundingBox).applyMatrix4(mat))
    }
    if(!asset)o.setColorAt(i,rgb.setHex(c))
    data.setXYZW(i,f,k,f===2?.73:.09,hill(-m[14]))
   })
   if(trim){
    o.userData.spans=spans;o.onBeforeRender=shorten;o.onAfterRender=restore
   }
   o.computeBoundingSphere()
   if(zone==='arch'){
    o.setMatrixAt(0,mat.identity());o.computeBoundingSphere();arch=o
    continue
   }
   const site=atBay(chunk)
   ;(site?.root||root).add(o)
   const reach=zone==='glass'&&!site?130:zone==='utility'?146:356
   batches.push({o,key,zone,chunk,tier,site,forward:reach+gap/2,back:96+gap/2})
  }
  for(const {m,type,index} of kit.panels){
   const id=type+index
   if(!textures.has(id))textures.set(id,type==='bank'?offices[index]:type==='metres'?timingSign(index):atBay(-m[14])?bayPlacard(type,index):akasakaSign(type))
   const map=textures.get(id)
   const site=atBay(-m[14]),o=mesh(site?.root||root,plane,new T.MeshBasicMaterial({map}),0,0,0)
   o.name='R10/Sign/'+id;o.matrixAutoUpdate=false;o.matrix.fromArray(m)
   screenDepth10(o)
   if(type==='metres')ledGlass(o)
   signs.push({o,a:-m[14],site,forward:356})
  }
  glare=akasakaGlints(kit.glints.filter(g=>!atBay(-g.p[2])));root.add(glare)
  for(const bay of bays){
   bay.water=roofRunoff(bay.a,show,u.time10,u.level10)
   bay.root.add(bay.water)
   const lights=kit.glints.filter(g=>atBay(-g.p[2])===bay)
   if(lights.length)bay.root.add(akasakaGlints(lights))
  }
  arch=mountTimingBridge(arch,textures)
  // R8 rotated the legacy spans every 128 m, including on the second
  // lap. This enclosed bridge repeats at the same local station, while
  // the open grating at 2972 m lets the rain through on both laps.
  const bridges=weather.surface.bridges
  const concourse=kit.parts.find(p=>p.key==='Concourse').m
  for(let i=bridges.length-1;i>=0;i--)if(zone(bridges[i].y)===4)bridges.splice(i,1)
  for(const base of [0,LAP])
   bridges.push(new T.Vector4(concourse[12],base-concourse[14],concourse[8],concourse[10]))
 }
 // This is the back side of the starting street, including the first
 // service building. The waterfront loads independently in the background.
 const prepared=prepareScene(async()=>{
  try{
   const [pack,field,line,urban,summit]=await Promise.all([readDistrict('akasaka',true),readShinjukuLight(10),readDistrict('line',true),readDistrict('urban',true),readDistrict('summit',true)])
   Object.assign(pack,line,urban,summit)
   for(const name of new Set(kit.parts.map(p=>p.key))){
    if(name==='box'||name==='pane')continue
    const g=pack[name]
    if(!g?.index?.count||!g.attributes.finishData||!Number.isFinite(g.boundingSphere.radius))
     throw Error('Missing R10 mesh '+name)
   }
   assemble(pack)
   models=pack;atlas.value=field;enabled.value=1;ready=true
   for(const {p} of blocks)if(zone(p.dist)===4)p.dist=null
   layout(mode==='home'?0:d)
  }catch(error){
   ready=false;failed=true;enabled.value=0;root.visible=false
   console.warn('Standard Akasaka',error)
  }finally{kit.parts.length=kit.panels.length=kit.glints.length=0}
 })
 function place(distance){
  if(!ready)return
  end.value=FINISH
  const base=distance<1600?-LAP:distance>4800?LAP:0
  const local=distance-base,q=metro.quality
  root.visible=local>=2400&&local<3380
  const lapBase=distance>=LAP?LAP:0,station=distance-lapBase
  let active=root.visible
  for(const bay of bays){
   const delta=bay.a-station
   bay.root.visible=delta<384&&delta> -124
   bay.root.position.z=-lapBase
   active||=bay.root.visible
  }
  if(!active)return
  root.position.z=-base
  u.base10.value=root.visible?base:lapBase;u.level10.value=q;u.sky10.value=facade.map
  for(const {o,tier,chunk,forward,back,site} of batches){
   const gap=chunk-(site?station:local)
   o.visible=q>=tier&&gap<=forward&&gap>=-back
  }
  for(const {o,a,site,forward} of signs){
   const gap=a-(site?station:local)
   o.visible=gap<forward&&gap>-86
  }
 }
 function update(){
  if(!ready)return
  show.update(bays.some(b=>b.root.visible))
  for(const b of bays)b.water.visible=b.root.visible&&show.sky.value>.04
  if(mode!=='play'&&!(life50&&mode==='photo'))return
  u.time10.value=life50?districtTime50.value.x:clock;u.rain10.value=weather.u.wet.value
 }
 function prime(){
  const hdr=Number(weather.hdr)
  if(!ready||warmed.has(hdr)||!R.compile)return
  const dest=R.getRenderTarget()
  try{
   const samples=[...Object.values(materials).map(m=>batches.find(t=>t.o.material===m).o),glare,signs[0].o,bays[0].water]
   // The first bay enters at 44 m. Its steel frame, the impact particles
   // and far car silhouettes can all be invisible on the starting grid.
   // Prime one representative of each variant during the countdown.
   const bay=spans.find(row=>row.pit)?.p
   const steel=bay?.children.find(o=>o.isInstancedMesh&&o.material?.isMeshStandardMaterial)
   const metal=S.children.find(o=>o.name==='R12 / contact with metal')
   const far=roadImages14?.layer.children[0]
   // The spray and the two exhaust materials would otherwise link
   // when a car first rolls through a puddle or uses boost. Skip the
   // droplet buffers on Low, which never emits wheel particles.
   const water=metro.quality?streetRoad?.spray?.prepare?.():null
   const flame=red?.fire?.children
   for(const o of [steel,metal,far,water,flame?.[0],flame?.[1]])if(o?.material)samples.push(o)
   const test=new T.Group()
   test.traverse=visit=>samples.forEach(visit)
   for(const texture of textures.values())R.initTexture?.(texture)
   R.setRenderTarget(reflection);R.compile(test,C,S)
   if(!hdr){R.setRenderTarget(null);R.compile(test,C,S)}
   warmed.add(hdr)
  }finally{R.setRenderTarget(dest)}
 }
 return {root,bays,hasBay,show,prepared,place,update,prime,batches,signs,lifts50:kit.lifts50,lights:kit.lights,atlas,enabled,end,get arch(){return arch},
  get ready(){return ready},get failed(){return failed},get models(){return models}}
}

// LED pixels are decals a few millimetres in front of their housing.
// Reserve two depth units, never disable occlusion through other cars.
function screenDepth10(screen){
 const m=screen.material
 m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2
 m.fog=false
}
function timingSign(remain){
 const lap=remain===0
 const t=tex(lap?2048:768,lap?352:384,(g,w,h)=>{
  g.fillStyle='#061820';g.fillRect(0,0,w,h)
  if(lap){
   g.fillStyle='#6affeb';g.fillRect(0,0,w,14);g.fillRect(0,h-14,w,14)
   g.font='italic 900 166px Arial';g.fillStyle='white';g.textAlign='center'
   g.fillText('ПОСЛЕДНИЙ КРУГ',820,236,1534)
   g.fillStyle='#71ffdb';g.fillRect(1637,32,390,287)
   g.font='italic 900 182px Arial';g.fillStyle='#0a2030';g.fillText('2/2',1824,242,358)
  }else{
   g.fillStyle='#f7faf4';g.font='italic 900 276px Arial';g.fillText(String(remain),29,306,537)
   g.fillStyle='#ffc162';g.font='bold 142px Arial';g.fillText('м',595,301,132)
   g.fillStyle='#f5fbff'
   for(let j=0;j<remain/100;j++)g.fillRect(62+180*j,17,159,38)
  }
 })
 t.anisotropy=8
 return t
}

// Keep the original finish group, trigger, poster and playback surface.
// The actual finish and the lap clock share geometry and GPU buffers.
function mountTimingBridge(o,textures){
 const rack=spans.find(v=>v.at===LAP&&v.p.userData.lapClock).p
 const second=o.clone(),clockFace=timingSign(0)
 textures.set('lap',clockFace)
 o.name='R10/Finish';second.name='R10/Second lap'
 for(const obj of rack.children)obj.visible=false
 rack.add(second)
 const label=panel(rack,clockFace,0,7.116,.366,10.99,1.945)
 label.name='R10/Lap screen'
 ledGlass(label)
 screenDepth10(label);screenDepth10(finishSign)
 for(const obj of portalFrame.children)obj.visible=false
 portalFrame.add(o)
 finishSign.position.z=.366;finishSign.scale.set(10.99,1.91,1)
 for(const parent of [rack,portalFrame])for(const side of [-1,1]){
  for(const j of [1,3,5,7]){
   const light=halo(parent,j%4===1?0x9be2ff:0xffdaa4,side*j*1.31,9.36,.652,2.36,1.49)
   light.material.opacity=.432
  }
  halo(parent,parent===rack?0x31ffdb:0xff2918,11.36*side,4.19,1.02,1.61,8.35).material.opacity=.39
 }
 return {final:o,second,label,rack}
}
