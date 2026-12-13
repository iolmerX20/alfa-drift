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
   const alt=level*(max(5.5,skyline)+6.2*Math.pow(abs(sin(s*.037+side)),7))
   const fold=sin(.48*s+.25*alt)+.41*sin(s*1.72-alt*.39)+.26*cos(s*3.1+alt*4.2)
   const steps=Math.floor(alt/3.6+.21*sin(s*.43))*.7
   const bench=terrace(s,side)+(side>0?pitOffset(s):0)
   const x=side*(14.2+bench+fold+(.22+.12*cos(s*.031))*alt+steps+level**5*9+1.4*cos(.066*s))
   const p=station(a,s,x,alt-2+.32*sin(alt*3+s*.42))
   vertex.setXYZ(i,p.x,p.y,p.z)
  }
  vertex.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
 }
}

function highwaySign(at,number,jp,english,lap=false){
 const rack=group(city,X(at),hill(at),-at)
 spans.push({p:rack,at})
 const steel=lit(0x687780),dark=lit(0x202933)
 const w=lap?10.4:8.2,h=lap?2.16:2.55
 // Stanchions on the verge with a shallow truss and a maintenance catwalk.
 const z=0,y=6.98
 for(const sign of [-1,1]){
  const x=10.14*sign
  cyl(rack,steel,x,3.54,z,.164,8.35,12)
  cyl(rack,dark,x,1,z,.23,2.4,12)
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
 for(const leg of rack.children)if(abs(leg.position.x)>10&&leg.position.y<5){
  const ground=hill(at-leg.position.x*sin(slope(at)))-hill(at)
  leg.position.y+=ground/2;leg.scale.y*=(1-ground/leg.geometry.parameters.height)
 }
}

// Keep the cut continuous across 16 m seams while opening small terraces
// for the two low branches above the valley.
const mountainBanks=[[1536,-1,1],[2160,1,0]]
function terrace(s,side){
 let inset=0
 for(const [at,bankSide] of mountainBanks)if(bankSide===side){
  const k=Math.min(1,Math.max(0,(27-Math.abs(localDist(s)-at))/16))
  inset+=k*k*(3-2*k)*9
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
 for(const base of [0,LAP])for(const [local,side,index] of mountainBanks){
  const at=local+base,p=group(city,X(at),hill(at),-at)
  spans.push({p,at});p.rotation.y=-slope(at)
  const b=group(p,side*15.1,0,0)
  b.rotation.y=-side*pi/2
  // A level timber pavilion on a stone plinth, with a projecting eave.
  box(b,lit(0x35404a),0,-1.36,-1.35,13.4,3.04,7.4)
  box(b,lit(0x392c2b),0,1.98,-2.14,11.86,3.7,4.18)
  box(b,lit(0x202c36),0,3.89,-1.98,12.85,.44,5.7)
  panel(b,maps[index],0,1.99,0,11.4,3.56)
  box(b,0xff3d2c,0,3.76,.86,12.78,.075,.08)
  for(const s of [-1,1]){
   for(let j=0;j<9;j++)box(b,lit(0x6a4837),s*5.96,2,-.25-.46*j,.154,3.54,.18)
   box(b,0xf63029,s*6.44,3.76,-1.98,.044,.076,5.63)
   box(b,lit(0x693c2a),s*5.82,1.93,.085,.23,3.58,.44)
   box(b,0xffe6ba,s*5.82,1.96,.317,.05,3.47,.05)
  }
  halo(b,0xff483a,0,.19,.68,11,3,true).material.opacity=.39
 }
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
 const board=tex(1024,256,(g,w,h)=>{
  g.fillStyle='#061d24';g.fillRect(0,0,w,h)
  g.fillStyle='#6bffdd';g.fillRect(0,0,212,h)
  g.fillStyle='#092627';g.fillRect(39,105,134,46);g.fillRect(83,61,46,134)
  g.font='italic 900 126px Arial';g.fillStyle='#fff';g.fillText('PIT STOP',241,174,523)
  g.strokeStyle='#6bffdd';g.lineWidth=28;g.beginPath();g.moveTo(820,183);g.lineTo(942,67)
  g.moveTo(831,67);g.lineTo(942,67);g.lineTo(942,179);g.stroke()
 })
 const baySign=label('+  РЕМОНТ  50%','#0c2b2c','#7affdf')
 const edge=new T.Vector3(0,0,1)
 for(const at of pitStarts){
  const p=group(city)
  p.userData.pit=at
  spans.push({p,at:at+86,pit:true})
  const point=(s,x,y)=>new T.Vector3(X(s)+x,hill(s)+y,-s)
  function bar(from,to,mat,w,h){
   const o=box(p,mat,0,0,0,w,h,from.distanceTo(to)+.02)
   o.position.lerpVectors(from,to,.5)
   o.quaternion.setFromUnitVectors(edge,to.sub(from).normalize())
   return o
  }
  for(const s of [at-102,at+4]){
   const x=X(s)+10.45,y=hill(s)
   box(p,steel,x,y+2.42,-s,.29,5.45,.29)
   box(p,steel,x-2.95,y+5.23,-s,6.43,1.67,.24)
   panel(p,board,x-2.95,y+5.23,.135-s,6.32,1.56)
   box(p,mint,x-2.95,y+4.41,-s,6.38,.05,.27)
  }
  for(let i=0;i<176;i+=4){
   const a=at+i,b=a+4
   for(const x of [9.06,14.55]){
    const pos=s=>x===9.06?x:8.55+pitOffset(s)
    if(i>12&&i<164)bar(point(a,pos(a),.024),point(b,pos(b),.024),mint,.112,.024)
   }
   if(i>=64&&i<112){
    bar(point(a,9.43,.34),point(b,9.43,.34),steel,.48,.68)
    bar(point(a,9.43,.718),point(b,9.43,.718),i%8?amber:mint,.49,.088)
   }
   if(i>=72&&i<104){
    bar(point(a,12.46,4.62),point(b,12.46,4.62),steel,6.65,.43)
    bar(point(a,9.19,4.45),point(b,9.19,4.45),mint,.09,.13)
    if(i%8===0){
     for(const x of [9.63,15.46]){
      const leg=point(a,x,2.14);box(p,steel,leg.x,leg.y,leg.z,.19,4.56,.23)
      box(p,mint,leg.x,leg.y,.124+leg.z,.088,3.87,.05)
     }
     box(p,0xf6fff4,X(a)+12.3,hill(a)+4.38,-a,5.54,.08,.28)
     halo(p,0x39ffd4,X(a)+12.24,hill(a)+.045,-a,5.43,10,true).material.opacity=.63
    }
   }
  }
  const pos=point(at+70.8,12.4,4.91)
  panel(p,baySign,pos.x,pos.y,pos.z+.21,6.43,1.28)
  for(let i=0;i<3;i++){
   const a=at+23+12*i,x=8.6+1.6*i,y=point(a,x,.032)
   for(const side of [-1,1]){
    const end=point(a-2.6+side*.65,x-1.11+side*1.12,.032)
    bar(y,end,mint,.32,.022)
   }
  }
 }
}
