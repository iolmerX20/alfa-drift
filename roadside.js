// Alfa Drift 42.19 • One unlit print master for the fascia, service lanes
// and the illuminated sign. Normalised to the visible height including bar.
// The rounded crown and open gap match the bank sign on the office atlas.
function bankMark14(g,x,y,h,ink){
 g.save()
 g.translate(x,y);g.scale(h,h);g.fillStyle=ink
 g.beginPath()
 g.moveTo(.336,0)
 g.bezierCurveTo(.261,0,.237,.044,.218,.1)
 g.lineTo(.014,.678);g.lineTo(.149,.678);g.lineTo(.196,.541)
 g.lineTo(.456,.541);g.lineTo(.5,.678);g.lineTo(.644,.678)
 g.lineTo(.449,.1);g.bezierCurveTo(.431,.044,.409,0,.336,0)
 g.closePath()
 g.moveTo(.331,.15);g.lineTo(.418,.424);g.lineTo(.235,.424)
 g.closePath();g.fill('evenodd')
 g.fillRect(0,.864,.66,.136)
 g.restore()
}

// Map an offset from the lane centre into a recycled, rotated block. The
// height and longitudinal coordinate come from the same road sample.
function station(a,s,lateral,height){
 const theta=slope(a),z=a-s,dx=X(s)-X(a)+lateral
 return new T.Vector3(dx*cos(theta)+z*sin(theta),height+hill(s)-hill(a),z*cos(theta)-dx*sin(theta))
}

// A single, continuous cutting on either side. Both neighbouring patches
// evaluate the same boundary at the same mileage, including the upper lip.
function rockCut(parent,material){
 const g=new T.PlaneGeometry(1,1,24,18)
 const cliff=mesh(parent,g,material,0,0,0)
 cliff.frustumCulled=false
 const vertex=g.attributes.position
 return (a,side)=>{
  for(let i=0;i<vertex.count;i++){
   const u=1-(i%25)/24,level=Math.floor(i/25)/18
   const s=a-8+16*u
   const skyline=15+6.6*sin(s*.021+side*2)+4.8*cos(s*.062+side)+3.6*sin(s*.113+side*5)
   const u0=min(1,max(0,(localDist(s)-1256)/136))
   const rise=u0*u0*(3-2*u0)
   const alt=level*rise*(max(5.5,skyline)+6.2*Math.pow(abs(sin(s*.037+side)),7))
   const fold=sin(.48*s+.25*alt)+.41*sin(s*1.72-alt*.39)+.26*cos(s*3.1+alt*4.2)
   const steps=Math.floor(alt/3.6+.21*sin(s*.43))*.7
   const bench=terrace(s,side)+(side>0?pitOffset(s):0)
   const x=side*(14.2+(1-rise)*32+bench+fold+(.22+.12*cos(s*.031))*alt+steps+level**5*9+1.4*cos(.066*s))
   const p=station(a,s,x,alt-2-10*(1-rise)+.32*sin(alt*3+s*.42))
   vertex.setXYZ(i,p.x,p.y,p.z)
  }
  vertex.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
 }
}

function highwaySign(at,number,jp,english,lap=false){
 const rack=group(city,X(at),hill(at),-at)
 if(lap)rack.userData.lapClock=true
 rack.userData.oldPortal=localDist(at)===2253||localDist(at)===2736
 spans.push({p:rack,at})
 const steel=lit(0x687780),dark=lit(0x202933)
 const w=lap?10.4:8.2,h=lap?2.16:2.55
 // Stanchions on the verge with a shallow truss and a maintenance catwalk.
 const z=0,y=6.98,posts=[],feet=[]
 for(const sign of [-1,1]){
  const x=10.14*sign
  posts.push(cyl(rack,steel,x,3.54,z,.164,8.35,12))
  feet.push(cyl(rack,dark,x,1,z,.23,2.4,12))
  for(const yy of [6.25,7.36])cyl(rack,chrome,x,yy,z,.208,.14,12)
  box(rack,steel,x-sign*1.02,5.94,z,.105,2.88,.13).rotation.z=-sign*.81
 }
 for(const v of [6.05,7.6])box(rack,steel,0,v,-.035,20.56,.14,.24)
 for(let i=0;i<14;i++)box(rack,steel,(i-6.5)*1.44,6.83,0,.082,2.07,.08).rotation.z=(i%2?1:-1)*.745
 box(rack,dark,0,y,.263,w+.14,h+.14,.237)
 const t=tex(1536,lap?320:480,(g,W,H)=>{
  const bg=g.createLinearGradient(0,0,0,H)
  bg.addColorStop(0,lap?'#232932':'#188167');bg.addColorStop(1,lap?'#0c0d0e':'#035143')
  g.fillStyle=bg;g.fillRect(0,0,W,H)
  g.lineWidth=7;g.strokeStyle=lap?'#ffbf43':'#eaf6ed'
  g.beginPath();g.roundRect(15,15,W-30,H-30,18);g.stroke()
  g.textAlign='center';g.fillStyle='white'
  if(lap){
   for(let j=0;j<6;j++)for(let i=0;i<5;i++){
    g.fillStyle=(j+i)%2?'#101416':'#fff';g.fillRect(53+i*38,46+j*38,38,38)
   }
   g.fillStyle='#ffcb53';g.font='900 119px Arial';g.fillText('ПОСЛЕДНИЙ КРУГ',784,204,998)
   g.font='900 92px Arial';g.fillStyle='white';g.fillText('2/2',1372,197)
   g.fillStyle='#07070760'
   for(let j=0;j<H;j+=6)g.fillRect(0,j,W,1.3)
  }else{
   g.beginPath();g.arc(210,240,136,0,pi*2);g.fill()
   g.fillStyle='#075244';g.font='900 126px Arial';g.fillText(number,210,284,213)
   g.fillStyle='#f6faf4';g.font='bold 166px sans-serif';g.fillText(jp,789,218,778)
   g.font='bold 92px Arial';g.fillText(english,789,358,800)
   g.save();g.translate(1348,237);g.rotate(Math.sign(slope(at+21)-slope(at))*.22)
   g.beginPath()
   for(const [x,y] of [[-33,140],[33,140],[33,-15],[112,-15],[0,-146],[-112,-15],[-33,-15]])g.lineTo(x,y)
   g.fill();g.restore()
  }
  // Diffuse falloff from the downward-facing luminaires.
  for(let j=0;j<3;j++){
   const x=(j+.5)*W/3,l=g.createRadialGradient(x,4,0,x,0,410)
   l.addColorStop(0,'#e1faff54');l.addColorStop(1,'#e1faff00')
   g.fillStyle=l;g.fillRect(x-410,0,820,H)
  }
 })
 t.anisotropy=8
 const face=panel(rack,t,0,y,.397,w,h)
 if(lap)ledGlass(face)
 for(const i of [-1,0,1]){
  const x=i*w/3
  box(rack,steel,x,y+h*.5+.092,.52,.06,.062,.77)
  box(rack,dark,x,y+h*.5+.04,.86,.86,.136,.254)
  box(rack,0xfffcde,x,y+h*.5-.034,.86,.78,.014,.19)
  halo(rack,0xecfff9,x,y+h*.5-.048,.87,1.8,.51).material.opacity=.34
 }
 // The road uses global z for mileage. Align the base of each leg
 // to the grade below its tangent, even on the crest before the tunnel.
 rack.rotation.y=-slope(at)
 for(const leg of [...posts,...feet]){
  const ground=hill(at-leg.position.x*sin(slope(at)))-hill(at)
  leg.position.y+=ground/2;leg.scale.y*=(1-ground/leg.geometry.parameters.height)
 }
 // Give the high chase camera space under the Tokyo Bay truss. Keep the
 // bases on the slope, including when the original bridge is used instead.
 if(route9&&localDist(at)===670)prepareDistrict(async()=>{
  await route9.prepared
  if(!route9.ready)return
  const lift=1.8
  for(const part of rack.children){
   if(feet.includes(part))continue
   if(posts.includes(part)){
    part.position.y+=lift/2
    part.scale.y+=lift/part.geometry.parameters.height
   }else part.position.y+=lift
  }
  rack.userData.bayLift=lift
 })
}

// Keep the cut continuous across 16 m seams while opening small terraces
// for the two low branches above the valley.
const mountainBanks=[[1536,-1,1],[2160,1,0]]
function terrace(s,side){
 let inset=0
 for(const [at,bankSide] of mountainBanks)if(bankSide===side){
  const k=Math.min(1,Math.max(0,(36-Math.abs(localDist(s)-at))/19))
  inset+=k*k*(3-2*k)*22
 }
 return inset
}
function bankFronts(){
 const maps=Array.from({length:3},()=>tex(1200,400,g=>{g.fillStyle='#192231';g.fillRect(0,0,1200,400)}))
 atlas('offices',image=>{
  const cuts=[.003,.335,.664,.999]
  maps.forEach((map,i)=>{
   const y=cuts[i]*image.height,h=cuts[i+1]*image.height-y
   map.image.getContext('2d').drawImage(image,3,y+3,image.width-6,h-6,0,0,1200,400)
   map.anisotropy=12;map.needsUpdate=true
  })
 })
 // The elevated sites face approaching traffic. Reuse geometry and the
 // same atlas on both laps.
 prepareScene(()=>{
  for(const [local,side,index] of mountainBanks){
   const bank=pavilion(maps[index],index===0)
   for(const base of [0,LAP]){
    const at=local+base,p=base?bank.clone():bank
    p.position.set(X(at)+side*19.9,hill(at)+1.08,-at)
    p.rotation.y=-slope(at)-side*.84
    p.userData.bank=index
    p.visible=false;city.add(p);spans.push({p,at})
   }
  }
 })
 return maps
}
function cityBank(at,side){
 const stations=[64,176,272,544,624,2800,2912,3056,3152]
 const i=stations.indexOf(localDist(at))
 return i>=0&&side===(i%2?1:-1)?i%3:-1
}

// Generate side-lane furniture in world coordinates. On curves, every
// beam and kerb follows X(s) and hill(s), independent of the block pool.
function buildPits(){
 const steel=lit(0x2a373d),mint=un(0x69ffdf),amber=un(0xffcc37)
 // Two enamel liveries. The sign and the lower-detail canopy share
 // their plate and district stripe, but only the approach has an arrow.
 const plates=[false,true].map(mountain=>[true,false].map(approach=>{
  const base=mountain?'#241e18':'#061924',ink=mountain?'#ffbe5d':'#76ffe6'
  const map=tex(1024,approach?256:200,(g,w,h)=>{
   const gloss=g.createLinearGradient(0,0,0,h)
   gloss.addColorStop(0,mountain?'#544435':'#1c404d')
   gloss.addColorStop(.47,base);gloss.addColorStop(1,mountain?'#171619':'#0b1922')
   g.fillStyle=gloss;g.fillRect(0,0,w,h)
   g.fillStyle=ink;g.fillRect(17,13,990,4);g.fillRect(17,h-17,990,4)
   g.fillStyle='#db251c';g.fillRect(23,25,h-50,h-50)
   bankMark14(g,h*.5-(h-91)*.33,45,h-91,'#fffdf3')
   g.fillStyle='#fffefa'
   g.font='900 '+(approach?146:128)+'px Arial,sans-serif'
   g.fillText('PIT STOP',h-2,approach?181:147,approach?539:566)
   g.fillStyle=ink
   if(approach){
    g.fillRect(829,42,4,172)
    g.beginPath()
    for(const [x,y] of [[859,175],[941,93],[877,93],[877,61],
                       [997,61],[997,181],[965,181],[965,117],[883,199]])g.lineTo(x,y)
    g.closePath();g.fill()
   }else{
    g.fillRect(807,28,188,144)
    g.fillStyle=base;g.font='900 109px Arial';g.fillText('2 с',827,139,151)
   }
   for(const x of [12,1012])for(const y of [34,h-34]){
    g.fillStyle='#8a979e';g.beginPath();g.arc(x,y,5,0,2*Math.PI);g.fill()
    g.fillStyle=base;g.fillRect(x-3,y-1,6,2)
   }
  })
  map.anisotropy=8
  return map
 }))
 const concrete=lit(0x596469),vinyl=lit(0x171f29),tool=lit(0xc93521),white=un(0xe4f6ff)
 const tyres=new T.TorusGeometry(.267,.114,8,24)
 const tyre=lit(0x12171a)
 const bayNumbers=Array.from({length:4},(_,i)=>tex(512,256,(g,w,h)=>{
  g.fillStyle='#18252b';g.fillRect(0,0,w,h)
  g.fillStyle='#81ffcf';g.fillRect(0,0,22,h)
  g.font='italic 900 106px Arial';g.fillText('PIT  0'+(i+1),54,128)
  g.font='700 51px Arial';g.fillStyle='white';g.fillText('ALFA  /  SERVICE',55,202,414)
 }))
 // The high chase eye sits 5.24 m above the road, up to 6.37 m
 // with the Roadster airborne. Keep the two fixed signs clear of both.
 const boardY=new URLSearchParams(location.search).get('r10')==='0'?5.23:8.03
 for(const at of pitStarts){
  const p=group(city)
  const mountain=zone(at+86)===2
  const accent=mountain?amber:mint
  const [board,baySign]=plates[+mountain]
  p.userData.pit=at
  const stockBay=group(p),bayTrim=group(p)
  p.userData.bayTrim=bayTrim
  p.userData.stockBay=stockBay
  let mounting=p
  spans.push({p,at:at+86,pit:true})
  const point=(s,x,y)=>new T.Vector3(X(s)+x,hill(s)+y,-s)
  function bar(from,to,mat,w,h){
   const o=box(mounting,mat,0,0,0,w,h,from.distanceTo(to)+.02)
   o.position.lerpVectors(from,to,.5)
   // Aim local +Z along the bay without rolling the wide roof on grades.
   o.lookAt(from)
   return o
  }
  for(const s of [at-102,at+4]){
   const x=X(s)+10.45,y=hill(s)+boardY
   const post=boardY+.22
   const back=-s-.292
   // Set the foot back on the apron to leave both arrows
   // in view from the right lane. The high plate stays at full height.
   const reach=s>at?2.75:0
   const foot=x+reach
   box(p,steel,foot,y-.085-post*.5,back,.251,post,.294)
   box(p,steel,foot,y-boardY+.421,back,.461,.996,.56)
   box(p,chrome,foot,y-boardY+.96,back,.479,.082,.587)
   if(reach)box(p,steel,foot,y+.391,back,.251,.719,.294)
   box(p,steel,x-2.95,y,-s,6.43,1.67,.24)
   panel(p,board,x-2.95,y,.135-s,6.32,1.56)
   box(p,accent,x-2.95,y-.82,-s,6.38,.034,.267)
   // Paired returns, aluminium rails, end shoes and the lower diagonal.
   for(const dir of [-1,1]){
    box(p,chrome,x-2.95,y+dir*.817,-s-.042,6.445,.064,.318)
    box(p,steel,x-2.95+reach*.5,y+dir*.555,back,6.472+reach,.123,.251)
    box(p,steel,x-2.95+dir*3.187,y,-s,.101,1.596,.287)
    box(p,chrome,foot-.094,y+dir*.547,back-.06,.546,.192,.238)
    bar(new T.Vector3(x-1.062,y+dir*.53,back),new T.Vector3(x-3.073,y-dir*.55,back),steel,.088,.101)
   }
   bar(new T.Vector3(foot,y-1.848,back),new T.Vector3(x-1.66,y-.64,back),steel,.12,.098)
  }
  {
   // A driver can lose the high sign behind a mirror or the windscreen
   // frame. Repeat the same arrow just past the mouth, outside the rail.
   const s=at+(mountain?14:19.5)
   const w=mountain?4.85:4.23,h=mountain?1.62:1.743,height=w/4
   const marker=group(p,X(s)+pitOffset(s)+(mountain?12.54:12.16),hill(s),-s)
   marker.rotation.y=-slope(s)-(mountain?.46:.41)
   for(const side of [-1,1])box(marker,steel,side*w*.35,h*.45,-.145,.124,h+.14,.16)
   box(marker,steel,0,h,0,w+.1,height+.08,.15)
   panel(marker,board,0,h,.082,w,height)
   box(marker,accent,0,h-height*.5-.027,0,w+.1,.04,.173)
  }
  for(let i=0;i<176;i+=4){
   const a=at+i,b=a+4
   for(const x of [9.06,14.55]){
    const pos=s=>x===9.06?x:8.55+pitOffset(s)
    // Leave the mouth open. Dashes mark the crossing, a solid line
    // follows the outside rail and the protected part of the service lane.
    const crossing=x===9.06&&(i<64||i>=112)
    if(i>12&&i<164&&(!crossing||i%8===0)){
     const end=crossing?a+2.35:b
     bar(point(a,pos(a),.024),point(end,pos(end),.024),mint,.112,.024)
    }
   }
   if(i===64){
    for(const h of [.16,.42,.65]){
     bar(point(a-.1,9.43,h),point(a-.028,9.43,h),amber,.477,.11)
    }
   }
   if(i>=64&&i<112){
    bar(point(a,9.43,.34),point(b,9.43,.34),steel,.48,.68)
    bar(point(a,9.43,.718),point(b,9.43,.718),i%8?amber:mint,.49,.088)
   }
   if(i>=72&&i<104){
    mounting=stockBay
    // Lapped roof panels, fascia, recessed fixtures and edge drains.
    const mid=point(a+2,12.46,4.66)
    const roof=box(stockBay,steel,mid.x,mid.y,mid.z,6.93,.36,4.08)
    roof.rotation.x=grade(a+2)
    roof.scale.x+=abs(X(a)-X(b))
    for(const x of [9.18,15.77]){
     bar(point(a,x,4.81),point(b,x,4.81),vinyl,.24,.68)
     bar(point(a,x,5.13),point(b,x,5.13),concrete,.29,.09)
     bar(point(a,x,4.98),point(b,x,4.98),mint,.26,.04)
    }
    for(const x of [10.8,13.97]){
     bar(point(a,x,4.39),point(b,x,4.39),vinyl,.44,.17)
     bar(point(a+.18,x,4.28),point(b-.18,x,4.28),white,.25,.065)
    }
    bar(point(a,14.4,.034),point(b,14.4,.034),vinyl,.32,.034)
    for(let n=0;n<16;n++){
     const v=point(a+n/4,14.4,.059)
     box(stockBay,concrete,v.x,v.y,v.z,.31,.024,.051)
    }
    bar(point(a,9.19,4.45),point(b,9.19,4.45),mint,.09,.13)
    if(i%8===0){
     for(const x of [9.63,15.46]){
      const leg=point(a,x,2.14);box(stockBay,steel,leg.x,leg.y,leg.z,.19,4.56,.23)
      box(stockBay,concrete,leg.x,leg.y-1.76,leg.z,.49,.93,.58)
      for(let j=0;j<4;j++)box(stockBay,j%2?vinyl:amber,leg.x,leg.y-1.86+j*.14,leg.z,.51,.135,.6)
      box(stockBay,steel,leg.x,leg.y+2.01,leg.z,.44,.32,.56)
      box(stockBay,mint,leg.x,leg.y+.41,.124+leg.z,.068,2.77,.05)
     }
     box(stockBay,0xf6fff4,X(a)+12.3,hill(a)+4.38,-a,5.54,.08,.28)
     // Keep the pool tangent to the sloping mountain lane.
     const pool=halo(bayTrim,mountain?0xffb853:0x39ffd4,X(a)+12.24,hill(a)+.045,-a,5.43,10,true)
     pool.rotation.x+=grade(a)
     pool.material.opacity=mountain?.41:.63
    }
    mounting=p
   }
  }
  // Recessed service wall in short sections parallel to the grade.
  for(let i=72;i<104;i+=8){
   const a=at+i,b=a+8
   mounting=stockBay
   for(const x of [9.64,15.46]){
    for(const y of [3.51,4.31])bar(point(a,x,y),point(b,x,y),steel,.19,.14)
    for(let n=0;n<6;n++){
     const y=n%2?3.5:4.29
     bar(point(a+n*8/6,x,y),point(a+(n+1)*8/6,x,7.79-y),concrete,.085,.081)
    }
   }
   for(const x of [10.26,14.61])bar(point(a,x,4.33),point(b,x,4.33),white,.075,.05)
   mounting=bayTrim
   for(const y of [1.01,3.39])bar(point(a,15.81,y),point(b,15.81,y),mint,.09,.078)
   bar(point(a,16,2.01),point(b,16,2.01),vinyl,.26,4.46)
   for(let j=0;j<12;j++){
    const y=1.2+j*.16
    bar(point(a+.38,15.849,y),point(b-.38,15.849,y),concrete,.085,.121)
   }
   // Recessed illuminated wall rails, behind the service apron on both LODs.
   for(const y of [1.1,3.26]){
    bar(point(a+.28,15.76,y),point(b-.28,15.76,y),steel,.12,.1)
    bar(point(a+.4,15.69,y),point(b-.4,15.69,y),accent,.032,.036)
   }
   for(const offset of [.36,7.64]){
    const v=point(a+offset,15.67,2.16)
    box(bayTrim,steel,v.x,v.y,v.z,.16,2.2,.14)
    for(const y of [-.86,.86])box(bayTrim,chrome,v.x-.088,v.y+y,v.z,.042,.07,.07)
   }
   const q=point(a+2,15.47,0),cart=group(stockBay,q.x,q.y,q.z)
   cart.rotation.y=-slope(a+2)
   // The trolley and tyre stack sit on a raised service apron.
   mounting=stockBay
   bar(point(a,15.46,.21),point(b,15.46,.21),concrete,1.46,.53)
   bar(point(a,14.77,.48),point(b,14.77,.48),amber,.13,.057)
   for(const z of [-.61,.61])for(const x of [-.23,.23])
    box(cart,tyre,x,.59,z,.12,.27,.19)
   box(cart,steel,0,.57,-1.69,.86,.21,.9)
   box(cart,tool,0,1.34,0,.63,1.29,1.56)
   for(const z of [-.67,.67])box(cart,chrome,-.325,1.34,z,.054,1.27,.055)
   for(let j=0;j<4;j++)box(cart,vinyl,-.32,.89+j*.204,0,.03,.021,1.26)
   box(cart,steel,0,2.42,.51,.14,.82,.09)
   box(cart,vinyl,-.14,2.71,.51,.18,.64,1.03)
   box(cart,mint,-.24,2.71,.51,.025,.46,.88)
   for(let j=0;j<3;j++)box(cart,vinyl,-.26,2.58+.116*j,.61,.032,.066,.59-j*.1)
   box(cart,steel,0,2,0,.72,.084,1.68)
   for(let j=0;j<5;j++)box(cart,chrome,-.332,.98+j*.204,0,.048,.045,1.36)
   for(let j=0;j<4;j++)mesh(cart,tyres,tyre,0,.847+j*.232,-1.69).rotation.x=pi/2
   box(cart,vinyl,0,2.73,-1.69,.13,1.24,2.29)
   panel(cart,bayNumbers[(i-72)/8],-.081,2.73,-1.69,2.22,1.12).rotation.y=-pi/2
   mounting=p
   batchArchitecture(cart)
  }
  for(const s of [-1,1]){
   mounting=bayTrim
   const strut=point(at+72,12.54+s*2.91,3.08)
   bar(strut,point(at+72,12.54+s*1.72,4.42),steel,.21,.23)
   mounting=p
   bar(point(at+81,12.36+s*1.19,.05),point(at+87,12.36+s*1.19,.05),amber,.12,.02)
  }
  for(const a of [at+81,at+87]){
   const mark=point(a,12.36,.043)
   box(p,amber,mark.x,mark.y,mark.z,2.54,.02,.146)
  }
  const pos=point(at+70.8,12.4,4.91)
  box(bayTrim,steel,pos.x,pos.y,pos.z,6.65,1.53,.39)
  for(const side of [-1,1])box(bayTrim,steel,pos.x+side*2.87,pos.y-.46,pos.z-.61,.16,.29,1.45)
  box(bayTrim,accent,pos.x,pos.y-.73,pos.z+.21,6.59,.055,.06)
  // Guide the turn before the divider. Keep the four chevrons in
  // the existing trim batch, with clearance above the painted line.
  for(const [station,x] of [[10,5.97],[23,7.88],[36,10.18],[50,12.05]]){
   const a=at+station,y=point(a,x,.055)
   for(const side of [-1,1]){
    const end=point(a-2.25-side*.41,x-.836+side*1.04,.055)
    bar(y,end,mint,.26,.023)
   }
  }
  batchArchitecture(stockBay,true)
  batchArchitecture(bayTrim,true)
  batchArchitecture(p,true)
  panel(bayTrim,baySign,pos.x,pos.y,pos.z+.21,6.43,1.28)
 }
}

// Static architecture shares two draws (lit structure / luminous trim).
function batchArchitecture(parent,brushed=false){
 for(const bright of [false,true]){
  const parts=parent.children.filter(o=>o.geometry===cube&&!o.material.transparent&&!!o.material.isMeshBasicMaterial===bright)
  if(parts.length<2)continue
  const batch=new T.InstancedMesh(cube,bright?un(0xffffff):lit(0xffffff),parts.length)
  if(brushed&&!bright){
   batch.material.customProgramCacheKey=()=> 'service-steel-v3'
   batch.material.onBeforeCompile=shader=>{
    shader.uniforms.detailV3={value:detailV3}
    shader.vertexShader='varying vec3 servicePos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     servicePos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader='uniform sampler2D detailV3;varying vec3 servicePos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 st=vec2(servicePos.x+servicePos.z,servicePos.y+.1*servicePos.z);
     float steel=texture2D(detailV3,vec2(.504,.004)+fract(st*.41)*.492).r;
     outgoingLight*=.45+steel*1.1;
     #include <opaque_fragment>`)
   }
  }
  parts.forEach((o,i)=>{
   o.updateMatrix();batch.setMatrixAt(i,o.matrix);batch.setColorAt(i,o.material.color);parent.remove(o)
  })
  parent.add(batch)
 }
}

// Continuous pavement with a retaining face. Shared stations include the
// grade and pit flare; a straight box floating on the road tangent cannot.
function buildVerges(parent){
 const g=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array(2*9*4*3),3)
 for(let side=0;side<2;side++)for(let j=0;j<8;j++)for(let k=0;k<3;k++){
  const n=side*36+j*4+k
  indices.push(n,n+1,n+4,n+4,n+1,n+5)
 }
 g.setIndex(indices);g.setAttribute('position',pos)
 const material=lit(0x303844);material.side=T.DoubleSide;material.roughness=.91;material.metalness=.04
 // At a grazing camera angle the turquoise key light used to wash out
 // the entire uphill shoulder. Keep an unpolished, jointed concrete bed.
 surfaceShader(material,'concrete-shoulder',`
  vec2 st=streetCoord.xz/2.5;
  vec2 seam=abs(fract(st)-.5);
  float joint=smoothstep(.486,.499,max(seam.x,seam.y));
  float slab=fract(sin(dot(floor(st),vec2(34.81,75.12)))*4531.8);
  float grit=fract(sin(dot(floor(st*136.),vec2(27.3,15.87)))*7283.6);
  float aggregate=texture2D(detailV3,vec2(.504)+fract(st)*.492).r;
  outgoingLight=(.45+.99*aggregate)*(.135*outgoingLight+vec3(.039,.044,.052)*(.72+.35*slab+.21*grit))*(1.-.52*joint);
 `)
 const shoulder=mesh(parent,g,material,0,0,0)
 shoulder.frustumCulled=false
 return a=>{
  const l=localDist(a)
  shoulder.visible=route9?.ready?(l<664||l>=1368&&l<2256||l>=2736):l<680||l>=1248
  if(!shoulder.visible)return
  let i=0
  for(const side of [-1,1])for(let j=0;j<=8;j++){
   const at=a+2*j-8,s=localDist(at)
   const extra=side===1?pitOffset(at):0
   const outer=side*(s>=1200&&s<2728?42:52)
   const h=s>1200&&s<1376?-.04-13*Math.pow((1376-s)/136,2):-.04
   for(const [w,y] of [[9.75+extra,-9],[9.75+extra,h],[14.5+extra,h+.04],[abs(outer),h+.12]]){
    const p=station(a,at,side*w,y)
    pos.setXYZ(i++,p.x,p.y,p.z)
   }
  }
  pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
 }
}

function tunnelPortals(){
 const stone=lit(0x626c74),dark=lit(0x222932),lining=lit(0x48515d)
 const plate=tex(768,112,(g,w,h)=>{
  g.fillStyle='#19282b';g.fillRect(0,0,w,h)
  g.fillStyle='#ffda91';g.font='bold 64px sans-serif';g.textAlign='center'
  g.fillText('奥多摩  /  METRO  02',w*.5,78)
 })
 for(const base of [0,LAP])for(const entrance of [true,false]){
  const at=base+(entrance?2248:2728)
  const p=group(city,X(at),hill(at),-at)
  p.userData.oldPortal=true
  spans.push({p,at});p.rotation.y=-slope(at)+(entrance?0:pi)
  box(p,stone,0,11.38,-2,37,4.82,5.6)
  box(p,dark,0,13.95,-2,39,.4,6.1)
  box(p,lining,0,9.28,.9,22.4,.74,1.58)
  box(p,0xffcf85,0,8.94,1.7,20.8,.046,.09)
  for(const s of [-1,1]){
   box(p,stone,s*14.64,4,-2,8.16,12,5.6)
   box(p,lining,s*10.86,4.23,.9,.95,9.57,1.58)
   box(p,lining,s*9.51,8.1,.9,.84,3.43,1.58).rotation.z=s*.815
   box(p,dark,s*13.62,5.11,1.19,1.85,12.58,1.44)
   for(let j=0;j<8;j++)box(p,dark,s*15,1.13*j+.22,.812,7.63,.036,.13)
   box(p,0xffedb5,s*10.41,3.8,1.71,.064,6.99,.1)
   box(p,0x52ffbf,s*5.7,9.44,1.71,.95,.15,.1)
   for(let j=0;j<6;j++)box(p,0xffb031,s*10.92,.52+j*.48,1.709,.65,.16,.09).rotation.z=s*.39
   const bank=mesh(p,crag,rock,24*s,1.2,-4)
   bank.scale.set(12.4,14.4,10.6)
  }
  if(entrance){
   for(let j=-2;j<=2;j++){
    const crest=mesh(p,crag,rock,j*9,13.6,-6)
    crest.scale.set(11,3.7+1.9*cos(j*2.9),6.2)
   }
   panel(p,plate,0,11.26,.89,9.4,1.37)
  }
  batchArchitecture(p)
 }
}

// The entrance is the local XY plane. The foundation stays level on the
// mountainside. The deep window returns are visible before and after the bend.
function pavilion(interior,rounded){
 const b=new T.Group(),frame=group(b)
 const steel=lit(0x28272a),bronze=lit(0x886447),wood=lit(0x71442b),concrete=lit(0x4b4d51)
 const lamp=un(0xffe2ac),red=un(0xd61b16),silk=un(0xffedd5)
 const block=(...args)=>box(frame,...args)
 const half=9,radius=rounded?2.75:.12,flat=half-radius
 const fascia=rounded?0xaa1015:0x282427
 // A continuous curtain wall. On the curved branch the roof, glazing,
 // light strips and metalwork follow the same pair of quarter circles.
 function outline(offset){
  const path=[]
  for(const s of [-1,1]){
   const corner=[]
   corner.push([s*(half+offset),-8])
   for(let i=0;i<=10;i++){
    const a=pi*.05*i
    corner.push([s*(flat+cos(a)*(radius+offset)),sin(a)*(radius+offset)-radius])
   }
   path.push(...(s===1?corner.reverse():corner))
  }
  return path
 }
 function slab(offset,y,thickness,color){
  const path=outline(offset)
  const shape=new T.Shape(path.map(([x,z])=>new T.Vector2(x,-z)))
  const g=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false})
  g.rotateX(-pi/2)
  return mesh(b,g,color,0,y,0)
 }
 function band(offset,y,h,material){
  const path=outline(offset),g=new T.PlaneGeometry(1,1,path.length-1,1)
  // Keep the letters and metal joints at the same scale on bends.
  let length=0
  for(const [i,[x,z]] of path.entries()){
   if(i)length+=Math.hypot(x-path[i-1][0],z-path[i-1][1])
   g.attributes.position.setXYZ(i,x,h,z)
   g.attributes.position.setXYZ(i+path.length,x,0,z)
   g.attributes.uv.setX(i,length)
   g.attributes.uv.setX(i+path.length,length)
  }
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)/length)
  g.computeVertexNormals()
  return mesh(b,g,material,0,y,0)
 }
 // Reuse the photographic atlas for the recessed lobby and side rooms.
 // Each crop has its own UVs. The glass, counters and columns sit in front.
 function room(x,z,y,w,h,angle,left,top,right,bottom){
  const surface=panel(b,interior,x,y,z,w,h)
  surface.rotation.y=angle
  surface.geometry=plane.clone()
  const uv=surface.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,left+(right-left)*uv.getX(i),1-bottom+(bottom-top)*uv.getY(i))
  return surface
 }
 const bed=lit(0x4a4741)
 bed.roughness=.92;bed.metalness=.04
 surfaceShader(bed,'bank-plinth',`
  vec2 p=vec2(streetCoord.x+.73*streetCoord.z,streetCoord.y*2.7);
  float joint=smoothstep(.479,.497,abs(fract(p.y)-.5));
  float grain=fract(sin(dot(floor(p*35.),vec2(23.6,13.2)))*1437.36);
  outgoingLight=(.31*outgoingLight+vec3(.025,.019,.016))*(1.-joint*.55)*(.84+.23*grain);
 `)
 slab(1.05,-4.8,4.62,bed)
 slab(1.22,-.18,.18,concrete)
 slab(1.14,-.27,.045,un(0xd59257))
 // Bake joint lines, pools from the ceiling rings and contact shadows
 // onto the stone floor. Extra scene lights would affect the entire road.
 const stone=tex(768,384,(g,w,h)=>{
  g.fillStyle='#504537';g.fillRect(0,0,w,h)
  function light(x,y,rx,ry,c){
   g.save();g.translate(x,y);g.scale(rx,ry)
   const f=g.createRadialGradient(0,0,0,0,0,1)
   f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00')
   g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore()
  }
  for(const s of [-1,1]){
   const x=w/2+s*166
   light(x,174,177,150,'#ffd595af')
   light(x,145,111,46,'#0e0704f3')
   light(w/2+s*(flat-.52)*40,150,30,26,'#0e0704ee')
   light(w/2+s*72,70,21,36,'#140c07e0')
  }
  light(w/2,135,104,176,'#ffdea876')
  g.fillStyle='#160f0c63'
  for(let i=0;i<20;i++)g.fillRect(4+i*40,0,1,h)
  for(let i=0;i<10;i++)g.fillRect(0,10+i*40,w,1)
 })
 stone.anisotropy=4
 const floor=slab(.26,0,.052,new T.MeshBasicMaterial({map:stone})).geometry.attributes
 for(let i=0;i<floor.uv.count;i++){
  floor.uv.setXY(i,.5+floor.position.getX(i)/19.2,.82+floor.position.getZ(i)/9.6)
 }
 // Deep projecting canopy, recessed light channels and a shadow gap.
 slab(.18,4.08,.24,steel)
 slab(.38,4.32,1.56,lit(fascia))
 slab(.54,5.88,.18,steel)
 slab(.46,6.06,.044,un(rounded?0xd83625:0x9a8673))
 slab(.53,4.28,.062,steel)
 band(.41,4.35,.04,rounded?red:lamp)
 band(.16,4.04,.046,silk)
 const wrap=2*(flat+8-radius+(radius+.4)*pi/2)
 const signTexture=tex(Math.round(wrap*96),150,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,rounded?'#74070b':'#151417')
  grad.addColorStop(.52,rounded?'#cc120e':'#2e2e30')
  grad.addColorStop(1,rounded?'#810309':'#191a1c')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  for(const side of [-1,1]){
   const corner=w/2+side*(flat+.7)*96
   const sheen=g.createLinearGradient(corner-260,0,corner+260,0)
   sheen.addColorStop(0,'#00000000');sheen.addColorStop(.33,'#00000010')
   sheen.addColorStop(.5,'#fff6d63b');sheen.addColorStop(.78,'#08061438')
   sheen.addColorStop(1,'#08061400');g.fillStyle=sheen;g.fillRect(corner-260,0,520,h)
  }
  for(let i=w/2%122;i<w;i+=122){
   g.fillStyle='#10080855';g.fillRect(i,0,1.5,h)
   g.fillStyle='#ffffff12';g.fillRect(i+1.5,0,1,h)
  }
  g.shadowColor=rounded?'#ffd3b8':'#ffb283';g.shadowBlur=17
  g.fillStyle='#fffdf8';g.font='900 100px Arial'
  const x=w/2-(rounded?4.8:6.7)*96
  g.fillText('А',x,101);g.fillRect(x+1,111,71,10)
  g.font='bold 92px Arial';g.fillText('Альфа-Банк',x+102,107)
 })
 signTexture.anisotropy=8
 band(.4,4.32,1.56,new T.MeshBasicMaterial({map:signTexture}))
 const glassMat=new T.MeshStandardMaterial({color:0x8dbdc7,roughness:.085,metalness:.59,
   transparent:true,opacity:.18,depthWrite:false,envMapIntensity:1.55})
 band(.025,.07,3.98,glassMat)
 for(const h of [.11,3.58,4.01])band(.055,h,.058,steel)
 // Offset the far wall across the width, with each side extending back
 // into a lit room. No printed fascia on any layer behind the glass.
 const top=rounded?.37:.32,end=.926,back=-5.85
 room(0,back,2.1,17.92,4.18,0,.05,top,.95,end)
 for(const s of [-1,1]){
  room(s*8.83,-4.16,2.09,7.36,4.08,-s*pi/2,s>0?.06:.659,top,s>0?.34:.932,end)
  for(let j=0;j<(rounded?4:1);j++){
   const a=j*pi/8
   block(steel,s*(flat+sin(a)*(radius+.06)),2.05,cos(a)*(radius+.06)-radius,.075,4.1,.116).rotation.y=s*a
  }
  for(let j=0;j<4;j++)block(steel,s*9.05,2.06,-radius-1.42*j,.13,4.08,.087)
  for(let j=0;j<13;j++){
   const depth=-7.87+j*.194
   block(j%3?wood:bronze,9.17*s,2.18,depth,.36,4.36,.094).rotation.y=s*.34
  }
  // Individually lit concrete columns, recessed fittings and baffles.
  const x=s*(flat-.52)
  const column=lit(0xa38871);column.roughness=.61
  cyl(b,column,x,2,-1.96,.29,4.04,24)
  cyl(b,lamp,x,3.92,-1.96,.332,.07,24)
  const ring=mesh(b,new T.TorusGeometry(1.72,.034,6,56),silk,s*4.13,3.42,-2.61)
  ring.rotation.x=pi/2
  for(const k of [-1,1])block(steel,s*4.13+k*1.72,3.76,-2.61,.016,.68,.016)
  halo(b,0xffb769,s*4.13,3.39,-2.42,4.6,.64).material.opacity=.53
  halo(b,0xffbd73,s*4.23,.066,-1.3,5.3,5.1,true).material.opacity=.37
  // Reception island or seating, visibly separated from the back wall.
  if((s===1)===rounded){
   block(wood,s*4.35,.586,-1.83,3.33,1.08,1.01)
   block(silk,s*4.35,1.14,-1.83,3.44,.095,1.12)
   block(lamp,s*4.35,.18,-1.313,3.16,.037,.021)
   for(let i=0;i<2;i++){
    block(steel,s*(3.52+i*1.55),1.37,-1.73,.064,.39,.066)
    block(steel,s*(3.52+i*1.55),1.6,-1.73,.59,.36,.056)
   }
  }else{
   const velvet=lit(0x9c1818)
   for(let j=0;j<3;j++){
    const x=s*(3.12+j*1.02)
    block(steel,x,.199,-2.1,.92,.28,.7)
    block(velvet,x,.47,-2.06,.99,.33,.79)
    block(velvet,x,.841,-2.43,.99,.73,.21).rotation.x=-.14
   }
   cyl(b,bronze,s*4.15,.42,-.97,.052,.77)
   cyl(b,lamp,s*4.15,.8,-.97,.43,.042,32)
  }
 }
 const modules=rounded?4:6
 for(let k=-modules+1;k<modules;k++){
  if(Math.abs(k)<2)continue
  block(steel,flat*k/modules,2.07,.073,.077,4,.119)
 }
 // Double doors and a narrow vestibule run through the curtain wall.
 const surround=rounded?bronze:red
 for(const s of [-1,1]){
  block(surround,s*1.87,1.97,.19,.31,3.95,.63)
  block(steel,s*1.62,1.74,.277,.076,3.44,.12)
  block(steel,s*.043,1.74,.276,.061,3.44,.12)
  block(bronze,s*.22,1.54,.369,.05,1.31,.062)
  block(silk,s*.847,1.29,.34,1.42,.036,.012)
 }
 block(surround,0,3.793,.193,4.04,.43,.61)
 block(lamp,0,3.554,.255,3.46,.032,.17)
 if(!rounded){
  block(steel,0,4.207,.86,21.08,.233,2.83)
  for(let x=-10;x<=10;x+=.245)block(wood,x,4.064,1.16,.146,.094,2.07)
  for(const z of [.61,2.11])block(lamp,0,4.01,z,20.36,.045,.086)
  for(const s of [-1,1]){
   block(steel,s*8.63,2.07,.49,.79,4.15,1.24)
   block(lamp,s*8.63,2.05,1.124,.068,2.79,.02)
   halo(b,0xffb162,s*8.63,2.05,1.174,1.58,4.13).material.opacity=.62
  }
 }
 for(let j=0;j<8;j++){
  const h=-.026-j*.156,z=1.38+j*.375
  block(concrete,0,h-2,z,5.54+.15*j,4,.383)
  block(j%2?lamp:bronze,0,h-.062,z+.194,5.43+.15*j,.037,.01)
 }
 for(const s of [-1,1]){
  const rail=block(bronze,s*2.64,.369,2.66,.052,.057,3.13)
  rail.rotation.x=.395
  for(const j of [0,3,7])block(steel,s*2.64,.43-j*.156,1.38+j*.375,.054,.957,.054)
  for(const k of [3.84,6.04]){
   block(steel,k*s,.36,1.08,.132,.79,.134)
   block(lamp,k*s,.715,1.08,.139,.152,.14)
   halo(b,0xffc184,k*s,.73,1.08,.68,.68).material.opacity=.7
  }
 }
 // Stepped beds follow the hillside. Build the stems in a single draw
 // without consuming the random sequence shared by the traffic and city.
 const stems=[],colors=[],soil=un(0x211d1a)
 let state=rounded?273:151
 const noise=()=>((state=state*16807%2147483647)/2147483647)
 for(const s of [-1,1])for(let i=0;i<2;i++){
  const x=(4.53+2.35*i)*s,z=2.15-.27*i
  const y=(rounded?-.45:-.59)+x*(rounded?.071:.1)
  block(steel,x,y-1.6,z,2.29,3.2,1.17)
  block(bronze,x,y,z,2.31,.055,1.19)
  block(soil,x,y+.041,z,2.12,.025,1.02)
  block(lamp,x,y-.107,z+.59,2.12,.026,.015)
  for(let tuft=0;tuft<19;tuft++){
   const u=x+noise()*1.93-.965,v=z+noise()*.78-.39,h=.26+.43*noise()
   for(let j=0;j<20;j++){
    const a=2*pi*noise(),r=.11+noise()*.29,dx=cos(a),dz=sin(a)
    const y1=y+.05+h*(1.46-r*2)+noise()*.14,light=.28+.64*noise()
    stems.push(u-.06*dz,y+.05,v+.06*dx,u+.06*dz,y+.05,v-.06*dx,u+r*dx,y1,v+r*dz)
    colors.push(.012,.024,.016,.018,.03,.021,.23*light,.34*light,.117*light)
   }
  }
 }
 const planting=new T.BufferGeometry()
 planting.setAttribute('position',new T.Float32BufferAttribute(stems,3))
 planting.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 mesh(b,planting,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0)
 batchArchitecture(frame)
 return b
}

// V3 shop fronts use a single atlas and a single indexed mesh per side per
// recycled 16 m cell. The LED shader uses local UVs, not atlas coordinates.
function cityDisplays(){
 const map=tex(1,1,g=>g.fillRect(0,0,1,1))
 const material=new T.MeshBasicMaterial({map,visible:false,side:T.DoubleSide})
 if(R.isWebGLRenderer)atlas('tokyo-v3',image=>{
  map.dispose();map.image=image;map.anisotropy=8;map.needsUpdate=true
  material.visible=true
 })
 ledGlass({material},true)
 function sideMesh(town,s,index,height){
  const vertices=[],uv=[],local=[],indices=[],cards=[]
  const frame=group(town,0,0,0)
  function card(x,y,z,w,h,angle,kind){
   const start=vertices.length/3,dx=cos(angle),dz=-sin(angle)
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    vertices.push(x+(u-.5)*w*dx,y+(v-.5)*h,z+(u-.5)*w*dz)
    uv.push(0,0);local.push(u,v)
   }
   for(const j of [0,1,2,0,2,3])indices.push(start+j)
   box(frame,black,x+dz*.115,y,z-dx*.115,w+.115,h+.115,.21).rotation.y=angle
   for(const side of [-1,1]){
    if(angle===-s*pi/2)box(frame,black,s*14.15,y+side*h*.36,z,.74,.075,w*.74)
    else box(frame,black,s*(14.55+abs(x))*.5,y+side*h*.36,z-.11,14.55-abs(x),.094,.12)
   }
   cards.push({kind,start})
  }
  // The storefront below 4.3 m stays entirely clear, including the bank fascia.
  card(s*13.38,5.62,-1.62,7.44,1.96,-s*pi/2,0)
  card(s*12.23,8.35+(index%3)*.65,4.7,1.52,6.08,-s*.24,1)
  card(s*12.39,9.24,-3.66,2.52,5.04,-s*.36,2)
  if(height>20)card(s*12.3,15.77,-3.66,1.61,6.44,-s*.36,3)
  batchArchitecture(frame)
  const geom=new T.BufferGeometry(),coords=new T.Float32BufferAttribute(uv,2)
  geom.setIndex(indices);geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geom.setAttribute('uv',coords);geom.setAttribute('panelUV',new T.Float32BufferAttribute(local,2))
  const face=mesh(frame,geom,material,0,0,0)
  frame.userData.displays={s,face,place(at,blocked){
   frame.visible=!blocked
   const seed=localDist(at)/16+(s>0?7:0)
   for(const {kind,start} of cards){
    let x,y,w,h
    if(kind===0){
     const n=(seed*5+Math.floor(seed/4))%16
     w=512;h=128;x=n%4*w;y=1536+Math.floor(n/4)*h
    }else if(kind===2){
     w=256;h=512;x=(seed*3%8)*w;y=1024
    }else{
     const n=kind===1&&seed%5===0?24:(seed*7+kind*5)%24
     w=128;h=512;x=n%16*w;y=Math.floor(n/16)*h
    }
    for(let i=0;i<4;i++){
     const u=local[2*(start+i)],v=local[2*(start+i)+1]
     coords.setXY(start+i,(x+3+u*(w-6))/2048,1-(y+3+(1-v)*(h-6))/2048)
    }
   }
   coords.needsUpdate=true
  }}
 }
 return {sideMesh,material}
}

function finishTruss(gate){
 for(const s of [-1,1]){
  const x=s*10.65
  box(gate,black,x,3.98,0,.42,8,.87)
  box(gate,0xff2634,x,4.7,.45,.07,6.29,.04)
  box(gate,chrome,x,.55,0,.77,1.1,1.08)
  for(let i=0;i<6;i++)box(gate,chrome,s*(5.1+i),7.02,0,.105,2.07,.15).rotation.z=(i%2?1:-1)*s*.507
  halo(gate,0xff0933,8.5*s,.051,2,3,7,true)
 }
 for(const h of [6.12,7.92])box(gate,chrome,0,h,0,21.6,.18,.31)
 box(gate,0xff2530,0,6.13,.18,21.5,.053,.05)
 box(gate,black,0,7.02,0,9.34,1.86,.52)
 batchArchitecture(gate)
}
