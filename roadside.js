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
   const s=a-8+16*u,alt=level*(17+3.3*sin(s*.048)+4.8*cos(s*.091+side))
   const fold=sin(.48*s+.25*alt)+.41*sin(s*1.72-alt*.39)+.26*cos(s*3.1+alt*4.2)
   const steps=Math.floor(alt/3.6+.21*sin(s*.43))*.7
   const x=side*(13.9+fold+.17*alt+steps+level**5*9+1.6*cos(.066*s))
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
