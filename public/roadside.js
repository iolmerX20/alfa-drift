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
  panel(b,maps[index],0,1.99,0,11.4,3.56)
  pavilion(b)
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
 const baySign=label('РЕМОНТ  /  2 С','#091c21','#96ffe6')
 const concrete=lit(0x596469),vinyl=lit(0x171f29),tool=lit(0xc93521),white=un(0xe4f6ff)
 const tyres=new T.TorusGeometry(.267,.114,8,24)
 const tyre=lit(0x12171a)
 const bayNumbers=Array.from({length:4},(_,i)=>tex(512,256,(g,w,h)=>{
  g.fillStyle='#18252b';g.fillRect(0,0,w,h)
  g.fillStyle='#81ffcf';g.fillRect(0,0,22,h)
  g.font='italic 900 106px Arial';g.fillText('PIT  0'+(i+1),54,128)
  g.font='700 51px Arial';g.fillStyle='white';g.fillText('ALFA  /  SERVICE',55,202,414)
 }))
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
  // Recessed service wall in short sections parallel to the grade.
  for(let i=72;i<104;i+=8){
   const a=at+i,b=a+8
   for(const x of [9.64,15.46]){
    for(const y of [3.51,4.31])bar(point(a,x,y),point(b,x,y),steel,.19,.14)
    for(let n=0;n<6;n++){
     const y=n%2?3.5:4.29
     bar(point(a+n*8/6,x,y),point(a+(n+1)*8/6,x,7.79-y),concrete,.085,.081)
    }
   }
   for(const x of [10.26,14.61])bar(point(a,x,4.33),point(b,x,4.33),white,.075,.05)
   for(const y of [1.01,3.39])bar(point(a,15.81,y),point(b,15.81,y),mint,.09,.078)
   bar(point(a,16,2.01),point(b,16,2.01),vinyl,.26,4.46)
   for(let j=0;j<12;j++){
    const y=1.2+j*.16
    bar(point(a+.38,15.849,y),point(b-.38,15.849,y),concrete,.085,.121)
   }
   const q=point(a+2,15.47,0),cart=group(p,q.x,q.y,q.z)
   cart.rotation.y=-slope(a+2)
   box(cart,tool,0,1.34,0,.63,1.29,1.56)
   box(cart,steel,0,2,0,.72,.084,1.68)
   for(let j=0;j<5;j++)box(cart,chrome,-.332,.98+j*.204,0,.048,.045,1.36)
   for(let j=0;j<4;j++)mesh(cart,tyres,tyre,0,.847+j*.232,-1.69).rotation.x=pi/2
   box(cart,vinyl,0,2.73,-1.69,.13,1.24,2.29)
   panel(cart,bayNumbers[(i-72)/8],-.081,2.73,-1.69,2.22,1.12).rotation.y=-pi/2
   batchArchitecture(cart)
  }
  for(const s of [-1,1]){
   const strut=point(at+72,12.54+s*2.91,3.08)
   bar(strut,point(at+72,12.54+s*1.72,4.42),steel,.21,.23)
   bar(point(at+81,12.36+s*1.19,.05),point(at+87,12.36+s*1.19,.05),amber,.12,.02)
  }
  for(const a of [at+81,at+87]){
   const mark=point(a,12.36,.043)
   box(p,amber,mark.x,mark.y,mark.z,2.54,.02,.146)
  }
  const pos=point(at+70.8,12.4,4.91)
  box(p,steel,pos.x,pos.y,pos.z,6.65,1.53,.39)
  for(const side of [-1,1])box(p,steel,pos.x+side*2.87,pos.y-.46,pos.z-.61,.16,.29,1.45)
  box(p,mint,pos.x,pos.y-.73,pos.z+.21,6.59,.055,.06)
  batchArchitecture(p)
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

// Static architecture shares two draws (lit structure / luminous trim).
function batchArchitecture(parent){
 for(const bright of [false,true]){
  const parts=parent.children.filter(o=>o.geometry===cube&&!o.material.transparent&&!!o.material.isMeshBasicMaterial===bright)
  if(parts.length<2)continue
  const batch=new T.InstancedMesh(cube,bright?un(0xffffff):lit(0xffffff),parts.length)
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
  outgoingLight=(.135*outgoingLight+vec3(.039,.044,.052)*(.72+.35*slab+.21*grit))*(1.-.52*joint);
 `)
 const shoulder=mesh(parent,g,material,0,0,0)
 shoulder.frustumCulled=false
 return a=>{
  const l=localDist(a)
  shoulder.visible=l<680||l>=1248
  if(!shoulder.visible)return
  let i=0
  for(const side of [-1,1])for(let j=0;j<=8;j++){
   const at=a+2*j-8,s=localDist(at)
   const extra=side===1?pitOffset(at):0
   const outer=side*(s>=1200&&s<2728?37:52)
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

function pavilion(b){
 const bronze=lit(0x976247),stone=lit(0x49515b),frame=lit(0x1d242f),wood=lit(0x6a4837)
 const warm=un(0xffdfb1),red=un(0xfc3428)
 const glazing=new T.MeshPhysicalMaterial({color:0x78b5c5,roughness:.09,metalness:.36,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide})
 // Stair, projecting platform and open corner returns.
 for(let i=0;i<4;i++)box(b,stone,0,-.56-i*.09,1.18+i*.36,6.7+i*.36,1.57,.57)
 box(b,stone,0,.142,-1,14.4,.23,5.6)
 box(b,frame,0,.29,-2.14,12.55,.09,6.6)
 box(b,bronze,0,3.71,-1.92,13.94,.18,7.22)
 box(b,frame,0,4.16,-2,14.47,.36,7.73)
 box(b,red,0,3.97,1.84,14.44,.053,.085)
 for(let j=-5;j<=5;j++){
  box(b,frame,j*1.14,2,.61,.056,3.41,.1)
  if(j%2===0)box(b,warm,j*1.14,3.56,1,.045,.036,1.1)
 }
 box(b,glazing,0,1.83,.56,11.48,2.95,.065)
 box(b,frame,0,3,.62,11.55,.065,.09)
 for(const s of [-1,1]){
  const x=s*5.96
  // Recessed windows facing approaching cars, with desks and lit partitions.
  box(b,wood,x*.65,2,-4.21,4.65,3.5,.21)
  box(b,bronze,x*.61,1.78,-1.98,.12,3,4.38)
  box(b,warm,x*.62,2.34,-1.87,.14,1.65,2.44)
  box(b,stone,x*.82,.75,-2,.78,.92,2.33)
  box(b,frame,x*.82,1.25,-2,.96,.08,2.46)
  box(b,frame,x*.82,1.58,-1.84,.12,.55,.72)
  box(b,0x94dffa,x*.834,1.58,-1.84,.05,.46,.64)
  box(b,glazing,x,1.98,-1.81,.06,3.43,4.69)
  for(let j=0;j<5;j++)box(b,frame,x,1.98,.55-j*1.19,.15,3.46,.06)
  box(b,frame,x,2.98,-1.81,.18,.073,4.68)
  box(b,warm,x,3.578,-1.87,.068,.084,4.75)
  for(let j=0;j<7;j++)box(b,wood,x+s*.42,2,-3.96+j*.21,.48,3.64,.09)
  box(b,red,s*7.167,3.91,-2,.087,.09,7.59)
  box(b,wood,s*6.49,2,.96,.29,3.64,.32)
  box(b,warm,s*6.49,2,1.131,.043,3.49,.045)
  box(b,frame,s*.64,1.66,.76,1.26,2.68,.068)
  box(b,0x3c5960,s*.64,1.66,.807,1.12,2.5,.046)
  box(b,warm,s*.19,1.43,.88,.037,.66,.054)
  for(let j=0;j<3;j++){
   box(b,frame,s*(4.45+j),.68,1.43,.096,.93,.096)
   box(b,warm,s*(4.45+j),1.1,1.43,.114,.11,.114)
  }
  const sign=group(b,s*5.06,2.62,1.15)
  sign.rotation.y=s*pi/2
  box(sign,red,0,0,0,1.5,1.55,.18)
  const logo=tex(256,256,g=>{
   g.fillStyle='#ef3124';g.fillRect(0,0,256,256)
   g.font='900 203px Arial';g.fillStyle='#fff';g.textAlign='center';g.fillText('A',128,195)
  })
  for(const face of [-1,1]){
   panel(sign,logo,0,.035,.11*face,1.48,1.41).rotation.y=face===1?0:pi
   box(sign,0xffffff,0,-.57,.104*face,.75,.054,.03)
  }
  halo(b,0xffae6c,s*5.31,.282,.96,4.6,3.1,true).material.opacity=.48
 }
 batchArchitecture(b)
}
