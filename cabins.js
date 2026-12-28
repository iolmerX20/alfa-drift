// R7 · Driver's seat. Columns and display planes are measured in the exterior
// model's coordinate system. The same rigid parts are visible from the street.
const Cabins=(()=>{
 const qs=new URLSearchParams(location.search)
 const enabled=['shinjuku','r3','r4','r5','r6','r7'].every(k=>qs.get(k)!=='0')
 const sizes=[492118,684478,931423]
 const levels=['Low','Medium','High'],files=new Map()
 async function decode(data,level){
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw=PrioraR5.unpack(await new Response(stream).arrayBuffer())
  const head=new DataView(raw)
  if(head.getUint32(0,true)!==0x46546c67||head.getUint32(8,true)!==raw.byteLength)throw Error('Damaged cabin pack')
  const glb=await new FleetGLTF.GLTFLoader().parseAsync(raw,'')
  const scene=glb.scene,meta=scene.userData
  if(meta.upgrade!==7||meta.level!==levels[level]||meta.layout?.length!==7)throw Error('Incorrect cabin revision')
  const groups=Array.from({length:7},()=>Object.create(null))
  for(const n of scene.children){
   const {car,mount}=n.userData,g=n.geometry
   if(!groups[car]||!['Dash','Frame','Rim','Grip','Brake','Throttle'].includes(mount)||groups[car][mount]||
      !g?.index||!g.attributes.color||!g.attributes.uv||!g.attributes.normal)throw Error('Invalid cabin node')
   if(mount==='Grip'){
    const radius=meta.layout[car].column[4]*.001
    fitWrist(g,radius)
    combGrip(g,level,radius,car===2||car===4)
   }
   groups[car][mount]=g
   FleetResources.keep(g)
   n.material.dispose()
  }
  for(const [id,p]of groups.entries()){
   const st=meta.layout[id]
   if(!p.Dash||!p.Frame||!p.Rim||!p.Brake||!p.Throttle||!!p.Grip===(id===3))throw Error('Missing cabin part')
   for(const k of ['column','eye','dial','sides']){
    if(!Array.isArray(st[k])||st[k].length!==({column:5,eye:5,dial:6,sides:2})[k]||
       !st[k].flat().every(Number.isFinite))throw Error('Invalid seat')
   }
  }
  return {groups,level,meta,shared:[]}
 }
 function read(level){
  if(!enabled||typeof PrioraR5==='undefined'||typeof DecompressionStream==='undefined')return null
  if(!files.has(level)){
   const url='./art/motors/Cabins-R7-'+levels[level]+'.glb.pack'
   const load=collection?fleetPart(url,sizes[level],choice!==3):modelBytes(url,'high',2,sizes[level],30000)
   files.set(level,load.then(raw=>decode(raw,level)).catch(err=>{
    files.delete(level)
    console.warn('Using original driver view',err)
    return null
   }))
  }
  return files.get(level)
 }
 const accents=['#d2f052','#ffbd19','#71f4ff','#bcffcf','#61ebfc','#ffe2ab','#ff9c46']
 const three=(p,v)=>p.set(v[0]*.001,v[1]*.001,v[2]*.001)
 // Keep the 3.16:1 display ratio through normal turns. The instrument
 // binnacle and grip clearance determine the last few degrees at full lock.
 const reachAngle=[.667,.965,.695,1.07,.695,1,.698]
 function turn(id,radians){
  const angle=radians*3.16,linear=.21*3.16,range=reachAngle[id]-linear
  if(abs(angle)<=linear)return -angle
  return -Math.sign(angle)*(linear+range*Math.tanh((abs(angle)-linear)/range))
 }
 // Narrow the wrist behind the rounded paw, leaving the contact surface,
 // curled tips and thumb in their original seats on each handwheel.
 function fitWrist(g,radius){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(z<=.053)continue
   const taper=.34*T.MathUtils.smoothstep(z,.053,.071)*(1-.74*T.MathUtils.smoothstep(z,.078,.156))
   const midX=Math.sign(x)*(radius+.020)
   const midY=.027-.36*z
   p.setXYZ(i,x+(midX-x)*taper,y+(midY-y)*taper,z)
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
 }
 // Blender supplies linear swatches in COLOR_0, finish + roughness and
 // metalness in TEXCOORD_0. Filter sub-pixel grain as the camera recedes.
 // Root short tufts in the exact R7 palm, thumb and arm triangles. Both
 // the cockpit and exterior use this one indexed mesh, including the same
 // steering flex. No extra draw per hand or per-frame CPU hair updates.
 function combGrip(g,level,radius,straight){
  if(!level)return
  const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,u=g.attributes.uv
  const idx=g.index.array
  const a=new T.Vector3(),b=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3()
  const at=new T.Vector3(),tangent=new T.Vector3(),width=new T.Vector3(),root=new T.Vector3()
  let state=290701
  const roll=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const count=level===2?3650:1160
  const triangles=idx.length/3,areas=new Float32Array(triangles)
  let total=0
  for(let i=0;i<triangles;i++){
   const j=3*i
   a.fromBufferAttribute(p,idx[j])
   b.fromBufferAttribute(p,idx[j+1]).sub(a)
   side.fromBufferAttribute(p,idx[j+2]).sub(a)
   total+=b.cross(side).length()
   areas[i]=total
  }
  const length=p.count+3*count
  const pos=new Float32Array(3*length),nor=new Float32Array(3*length)
  const colours=new Float32Array(3*length),uv=new Float32Array(2*length)
  const faces=new Uint16Array(idx.length+3*count)
  pos.set(p.array);nor.set(n.array);colours.set(c.array);uv.set(u.array);faces.set(idx)
  let tri=0
  for(let i=0;i<count;i++){
   const pick=total*(i+roll())/count
   while(tri<triangles-1&&areas[tri]<pick)tri++
   const j=tri*3
   const x=idx[j],y=idx[j+1],z=idx[j+2]
   const v=Math.sqrt(roll()),w=roll()
   function sample(attr,out){
    return out.fromBufferAttribute(attr,x).multiplyScalar(1-v)
     .addScaledVector(a.fromBufferAttribute(attr,y),v*(1-w))
     .addScaledVector(b.fromBufferAttribute(attr,z),v*w)
   }
   sample(p,at)
   sample(n,normal).normalize()
   tangent.set(at.x*.8+.39*roll()-.195,.29*roll()-.32,.91)
   tangent.addScaledVector(normal,-normal.dot(tangent)).normalize()
   // Compress the down where the paw wraps around the rim. The Concept
   // and Roadster use straight side rails instead of a circular hoop.
   const radial=(straight?abs(at.x):Math.hypot(at.x,at.y))-radius
   const pile=.09+.91*T.MathUtils.smoothstep(Math.hypot(radial,at.z),.021,.035)
   width.crossVectors(normal,tangent).multiplyScalar((.00047+.00044*roll())*pile)
   const span=(.0024+.0038*roll())*pile,depth=(.0014+.0022*roll())*pile,value=.71+.46*roll()
   for(let k=0;k<3;k++){
    const vert=p.count+3*i+k
    root.copy(at)
    if(k===2)root.addScaledVector(tangent,span).addScaledVector(normal,depth)
    else root.addScaledVector(width,k?1:-1).addScaledVector(normal,-.00017)
    root.toArray(pos,vert*3);normal.toArray(nor,vert*3)
    const light=value*(k===2?1.39:.78)
    colours.set([light*c.getX(x),light*c.getY(x),light*c.getZ(x)],vert*3)
    uv.set([u.getX(x),u.getY(x)],vert*2)
    faces[idx.length+i*3+k]=vert
   }
  }
  for(const [key,data] of Object.entries({position:pos,normal:nor,color:colours,uv}))
   g.setAttribute(key,new T.BufferAttribute(data,key==='uv'?2:3))
  g.setIndex(new T.BufferAttribute(faces,1));g.computeBoundingSphere()
 }
 function finish(arms,inside,lock,extent){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
  m.name='R7 · '+(arms?'Fleece':'Cabin')
  m.customProgramCacheKey=()=> 'cabin-7-'+(arms?(inside?'hands':'sleeves'):'trim')
  m.onBeforeCompile=s=>{
   const common='varying vec3 part7;varying vec2 coat7;\n'
   s.uniforms.street7=streetSampler
   if(arms){
    let fleece
    collection.paws.scene.traverse(n=>{if(n.material?.name==='Fleece')fleece=n.material.map})
    s.uniforms.poppy7={value:fleece}
   }
   s.uniforms.lock7=lock
   s.uniforms.reach7={value:extent}
   s.vertexShader=common+'uniform float lock7,reach7;\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     ${arms?`
      float reach=clamp((position.z-.058)/(reach7-.058),0.,1.);
      float flex=reach*reach*(3.-2.*reach);
      float a=lock7*flex;
      mat2 relax=mat2(cos(a),-sin(a),sin(a),cos(a));
      vec2 arm=relax*position.xy;
      vec2 tangent=vec2(arm.y,-arm.x)*(6.*lock7*reach*(1.-reach));
      ${inside?`
       // Elbows rest below the column. The two arcs move with the wrists
       // at the rim, then unfold towards the driver as the wheel turns.
       mat2 column=mat2(cos(lock7),-sin(lock7),sin(lock7),cos(lock7));
       float side=sign(position.x);
       vec2 elbow=column*vec2(side*.068,-.241);
       vec2 bow=column*vec2(side*.192,-.057);
       arm+=reach*(elbow+(1.-reach)*bow);
       tangent+=elbow+(1.-2.*reach)*bow;`:''}
      // Inverse transpose of the bend keeps the fur lit as a round limb.
      objectNormal.xy=relax*objectNormal.xy;
      if(reach>0.)objectNormal.z-=dot(objectNormal.xy,tangent)/(reach7-.058);`:''}`)
    .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     part7=position;
     coat7=uv;
     ${arms?'transformed.xy=arm;':''}`)
   s.fragmentShader=common+'uniform samplerCube street7;uniform sampler2D poppy7;\n'+s.fragmentShader
    .replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     float mode7=floor(coat7.x+.001);
     roughnessFactor=clamp(coat7.x-mode7,.075,.98);
     metalnessFactor=coat7.y;`)
    .replace('#include <opaque_fragment>',`
     vec3 V7=normalize(vViewPosition);
     float grazing7=1.-clamp(dot(V7,normal),0.,1.);
     vec2 st7=(part7.xy+vec2(.749,.491)*part7.z);
     vec2 cell7=st7*vec2(783.,938.);
     float fade7=1.-smoothstep(.38,2.24,length(fwidth(cell7)));
     vec3 hash7=fract(floor(cell7).xyx*vec3(.1031,.1030,.0973));
     hash7+=dot(hash7,hash7.yzx+33.33);
     float speck7=fract((hash7.x+hash7.y)*hash7.z)-.5;
     ${arms?`
      vec2 fur7=vec2(1.81*st7.x+st7.y*.54,st7.y-st7.x*.2);
      float nap7=sin(fur7.x*1478.+2.*sin(fur7.y*476.));
      vec2 lock11=part7.xy+vec2(.197,.28)*part7.z;
      lock11.x+=.003*sin(91.*part7.z+lock11.y*37.);
      vec2 grain11=lock11*vec2(597.,223.);
      vec3 cell11=fract(floor(grain11).xyx*vec3(.1031,.103,.0973));
      cell11+=dot(cell11,cell11.yzx+33.33);
      float tips11=(fract((cell11.x+cell11.y)*cell11.z)-.5)*(1.-smoothstep(.44,1.53,length(fwidth(grain11))));
      float wool7=texture2D(poppy7,fract(fur7*vec2(4.5,2.1))).x;
      float joint7=.78+.22*smoothstep(.024,.068,part7.z);
      outgoingLight*=joint7*(.72+.48*wool7+speck7*(.25*fade7+.03)+nap7*.11*fade7);
      outgoingLight*=.95+.42*tips11;
      outgoingLight+=diffuseColor.rgb*(.044+.56*grazing7*grazing7)+vec3(.052,.012,.017)*grazing7*grazing7;
     `:`
      vec3 R7=inverseTransformDirection(reflect(-V7,normal),viewMatrix);
      vec3 chrome7=textureCube(street7,R7).rgb;
      float sharp7=1.-roughnessFactor;
      outgoingLight+=chrome7*(.048+metalnessFactor*.15+.31*grazing7*grazing7)*sharp7*sharp7;
      if(mode7==1.){
       vec2 grid7=vec2(st7.x+st7.y,st7.x-st7.y)*209.;
       float mix7=1.-smoothstep(.16,1.14,length(fwidth(grid7)));
       vec2 fiber7=cos(3.14159265*grid7);
       float twill7=fiber7.x*fiber7.y;
       outgoingLight*=.82+mix7*(.25*twill7+.07*fiber7.x);
      }
      if(mode7==2.)outgoingLight+=chrome7*(.26+.26*grazing7);
      if(mode7==3.)outgoingLight+=diffuseColor.rgb*1.14;
      if(mode7>=4.&&mode7<=6.){
       outgoingLight*=.93+(.15+fade7*.29)*speck7;
       outgoingLight+=diffuseColor.rgb*(mode7==4.?.4:.18)*grazing7;
      }
      if(mode7==9.)outgoingLight+=chrome7*(.065+.28*grazing7);
     `}
     #include <opaque_fragment>`)
  }
  return m
 }
 function texture(w,h){
  const map=tex(w,h,()=>{})
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=4
  return map
 }
 // Draw at a fixed physical scale. Dials, legends and needles occupy their own
 // recesses, with the speed and drive selector inside the clear arc of the wheel.
 function instruments(id,st){
  const [x,y,z,w,h,r]=st.dial.map(n=>n*.001)
  const map=texture(896,Math.round(896*h/w)),lcd=id===4?texture(416,392):null
  const hue=accents[id],light='#f7fcff',dark='#080c11',limit='#ff492e'
  const digits=map.image.getContext('2d')
  let previous='',reading
  const shift=id===0?texture(448,40):null
  const templates=[]
  function mount(root,steering){
   function surface(parent,...args){
    const key=args[0]
    const item=templates.find(o=>o.material.map===key)
    if(item){const clone=item.clone();parent.add(clone);return clone}
    const glass=insetGlass(parent,...args)
    FleetResources.keep(glass.geometry,glass.material)
    // Keep an unparented template. Retaining the first live surface here
    // would keep that entire car alive through its parent chain.
    templates.push(glass.clone())
    return glass
   }
   const parts=[surface(root,map,x,y,z,w,h,r)]
   if(shift)parts.push(surface(steering,shift,0,.153,.0245,.132,.0118,.005))
   if(lcd){
    const support=group(root,.051,.64,-.248)
    support.rotation.x=.14
    parts.push(surface(support,lcd,0,0,.009,.204,.19,.008))
   }
   return parts
  }
  function update(force=false){
   const home=mode==='home'
   const {km,gear,rpm,rev=0,redline=0}=home?{km:0,gear:'P',rpm:0}:readCluster()
   const level=home?1:clamp(fuel/fuelLimit(id),0,1)
   const health=home?1:clamp(1-damage,0,1)
   // The window between the gauges has room for a taller selector on phones.
   const portrait=C.aspect<.92
   const key=[km,gear,Math.round(rpm*140),Math.round(level*100),Math.round(health*100),!!nitro,portrait].join()
   if(!force&&previous===key)return
   previous=key
   reading={km,gear,rpm,rev}
   const g=digits,W=1000,H=1000*h/w,cy=H/2
   g.setTransform(map.image.width/W,0,0,map.image.height/H,0,0)
   const reverse=gear==='R',sel=reverse?limit:hue
   function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
   function text(s,x,y,size,c=light,maxW=980,weight=700){
    g.textBaseline='middle';g.textAlign='center'
    g.font=weight+' '+size+'px Arial,sans-serif'
    g.fillStyle=c;g.fillText(s,x,y,maxW)
   }
   function line(a,b,c,width){
    g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
   }
   function ring(cx,cy,r,c,width,from=0,to=2*pi){
    g.beginPath();g.arc(cx,cy,r,from,to);g.strokeStyle=c;g.lineWidth=width;g.stroke()
   }
   function face(cx,cy,r,f,top,title,retro=false,yellow=false){
    const point=(a,b)=>[cx+r*b*cos(a),cy+r*b*sin(a)]
    const ink=yellow?'#170f0b':retro?'#ffeac4':'#e9fff0'
    const bg=g.createRadialGradient(cx,cy,1,cx,cy,r)
    bg.addColorStop(0,yellow?'#ffc623':retro?'#4e2920':'#16332f')
    bg.addColorStop(.85,yellow?'#ffcd32':retro?'#220e0a':'#08100f')
    bg.addColorStop(1,yellow?'#b7770a':'#010204')
    g.fillStyle=bg;g.beginPath();g.arc(cx,cy,r,0,pi*2);g.fill()
    ring(cx,cy,r*.96,yellow?'#ed9a16':retro?'#ce9864':'#599287',4)
    const begin=.773*pi,sweep=pi*1.454
    const divisions=top===6?30:top===10?50:40
    const stripe=top===6?.95*(redline||5350)/6000:top===10?.855:.817
    ring(cx,cy,r*.87,limit,9,begin+stripe*sweep,begin+sweep)
    for(let i=0;i<=divisions;i++){
     const a=begin+i/divisions*sweep,major=i%5===0
     line(point(a,.90),point(a,major?.76:.84),i/divisions>stripe?limit:ink,major?4.7:2.1)
     if(major)text(Math.round(top*i/divisions),...point(a,.639),r*.144,ink)
    }
    text(title,cx,cy+r*.495,r*.114,ink,r*1.08)
    const a=begin+sweep*clamp(f,0,1)
    line(point(a,-.187),point(a,.818),yellow?'#aa1204':'#ff5337',7)
    ring(cx,cy,r*.066,yellow?'#140e0b':'#d7c6a9',r*.098)
   }
   function bar(x,y,w,h,f,c,k=18){
    for(let j=0;j<k;j++)rect(x+j*w/k,y,w/k-3,h,(j+.5)/k<=f?c:'#243034')
   }
   function speedo(x,y,size,width,color=light){
    g.save()
    g.shadowBlur=6;g.shadowColor=color+'75'
    text(km,x,y,size,color,width,800);g.restore()
   }
   function block(x,y,scale,vel){
    // Wide seven-segment readout cast into the 1980s panel.
    const n=String(vel).padStart(3,' ')
    const paths=[[8,0,50,0],[56,7,56,48],[56,59,56,100],[8,106,50,106],[2,59,2,100],[2,7,2,48],[8,54,50,54]]
    for(let j=0;j<3;j++){
     const lit=n[j]===' '?'':['012345','12','01643','01236','1256','02563','023456','012','0123456','012356'][+n[j]]
     for(const [k,[a,b,c,d]]of paths.entries()){
      const X=x+(j-1)*scale*78-scale*29,Y=y-scale*53
      line([X+a*scale,Y+b*scale],[X+c*scale,Y+d*scale],lit.includes(String(k))?'#ffb045':'#391b12',10*scale)
     }
    }
   }
   rect(0,0,W,H,dark)
   if(id===0){
    // Shift lights over the two wings. A bright drive selector stays next to the speed.
    const strip=shift.image.getContext('2d')
    strip.fillStyle='#061017';strip.fillRect(0,0,448,40)
    for(let k=0;k<15;k++){
     const up=k+.58<rpm*15
     strip.fillStyle=up?(k<6?'#a1f043':k<11?'#ffbf2f':'#fc4227'):'#263034'
     strip.shadowBlur=up?10:0;strip.shadowColor=strip.fillStyle
     strip.beginPath();strip.arc(21+29*k,20,9,0,2*pi);strip.fill()
    }
    strip.shadowBlur=0;shift.needsUpdate=true
    rect(0,0,W,65,'#102023')
    for(let k=0;k<34;k++){
     const color=k<20?hue:k<27?'#ffad17':limit
     const ht=14+.8*k
     rect(30+27.75*k,55-ht,23.5,ht,k+.5<=rpm*34?color:'#273336')
    }
    for(let k=0;k<=9;k++)text(k,40+920*k/9,80,25,k===9?limit:light)
    rect(165,119,4,H-154,'#627478')
    rect(824,119,4,H-154,'#627478')
    text('N₂O',89,164,34,hue);text(Math.round(level*100)+'%',89,215,43)
    text('CAR',915,164,30);text(Math.round(health*100)+'%',915,215,43,health>.3?hue:limit)
    speedo(437,216,174,318)
    text('KM/H',426,309,29,hue)
    text(gear,664,216,98,sel,132)
    text('458 GT',664,294,24,light)
   }else if(id===1){
    face(500,cy,cy*.984,rev/10000,10,'RPM × 1000',false,true)
    rect(391,cy-(portrait?57:45),218,122,'#16130b')
    speedo(502,cy+(portrait?7:19),124,206)
    text('458',171,86,57,hue);text('I T A L I A',171,132,22)
    bar(61,205,222,23,level,hue);text('N₂O',160,263,27,hue)
    if(portrait)rect(433,cy+57,134,79,'#150c0b')
    else rect(444,cy+71,112,65,'#150c0b')
    text(gear,500,cy+(portrait?96:104),portrait?89:65,reverse?limit:light,portrait?119:102)
    text('KM/H',807,cy+1,44,hue)
    text('DRIVE',812,268,24,hue)
   }else if(id===2){
    for(const s of [-1,1]){
     g.save();g.translate(500,0);g.scale(s,1)
     for(let k=0;k<11;k++){
      const u=235+21*k
      line([u,150],[u+18,100-k*5],rpm*11>=k+.1?k>8?limit:hue:'#183339',13)
     }
     g.restore()
    }
    text('X',500,23,30,hue)
    speedo(450,cy+9,137,261)
    text(gear,634,cy+13,94,reverse?limit:'#ffb847',130)
    text('KM/H',454,H-15,19,hue)
   }else if(id===3||id===5){
    const classic=id===5
    const top=classic?6:8
    face(190,cy,cy*.864,rev/(top*1000),top,'×1000',classic)
    face(810,cy,cy*.864,km/240,240,'KM/H',classic)
    rect(397,cy-125,206,250,classic?'#31170c':'#08130e')
    text(gear,500,cy-80,portrait?98:67,sel,133)
    speedo(500,cy+15,118,193)
    text('KM/H',500,cy+93,24,hue)
    line([403,cy+121],[597,cy+121],classic?'#986336':'#398174',4)
   }else if(id===4){
    const bg=g.createLinearGradient(0,0,1000,0)
    bg.addColorStop(0,'#05161b');bg.addColorStop(.5,'#0e2429');bg.addColorStop(1,'#05161b')
    rect(0,0,W,H,bg)
    speedo(456,cy,178,326)
    text(gear,697,cy+6,108,sel,125)
    text('KM/H',454,H-27,31,hue)
    text('EV',127,97,48,hue)
    text(reverse?'REVERSE':home?'PARK':'DRIVE',842,102,36,reverse?limit:light,194)
    bar(70,174,132,15,level,hue,9);bar(790,174,123,15,rpm,hue,9)
    const l=lcd.image.getContext('2d')
    l.fillStyle=dark;l.fillRect(0,0,416,392)
    l.textAlign='center'
    const word=(v,y,size,c,x=119)=>{l.fillStyle=c;l.font='bold '+size+'px Arial';l.fillText(v,x,y)}
    // The existing boost arc covers the outboard side of the tablet at 16:9.
    // Keep digits in the left column. Reserve the right for the charge strip.
    word('R O A D S T E R',61,20,hue);word(km,175,96,light);word('KM/H',210,19,hue)
    word(gear,276,55,sel,133)
    l.fillStyle='#19282e';l.fillRect(235,41,3,308)
    word('N₂O',62,22,hue,324)
    for(let k=0;k<19;k++){
     l.fillStyle=level*19>k?hue:'#223439';l.fillRect(270,324-k*13,108,8)
    }
    lcd.needsUpdate=true
   }else{
    rect(0,0,W,H,'#180b08')
    for(let j=0;j<43;j++)rect(31+j*22,23,17,28,rpm*43>j?j>=34?limit:hue:'#381a10')
    text('RPM',92,100,26,hue);text('N₂O',910,100,26,hue)
    bar(42,138,117,43,rpm,hue,8);bar(842,138,117,43,level,hue,8)
    block(440,161,1.31,km)
    text(gear,686,164,106,sel,146)
    text('KM/H',443,264,25,hue)
   }
   const glass=g.createLinearGradient(0,0,0,H)
   glass.addColorStop(0,'#88ceff26');glass.addColorStop(.37,'#79daff01');glass.addColorStop(1,'#00000023')
   rect(0,0,W,H,glass)
   map.needsUpdate=true
  }
  return {mount,update,map,lcd,get reading(){return reading}}
 }
 // The old Lowrider horn hoop cuts directly across the clock faces. Replace
 // only that tube (119–129 mm from the column), keeping its spokes and hub.
 const halfHoops=new WeakMap()
 function fitHorn(spin){
  spin.updateWorldMatrix(true,true)
  const frame=spin.matrixWorld.clone().invert()
  spin.traverse(node=>{
   if(node.material?.name!=='Polished chrome')return
   const base=node.geometry
   if(!base.index)return
   if(!halfHoops.has(base)){
    const pos=base.attributes.position,p=new T.Vector3(),idx=base.index.array,keep=[]
    const local=frame.clone().multiply(node.matrixWorld)
    const ring=Array.from({length:pos.count},(_,i)=>{
     p.fromBufferAttribute(pos,i).applyMatrix4(local)
     const r=Math.hypot(p.x,p.y)
     return abs(p.z)<.007&&r>.117&&r<.131
    })
    for(let k=0;k<idx.length;k+=3){
     const a=idx[k],b=idx[k+1],c=idx[k+2]
     if(!(ring[a]&&ring[b]&&ring[c]))keep.push(a,b,c)
    }
    const cut=base.clone()
    FleetResources.derived(base,cut)
    cut.setIndex(keep);halfHoops.set(base,cut)
   }
   node.geometry=halfHoops.get(base)
  })
 }
 function profile(id){
  const bank=collection.cabins
  if(bank.shared[id])return bank.shared[id]
  const st=bank.meta.layout[id],parts=bank.groups[id],lock={value:0}
  const trim=finish(false,false,lock,0)
  const reach=[.205,.205,.256,0,.285,.282,.181][id]
  const grips=parts.Grip?[finish(true,false,lock,reach),finish(true,true,lock,reach)]:null
  FleetResources.keep(trim,...(grips||[]))
  const meters=instruments(id,st)
  const eye=three(new T.Vector3(),st.eye)
  const attach=(p,k,m=trim)=>{
   const part=mesh(p,parts[k],m,0,0,0)
   part.name='R7 '+k;return part
  }
  function fit(base,steering,inside){
   if(id===4)base.traverse(n=>{
    if(n.material?.name==='LCD'){
     n.geometry.computeBoundingBox()
     if(n.geometry.boundingBox.max.y>.3)n.visible=false
    }
   })
   const dash=attach(base,'Dash')
   if(inside)attach(base,'Frame')
   if(!steering){
    const mount=group(base)
    three(mount.position,st.column)
    mount.rotation.x=st.column[3]
    steering=group(mount)
   }else if(!inside&&id!==3){
    steering.traverse(o=>{
     if(o.material?.name==='Fleece'||o.name==='Paws'||o.name==='Hands')o.visible=false
    })
   }
   if(id===5)fitHorn(steering)
   attach(steering,'Rim')
   if(grips)attach(steering,'Grip',grips[+inside])
   meters.mount(dash,steering)
   return {steering,dash}
  }
  return bank.shared[id]={st,parts,eye,meters,fit,lock,attach}
 }
 function mount(id,shell){
  const {fit,lock,meters,eye}=profile(id)
  const {steering,dash}=fit(shell.userData.inside5||shell,shell.userData.steering,false)
  shell.userData.steering=steering
  let painted=false
  shell.userData.seat7={eye,glass:wiperPath(id,collection.cabins.meta.layout[id]),
   steer(value){steering.rotation.z=lock.value=turn(id,value)},
   exterior(){
    // Avoid uploading a changing display when it is hidden below the roofline.
    const near=garageOpen||C.position.distanceToSquared(hero.position)<13
    dash.visible=true
    if(!painted||near){meters.update();painted=true}
   }
  }
 }
 // Project the windscreen into the weather texture, including the narrower
 // mobile lens. Droplets and the two blades use the same path and pivots.
 const winds=[
  [.75,.79,-.79,1.19,.04],[.75,.79,-.79,1.19,.04],
  [.78,.81,-1.34,1.12,-.17],[.78,.78,-1.02,1.332,.08],
  [.76,.703,-1.13,1.11,-.33],[.82,.782,-.82,1.22,-.35],
  [.65,.69,-.74,1.089,.018]]
 function wiperPath(id,layout){
  let width,height,plane
  return (w,h)=>{
   if(w===width&&h===height)return plane
   width=w;height=h
   const aspect=w/h,narrow=clamp((1.05-aspect)/.59,0,1),base=layout.eye
   const theta=base[4]*(1-narrow*.78),lens=2*Math.tan((base[3]+narrow*14)*pi/360)
   const [half,y0,z0,y1,z1]=winds[id]
   const xy=(x,y,z)=>{
    const up=y-base[1]*.001,aft=base[2]*.001+.105*narrow-z
    const scale=h/lens/max(.04,aft*cos(theta)+up*sin(theta))
    return [w*.5+(x-base[0]*.001)*scale,h*.5-(up*cos(theta)-aft*sin(theta))*scale]
   }
   const path=new Path2D()
   const left=xy(-half,y0,z0),right=xy(half,y0,z0)
   path.moveTo(...left)
   if(id===4){
    path.lineTo(...xy(-.68,.928,-.565))
    path.lineTo(...xy(-.739,1.1,-.12))
    path.lineTo(-w,-h);path.lineTo(w*2,-h)
    path.lineTo(...xy(.739,1.1,-.12))
    path.lineTo(...xy(.68,.928,-.565))
   }else{
    path.lineTo(...xy(-half+.071,y1,z1))
    path.lineTo(...xy(half-.071,y1,z1))
   }
   path.lineTo(...right)
   path.lineTo(right[0],h);path.lineTo(left[0],h);path.closePath()
   // Extend the socket under the dashboard. The X has a central driving position.
   const pivot=clamp(left[0]+.043*h,.13*w,.44*w)
   const axes=[pivot,min(pivot+min(.564*h,.40*w),.82*w)]
   return plane={path,axes}
  }
 }
 // A blue shade band and the incident street light stay anchored to the glass.
 function windscreen(id,root){
  const lerp=T.MathUtils.lerp
  const [half,low,z0,high,z1]=winds[id]
  const g=new T.PlaneGeometry(1,1,18,3),{position:p,uv}=g.attributes
  for(let n=0;n<p.count;n++){
   const u=uv.getX(n)*2-1,t=uv.getY(n)
   const z=lerp(z0,z1,t)+(u*u-1)*lerp(.11,.065,t)
   p.setXYZ(n,u*(half-.081*t),lerp(low,high,t)+(1-u*u)*.021,z)
  }
  g.computeVertexNormals()
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{outside7:streetSampler,wet7:weather.u.wet,yaw7:{value:0}},
   vertexShader:`
    varying vec2 pane7;
    varying vec3 reflected7;
    void main(){
     pane7=uv;
     vec4 mv=modelViewMatrix*vec4(position,1.);
     reflected7=reflect(normalize(mv.xyz),normalize(normalMatrix*normal));
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform samplerCube outside7;
    uniform float wet7,yaw7;
    varying vec2 pane7;
    varying vec3 reflected7;
    void main(){
     float edge=min(pane7.x,1.-pane7.x);
     float shade=smoothstep(.72,1.02,pane7.y);
     float seal=1.-smoothstep(.0,.11,edge);
     float toe=1.-smoothstep(.0,.18,pane7.y);
     float upper=smoothstep(.963,1.,pane7.y);
     vec3 ray=normalize(reflected7);
     float s=sin(yaw7),c=cos(yaw7);
     ray.xz=mat2(c,-s,s,c)*ray.xz;
     vec3 env=textureCube(outside7,ray).rgb;
     vec3 ink=vec3(.039,.133,.178)+min(env,vec3(.64))*.37;
     ink=mix(ink,vec3(.006,.013,.024),min(1.,.79*seal+.91*upper));
     float alpha=.026+.091*shade+.09*toe+.122*seal+.17*upper+.018*wet7;
     gl_FragColor=vec4(ink,alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  })
  const pane=mesh(root,g,material,0,0,0)
  pane.name='Windshield tint'
  return pane
 }
 function mirrors(id,spec,root,eye,reflection){
  const faces=[]
  for(const [side,data]of spec.sides.entries()){
   const [,,,w,h,ang]=data
   const mount=group(root)
   three(mount.position,data);mount.rotation.y=ang
   // Looking toward +Z, the camera's right is the driver's left.
   const sw=min(.38,.96*w/h*reflection.height/reflection.width),sh=sw*reflection.width/reflection.height*h/w
   const offset=.5+min(.292,(1-sw)*.5)
   const region=[(side===0?offset:1-offset)-sw*.5,(1-sh)/2,sw,sh]
   const mirror=insetGlass(mount,reflection.texture,0,0,.005,w*.001,h*.001,min(h*.00034,w*.00033),region,true)
   if(id===5){
    mirror.geometry.dispose()
    const g=mirror.geometry=new T.CircleGeometry(w*.0005,44),uv=g.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setXY(k,region[0]+(1-uv.getX(k))*region[2],region[1]+uv.getY(k)*region[3])
   }
   mirror.material.color.setHex(0xadc2ca)
   faces.push(mirror)
  }
  const mount=group(eye)
  const caseMat=matte(id===5?0x746e66:0x15181e)
  const edge=lit(0x999fa7);edge.roughness=.32;edge.metalness=.72
  const post=box(mount,caseMat,0,.095,-.027,.015,.169,.015)
  const foot=mesh(mount,new T.CylinderGeometry(.021,.022,.013,16),caseMat,0,.072,-.033)
  foot.rotation.x=pi/2
  castPad(mount,caseMat,0,0,-.029,.318,.087,.026,.016)
  castPad(mount,edge,0,0,-.006,.305,.075,.006,.013)
  const main=insetGlass(mount,reflection.texture,0,0,.004,.298,.069,.009,[.218,.207,.564,.586],true)
  main.material.color.setHex(0xc0d1d9)
  faces.push(main)
  const hanger=group(mount,-.054,-.043,.005)
  mesh(hanger,new T.TorusGeometry(.009,.0018,6,16),edge,0,-.005,0)
  cyl(hanger,caseMat,0,-.037,0,.00118,.068,7)
  const plush=collection.push.scene.clone()
  plush.scale.setScalar(.032)
  hanger.add(plush)
  // Reuse Push's real face and body textures, including the monogram.
  function fit(aspect){
   const portrait=aspect<.87
   // Leave the centreline clear for the pit board in the narrow layout.
   hanger.position.x=portrait?.091:-.054
   foot.visible=false
   if(id===5&&aspect>=1.28){
    root.add(mount)
    mount.position.set(0,1.17,-.306)
    mount.rotation.set(0,-.105,0)
    mount.scale.setScalar(.71)
    post.visible=false
   }else{
    eye.add(mount)
    // On the open Lowrider keep the stalk on the windscreen bar when
    // the driver leans. Match the same angular size from the neutral eye.
    const depth=id===5?.568+.105*clamp((1.05-aspect)/.59,0,1):.19
    const full=2*Math.tan(eye.fov*pi/360)*depth
    const scale=full*min(.94,aspect*1.52)
    const height=portrait?(id<2?.258:id===6?.262:.34):(id<2?.306:.346)
    mount.position.set(full*min(.482,aspect*(portrait?.19:.237)),full*height,-depth)
    const down=id===5
    const bonded=down||id===4||id===2||id<2
    const span=down?(portrait?.19:.09):id===4?.071:id<2?(portrait?.057:.118):id===6||id===2?.138:.54-height
    post.scale.y=span*full/scale
    post.position.y=post.scale.y*(down?-.5:.5)
    post.position.x=down?(portrait?-.09:.08):0
    foot.position.set(post.position.x,2*post.position.y,-.038)
    foot.visible=bonded
    mount.rotation.set(0,-.069,0)
    mount.scale.setScalar(scale)
    post.visible=true
   }
  }
  return {mount,main,hanger,plush,faces,fit}
 }
 function build(){
  const bank=collection.cabins
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(67,1,.028,4.2)
  const rear=new T.PerspectiveCamera(27,4.5,.1,148)
  const h=[72,104,144][bank.level],reflection=new T.WebGLRenderTarget(h*4.5,h)
  const spill=add(scene,new T.PointLight(0x10cfff,.16,2),.5,1.05,-.65)
  const blue=add(scene,new T.DirectionalLight(0xb7dcff,2.4),-2,4,1)
  const following=add(scene,new T.DirectionalLight(0xb7dcff,0),0,.28,1)
  add(scene,new T.HemisphereLight(0xc9dfff,0xf1948d,1.27))
  add(scene,new T.DirectionalLight(0xff4821,.94),1,-1,.3)
  scene.add(weather.irradiance.inside)
  const cabins=new Map()
  function get(id){
   if(!cabins.has(id)){
    const cfg=profile(id)
    const native=id>=3&&id<=5?blenderCabin(id,null,null,true):null
    const root=native?.root||new T.Group()
    const {steering}=cfg.fit(root,native?.spin,true)
    const seat=eye.clone()
    root.add(seat)
    // The mirror is fixed to the cabin, even when the driver's gaze
    // travels across the windscreen during the countdown.
    const mount=add(root,new T.Group())
    const glass=mirrors(id,cfg.st,root,mount,reflection)
    const pane=windscreen(id,root)
    scene.add(root)
    cabins.set(id,{...cfg,root,seat,mount,steering,glass,pane})
   }
   return cabins.get(id)
  }
  let live,stamp=0,frame=0,lastD=-100,angle=0,rate=0,lean=0,vel=0,ratio=0,wasHome=false
  function draw(){
   const home=mode==='home'
   const change=live!==cabins.get(choice)||!live||home!==wasHome
   if(change){
    if(live)live.root.visible=false
    live=get(choice);live.root.visible=true;wasHome=home
   }
   if(change||stamp>clock){angle=rate=lean=vel=frame=0;lastD=-100;stamp=clock}
   const {seat,st,steering,lock,glass,meters}=live
   const shell=hero.rig.shell,ride=home?null:hero.rig.ride12
   const response=ride&&!ride.quiet?ride.eyeBlend:0
   live.pane.material.uniforms.yaw7.value=hero.rotation.y
   const narrow=clamp((1.05-C.aspect)/.59,0,1)
   seat.position.copy(live.eye)
   seat.position.z+=.105*narrow
   seat.position.y-=home?0:shell.position.y*.18+(ride?.ripple??0)*.24*response
   seat.position.z+=response*(ride?.neckX.p??0)*.11
   seat.fov=st.eye[3]+narrow*14
   seat.rotation.set(st.eye[4]*(1-narrow*.78)-response*(ride?.neckX.p??0)*.12,0,
    home?0:shell.rotation.z*.31-response*(ride?.neckZ.p??0)*.15)
   live.mount.position.copy(seat.position)
   live.mount.quaternion.copy(seat.quaternion)
   live.mount.fov=seat.fov
   seat.aspect=C.aspect
   if(change||ratio!==seat.aspect){glass.fit(ratio=seat.aspect)}
   if(!home)lens.cabin(seat)
   seat.updateProjectionMatrix()
   const input=home?0:wheelAngle
   if(home)shell.userData.seat7?.steer(input)
   steering.rotation.z=lock.value=turn(choice,input)
   meters.update()
   const dt=home||paused?0:clamp(clock-stamp,0,.06)
   stamp=clock
   const pull=clamp(-yaw*speed*.025-lateralSpeed*.024-rack*.13,-.65,.65)
   vel+=dt*(56*(pull-angle)-5*vel)
   angle+=dt*vel
   rate+=dt*(49*(clamp(roadAccel*.017,-.41,.4)-lean)-5.8*rate)
   lean+=dt*rate
   const tilt=ride?.pendantZ.p??angle
   glass.hanger.rotation.set(ride?.pendantX.p??lean,0,tilt)
   glass.plush.position.set(0,-.139+.003*response*abs(ride?.bounce.v??0),.004)
   glass.plush.rotation.y=-.19-tilt*.65+.055*response*sin(clock*2.7)
   following.intensity=drivingLights.glare*2.15
   following.position.x=drivingLights.side
   spill.position.set(.5,1.07,st.dial[2]*.001+.16)
   spill.color.copy(weather.tint);spill.intensity=.103
   blue.intensity=zone(d)===3?1.12:2.12
   streetLight?.cabin(blue,spill)
   // One panorama, cropped optically into three mirrors. Refresh when
   // stationary too, so another car can still approach a parked driver.
   if(frame++%[5,4,3][bank.level]===0||abs(lastD-d)>8){
    lastD=d
    rear.position.set(0,live.eye.y+.124,st.dial[2]*.001).applyQuaternion(hero.quaternion).add(hero.position)
    const dir=home?0:-hero.rotation.y
    rear.lookAt(rear.position.x-sin(dir)*12,rear.position.y-.65-(home?0:12*grade(d)),rear.position.z+cos(dir)*12)
    const dest=R.getRenderTarget(),visible=hero.visible
    hero.visible=false
    streetRoad?.auxiliary(1)
    try{
     shinjuku?.rearView?.(rear)
     R.setRenderTarget(reflection);R.render(S,rear)
    }finally{
     shinjuku?.closeRear?.()
     R.setRenderTarget(dest);streetRoad?.auxiliary(0);hero.visible=visible
    }
   }
   const clear=R.autoClear
   R.autoClear=false
   try{R.clearDepth();R.render(scene,seat)}
   finally{R.autoClear=clear}
  }
  function prepare(id,prime){
   const interior=get(id)
   if(interior!==live)interior.root.visible=false
   prime(interior.root,interior.seat,scene)
  }
  return {draw,prepare,reflection,rear,get seat(){return live},
   get ring(){return live?.steering},get hanger(){return live?.glass.hanger},get plush(){return live?.glass.plush},
   dispose(){
    scene.remove(weather.irradiance.inside)
    FleetResources.release(scene)
    reflection.dispose()
   }
  }
 }
 function pad(parent,id,n){
  return profile(id).attach(parent,n?'Throttle':'Brake')
 }
 return {read,mount,build,pad}
})()
