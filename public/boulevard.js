// Slot keys are absolute stations, because the legacy grid is offset on
// lap two. The 48 m supports retain their reserved lots on both laps.
// Topic order follows the districts: retail, port, mountain and offices.
function printHouse14(){
 const schedule=new Map()
 function row(start,indices,topics){
  indices.forEach((a,i)=>schedule.set(start+a,topics[i]))
 }
 row(0,[32,128,176,224,320,512,560,608],[49,14,34,22,12,50,7,40])
 row(0,[704,752,800,848,896,944,992,1040,1088,1136,1184,1232,1280,1328],
       [8,52,24,27,54,57,47,56,44,35,46,21,55,39])
 row(0,[1472,1616,1760,1904,2192],[23,36,45,3,48])
 row(0,[2768,2816,2864,2912,3008,3056,3152],[17,26,43,28,37,16,18])
 row(3200,[48,192,240,576,624],[30,10,51,9,0])
 row(3200,[720,768,816,864,912,960,1008,1056,1104,1152,1200,1248,1296,1344],
          [54,5,53,21,8,56,52,27,44,35,57,47,55,46])
 row(3200,[1440,1584,1728,1872],[1,39,7,48])
 row(3200,[2784,2880,2928,3024,3072,3120],[19,59,28,13,17,43])
 // Lower edge above the road, by absolute slot. The two laps use
 // different panels and different lines of sight through the cabin.
 const mounts=new Map([
  [128,4.78],[512,4.01],[608,4.02],[848,2.29],
  [4016,2.88],[4064,2.89],[4160,2.89],[4256,2.29],[4352,2.89]
 ])
 // Pool slots stay on the regular grid. Shift only the physical supports
 // to clear the PIT arrow, bridge cables, gantries and street lights.
 // Each pair gives the grid point and the new station on that lap.
 const supports=new Map([
  [224,220],[240,242],[560,562],[1296,1299],[1904,1855],
  [2784,2813],[2816,2813],[2880,2883],[2912,2913],
  [3024,3008],[3056,3059],[3072,3063],[3152,3164]
 ])
 // Leave every bank frontage and both sight lines to the landmark open.
 // [station, side, campaign, width, centre height, setback, yaw from +Z, bracket reach]
 const elevations=[
  [2756,-1,4,3.42,10.17,13.37,.49,4.04],
  [2783,-1,11,3.6,9.20,13.41,.47,3.41],
  [2831,-1,20,7.81,8.11,13.57,1.19,4.34], // before the overpass, clear of the left pier
  [2866,1,25,7.71,8.44,12.53,1.22,3.76],
  [2904,-1,29,3.85,8.76,13.54,.56,2.93],
  [2931,1,31,4.91,10.17,12.11,0.61,5.16],
  [2962,-1,33,3.42,9.41,13.35,.48,4.97],
  [2992,1,38,7.72,8.56,13.2,1.19,3.89],
  [3040,-1,42,4.14,8.78,13.19,.44,10.92],
  [3088,1,6,4.67,9.84,13.88,.47,3.84],
  [3124,1,15,8.37,8.21,13.85,1.14,3.14]
 ]
 // Pairs of inset, low-luminance prints on uninterrupted tunnel tiles.
 // No suspension from the ceiling or objects in the carriageway.
 const linings=[[2332,1,32],[2420,-1,2],[2556,1,41],[2668,-1,58]]
 const decals=new Set([49,39,31,9,48])
 const tall=new Set([4,11,29,33,17,23,36,47,5,40,27,16,1,37,13])
 const square=new Set([6,31,42,14,34,26,28,54,44,12,46,45,10,9,57])
 const circle=new Set([39,19])
 const routes=new Set([8,21,27,44,55])
 const signature=new Set([4,17,20,28,31,43,48,49,59])
 const contact=new Set([7,12,13,22,41,45])
 const kind=i=>circle.has(i)?4:tall.has(i)?1:square.has(i)?2:i%2?3:0
 const ratio=i=>[8.4/2.45,.5,1,11.3/3.3,1][kind(i)]
 const page=document.createElement('canvas'),tiles=[],quads=new Map()
 // A single upload instead of keeping a full-resolution canvas for each
 // poster visited. Gutters and local LED coordinates stop adjacent copy
 // leaking into the distance mips and into the mirror.
 let y=0
 for(const [w,h,shape] of [[512,160,[0,3]],[256,512,[1]],[256,256,[2,4]]]){
  let n=0
  const cols=2048/w
  for(let i=0;i<campaigns.length;i++)if(shape.includes(kind(i))){
   tiles[i]=[n%cols*w,y+Math.floor(n/cols)*h,w,h];n++
  }
  y+=h*Math.ceil(n/cols)
 }
 const factor=Math.min(1,R.capabilities.maxTextureSize/y)
 page.width=Math.round(2048*factor);page.height=Math.round(y*factor)
 const map=new T.CanvasTexture(page)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshBasicMaterial({map})
 ledGlass({material:mat},true)
 const muted=mat.clone()
 ledGlass({material:muted},true)
 muted.color.setScalar(.47)
 const uv=i=>{
  const [x,t,w,h]=tiles[i]
  return [(x+4)/2048,1-(t+h-4)/y,(w-8)/2048,(h-8)/y]
 }
 function plate(i){
  if(!quads.has(i)){
   const g=kind(i)===4?new T.CircleGeometry(.5,48):new T.PlaneGeometry()
   const src=g.attributes.uv,[l,b,w,h]=uv(i)
   g.setAttribute('panelUV',src.clone())
   for(let j=0;j<src.count;j++)src.setXY(j,l+w*src.getX(j),b+h*src.getY(j))
   quads.set(i,g)
  }
  return quads.get(i)
 }
 function face(parent,id,w,h,z=.022,dim=false){
  const o=mesh(parent,plate(id),dim?muted:mat,0,0,z)
  o.name='R14/Print/'+id;o.scale.set(w,h,1)
  o.userData.edition=id
  return o
 }
 function paint(g,i,w,h,format=kind(i)){
  const [category,title,detail]=campaigns[i]
  const wide=w/h>1.6,high=h>w*1.45
  const width=wide?768:512,height=wide?224:high?1024:512
  g.save()
  g.scale(w/width,h/height);w=width;h=height
  const port=[8,52,24,53,27,54,57,47,56,44,35,46,21,55].includes(i)
  const retail=[49,14,34,22,12,50,7,40,30,10,51,9,0].includes(i)
  const dark=(i%3===1||port&&i%2===0)&&i!==49
  const red='#ef3124',white='#fffaf2',ink=dark?(port?'#091c2a':'#16161d'):(i%4===1?'#b0081c':'#e7251b')
  const tint=port?'#60d2ed':retail?'#ffbd66':'#ffdcc1'
  const fill=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const text=(str,size,x,y,max,color=white,weight=800)=>{
   g.fillStyle=color;g.font=weight+' '+size+'px Arial,sans-serif';g.fillText(str,x,y,max)
  }
  const shade=g.createLinearGradient(0,h,w,0)
  shade.addColorStop(0,ink);shade.addColorStop(1,dark?'#343143':'#ff4b31')
  fill(shade,0,0,w,h)
  const badge=(x,y,r)=>{
   g.save();g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.clip()
   fill('#fff',x-r,y-r,2*r,2*r)
   if(pushImage.naturalWidth)g.drawImage(pushImage,x-1.35*r,y-1.33*r,r*2.7,r*2.7)
   else bankMark14(g,x-.39*r,y-.61*r,1.2*r,red)
   g.restore()
  }
  const line=(path,c,l=6)=>{
   g.lineWidth=l;g.strokeStyle=c
   g.beginPath();g.moveTo(...path[0])
   for(const v of path.slice(1))g.lineTo(...v)
   g.stroke()
  }
  const dot=(x,y,r,c)=>{
   g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
  }
  if(format===4){
   if(i===39)badge(256,177,129)
   else bankMark14(g,172,53,255,white)
   const cut=title.indexOf('-')+1
   g.textAlign='center'
   text(title.slice(0,cut),56,256,363,373)
   text(title.slice(cut),56,256,419,275)
   g.strokeStyle='#fff8de';g.lineWidth=6
   g.beginPath();g.arc(256,256,231,0,2*Math.PI);g.stroke()
   g.restore();return
  }
  // The port's raised routes follow a globe. Storefronts use contactless
  // ripples. The office campaign uses the space inside the illuminated A.
  // The same topics are retained if an optional photo sheet cannot load.
  if(routes.has(i)||signature.has(i)||contact.has(i)){
   const maritime=routes.has(i),signal=contact.has(i),push=decals.has(i)
   const bright=signature.has(i)&&[4,20,43,49].includes(i)
   const fg=bright?'#131723':white,accent=maritime?'#7ae4df':bright?red:'#ffcea2'
   const bg=g.createLinearGradient(0,h,w,0)
   bg.addColorStop(0,maritime?'#051225':bright?'#f7eade':signal?'#141425':'#a20921')
   bg.addColorStop(1,maritime?'#165779':bright?'#fffdf3':signal?'#443151':'#ff3726')
   fill(bg,0,0,w,h)
   g.save()
   g.translate(wide?634:high?265:405,wide?113:high?721:128)
   if(high)g.scale(1.94,1.94)
   const animated=typeof buildMarquees50==='function'&&life50
   if(animated&&(signal&&[7,12,22,45].includes(i)||[20,28,43,59].includes(i))){
    // Leave the card and the plotted figures to the LED layer. The fine
    // grid and the concentric glows still appear in the R14 glass atlas.
    if(signal){
     for(let j=5;j>=0;j--)dot(0,0,133-13*j,j%2?'#ffffff06':'#ff312407')
    }else{
     for(let j=-4;j<=4;j++){
      line([[-119,j*22],[119,j*22]],bright?'#ef312429':'#fff4e821',1.8)
      line([[j*25,-106],[j*25,106]],bright?'#ef312429':'#fff4e821',1.8)
     }
    }
   }else if(i===17){
    // Conference stage: fan of beams above the audience.
    fill('#1d192a',-143,-164,292,499)
    for(let n=-3;n<=3;n++){
     const c=n%2===0?'#f24628':'#fbd8b8'
     const x=n*35
     g.fillStyle=c+'45'
     g.beginPath();g.moveTo(x,-118);g.lineTo(-x*2-46,74);g.lineTo(-x*2+28,74);g.fill()
     dot(x,-118,6,c)
    }
    fill('#f1391e',-61,-68,122,118)
    bankMark14(g,-22,-41,69,white)
    for(let n=-8;n<=8;n++){
     const x=n*19,y=91+11*Math.cos(n*3.792)
     dot(x,y,10,'#141322');dot(x,y+37,32,'#141322')
    }
   }else if(maritime){
    g.rotate(-.39)
    for(let a=-1;a<=1;a+=.25){
     g.beginPath()
     g.ellipse(0,0,158*Math.max(.026,Math.abs(a)),158,0,0,Math.PI*2)
     g.strokeStyle='#6dceee92';g.lineWidth=2;g.stroke()
     const b=144*a,c=Math.sqrt(158*158-b*b)
     line([[-c,b],[c,b]],'#6dceee92',1.6)
    }
    const u=[-103,68],v=[79,-69]
    g.rotate(.62)
    for(const s of [-1,1]){
     g.beginPath();g.moveTo(...u);g.quadraticCurveTo(42*s,93*s,...v)
     g.strokeStyle=s===1?red:accent;g.lineWidth=s===1?10:5;g.stroke()
    }
    for(const p of [u,v]){dot(...p,13,white);dot(...p,8,red)}
   }else if(signal){
    g.rotate(-.19)
    for(let k=0;k<9;k++){
     g.beginPath();g.arc(-39,0,66+16*k,-.702,.702)
     g.lineCap='round';g.lineWidth=8;g.strokeStyle=k<3?white:k<6?red:'#d140486d';g.stroke()
    }
    const c=g.createLinearGradient(-100,-21,-35,45)
    c.addColorStop(0,'#ff542c');c.addColorStop(1,'#cd172f')
    g.fillStyle=c;g.beginPath();g.roundRect(-126,-41,123,82,10);g.fill()
    bankMark14(g,-115,-25,37,white)
    fill('#ffad9c',-114,21,48,4)
   }else if(push){
    for(let n=4;n>=0;n--)dot(0,0,95+18*n,n%2===0?red:bright?white:'#ff684a')
    badge(0,0,91)
   }else{
    g.rotate(-.21)
    for(let j=4;j>=0;j--)bankMark14(g,-72+21*j,-142,286,j===0?bright?red:white:bright?'#fd54281e':'#ffdcc428')
   }
   g.restore()
   if(!wide&&!high){
    const veil=g.createLinearGradient(0,0,0,340)
    veil.addColorStop(.22,'#0a101e00');veil.addColorStop(.99,'#0d111ccc')
    fill(veil,0,0,w,h)
   }
   bankMark14(g,wide?26:32,wide?18:27,wide?46:61,bright||maritime?red:white)
   text('Альфа-Бизнес',wide?26:32,wide?71:91,wide?50:72,wide?222:246,fg)
   if(wide){
    text(title,title.length<13?79:61,22,145,454,fg)
    text(detail,28,26,193,457,fg,600)
   }else{
    const words=title.split(' '),lines=words.length>1?[words[0],words.slice(1).join(' ')]:words
    const y1=high?336:414,leading=high?104:82
    fill(accent,32,y1-leading*lines.length-19,61,7)
    lines.forEach((s,j)=>text(s,high?99:78,28,y1-leading*(lines.length-1-j),451,fg))
    text(detail,31,32,y1+59,452,fg,600)
    if(high)text(category.toUpperCase(),24,32,h-42,442,accent,700)
   }
   g.restore();return
  }
  const side=wide?275:w,dx=wide?w-side:0,dy=wide?-27:high?h-w:0
  const topic=category+' '+title
  const product=/ВЭД|перевод|поставщи|экспорт|Торги/i.test(topic)?3:
   /карт|кредит|терминал|платеж|банк|счёт|депозит|POS|pay/i.test(topic)?1:/каф|торгов|магазин/i.test(topic)?2:0
  const art=industry&&campaignPhotos[i]>=0?industry:products
  if(art){
   const n=art===industry?3:2,u=art.width/n,k=art===industry?campaignPhotos[i]:product
   g.save()
   if(wide){
    g.beginPath();g.moveTo(dx+56,0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(dx,h);g.closePath();g.clip()
   }
   g.drawImage(art,(k%n)*u+3,Math.floor(k/n)*u+3,u-6,u-6,dx,dy,side,side)
   g.restore()
  }
  if(wide){
   // The diagonal joins the light bar across billboards of different sizes.
   g.lineWidth=8;g.strokeStyle=dark?red:tint
   g.beginPath();g.moveTo(dx+45,0);g.lineTo(dx-11,h);g.stroke()
   bankMark14(g,26,17,43,white)
   text('Альфа-Бизнес',26,70,48,245)
   text(title,title.length>15?58:73,22,145,467)
   text(detail,28,26,192,448,white,600)
   if(decals.has(i))badge(dx+64,h-59,46)
   else for(let j=0;j<3;j++)fill(j===0?white:tint,438+22*j,23,14,5)
  }else{
   const wash=g.createLinearGradient(0,dy,0,h)
   wash.addColorStop(0,high?ink:'#060a16e0');wash.addColorStop(high?.19:.28,'#10182202')
   wash.addColorStop(.48,'#11071111');wash.addColorStop(1,high?'#0e08093d':'#07070dfa')
   fill(wash,0,dy,w,h-dy)
   bankMark14(g,29,24,64,white);text('Альфа-Бизнес',39,93,72,386)
   const words=title.split(' '),lines=words.length>1?[words[0],words.slice(1).join(' ')]:words
   const bottom=high?316:430
   if(high){
    fill(dark?red:tint,30,120,80,8)
    text(category.toUpperCase(),25,30,461,448,tint)
   }
   lines.forEach((line,j)=>text(line,high?84:65,27,bottom-(lines.length-1-j)*(high?84:66),451))
   text(detail,30,30,bottom+(high?60:53),450,white,600)
   if(decals.has(i))badge(427,high?531:171,62)
  }
  g.restore()
 }
 function print(){
  const g=page.getContext('2d',{alpha:false})
  g.setTransform(factor,0,0,factor,0,0)
  for(let i=0;i<tiles.length;i++){
   const [x,t,w,h]=tiles[i]
   g.save();g.translate(x,t);g.beginPath();g.rect(0,0,w,h);g.clip()
   paint(g,i,w,h)
   g.restore()
  }
  map.needsUpdate=true
 }
 const glass=shopReflections14(map,uv,kind)
 return {kind,ratio,face,uv,paint,print,map,tiles,elevations,linings,glass,supports,mounts,
  id:(a,fallback)=>schedule.get(a)??fallback}
}

// Local frames use a chord of the racing line, including its grade. The
// extrusion stays on the building side of the kerb, even on tight bends.
function buildStreet14(press){
 const root=group(city),cards=[],boards=[]
 root.name='R14/Night blocks'

 function hanger(a,side,id,w,h,frame,lining=false,arm=0){
  const booth=group(root)
  booth.name='R14/'+(lining?'Lining':'Blade')+'/'+a
  booth.matrixAutoUpdate=false;booth.matrix.copy(frame)
  const front=press.face(booth,id,w,h,.022,lining)
  if(!lining)press.glass.register(a,id,front,booth,true)
  const outline=lining?.058:.135
  const steel=0x4f6375,ink=0x131e2c
  box(booth,ink,0,0,-.093,w+outline,h+outline,.217)
  if(!lining){
   const line=(mat,start,end,depth,width)=>{
    const beam=box(booth,mat,0,0,0,width,depth,start.distanceTo(end))
    beam.position.lerpVectors(start,end,.5)
    beam.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),end.clone().sub(start).normalize())
   }
   let bottom
   for(const s of [-1,1]){
    box(booth,steel,0,s*(h/2+.062),.005,w+.223,.108,.104)
    box(booth,ink,s*(w/2+.066),0,-.091,.112,h+.224,.319)
    const y=h*.31*s
    box(booth,steel,0,y,-.277,w*.86,.132,.154)
    const reach=Math.abs(frame.elements[8])
    // The fork joins the two anchor points behind the display to a
    // pair of landing plates running back into the projecting facade.
    const k=-side*.26*w
    box(booth,ink,k,y,-.38,.34,.316,.27)
    box(booth,steel,0,y,-.38,.47,.17,.22)
    // Mount below the roof coping on low offices. The garden at 3040
    // has a recessed back wall, so a diagonal brace spans the courtyard.
    const lowRoof=a===2783||a===2962||a===3040
    const top=lowRoof?Math.min(y,9.34-frame.elements[13]):y
    const foot=new T.Vector3(k,y,-.377)
    const end=new T.Vector3(side*frame.elements[0]*arm+k,top,-.377-arm*reach)
    line(steel,foot,end,.126,.136)
    const plate=end.clone().lerp(foot,.36/end.distanceTo(foot))
    line(ink,plate,end,.348,.326)
    if(s<0)bottom=foot
    else if(arm>6)line(steel,bottom,plate,.094,.102)
   }
   box(booth,0xe65b3c,-side*(w/2+.084),0,.078,.039,h*.975,.048)
   box(booth,0xd1e4ec,0,-h/2-.054,.079,w,.021,.044)
   batchArchitecture(booth)
  }
  const card={at:a,id,side,w,h,lining}
  boards.push(card)
  cards.push({...card,booth,front})
  return front
 }
 // The district and harbour scripts can both fall back to the base
 // scene. In that case no facade or tunnel lining is available to drill.
 if(route10)for(const [a,side,id,w,height,setback,angle,arm] of press.elevations){
  const m=new T.Matrix4().set(1,0,-Math.tan(slope(a)),X(a)+side*setback,
   0,1,0,height,0,0,1,-a,0,0,0,1)
  m.multiply(new T.Matrix4().makeRotationY(-side*angle))
  hanger(a,side,id,w,w/press.ratio(id),m,false,arm)
 }
 if(route9&&typeof districtFrame==='function')for(const [a,side,id] of press.linings){
  const frame=districtFrame(a,side,10.32,0,4.228,4)
  hanger(a,side,id,6.82,1.988,frame,true)
 }
 let active=0
 function place(distance){
  const base=distance>4800?LAP:distance<1600?-LAP:0
  root.position.z=-base
  press.glass.place(distance,base)
  const local=distance-base
  root.visible=local>2020&&local<3256
  if(!root.visible){active=0;return}
  active=0
  for(const b of cards){
   const gap=b.at-local
   b.booth.visible=(b.lining?route9?.ready:route10?.ready)&&gap<204&&gap> -71
   if(b.booth.visible)active++
  }
 }
 return {root,cards,boards,place,status:()=>({active,pixels:press.map.image.width*press.map.image.height,tiles:press.tiles.length})}
}

// Recess a panel against its actual verge. A rigid upright on the old
// road tangent could float over the curve, up to a lane inside the rail.
function cantilever14(p,side,id,press){
 const slot=-p.position.z,at=localDist(slot),area=zone(slot),port=area===1,hilltop=area===2
 const citySite=!port&&!hilltop
 const kind=press.kind(id),ratio=press.ratio(id)
 const mast=port?10.34:hilltop?11.18:12.35
 // The QR panel sits under the railway at its original 320 m station.
 // Lower selected faces on their original masts, keeping the deck,
 // buildings, campaign sequence and the gap to the traffic unchanged.
 const lift=press.mounts.get(slot)??(life50&&at===320?3.838:at===224?5.66:citySite?(area===4?6.49:5.79):hilltop?4.54:4.09)
 const reach=citySite?8.57:port?5.74:6.16
 // A larger disc at the second tunnel exit gives the first line
 // time to clear the windshield pillar before the overpass.
 const disc=slot===5984?5.34:4.31
 const width=min(reach,(citySite?7:port?3.71:4.56)*ratio,kind===4?disc:kind===2?4.84:9)
 const height=width/ratio
 // Keep the first right-hand view of the A at 2,823 m clear.
 if((area===4&&(at===2784||at===2816))||at===1344||at===1760||at===1728)side=-1
 const shifted=press.supports.get(at)
 const station=shifted!==undefined?slot-at+shifted:
  port&&[752,896,1040,1184].includes(at)?slot+6.7:slot
 const pitch=kind===1?.52:kind===2||kind===4?.73:1.15
 const yaw=port?max(pitch,1.19):hilltop?max(pitch,.95):pitch
 const inner=port?9.18:hilltop?9.47:9.44
 const x0=side*max(mast-.45,inner+width*.5*cos(yaw))
 const y0=lift+height/2
 // Keep the legacy pool key. The physical mesh and the base follow
 // the same chord so its outer edge stays clear even over a crest.
 const lo=station-4,hi=station+4
 p.matrixAutoUpdate=false
 p.matrix.set(1,0,(X(lo)-X(hi))/8,X(station),
  0,1,(hill(lo)-hill(hi))/8,hill(station),0,0,1,-station,0,0,0,1)
 p.matrixWorldNeedsUpdate=true
 const board=group(p,x0,y0,0)
 board.rotation.y=-side*yaw
 board.userData.panel={id,width,height,kind,area,station}
 const face=press.face(board,id,width,height)
 if(citySite)press.glass.register(station,id,face,p)
 // Scale the case, not the LED mask. Metro swaps only the backing
 // for its detailed cast aluminium frame at the two upper profiles.
 if(kind===4){
  mesh(board,new T.CylinderGeometry(width/2,width/2,.19,40),black,0,0,-.089).rotation.x=pi/2
  mesh(board,new T.TorusGeometry(width/2,.055,5,40),0xff6849,0,0,0)
 }else{
  box(board,black,0,0,-.173,width+.18,height+.175,.336)
  for(const k of [-1,1]){
   box(board,chrome,0,k*(height/2+.052),.026,width+.16,.09,.074)
   box(board,black,k*(width/2+.043),0,0,.085,height,.076)
  }
  batchArchitecture(board)
 }
 const post=side*mast
 const foot=port?.07:-.126
 box(p,black,post,(lift+foot)*.5,-.41,.185,lift-foot,.25)
 // Lock plate, base shoe and two inclined braces share one draw.
 const mount=group(p)
 const metal=0x536474,light=0x9da6ac
 box(mount,metal,post,foot+.19,-.41,.48,.38,.48)
 box(mount,light,post,foot+.402,-.41,.322,.055,.42)
 box(mount,metal,post,lift*.5,-.265,.047,lift-.094,.048)
 box(mount,metal,(post+x0)/2,lift-.118,-.42,abs(post-x0)+.38,.19,.47)
 for(const k of [-1,1]){
  const dx=k*width*.235
  const end=new T.Vector3(x0+cos(yaw)*dx+side*.29*sin(yaw),lift+.11,side*sin(yaw)*dx-.29*cos(yaw))
  const foot=new T.Vector3(post,lift-.98,-.41)
  const o=box(mount,metal,0,0,0,.095,.114,end.distanceTo(foot))
  o.position.lerpVectors(foot,end,.5)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),end.clone().sub(foot).normalize())
 }
 batchArchitecture(mount)
 const tone=kind===4?0xff4a26:port?0xff7b51:0xff3024
 const bloom=halo(p,tone,x0,y0,-.53,width*1.28,height*1.68)
 bloom.material.opacity=.166
 p.userData.aura14=bloom
 p.userData.station14=station
}

// Planar, local-space ray hits on the actual prints. The normal map and
// cubemap still supply the surrounding skyline. No other scene is drawn.
// The lane is open between the two facades, so limit the reach to nearby
// signs. This is a partial reflection, with no secondary occlusion pass.
function shopReflections14(map,uv,kind){
 const count=3
 const disabled=new URLSearchParams(location.search).get('glazing14')==='0'
 const pool=new Array(count).fill().map(()=>new T.Matrix4())
 const tile=new Array(count).fill().map(()=>new T.Vector4())
 const uniforms={adFrames14:{value:pool},adTiles14:{value:tile},adInk14:{value:map},adCount14:{value:0}}
 const active=[],signs=[]
 const register=(at,id,o,carrier,offset=false)=>{
  if(disabled)return
  // Sign transforms are immutable except for the lap translation.
  o.updateWorldMatrix(true,false)
  const matrix=o.matrixWorld.clone()
  const pick=uv(id)
  if(kind(id)===4)pick[2]*=-1
  signs.push({at,id,carrier,pick,matrix,offset})
 }
 let stamp=-1
 function place(at,base){
  const q=metro.quality
  if(disabled||q===0){
   uniforms.adCount14.value=0
   stamp=-1
   return
  }
  const local=localDist(at)
  if(local>668&&local<2642){
   uniforms.adCount14.value=0
   stamp=-1
   return
  }
  const now=4*Math.floor(at)+q
  if(stamp===now)return
  stamp=now
  active.length=0
  for(const sign of signs){
   const offset=sign.offset?base:0
   const ahead=sign.at+offset-at
   if(ahead<2||ahead>105||!sign.carrier.visible)continue
   sign.gap=ahead
   active.push(sign)
  }
  active.sort((a,b)=>a.gap-b.gap)
  const n=Math.min(q===1?2:count,active.length)
  for(let j=0;j<n;j++){
   const entry=active[j]
   pool[j].copy(entry.matrix)
   pool[j].elements[14]-=entry.offset?base:0
   pool[j].invert()
   tile[j].fromArray(entry.pick)
  }
  uniforms.adCount14.value=n
 }
 const fragment=disabled?'':`
 uniform sampler2D adInk14;
 uniform mat4 adFrames14[3];
 uniform vec4 adTiles14[3];
 uniform int adCount14;
 vec3 shopPrint14(vec3 pos,vec3 ray,float dist){
  vec3 ink14=vec3(0.);
  if(dist<69.&&adCount14>0){
   for(int i=0;i<3;i++){
    if(i>=adCount14)break;
    vec3 d=(adFrames14[i]*vec4(ray,0.)).xyz;
    vec3 p=(adFrames14[i]*vec4(pos,1.)).xyz;
    if(p.z>.01&&d.z<-.07){
     float t=-p.z/d.z;
     vec2 q=p.xy+t*d.xy;
     vec4 tile=adTiles14[i];
     float edge=tile.z<0.?.5-length(q):.5-max(abs(q.x),abs(q.y));
     if(edge>0.&&t<74.){
      vec2 at=tile.xy+abs(tile.zw)*(q+.5);
      vec3 colour=textureLod(adInk14,at,clamp(1.3+.039*(dist+t),1.5,4.3)).rgb;
      float amount=(1.-smoothstep(41.,74.,t))*(1.-smoothstep(34.,69.,dist));
      ink14=colour*smoothstep(0.,.033,edge)*amount*smoothstep(.07,.45,-d.z);
      break;
     }
    }
   }
  }
  return ink14;
 }`
 return {register,uniforms,place,fragment}
}

// Three distances share the original panorama and its mip chain. Preserve
// the game's random sequence, even when the extra frontage is disabled.
function skyline14(g,w,h){
 let seed=917
 const roll=()=>(seed=seed*48271%2147483647)/2147483647
 const rect=(x,y,b,t,color)=>{g.fillStyle=color;g.fillRect(x,y,b,t)}
 const haze=g.createLinearGradient(0,336,0,644)
 haze.addColorStop(0,'#0a1c3863');haze.addColorStop(.41,'#326185e0');haze.addColorStop(1,'#538198')
 rect(0,333,w,h-333,haze)
 const grid=['#6da3bb','#eabb95','#4f859c','#9fdcdc','#c2b7ed']
 for(let k=0;k<3;k++){
  const dim=['#294c6c','#15364d','#0c2136'][k],pitch=[5,7,10][k]
  for(let x=0;x<w;){
   const b=Math.floor(15+roll()*41+k*15)
   const y=Math.floor(541+41*k-78*roll()-43*Math.cos(x*.0184)**8-50*(roll()<.09))
   const led=roll()<.22
   rect(x,y,b,715-y,dim)
   rect(x,y,b*.27,715-y,'#041f322e')
   rect(x+.28*b,y-8,.45*b,8,dim)
   if(led){
    rect(x+b*.5,y-33,2,31,dim)
    rect(x+b*.5-1,y-35,4,3,'#ff697c')
    rect(x,y+1,b,2,roll()<.55?'#9be9f5':'#ff9c83')
   }
   for(let j=y+6;j<696;j+=pitch){
    const lit=roll()<.21
    if(!lit&&roll()<.45)continue
    const color=grid[Math.floor(roll()*grid.length)]
    for(let u=x+4;u<x+b-5;u+=pitch){
     if(roll()<(lit?.87:.26))rect(u,j,pitch*.68,pitch*.4,color+['82','aa','ce'][k])
    }
   }
   x+=b+Math.floor(roll()*(k+3))
  }
 }
 const glow=g.createLinearGradient(0,475,0,778)
 glow.addColorStop(0,'#72aee400');glow.addColorStop(.57,'#76c3de36');glow.addColorStop(1,'#020f1f')
 rect(0,475,w,h-475,glow)
}
