// Centre sprint. Positions use the same metre axis as the road and collision code.
const moscowRace = new URLSearchParams(location.search).get('map')==='moscow'
const trackPicker=document.getElementById('trackPicker')
trackPicker.value=moscowRace?'moscow':'tokyo'
trackPicker.onchange=()=>{
 const url=new URL(location.href)
 if(trackPicker.value==='moscow')url.searchParams.set('map','moscow')
 else url.searchParams.delete('map')
 location.assign(url.href)
}

function buildMoscow(){
 const chunks=[],sites=[],stone=0xe2c49b,light=0xffcf85
 const material=new T.MeshStandardMaterial({roughness:.78,metalness:.08})
 const luminous=un(0xffffff)
 const dummy=new T.Object3D(),color=new T.Color()
 S.fog.density=.0084
 // A pair of instance batches per 64 metres. Reuse the geometry on lap two.
 for(let start=0;start<LAP;start+=64){
  const root=group(city),sets=[[],[]]
  chunks.push({start,root})
  for(let a=start+8;a<start+64;a+=16){
   const z=zone(a),base=hill(a),bend=slope(a)
   function block(c,x,y,w,h,d,offset=0,glow=false){
    dummy.position.set(X(a)+x*Math.cos(bend)+offset*Math.sin(bend),base+y,-a+x*Math.sin(bend)-offset*Math.cos(bend))
    dummy.rotation.set(0,-bend,0)
    dummy.scale.set(w,h,d)
    dummy.updateMatrix()
    sets[+glow].push([dummy.matrix.clone(),c])
   }
   if(z===3)continue
   const bridge=z===1
   // Low river surface under the elevated carriageway.
   block(0x183951,0,-9-base,420,.6,48)
   for(const s of [-1,1]){
    const pad=s>0?Math.max(pitOffset(a-8),pitOffset(a),pitOffset(a+8)):0
    const near=11+pad
    block(0x716960,s*(near+2),-1.5,5,2,20)
    block(stone,s*(near+4),-4,1,9,20)
    if(bridge){
     block(0x575966,s*9,-6,2,12,3)
     block(light,s*13,.65,.22,.18,18,0,true)
    }
    if(bridge||s===1&&z!==4){
     // Warm ribbons broken up across the opposite bank.
     for(let k=0;k<5;k++)block(k%2?0x42505b:0x735b49,s*(23+k*7),-8.66-base,5,.03,.32,(a%7)-3+k*.5,true)
     if(s>0&&a>1280&&a<1504)continue
     block(0x574c4c,s*85,1,18,22,38)
     for(let j=0;j<4;j++)block(0xce9469,s*75,1+j*3,.3,.65,13,0,true)
    }else{
     const wall=z===0
     const name=wall?'wall':'house'+((a-8)/16+(s>0?1:0)+Math.floor(a/64))%3
     const x=s*(wall?17:near+9)
     sites.push({name,a,x,y:base,angle:-bend+(s>0?pi:0),stretch:1.04/Math.cos(bend)})
     // Continue the pavement under the facade, even on the outside of bends.
     block(0x63565a,s*(near+6),-1.48,10,2,21)
    }
   }
  }
  sets.forEach((parts,i)=>{
   if(!parts.length)return
   const batch=new T.InstancedMesh(cube,i?luminous:material,parts.length)
   parts.forEach(([m,c],k)=>{batch.setMatrixAt(k,m);batch.setColorAt(k,color.setHex(c))})
   root.add(batch)
  })
  root.visible=false
 }
 // 9 bytes per corner: signed centimetres (XYZ, little endian) and baked sRGB.
 const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 // Object-space stone courses and brick mortar fade before subpixel flicker.
 paint.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 mskPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n mskPos=position;')
  shader.fragmentShader='varying vec3 mskPos;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
   #include <color_fragment>
   vec3 albedo=diffuseColor.rgb;
   float brick=smoothstep(2.4,3.8,albedo.r/(albedo.g+.005));
   float glass=smoothstep(.72,.96,albedo.r)*smoothstep(.43,.60,albedo.g);
   vec2 uv=vec2(mskPos.z+mskPos.x,mskPos.y);
   vec2 tile=uv*mix(vec2(.95,2.4),vec2(2.65,7.6),brick);
   float fade=1.-smoothstep(.22,.85,length(fwidth(tile)));
   tile.x+=.5*mod(floor(tile.y),2.);
   vec2 edge=abs(fract(tile)-.5);
   float seam=smoothstep(.40,.48,max(edge.x,edge.y));
   float mottling=fract(sin(dot(floor(tile),vec2(5.23,27.97)))*1734.);
   float lamp=pow(max(0.,cos(uv.x*.785398)),4.)*exp(-abs(uv.y-1.)*.27);
   vec3 stone=albedo*(.78+fade*(.15*mottling-.24*seam)+vec3(.55,.37,.15)*lamp);
   diffuseColor.rgb=mix(stone,albedo,glass);
  `)
 }
 // Keep the silhouette readable through the river haze.
 const skyline=paint.clone()
 skyline.onBeforeCompile=shader=>{
  paint.onBeforeCompile(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',T.ShaderChunk.fog_fragment.replace(/\bfogDensity\b/g,'(fogDensity*.63)'))
 }
 const models=[]
 async function loadModule(name){
  const r=await fetch('./msk-'+name+'.bin?v=3')
  if(!r.ok)throw Error('Moscow '+name+' '+r.status)
  const bytes=await r.arrayBuffer(),data=new DataView(bytes)
  if(!bytes.byteLength||bytes.byteLength%27)throw Error('Malformed Moscow mesh '+name)
  const points=new Float32Array(bytes.byteLength/3),colors=new Uint8Array(points.length)
  for(let k=0,i=0;k<data.byteLength;k+=9,i+=3){
   for(let n=0;n<3;n++)points[i+n]=data.getInt16(k+2*n,true)*.01
   color.setRGB(data.getUint8(k+6)/255,data.getUint8(k+7)/255,data.getUint8(k+8)/255,T.SRGBColorSpace)
   colors[i]=Math.round(255*color.r)
   colors[i+1]=Math.round(255*color.g)
   colors[i+2]=Math.round(255*color.b)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  geo.setAttribute('color',new T.BufferAttribute(colors,3,true))
  geo.computeBoundingSphere()
  const list=sites.filter(v=>v.name===name)
  const batch=new T.InstancedMesh(geo,name==='spire'?skyline:paint,list.length)
  batch.name='Moscow '+name
  batch.count=0
  batch.frustumCulled=false
  city.add(batch)
  models.push({batch,list,last:null})
 }
 sites.push({name:'clock',a:192,x:-23,y:hill(192),angle:-slope(192)},
            {name:'spire',a:1392,x:62,y:-9,angle:pi+.44,scale:.78})
 const ready=Promise.all(['clock','spire','wall','house0','house1','house2'].map(loadModule))
 ready.catch(console.warn)
 function place(d){
  for(const {start,root} of chunks){
   const shift=Math.round((d+72-start)/LAP)*LAP
   root.position.z=-shift
   root.visible=start+shift>d-125&&start+shift<d+270
  }
  const key=Math.floor(d/16)
  for(const model of models){
   if(model.last===key)continue
   model.last=key
   const {batch,list}=model
   let count=0
   for(const {a,x,y,angle,scale=1,stretch=1} of list){
    const at=a+Math.round((d+80-a)/LAP)*LAP
    if(at<d-105||at>d+310)continue
    dummy.position.set(X(a)+x,y,-at)
    dummy.rotation.set(0,angle,0)
    dummy.scale.set(scale,scale,scale*stretch)
    dummy.updateMatrix()
    batch.setMatrixAt(count++,dummy.matrix)
   }
   batch.count=count
   batch.visible=count>0
   batch.instanceMatrix.needsUpdate=true
  }
 }
 place.ready=ready
 return place
}
