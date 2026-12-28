// Priora R5. The rolling stock and exterior are in the original GLB's
// X-aft frame. The movable window and driver retain their native E axes.
// No per-frame mesh edits or shared animation state between cars.
const PrioraR5=(()=>{
 const qs=new URLSearchParams(location.search)
 const enabled=['shinjuku','r3','r4','r5'].every(k=>qs.get(k)!=='0')
 const sizes={
  'Priora-R5-Low':[962781],
  'PrioraDriver-R5-Low':[141828],
  'Priora-R5-Medium':[1330929],
  'PrioraDriver-R5-Medium':[147623],
  'Priora-R5-High':[395426,395426,395426,395424],
  'PrioraDriver-R5-High':[154018]
 }
 const detail='PrioraDetail',driver='Priora-E'
 const active=name=>enabled&&(name===detail||name===driver)
 // Reverse the lossless byte-plane and delta filters in scripts/priora_pack.py.
 // The high-detail cockpit remains bit-exact. The integer position path is
 // selected at pack time only for float arrays verified byte-for-byte.
 function unpack(buffer){
  const h=new DataView(buffer),n=h.getUint32(4,true),base=8+n*12
  if(h.getUint32(0)!==0x41504435||base+28>buffer.byteLength)throw Error('Bad APD5 header')
  const src=new Uint8Array(buffer,base),data=buffer.slice(base)
  let last=28
  for(let i=8;i<base;i+=12){
   const start=h.getUint32(i,true),rows=h.getUint32(i+4,true)
   const size=h.getUint8(i+8),stride=h.getUint8(i+9),mode=h.getUint8(i+10)
   const count=rows*stride,end=start+count*size
   if(start<last||!rows||stride<1||stride>4||![1,2,4].includes(size)||
      start%size||end>src.length||mode>2||mode===2&&size!==4)throw Error('Bad APD5 field')
   const Type=mode===2?Float32Array:size===4?Uint32Array:size===2?Uint16Array:Uint8Array
   const dest=new Type(data,start,count)
   for(let c=0;c<stride;c++){
    const p=start+c*size*rows
    let x=0
    for(let j=0,k=c;j<rows;j++,k+=stride){
     let code=src[p+j]
     if(size>=2)code|=src[p+j+rows]<<8
     if(size===4)code|=src[p+j+rows*2]<<16|src[p+j+rows*3]<<24
     x=mode?(x+((code>>>1)^-(code&1)))|0:code
     dest[k]=mode===2?(x===-2147483648?-0:x/100000):x
    }
   }
   last=end
  }
  return data
 }
 async function read(name,level){
  const suffix=['Low','Medium','High'][level]
  const key=(name===detail?'Priora-R5-':'PrioraDriver-R5-')+suffix
  const path='./fleet/'+key+(name===detail?'.glb.pack':'.glb.gz'),expected=sizes[key]
  // A cold garage can switch to this car while the pair is in flight.
  // Only High has multiple parts. The shared transfer limit still applies.
  const selected=level===2&&collection?.level===0&&(choice===3||garageOpen)
  const chunks=await Promise.all(expected.map((bytes,i)=>fleetPart(path+(expected.length===1?'':'.part'+i),bytes,selected)))
  const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
  const body=await new Response(stream).arrayBuffer()
  const data=name===detail?unpack(body):body
  const header=new DataView(data)
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==data.byteLength)throw Error('Incomplete Priora model')
  const file=await new FleetGLTF.GLTFLoader().parseAsync(data,'')
  const root=file.scene,node=k=>root.getObjectByName(k)
  if(!root.userData.r5||root.userData.level!==suffix)throw Error('Incompatible Priora model')
  if(name===detail){
   for(const k of ['Shell','Cabin001','Rim','WindowTrim','AxleFL','AxleFR','AxleRL','AxleRR']){
    const entry=node(k)
    if(!entry)throw Error('Missing '+k)
    if(k==='Cabin001'||k==='Rim')continue
    entry.traverse(n=>{
     if(!n.isMesh)return
     n.userData.r5=true
     if(k==='WindowTrim')seats(n.material)
     else if(k==='Shell')surface(n)
     else if(n.material.name==='Brake track')disc(n.material)
    })
   }
  }else if(!node('DriverWindow')?.morphTargetInfluences||!node('Push')||
           !node('Steering')||!file.animations.length)throw Error('Incomplete driver rig')
  ;(file.userData??={}).r5=true
  return file
 }
 function wheel(w,detail,id){
  const axle=detail.getObjectByName('Axle'+id.toUpperCase())
  w.userData.priora=true
  for(const part of [...axle.children]){
   const kind=part.userData.wheelPart
   part.userData.keep=kind!=='Face'
   part.userData.upright=kind==='Carrier'
   w.attach(part)
  }
  axle.removeFromParent()
 }
 const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
 function animator(pane,actor){
  let shift=0
  return {
   before(){actor.position.z+=shift;shift=0},
   after(age){
    // Use the authored morph target. The lower seal swallows the edge
    // before the driver's head clears the door. Preserve clip and E clocks.
    const high=ease(.055,.56,age)*(1-ease(3.10,3.586,age))
    pane.morphTargetInfluences[0]=high
    actor.visible=age>=.56&&age<=3.10
    if(!actor.visible)return
    // The exported seat is higher on the way out than on the way back.
    // Keep the entire character above the road, including in reflections.
    shift=.418*(1-ease(.56,1.036,age))+.367*ease(2.84,3.1,age)
    actor.position.z-=shift
   }
  }
 }
 function mount(detail,body,paint){
  const stop=body.userData.stop5={value:0}
  body.userData.axleDistance=2.492
  const bend=body.userData.flex12={value:new T.Vector3()}
  paint.userData.compactBody.value=0
  paint.clearcoatRoughness=.116
  paint.roughness=.235
  paint.metalness=.345
  cavity(paint)
  detail.getObjectByName('Shell').traverse(n=>{
   if(!n.isMesh)return
   if(/^(Steel|Forged silver|Seams)$/.test(n.material.name)){
    const source=n.material,m=n.material=source.clone()
    m.onBeforeCompile=source.onBeforeCompile;m.customProgramCacheKey=source.customProgramCacheKey
    flexPart12(m,bend,false)
   }
   if(/^(Garnet|Red glass|Stop strip|Outer lens)$/.test(n.material.name)){
    const finish=n.material=n.material.clone()
    lamp(finish,stop)
   }
  })
 }

 // Compose finish passes after the standard BRDF and the street lighting.
 // Each new variant has its own cache key. No extra visits to the scene.
 function coat(m,tag,declarations,vertex,uniforms,fragment){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-r5-'+tag
  m.onBeforeCompile=function(s,r){
   before.call(this,s,r)
   Object.assign(s.uniforms,uniforms)
   s.vertexShader=declarations[0]+'\n'+s.vertexShader.replace('#include <project_vertex>',vertex+'\n#include <project_vertex>')
   s.fragmentShader=declarations[1]+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',fragment+'\n#include <opaque_fragment>')
  }
 }
 function cavity(m){
  coat(m,'folds',['attribute float _cavity;varying float r5Visibility;','varying float r5Visibility;'],
   'r5Visibility=_cavity>0.?_cavity:1.;',{},`
    float grazing5=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
    outgoingLight*=mix(r5Visibility*(.52+.48*r5Visibility),1.,grazing5*.43);
   `)
 }
 function local(m,tag,frag,uniforms={},prefix=''){
  const vars='varying vec3 r5Local;'
  coat(m,tag,[vars,prefix+'\n'+vars],'r5Local=vec3(-position.z,position.y,position.x);',uniforms,frag)
 }
 function seats(m){
  streetLight?.finish(m)
  local(m,'weave',`
   // Vinyl bolsters flank a woven insert in each of the two seat backs.
   float u5=abs(abs(r5Local.x)-.369);
   float y5=r5Local.y;
   float aa5=max(.0006,fwidth(u5));
   if(r5Local.z>.13&&r5Local.z<.47&&y5<.95&&y5>.42){
    float rim5=.134-.012*smoothstep(.81,.95,y5);
    float seam5=1.-smoothstep(.0008,.0016+aa5,abs(u5-rim5));
    float vis5=1.-smoothstep(.001,.009,aa5);
    float thread5=sin(y5*586.)*cos(u5*321.);
    float cloth5=1.-smoothstep(rim5-aa5,rim5+aa5,u5);
    outgoingLight*=vec3(1.,1.02,1.076)*(1.+cloth5*(.34+.084*thread5*vis5));
    outgoingLight*=1.-.4*seam5*vis5;
    outgoingLight+=vec3(.024)*vis5*seam5*step(.42,fract(y5*137.));
   }
  `)
 }
 // Block the cabin-side light on the character. The blend follows the
 // actual position of the moving fabric across the driver's sill.
 function shadeDriver(shell,actor){
  const inv={value:new T.Matrix4()},world=new T.Matrix4()
  actor.traverse(n=>{
   if(!n.isMesh||!/^(Fur|Fleece)$/.test(n.material.name))return
   const source=n.material,m=n.material=source.clone()
   m.onBeforeCompile=source.onBeforeCompile
   const render=n.onBeforeRender
   n.onBeforeRender=function(...args){
    if(!world.equals(shell.matrixWorld)){
     world.copy(shell.matrixWorld)
     inv.value.copy(world).invert()
    }
    render.apply(this,args)
   }
   const vars='varying vec3 r5Driver;'
   coat(m,'sill',['uniform mat4 r5ToBody;'+vars,vars],
    'r5Driver=(r5ToBody*modelMatrix*vec4(transformed,1.)).xyz;',{r5ToBody:inv},`
     float reach5=1.-smoothstep(-.86,-.54,r5Driver.x);
     float daylight5=smoothstep(.72,1.02,r5Driver.y);
     float door5=reach5*(.22+.78*daylight5);
     float bounce5=.105+.16*daylight5;
     outgoingLight*=mix(vec3(.86,.95,1.)*bounce5,vec3(1.),door5);
    `)
  })
 }
 function glazing(m){
  const vars='varying vec2 pane5;'
  coat(m,'glass',[vars,vars],'pane5=uv;',{},`
   bool rear5=pane5.x>1.5&&pane5.x<3.5;
   vec2 p5=vec2(mod(pane5.x,2.),pane5.y);
   vec2 margin5=min(p5,1.-p5)*vec2(pane5.x<3.5?1.32:.78,pane5.x<3.5?.71:.34);
   float rim5=min(margin5.x,margin5.y);
   float aa5=clamp(fwidth(rim5),.0004,.02);
   float border5=1.-smoothstep(.013-aa5,.014+aa5,rim5);
   vec2 grain5=p5*vec2(342.,176.);
   float dots5=1.-smoothstep(.19,.32,length(fract(grain5)-.5));
   dots5=mix(dots5,.205,smoothstep(.15,.55,length(fwidth(grain5))));
   border5=max(border5,dots5*(1.-smoothstep(.016,.03,rim5)));
   float fres5=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   vec3 tint5=outgoingLight*vec3(.692,.813,.878)+vec3(.0011,.0029,.0038);
   outgoingLight=mix(tint5,outgoingLight,fres5*.72)*(1.-border5*.59);
   if(rear5){
    float row5=p5.y*14.-.12;
    float dd5=max(.014,fwidth(row5));
    float line5=1.-smoothstep(.0,.018+dd5,abs(fract(row5)-.5));
    line5*=min(1.,.04/dd5)*smoothstep(.033,.06,rim5)*(1.-smoothstep(.51,1.3,dd5));
    outgoingLight+=line5*vec3(.071,.033,.011);
    outgoingLight*=1.-.21*smoothstep(.71,.99,p5.y);
   }
   if(!gl_FrontFacing)outgoingLight=vec3(.002,.003,.004)+.12*outgoingLight;
  `)
 }
 function lamp(m,stop){
  const strip=m.name==='Stop strip',cover=m.name==='Outer lens',rib=m.name==='Red glass'
  if(cover){m.transparent=true;m.opacity=.19;m.depthWrite=false;m.side=T.FrontSide}
  if(!strip)m.emissiveIntensity=.33
  streetLight?.finish(m)
  local(m,m.name,strip?`
   float f5=r5Local.x*53.;
   float fall5=1.-smoothstep(.06,.68,fwidth(f5));
   float diode5=.67+.33*fall5*cos(6.283*f5);
   outgoingLight=outgoingLight*.34+vec3(1.,.023,.008)*(.026+4.0*stop5*diode5);
  `:`
   vec3 q5=vec3(abs(r5Local.x),r5Local.yz);
   float bank5=q5.y+.049*(q5.x-.53);
   bool upper5=bank5>.625;
   float red5=${cover?'max(1.-smoothstep(.518,.539,bank5),smoothstep(.632,.654,bank5+.056*(q5.x-.53)))':'1.'};
   float sweep5=q5.x-.548+.28*(2.08-q5.z);
   vec2 bulb5=vec2(sweep5-.039,bank5-(upper5?.693:.472))*vec2(12.,20.);
   float hot5=exp(-dot(bulb5,bulb5));
   float spark5=exp(-dot(bulb5,bulb5)*6.7);
   float pool5=exp(-pow(abs(bank5-.473)*42.,2.));
   float belt5=1.-smoothstep(.011,.026+fwidth(bank5),abs(bank5-.474));
   float core5=exp(-pow(abs(bank5-.698)*20.,2.));
   vec2 p5=vec2(q5.x-.69*q5.z,bank5)*vec2(95.,117.);
   float fade5=1.-smoothstep(.28,1.26,length(fwidth(p5)));
   vec2 tile5=fract(p5)-.5;
   float lens5=max(abs(tile5.x+tile5.y*.2),abs(tile5.y));
   float cell5=1.-smoothstep(.14,.41,lens5);
   float rib5=.56+.44*cos(6.283*p5.y);
   float prism5=1.+fade5*(.72*(cell5-.33)+.45*(rib5-.5));
   float turn5=mix(1.,.34,smoothstep(.70,.837,q5.x));
   float power5=.013+.128*belt5+.101*pool5+.013*core5+.037*hot5+.121*spark5+
                 stop5*(.138+.23*core5+1.69*hot5+1.61*spark5+.218*pool5);
   vec3 ruby5=vec3(1.,.005+.019*pool5+.071*spark5+.047*hot5*stop5,.002+.017*spark5+.014*stop5*hot5);
   vec3 shiny5=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
   vec3 colour5=outgoingLight*vec3(.23,.14,.16)+shiny5*.53;
   colour5+=ruby5*power5*prism5*turn5*${cover?'.68':rib?'1.31':'1.'};
   outgoingLight=mix(outgoingLight,colour5,red5);
  `,{stop5:stop},'uniform float stop5;')
 }
 function disc(m){
  if(m.userData.rotor5)return
  m.userData.rotor5=true
  local(m,'disc',`
   float r5=length(r5Local.yz);
   float rings5=sin(r5*1237.)*.13+cos(r5*3221.)*.081;
   outgoingLight*=.95+rings5*(1.-smoothstep(.0008,.004,fwidth(r5)));
  `)
 }
 function surface(n){
  const m=n.material,k=m.name
  if(k==='Black pearl'||/^(Garnet|Red glass|Stop strip|Outer lens)$/.test(k))return
  // Isolate body shaders from wheel faces sharing the same glTF alloy.
  n.material=m.clone()
  const finish=n.material
  if(k==='Carbon tint'||k==='Piano black'||k==='Brightwork'){
   varnish(finish,k==='Piano black'?.58:.83)
   if(k==='Carbon tint')glazing(finish)
  }else streetLight?.finish(finish)
  if(n.geometry.getAttribute('_cavity'))cavity(finish)
  if(k==='Seams'){
   // Bounce inside the headlining and the far door only. Keep the
   // exterior seals, panel gaps and deep wheel wells unlit.
   local(finish,'liner',`
    float lining5=smoothstep(.81,1.21,r5Local.y);
    float opening5=smoothstep(-.756,-.57,r5Local.x);
    float reach5=1.-smoothstep(-.45,1.36,r5Local.z);
    outgoingLight+=lining5*opening5*vec3(.021,.017,.016)*(.38+.62*reach5);
   `)
  }else if(k==='Looking glass'){
   // Reflect the same street cube as the paint. The capture pass omits
   // the player's vehicle and clears streetSampler to avoid feedback.
   local(finish,'mirror',`
    vec3 dir5=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec3 reflection5=textureCube(reflector5,dir5).rgb;
    float sky5=smoothstep(-.13,.14,dir5.y);
    outgoingLight=.12*outgoingLight+.66*reflection5+vec3(.016,.029,.045)*(.44+.56*sky5);
   `,{reflector5:streetSampler},'uniform samplerCube reflector5;')
  }else if(k==='Enamel'){
   local(finish,'enamel',`
    float badge5=1.-smoothstep(.0,.075,abs(r5Local.x)-.185);
    float beam5=exp(-pow(abs(abs(r5Local.x)-.134)*10.,2.));
    float reach5=smoothstep(.441,.651,r5Local.y);
    outgoingLight+=vec3(.071,.077,.081);
    if(r5Local.z>1.91)outgoingLight+=vec3(.657,.683,.767)*beam5*reach5*badge5;
   `)
  }else if(k==='Intake'){
   local(finish,'grille',`
    vec2 grid5=r5Local.xy*vec2(53.,74.);
    grid5.x+=.5*mod(floor(grid5.y),2.);
    float cell5=1.-smoothstep(.32,.43,length(fract(grid5)-.5));
    outgoingLight*=.41+.36*(.75-cell5)*(1.-smoothstep(.25,1.26,length(fwidth(r5Local.xy*63.))));
   `)
  }else if(k==='Signal foil'||k==='Prism'||k==='Optical polycarbonate'||k==='Reflector alloy'){
   if(k==='Optical polycarbonate'){finish.transparent=true;finish.opacity=.205;finish.depthWrite=false;finish.side=T.FrontSide}
   local(finish,'optics-'+k,`
    vec2 uv5=vec2(abs(r5Local.x),r5Local.y);
    float stride5=(uv5.x+.48*r5Local.z)*170.;
    float rib5=.9+.1*cos(6.283*stride5)*(1.-smoothstep(.25,1.,fwidth(stride5)));
    if(r5Local.z< -1.87&&uv5.y>.40&&uv5.x>.41){
     vec2 a5=(uv5-vec2(.537,.473))/vec2(.046,.049);
     vec2 b5=(uv5-vec2(.652,.491))/vec2(.048,.063);
     bool outer5=dot(a5,a5)>dot(b5,b5);
     vec2 lens5=outer5?b5:a5;
     float r5=length(lens5);
     float phase5=atan(lens5.y,lens5.x+.00001)*20.;
     float fall5=1.-smoothstep(.11,.47,length(fwidth(lens5)));
     float flute5=1.+(.284*cos(phase5)+.09*sin(2.*phase5))*fall5;
     float focus5=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
     vec3 cool5=mix(vec3(.995,.873,.716),vec3(.784,.893,1.),outer5?.97:.635);
     float lobe5=outer5?1.:.295;
     float hot5=exp(-dot(lens5,lens5)*1.46);
     ${k==='Optical polycarbonate'?`
      float mist5=exp(-.51*dot(b5,b5))+.47*exp(-.65*dot(a5,a5));
      float ripple5=mix(1.,rib5,smoothstep(.87,1.43,r5));
      float sparkle5=exp(-dot(b5*vec2(.68,5.6),b5*vec2(.68,5.6)));
      outgoingLight=(.57*outgoingLight+cool5*(1.13*mist5+.28*hot5+.26*sparkle5))*ripple5;
     `:k==='Prism'?`
      outgoingLight=.16*outgoingLight+cool5*(2.96+7.13*focus5*focus5)*lobe5;
     `:`
      float rim5=exp(-pow(abs(r5-.74)*5.5,2.));
      float fleck5=sin(phase5*.2+.2)*.5+.5;
      float sharp5=exp(-dot(lens5,lens5)*4.7);
      float shine5=.053+.52*hot5+1.54*sharp5+.145*rim5+.526*fleck5*rim5;
      outgoingLight=.42*outgoingLight+cool5*(flute5*shine5*lobe5)*(.64+.55*focus5);
     `}
    }else if(r5Local.z>1.86)outgoingLight*=rib5;
   `)
  }
 }
 // Match a 1.45 m circumference at the moulding. Store all three compounds
 // in one atlas, with two offset masks to resolve relief under grazing light.
 let lettering
 function sidewalls(){
  const stamp=tex(2048,192,g=>{
   g.fillStyle='#000';g.fillRect(0,0,2048,192)
   g.textAlign='center';g.globalCompositeOperation='lighter'
   for(let j=0;j<3;j++){
    const name=['ROAD','SEMI SLICK','DRIFT'][j]
    for(const [color,x,y] of [['#f00',0,0],['#0f0',1,1.4],['#00f',-1,-1.4]]){
     g.save();g.translate(x,(2-j)*64+y)
     g.fillStyle=color
     g.font='italic 900 37px Arial'
     g.fillText('ALFA',1536,45)
     g.fillText(name,512,45)
     g.font='bold 20px Arial'
     for(const mid of [256,1280]){
      g.fillText('185/65 R14',mid,39)
      g.fillText('RADIAL   •   TUBELESS',mid+504,38)
     }
     for(const start of [26,1014,1685,889,1398]){
      for(let n=0;n<4;n++)g.fillRect(start+n*8,23,4,19)
     }
     for(let i=0;i<256;i++)g.fillRect(i*8,9,2,2)
     g.restore()
    }
   }
  })
  stamp.colorSpace=T.NoColorSpace;stamp.anisotropy=4
  return stamp
 }
 function tyre(m,frame,compound,contact){
  // Nominal radius is 302 mm. Form the loaded patch after spin, in
  // the local road frame, so it never rolls around with the rim.
  m.customProgramCacheKey=()=> 'wheel-42-3-r12-casing'
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{patch12:contact.patch12,load12:contact.load12,wet5:weather.u.wet,stamp5:{value:lettering??=sidewalls()},tread5:compound,frame5:{value:frame}})
   s.vertexShader='uniform vec4 patch12;uniform float load12;uniform mat4 frame5; varying vec3 hub5; varying float load5;\n'+s.vertexShader.replace('#include <project_vertex>',`
    hub5=(frame5*vec4(transformed,1.)).xyz;
    vec3 up5=normalize(patch12.xyz*mat3(modelMatrix));
    float low5=-dot(transformed,up5);
    load5=smoothstep(.262,.298,low5)*min(1.,load12*4.);
    transformed+=up5*(low5-min(.302-patch12.w,low5+.0051*load5));
    transformed.z+=.0022*sign(transformed.z)*load5*load12*smoothstep(.061,.093,abs(hub5.x));
    #include <project_vertex>`)
   s.fragmentShader='varying vec3 hub5;varying float load5;uniform float wet5,tread5;uniform sampler2D stamp5;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    float r5=length(hub5.yz),u5=hub5.x*10.;
    float theta5=atan(hub5.y,hub5.z*sign(hub5.x)+.000001)*.15915494+.5;
    float side5=smoothstep(.69,.93,abs(u5));
    bool semi5=tread5>.5&&tread5<1.5,drift5=tread5>1.5;
    float groove5=atan(hub5.y,hub5.z+.00001)*.15915494*(drift5?48.:72.)+abs(u5)*(drift5?2.45:.90);
    float cut5=1.-smoothstep(.043,.139,abs(fract(groove5)-.5));
    float depth5=1.-smoothstep(.015,.048,abs(fract(u5*2.56+.5)-.5));
    float blocks5=max(depth5,cut5*.78);
    if(semi5)blocks5=1.-smoothstep(.019,.051,abs(abs(u5)-.39));
    if(drift5)blocks5=max(cut5,1.-smoothstep(.016,.052,abs(u5)));
    float aa5=fwidth(r5);
    float fade5=1.-smoothstep(.002,.014,aa5);
    float ribs5=cos(r5*1382.)*(1.-smoothstep(.0008,.0038,aa5));
    float row5=clamp((r5-.231)*22.+.5,.04,.96);
    vec3 print5=texture2D(stamp5,vec2(theta5,(tread5+row5)/3.)).rgb;
    float ink5=print5.r;
    float emboss5=print5.g-print5.b;
    float seam5=(1.-smoothstep(.0005,.0018+aa5,abs(r5-.259)))*fade5;
    float ring5=(1.-smoothstep(.0012,.003+aa5,abs(r5-.265)))*fade5;
    float stamp5a=side5*max(ink5,(semi5||drift5)?ring5:0.)*fade5;
    float relief5=1.-.77*blocks5*(1.-side5)*(1.-smoothstep(.18,.83,fwidth(groove5)));
    relief5+=side5*(.072*ribs5+.23*seam5);
    vec3 inkColor5=semi5?vec3(.99,.74,.12):drift5?vec3(1.,.112,.045):vec3(.026,.028,.031);
    vec3 rubber5=vec3(.0112,.0123,.0142)*relief5*(semi5?.72:drift5?1.32:1.);
    float water5=wet5*(.85+.15*cos(r5*366.+theta5*31.416));
    diffuseColor.rgb=mix(rubber5,inkColor5,stamp5a)*(1.-.26*water5);
    diffuseColor.rgb*=max(.32,1.+.92*emboss5*side5*fade5);
    metalnessFactor=.011;
    roughnessFactor=clamp(.689-.086*side5-.235*water5+blocks5*.13*(1.-side5)+.095*emboss5*fade5,.22,.93);
   `).replace('#include <opaque_fragment>',`
    float edge493=1.-abs(dot(normal,normalize(vViewPosition)));
    float crown493=smoothstep(.262,.294,r5)*(1.-side5)*relief5;
    outgoingLight+=vec3(.011,.017,.024)*crown493*(.35+.92*edge493+.37*water5);
    outgoingLight*=.95-.52*load5;
    #include <opaque_fragment>`)
  }
  streetLight?.finish(m)
 }
 function outlet(shell,flames){
  // Keep the nitro effect anchored to the single tailpipe when the shell
  // pitches or rolls. Its length is still set by the regular effect clock.
  shell.add(flames)
  flames.position.set(-.514,.082,2.17)
  const blue=new T.MeshBasicMaterial({color:0x209cff,transparent:true,opacity:.66,
   blending:T.AdditiveBlending,depthWrite:false})
  mesh(flames,new T.ConeGeometry(.035,.88,12),blue,0,0,.44).rotation.x=pi/2
  mesh(flames,new T.ConeGeometry(.028,.463,9),0xd6faff,0,0,.2315).rotation.x=pi/2
  halo(flames,0x066bff,0,0,.26,.61,1.08)
 }
 return {active,read,unpack,wheel,animator,shadeDriver,mount,tyre,outlet}
})()
