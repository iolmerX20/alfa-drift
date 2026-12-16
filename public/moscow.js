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
 const chunks=[],models=[],stone=0xe2c49b,light=0xffcf85
 const material=new T.MeshStandardMaterial({roughness:.78,metalness:.08})
 const luminous=un(0xffffff)
 const dummy=new T.Object3D(),color=new T.Color()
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
    block(0x716960,s*(near+2),-1.1,5,2,20)
    block(stone,s*(near+4),-4,1,9,20)
    if(bridge){
     block(0x575966,s*9,-6,2,12,3)
     block(light,s*13,.65,.22,.18,18,0,true)
    }
    if(bridge||s===1&&z!==4){
     // Warm ribbons broken up across the opposite bank.
     for(let k=0;k<5;k++)block(k%2?0x42505b:0x735b49,s*(23+k*7),-8.66-base,5,.03,.32,(a%7)-3+k*.5,true)
     block(0x574c4c,s*85,1,18,22,38)
     for(let j=0;j<4;j++)block(0xce9469,s*75,1+j*3,.3,.65,13,0,true)
    }else if(z===0){
     block(0x983e30,-19,3,5,13,22)
     block(stone,-19,9.5,5.3,.35,22)
     for(let i=-7;i<8;i+=2)block(0xb6503d,-17,10.4,1,1.7,1.2,i)
     block(0xffaa55,-16.4,1,.2,.23,17,0,true)
    }else{
     const h=13+((a-8)/16%5)*2,face=near+8
     block([0xcba27f,0xa0978c,0xd3b493][(a-8)/16%3],s*(face+6),h/2-2,12,h+4,20)
     block(stone,s*(face+5),h,13,.7,21)
     block(0x413836,s*(face+5),h+1,11,1.5,20)
     for(let j=-6;j<=6;j+=3){
      block(stone,s*(face-.15),h/2,.55,h,.45,j-1.4)
      for(let y=2;y<h-1;y+=3.4){
       const on=(a+j+Math.floor(y))%5<2
       block(on?light:0x263343,s*(face-.12),y,.32,2,1.45,j,on)
      }
     }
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
 async function landmark(name,positions){
  const r=await fetch('./moscow-'+name+'.json')
  if(!r.ok)throw Error(name+' '+r.status)
  const source=await r.json()
  const template=new T.Group()
  for(const [hex,vertices] of Object.entries(source)){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   geo.computeVertexNormals()
   const mat=hex==='ffc560'?un(0xffcf76):new T.MeshStandardMaterial({color:'#'+hex,emissive:'#'+hex,emissiveIntensity:.32,roughness:.76})
   template.add(new T.Mesh(geo,mat))
  }
  for(const [a,x,scale] of positions){
   const root=template.clone()
   root.scale.setScalar(scale)
   root.rotation.y=-slope(a)
   root.visible=false
   city.add(root)
   models.push({root,a,x})
  }
 }
 landmark('clock',[[192,-21,1],[608,-21,.77]]).catch(console.warn)
 landmark('spire',[[1350,68,.74],[2128,71,.65]]).catch(console.warn)
 return d=>{
  for(const {start,root} of chunks){
   const shift=Math.round((d+72-start)/LAP)*LAP
   root.position.z=-shift
   root.visible=start+shift>d-125&&start+shift<d+270
  }
  for(const {root,a,x} of models){
   const at=a+Math.round((d+80-a)/LAP)*LAP
   root.visible=at>d-62&&at<d+320
   root.position.set(X(a)+x,x>0?-9:hill(a),-at)
  }
 }
}
