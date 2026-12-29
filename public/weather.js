// The shared race clock drives rain. Local exposure tracks retained surface water.
function weatherAt(seconds){
 const t=Math.max(0,seconds)%96
 const ramp=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 return {rain:(.18*ramp(3,10)+.47*ramp(10,23)+.35*ramp(23,32))*(1-ramp(40,64))*(1-.12*Math.sin(1.14*t)**2*(1-ramp(30,33)+ramp(37,43))),
         wet:ramp(5,30)*(1-ramp(56,95))}
}
// Outside Shinjuku the legacy asphalt and wheel sampler share these bands.
// On the R4 street both sample the baked local retention map instead.
function poolDepth(x,z){
 const v=.5+.3*sin(1.7*x+.83*z)+.2*sin(2.4*x-.97*z)
 const a=clamp((v-.52)/.36,0,1)
 return a*a*(3-2*a)
}
function buildWater(){
 const bridges=[],cover=new T.Vector4(0,-100,0,1)
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=512
 const original=canvas.getContext('2d'),tracks=new T.CanvasTexture(canvas)
 let ctx=original,local=null
 function trackBuffer(useLocal){
  // Read back a small rolling mask every wet frame. Avoid a separate
  // accelerated 2D queue on the R4 street. Transfer just once at each end.
  if(useLocal&&!local){
   const image=document.createElement('canvas')
   image.width=512;image.height=512
   local=image.getContext('2d',{willReadFrequently:true})
   local.scale(2,1) // retain 3–4 texels across a 205 mm tread
  }
  const next=useLocal?local:original
  if(ctx===next)return
  next.clearRect(0,0,256,512)
  next.drawImage(ctx.canvas,0,0,256,512)
  // The WebGL2 texture has immutable storage. The new width needs a
  // fresh allocation even though we keep the material and uniform.
  tracks.dispose();ctx=next;tracks.image=next.canvas;tracks.needsUpdate=true
 }
 tracks.flipY=false;tracks.wrapS=tracks.wrapT=T.RepeatWrapping
 tracks.generateMipmaps=false;tracks.minFilter=T.LinearFilter
 const brakes=new T.Vector3(),wheel=new T.Vector3()
 const u={cover:{value:cover},tracks:{value:tracks},brakes:{value:brakes},soil:{value:0}}
 let previousD=null,fade=0
 function reset(keepPoses=false){
  ctx.clearRect(0,0,256,512);tracks.needsUpdate=true
  previousD=null;fade=0;u.soil.value=0;brakes.set(0,0,0)
  for(const car of fleet){
   const data=car.userData
   if(!keepPoses)data.wetSpeed=undefined
   data.lastTyres=undefined
  }
 }
 function shelter(x,s){
  const local=localDist(s)
  if(typeof coverStreet50==='function'&&coverStreet50(x,local))return true
  if(local>=2256&&local<2736)return true
  if((abs(local-416)<=16||abs(local-2000)<=16)&&x-X(s)>9)return true
  return abs((x-cover.x)*cover.z+(cover.y-s)*cover.w)<6.5
 }
 function prepare(at=d){
  for(const b of bridges)if(abs(b.y-at)<145){cover.copy(b);return}
  cover.set(0,-100,0,1)
 }
 function update(dt,wet){
  if(previousD!==null&&abs(previousD-d)>40)reset()
  trackBuffer(streetRoad?.uniforms.r4On.value>0)
  // Erase re-entering rows in the rolling 64 m texture. Without this a
  // tyre mark would appear ahead of the car once per texture revolution.
  if(previousD!==null&&wet>.03){
   const start=Math.floor(min(previousD,d)*8),end=Math.floor(max(previousD,d)*8)
   if(end>start){
    const row=((256-end)%512+512)%512
    ctx.clearRect(0,row,256,end-start)
    if(row+end-start>512)ctx.clearRect(0,0,256,row+end-start-512)
   }
  }
  previousD=d
  fade+=dt
  if(fade>.08){
   ctx.globalCompositeOperation='destination-out'
   ctx.fillStyle='rgba(0,0,0,'+(1-Math.exp(-fade*.92))+')'
   ctx.fillRect(0,0,256,512);fade=0;tracks.needsUpdate=true
  }
  ctx.globalCompositeOperation='source-over';ctx.lineWidth=1.65;ctx.strokeStyle='white'
  fleet.forEach((car,i)=>{
   const data=car.userData,v=i?(net?rivals[i-1]?.pose.speed:drivers[i-1]?.velocity):speed
   const active=(i===0||car.visible)&&Number.isFinite(v)&&abs(car.position.z+d)<68
   const stopping=i===0?brakeLightsOn():dt>0&&v>0&&data.wetSpeed-v>4*dt
   data.wetSpeed=v
   const glow=active&&stopping?1:max(0,brakes.getComponent(i)-dt*4)
   brakes.setComponent(i,glow)
   if(i&&car.rig?.shell.userData.stop6)car.rig.shell.userData.stop6.value=glow
   if(i&&car.rig?.shell.parent.userData.brakes){
    if(car.rig.shell.userData.stop5)car.rig.shell.userData.stop5.value=glow
    for(const m of car.rig.shell.parent.userData.brakes)m.opacity=.32+.68*glow
   }
   if(!active||car.rig?.ride12?.wasAir||abs(car.position.z+d)>29||wet<.03||abs(v)<1||car.position.y>hill(-car.position.z)+.2){
    data.lastTyres=undefined;return
   }
   const last=data.lastTyres??=[new T.Vector2(),new T.Vector2(),new T.Vector2(),new T.Vector2()]
   const front=streetRoad?.weight(-car.position.z)>.02
   if(!front){last[2].set(0,0);last[3].set(0,0)}
   for(let j=0;j<(front?4:2);j++){
    const contact=car.rig?.wheels[['wheel_rl','wheel_rr','wheel_fl','wheel_fr'][j]]
    const hub=contact?.position,load=contact?.userData.load12.value??1
    wheel.set(hub?.x??(j%2?.84:-.84),hub?.y??0,hub?.z??(j>1?-1.35:1.35)).applyQuaternion(car.quaternion).add(car.position)
    if(contact)wheel.z-=contact.userData.patch12.value.z*(contact.userData.restRadius-contact.userData.patch12.value.w)
    const x=wheel.x*8,y=wheel.z*8,dx=x-last[j].x,dy=y-last[j].y
    if(dx*dx+dy*dy<64*64&&last[j].lengthSq()>0){
     const a=((x%256)+256)%256,b=((y%512)+512)%512
     const draw=(u,v)=>{ctx.moveTo(u-dx,v-dy);ctx.lineTo(u,v)}
     ctx.lineWidth=1.65*(.74+.26*load)
     ctx.beginPath();draw(a,b)
     if(a-dx<1||a-dx>255)draw(a+(a<128?256:-256),b)
     if(b-dy<1||b-dy>511)draw(a,b+(b<256?512:-512))
     ctx.stroke()
    }
    last[j].set(x,y)
   }
  })
  if(wet>.03)tracks.needsUpdate=true
  if(!shelter(hero.position.x,d))u.soil.value=min(1,u.soil.value+dt*abs(speed)*wet*.00065)
 }
 return {bridges,shelter,prepare,update,reset,u}
}

function buildWeather(){
 const surface=buildWater()
 const u={...surface.u,rain:{value:0},wet:{value:0},timeWet:{value:0},qualityWet:{value:0},airflow:{value:0}}
 const irradiance=buildIrradiance()
 const bounce=add(S,new T.PointLight(0xff4633,0,9),0,2,0)
 const colors=[0x54bdff,0x939aff,0x7199cb,0xffac60,0xde84ff].map(n=>new T.Color(n))
 const redLight=new T.Color(0xff3020),tint=new T.Color()
 const nightFog=S.fog
 const lerp=(a,b,t)=>a+(b-a)*t
 function lighting(at){
  const a=Math.floor(at/16)*16,t=(at-a)/16
  tint.copy(colors[zone(a)]).lerp(colors[zone(a+16)],t*t*(3-2*t))
  irradiance.update(at)
  const z=Math.round(at/16)*16
  const side=cityBank(z,-1)>=0?-1:cityBank(z,1)>=0?1:0
  const power=side?Math.exp(-((at-z)**2)/22):0
  tint.lerp(redLight,power)
  bounce.color.copy(tint)
  bounce.position.copy(hero.position);bounce.position.x+=3.5*side*power;bounce.position.y+=1.95
  bounce.intensity=mode==='play'?.6+10*power:0
 }
 const count=2800,positions=new Float32Array(count*6)
 const geo=new T.BufferGeometry(),lines=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',lines)
 const streaks=add(S,new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending})))
 streaks.frustumCulled=false;streaks.layers.set(1);C.layers.enable(1)
 const seeds=Float32Array.from({length:count*3},()=>Math.random())
 function rainfall(t,q,r){
  const n=Math.floor([420,1400,count][q]*r)
  streaks.visible=n>0
  if(!n)return
  const p=C.position,wind=1.6+.7*sin(t*.71)
  streaks.position.copy(p)
  streaks.material.color.copy(tint).lerp(white,.65)
  streaks.material.opacity=.13+.085*r
  const mod=(a,b)=>a-b*Math.floor(a/b)
  for(let i=0;i<n;i++){
   const j=i*3,k=j*2
   const x=mod(seeds[j]*27+t*wind-p.x,27)-13.5
   const y=mod(seeds[j+1]*12-t*(12+seeds[j]*6)-p.y,12)-3
   const z=mod(seeds[j+2]*32-p.z,32)-30
   const shutter=.006+.007*seeds[j+2]
   if(surface.shelter(p.x+x,-p.z-z)){positions.fill(0,k,k+6);continue}
   positions[k]=x;positions[k+1]=y;positions[k+2]=z
   positions[k+3]=x+wind*shutter;positions[k+4]=y-16*shutter;positions[k+5]=z+speed*shutter
  }
  geo.setDrawRange(0,n*2);lines.needsUpdate=true
 }
 const white=new T.Color(0xf0faff)
 // The lower edge fades out above the asphalt, even from the low chase lens.
 const mistMap=tex(128,96,(ctx,w,h)=>{
  const pixels=ctx.createImageData(w,h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=(i+.5)/w-.5,y=(j+.5)/h
   const density=Math.exp(-18*x*x-14*(y-.52)**2)*sin(pi*y)**2
   const noise=.75+.14*sin(x*46+sin(y*17)*3)+.19*Math.random()
   pixels.data.set([255,255,255,Math.round(min(1,density*noise)*255)],(i+j*w)*4)
  }
  ctx.putImageData(pixels,0,0)
 })
 const plumes=Array.from({length:12},()=>{
  const o=halo(S,0x99bdde,0,0,0,1,1)
  o.material.map=mistMap;o.layers.set(1);o.visible=false
  return o
 })
 const wakes=Array.from({length:2},()=>{
   const o=halo(S,0xc0d8ef,0,0,0,1,1)
   o.material.map=mistMap;o.material.blending=T.NormalBlending;o.layers.set(1);o.visible=false
   return o
  })
 const rear=new T.Vector3(),sight=new T.Vector3(),fromRear=new T.Vector3()
 // Keep the outside fan and the first thin veil. Roll off the additive
 // peak as the centre of a fan passes between the rear lights and camera.
 function rearMist(position,size,opacity){
  const veil=.06
  if(opacity<=veil)return opacity
  const along=fromRear.subVectors(position,rear).dot(sight)
  if(along<=0)return opacity
  const distance=fromRear.addScaledVector(sight,-along).length()
  const overlap=1-T.MathUtils.smoothstep(distance,.3,.5+size*.3)
  const peak=opacity-veil
  return veil+peak/(1+26*peak*overlap*overlap*T.MathUtils.smoothstep(along,0,.7))
 }
 let splash=0,litRain=0
 function sprayWheels(replay=null){
  const atPlayer=replay?replay[1]:d,skid=replay?replay[3]:slip
  let i=0
  const spray=!replay?streetRoad?.spray:null
  for(const wake of wakes)wake.visible=false
  for(const car of [...fleet,...traffic]){
   const player=car===hero,oncoming=car.parent===trafficRoot
   if(!player&&!car.visible||player&&flight||car.rig?.ride12?.wasAir||abs(-car.position.z-atPlayer)>65||car.position.y>hill(-car.position.z)+.3)continue
   const v=oncoming&&!replay?trafficSpeed(car.num):abs(car.userData.wetSpeed||0)
   const px=car.position.x,at=-car.position.z,dry=surface.shelter(px,at)?0:1
   const air=streetLight?.air(px,at,u.cover.value,dry)??dry
   const water=u.wet.value*(.035+.965*air)
   const volume=water*min(1,v/36)*(player?1+min(.7,abs(skid)*2):1)
   if(!player&&!oncoming&&volume>.04){
    const wake=wakes[fleet.indexOf(car)-1]
    const ahead=-car.position.z-atPlayer,offset=abs(car.position.x-hero.position.x)
    wake.visible=true
    wake.position.set(0,.82-.19*volume,3.8).applyQuaternion(car.quaternion).add(car.position)
    wake.scale.set(4.5+volume*2,1.4+volume*1.7,1)
    // The broad wake and the suspended road mist overlap behind a rival.
    wake.material.opacity=(.09+.28*volume)*volume/(1+1.65*volume)
    if(ahead>3&&ahead<11&&offset<1.9)splash=max(splash,.38*volume*(1-offset/2))
   }
   if(u.rain.value>0&&oncoming&&abs(car.position.z+atPlayer)<4&&abs(car.position.x-hero.position.x)<4)splash=max(splash,volume)
   const local=spray&&streetRoad.weight(at)>0&&u.wet.value>.01
   if(volume<.01&&!local)continue
   if(player){
    rear.set(0,.68,2.1).applyQuaternion(car.quaternion).add(car.position)
    sight.subVectors(C.position,rear).normalize()
   }
   for(const side of [-1,1]){
    const o=plumes[i++]
    const wheel=car.rig?.wheels[side<0?'wheel_rl':'wheel_rr']
    if(wheel)wheel.getWorldPosition(o.position)
    else o.position.set(side*.94,.33,1.42).applyQuaternion(car.quaternion).add(car.position)
    let depth=poolDepth(o.position.x,o.position.z),load=volume,blend=0
    if(local){
     // Front and rear axles cross a shelter or a pool at different times.
     const site=streetRoad.localWater(o.position.x,-o.position.z,u.wet.value,u.cover.value)
     blend=streetRoad.weight(-o.position.z)
     depth=lerp(depth,site.pooling,blend)
     load=lerp(volume,(site.film*.87+site.pooling*.39)*min(1,v/36)*(player?1+min(.7,abs(skid)*2):1),blend)
     const stop=player&&brakeLightsOn()
     spray.emit(car,o.position,side,false,v,site,blend,metro.quality,player,stop)
     const front=car.rig?.wheels[side<0?'wheel_fl':'wheel_fr']
     if(front)front.getWorldPosition(spray.point)
     else spray.point.set(side*.94,.33,-1.42).applyQuaternion(car.quaternion).add(car.position)
     const pt=spray.point,contribution=streetRoad.weight(-pt.z)
     const surface4=streetRoad.localWater(pt.x,-pt.z,u.wet.value,u.cover.value)
     spray.emit(car,pt,side,true,v,surface4,contribution,metro.quality,player,stop)
    }
    load*=.61+.39*(wheel?.userData.load12.value??1)
    const burst=load*depth,size=.96+load*1.35+burst*1.2
    o.position.x+=cos(car.rotation.y)*side*burst*.68+sin(car.rotation.y)*(.7+load)
    o.position.z+=cos(car.rotation.y)*(.7+load)
    o.position.y+=size*.19-.21
    o.scale.set(size,size*(.49+.18*depth),1)
    o.material.color.set(player?(keys.ArrowDown||keys.KeyS||keys.Space?0xff7978:0x92b2d8):oncoming?0xc2d5ee:0xe696aa)
    const opacity=min(.65,.24*load+.24*burst)*(1.-.21*blend)
    o.material.opacity=player?rearMist(o.position,size,opacity):opacity
    o.visible=load>.003
   }
  }
  for(;i<plumes.length;i++)plumes[i].visible=false
  spray?.finish()
 }
 // Accumulating height field in windshield space. Sweep the entire arc travelled
 // since the previous frame, even when frames are dropped.
 // This texture crosses the Canvas 2D / WebGL boundary every frame.
 // Request CPU-backed drawing on Apple WebKit, where repeated uploads of
 // the clipped mask stall. Leave Chromium's default backing store intact.
 const pane=document.createElement('canvas')
 const g=pane.getContext('2d',globalThis.navigator?.vendor?.startsWith('Apple')?{willReadFrequently:true}:undefined)
 // Encode a rounded drop in alpha. The black blades use the same texture.
 const bead=document.createElement('canvas')
 bead.width=bead.height=32
 const paint=bead.getContext('2d'),dome=paint.createRadialGradient(16,16,0,16,16,16)
 dome.addColorStop(0,'white');dome.addColorStop(.65,'rgba(255,255,255,.72)');dome.addColorStop(1,'rgba(255,255,255,0)')
 paint.fillStyle=dome;paint.fillRect(0,0,32,32)
 const mask=new T.CanvasTexture(pane)
 mask.minFilter=T.LinearFilter;mask.generateMipmaps=false
 let phase=0,previous=0,drops=[],sideDrops=[],stamp=-1,retained=0,swish=0,rewetting=false
 function glass(dt,q,r){
  const w=[384,640,1024][q],h=Math.round(w/C.aspect)
  if(pane.width!==w||pane.height!==h){mask.dispose();pane.width=w;pane.height=h;drops=[];sideDrops=[]}
  g.clearRect(0,0,w,h)
  const [base,reach]=[[.74,.61],[.74,.61],[.72,.59],[.76,.66],[.69,.49],[.7,.54],[.73,.6]][choice]
  const cabin7=hero.rig?.shell.userData.seat7?.glass(w,h)
  const narrow=cabin7?clamp((1.05-C.aspect)/.59,0,1):0
  const openGlass=choice===4||choice===5
  const top=openGlass?.23+(choice===5?.116*narrow:0):.09+(choice<2?.19*narrow:0)
  const k=(choice===3||cabin7)&&streetRoad?.blade?streetRoad.inside:0
  uniforms.blade4.value=k
  const from=phase,to=from+dt*(.43+r*1.38)
  if(r>.04||phase>0){
   phase=to
   if(phase>=1)phase=r>.04?phase%1:0
  }
  const theta=-.09-1.86*(.5-.5*cos(phase*2*pi))
  // Include a reversal that occurred between the two displayed poses.
  const lo=k&&from<.5&&to>=.5?-1.95:min(previous,theta)
  const hi=k&&to>=1?-.09:max(previous,theta)
  swish=abs(sin(phase*2*pi))*(.25+.75*r)
  // Left-hand seats see a different section of the windscreen. Move
  // both the blade and its swept area, leaving the central X symmetrical.
  const radius=min(h*reach,w*.48),axes=cabin7?.axes||[w*.13,w*.53],y0=base*h
  const births=dt*((q===2?355:q?132:22)*r+820*splash)
  for(let i=0;i<Math.floor(births+Math.random())&&drops.length<1200;i++){
   drops.push({x:Math.random()*w,y:Math.random()*y0,s:(.001+.0035*Math.random()**3)*w,life:4+Math.random()*10})
  }
  g.save();g.beginPath();g.rect(.045*w,top*h,.91*w,y0-top*h);g.clip()
  if(cabin7)g.clip(cabin7.path)
  const cells=new Map()
  drops=drops.filter(b=>{
   b.life-=dt
   if(q===2&&dt){
    b.y+=dt*(b.s*3-speed*.38);b.x+=dt*speed*(b.x/w-.5)
    const cell=Math.floor(b.x/6)+Math.floor(b.y/6)*w,other=cells.get(cell)
    if(other&&Math.hypot(b.x-other.x,b.y-other.y)<b.s+other.s){other.s=min(7,Math.hypot(b.s,other.s));return false}
    cells.set(cell,b)
   }
   if(b.life<=0||b.y>y0||b.y<0)return false
   for(const x0 of axes){
    const dx=b.x-x0,dy=b.y-y0,a=Math.atan2(dy,dx),l=Math.hypot(dx,dy)
    if(lo!==hi&&l<radius&&l>radius*.18&&a>=lo-.025&&a<=hi+.025){
     if(b.s<2.8)return false
     b.life=.24;b.s=.8
    }
   }
   g.globalAlpha=min(.91,b.life)
   g.drawImage(bead,b.x-b.s,b.y-1.28*b.s,2*b.s,2.56*b.s)
   return true
  })
  g.restore()
  if(cabin7){
   g.save();g.beginPath();g.rect(0,top*h,w,h);g.clip();g.clip(cabin7.path)
  }
  if(phase)for(const x0 of axes){
   if(k)streetRoad.blade(g,x0,y0,theta,radius,k,phase,r,bead)
   if(k>=1)continue
   g.globalAlpha=1-k;g.strokeStyle='#000';g.lineCap='round'
   for(const [a,b,width] of [[0,.5,3],[.18,1,5]]){
    g.lineWidth=width*w/960;g.beginPath();g.moveTo(x0+a*radius*cos(theta),y0+a*radius*sin(theta));g.lineTo(x0+b*radius*cos(theta),y0+b*radius*sin(theta));g.stroke()
   }
  }
  if(cabin7)g.restore()
  g.globalAlpha=1
  if(!openGlass){
   // Outside the wiper arcs, gravity pulls down and airflow sweeps aft.
   for(let j=0;j<Math.floor(dt*r*70+Math.random())&&sideDrops.length<160;j++){
    sideDrops.push({edge:Math.random()<.5?1:-1,x:Math.random()*.082,y:.13+.47*Math.random(),s:.0008+Math.random()*.0022})
   }
   sideDrops=sideDrops.filter(b=>{
    b.y+=dt*(.028+18*b.s);b.x-=dt*speed*.00088
    if(b.y>.68||b.x<0||b.x>.09)return false
    if(cabin7&&choice<2)return true
    const x=(b.edge>0?b.x:1-b.x)*w,y=b.y*h
    g.save();g.translate(x,y);g.rotate(Math.atan2(b.edge*speed*.00088*w,(.028+18*b.s)*h))
    g.globalAlpha=.72;g.drawImage(bead,-b.s*w,-3*b.s*w,2*b.s*w,4*b.s*w);g.restore()
    return true
   })
  }
  previous=theta;mask.needsUpdate=true
 }
 const query=new URLSearchParams(location.search)
 const fp16=R.isWebGLRenderer&&query.get('hdr')!=='0'&&R.extensions.has('EXT_color_buffer_float')
 const output=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const display=buildDisplayHDR(),screen=buildScreenLight(query,eye),meter=buildMeter(eye)
 const temporal=buildTemporal(eye,query,fp16,screen)
 // Linear-light film curves, indexed by compressed intensity to retain HDR peaks.
 const ramp=new Uint8Array(256*4)
 for(let i=0;i<256;i++){
  const t=i/255
  ramp.set([Math.round(109+36*t),124,Math.round(150-39*t),255],4*i)
 }
 const lut=new T.DataTexture(ramp,256,1)
 lut.minFilter=lut.magFilter=T.LinearFilter;lut.needsUpdate=true
 const uniforms={blade4:{value:0},autoGarage:{value:false},lens41:{value:new T.Vector2()},lut41:{value:lut},rainHDR:{value:0},...temporal.motion,inv40:{value:C.projectionMatrixInverse},blur40:{value:0},sharp40:{value:0},bloom40:{value:0},object40:{value:false},extended:{value:false},fieldMap:{value:null},fieldDepth:{value:null},useField:{value:false},exposureMap:{value:null},autoMeter:{value:false},fieldPixel:{value:new T.Vector2()},frameMap:{value:null},glassMap:{value:mask},stepUV:{value:new T.Vector2()},cabin:{value:0},level:{value:0}}
 const pass=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D frameMap,glassMap;
   uniform sampler2D fieldMap,fieldDepth,exposureMap;
   uniform bool useField,autoMeter,extended;
   uniform float rainHDR;
   #ifndef TONE_MAPPING
    #include <tonemapping_pars_fragment>
   #endif
   uniform vec2 stepUV,fieldPixel;
   vec3 resolveLight(vec2 uv){
    float raw=texture2D(fieldDepth,uv).r;
    float z=.08*350./(350.-raw*(350.-.08));
    vec3 sum=vec3(0.);
    float weights=.0001;
    vec2 grid=uv/fieldPixel-.5;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
     vec2 offset=vec2(float(x),float(y));
     vec2 cell=floor(grid+.5)+offset;
     vec4 s=texture2D(fieldMap,(cell+.5)*fieldPixel);
     vec2 d=grid-cell;
     float w=exp(-.86*dot(d,d)-abs(z-s.a)/(.026+.017*z));
     sum+=w*s.rgb;weights+=w;
    }
    return sum/weights;
   }
   uniform float cabin,level,blade4;
   float wetGlass4(vec2 p){
    vec4 s=texture2D(glassMap,p);
    return s.a*mix(1.,s.r,blade4);
   }
   ${movementGLSL}
   uniform mat4 inv40;
   uniform float blur40,sharp40,bloom40;
   uniform bool object40;
   float gain40;
   vec3 finish40(vec2 uv){
    vec3 c=texture2D(frameMap,uv).rgb;
    if(sharp40>0.){
     vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
     vec3 mean=.25*(texture2D(frameMap,uv+x).rgb+texture2D(frameMap,uv-x).rgb+
       texture2D(frameMap,uv+y).rgb+texture2D(frameMap,uv-y).rgb);
     vec3 limit=.22*c+.008;
     c+=sharp40*clamp(c-mean,-limit,limit);
    }
    if(blur40<=0.)return c;
    vec4 v=inv40*vec4(uv*2.-1.,texture2D(fieldDepth,uv).r*2.-1.,1.);
    vec3 p=v.xyz/v.w;
    float moving;
    vec4 prev=reproject40(p,moving);
    if(prev.w<=0.||(!object40&&moving>.5))return c;
    vec2 vel=(uv-.5-.5*prev.xy/prev.w)/stepUV;
    float len=length(vel);
    if(len<1.1)return c;
    // Hold the high signs and gantries in focus. Retain the fast lateral
    // flow of the verges below the horizon and the vehicle shutter.
    float shutter=moving>.5?1.:mix(mix(.78,1.17,smoothstep(.215,.475,abs(uv.x-.5))),.29,smoothstep(.49,.68,uv.y));
    vec2 stride=vel*stepUV*(min(30.,len*blur40*shutter)/len);
    float weights=1.;
    for(int i=1;i<=6;i++){
     vec2 tap=uv+stride*(float(i)/6.-.583333);
     float raw=texture2D(fieldDepth,tap).r;
     float z=.08*350./(350.-raw*(350.-.08));
     float w=1.-smoothstep(.04,.08-.07*p.z,abs(z+p.z));
     c+=texture2D(frameMap,tap).rgb*w;weights+=w;
    }
    return c/weights;
   }
   vec3 bright(vec2 p){
    vec3 c=texture2D(frameMap,p).rgb;
    c*=gain40;return min(c,vec3(3.))*smoothstep(.72,1.8,max(max(c.r,c.g),c.b));
   }
   uniform bool autoGarage;
   uniform vec2 lens41;
   uniform sampler2D lut41;
   float depth41(vec2 p){
    return .08*350./(350.-texture2D(fieldDepth,p).r*(350.-.08));
   }
   vec3 portrait41(vec2 p,vec3 c){
    float z=depth41(p);
    // Keep the entire vehicle sharp. Only soften the background behind the car.
    float coc=autoGarage?smoothstep(2.85,9.,z-lens41.x):smoothstep(.32,1.1,abs(1.-lens41.x/z));
    vec3 sum=c,flare=vec3(0.);
    float total=1.;
    vec2 dir=vec2(1.,0.);
    for(int i=0;i<10;i++){
     dir=mat2(-.737,.676,-.676,-.737)*dir;
     vec2 offset=dir*stepUV*(.32+.068*float(i))/stepUV.y;
     // Resolve subpixel edges in focus with the existing aperture taps.
     // At silhouettes only mix neighbours inside the current pixel.
     vec2 tap=p+offset*mix(.73*stepUV.y,.007,coc);
     float w=1.-coc*smoothstep(.12,.45,abs(depth41(tap)-z)/z);
     sum+=texture2D(frameMap,tap).rgb*w;total+=w;
     flare+=bright(p+offset*vec2(.036,.009));
    }
    vec3 film=sum/total;
    float l=dot(film,vec3(.2126,.7152,.0722));
    film*=texture2D(lut41,vec2(l/(1.+l),.5)).rgb*2.;
    return mix(c,film,lens41.y)+flare*(.011*lens41.y/max(gain40,.01));
   }
   void main(){
    vec2 p=st;
    vec4 bead=vec4(0.);
    vec2 grad=vec2(0.);
    if(cabin>.5){
     bead=texture2D(glassMap,p);
     bead.r*=bead.a;
     vec2 e=stepUV*.72;
     grad=vec2(wetGlass4(p+vec2(e.x,0.))-wetGlass4(p-vec2(e.x,0.)),
               wetGlass4(p+vec2(0.,e.y))-wetGlass4(p-vec2(0.,e.y)));
     if(level>1.5)p+=grad*.014;
    }
    vec3 c=finish40(p);
    gain40=autoMeter?texture2D(exposureMap,vec2(.5)).r:1.;
    if(lens41.y>0.)c=portrait41(p,c);
    if(useField)c=max(vec3(0.),c+resolveLight(p));
    c*=gain40;
    if(level>.5&&bloom40>0.){
     vec2 b=stepUV*2.7;
     vec3 glow=bright(p+b)+bright(p-b)+bright(p+vec2(b.x,-b.y))+bright(p+vec2(-b.x,b.y));
     if(level>1.5)glow+=.52*(bright(p+vec2(4.*b.x,0.))+bright(p-vec2(4.*b.x,0.))+bright(p+vec2(0.,3.*b.y))+bright(p-vec2(0.,3.*b.y)));
     c+=(extended ? .037 : .058)*bloom40*glow;
    }
    c*=1.-.19*bead.r;
    c+=vec3(.62,.83,1.)*max(0.,grad.y-.42*grad.x)*.71;
    float ridge=blade4*max(0.,bead.g-bead.r);
    vec3 graphite=vec3(.006,.009,.014)+ridge*(vec3(.052,.063,.078)+.11*min(c,vec3(.6)));
    c=mix(c,graphite,clamp(bead.a-bead.r,0.,1.));
    float headroom=0.;
    if(extended){
     // Reduce cold airlight with distance in rain, keeping the near car
     // and emissive signs out of the correction. Work in scene linear.
     float l=dot(c,vec3(.2126,.7152,.0722));
     float air=rainHDR*smoothstep(14.,65.,depth41(p))*(1.-smoothstep(.15,.43,l));
     float blue=min(max(c.b-c.r,0.),max(c.g-c.r,0.)*1.7);
     c=max(vec3(0.),c+vec3(.106,-.052,-.188)*blue*air);
     // Keep the SDR reference white. Compress the shoulder before the
     // film curve, then extend only the brightest emitters, continuously.
     float light=mix(l,max(c.r,max(c.g,c.b)),.32)*toneMappingExposure;
     float excess=max(light-1.6,0.);
     headroom=.32*excess*excess/(8.+excess*excess);
     c*=1.-.33*smoothstep(.55,3.8,light);
    }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    gl_FragColor.rgb*=1.+headroom;
    #include <colorspace_fragment>
   }`})
 mesh(output,new T.PlaneGeometry(2,2),pass)
 let target,exposure=1,failed=false,portal14=0
 const sky14=query.get('skyline14')!=='0',adapt14=query.get('adapt14')!=='0'
 const fade14=(a,b,s)=>{const u=clamp((s-a)/(b-a),0,1);return u*u*(3-2*u)}
 function render(){
  const q=metro.quality,hdr=fp16&&q>0
  const extended=display.prepare(hdr&&!failed)
  // The table plate covers the whole view. Do not compile and paint
  // the hidden night sky again on its very first sRGB frame.
  if(mode==='end'&&patio.visible&&R.isWebGLRenderer){
   temporal.reset()
   const sky=S.background
   S.background=null
   try{return R.render(S,C)}finally{S.background=sky}
  }
  if(!R.isWebGLRenderer||failed||!['home','play','split','portal','photo'].includes(mode)||!hdr&&!(mode==='play'&&view===1)){temporal.reset();return R.render(S,C)}
  const {width:w,height:h}=R.domElement,type=hdr?T.HalfFloatType:T.UnsignedByteType
  if(!target||target.texture.type!==type){
   target?.dispose();target=new T.WebGLRenderTarget(w,h,{type})
   if(hdr)target.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
   uniforms.frameMap.value=target.texture
  }
  target.setSize(w,h)
  uniforms.stepUV.value.set(1/w,1/h);uniforms.level.value=q
  uniforms.cabin.value=mode==='play'&&view===1?1:0
  const tm=R.toneMapping,e=R.toneMappingExposure
  try{
   R.setRenderTarget(target)
   if(!target.checked||target.checked!==w+'x'+h){
    const gl=R.getContext()
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
     if(gl.isContextLost())return
     failed=true;R.setRenderTarget(null);target.dispose();return R.render(S,C)
    }
    target.checked=w+'x'+h
   }
   temporal.begin(target,q)
   if(mode==='split'){
    R.render(S,C);R.setRenderTarget(null)
    return crossing.present(target,eye)
   }
   R.render(S,C)
   uniforms.frameMap.value=temporal.resolve(target)
   const fx=temporal.options
   uniforms.lens41.value.copy(lens.fx)
   if(!hdr)uniforms.lens41.value.set(0,0)
   uniforms.autoGarage.value=garageOpen&&Number($('focus43').value)===0
   uniforms.sharp40.value=garageOpen?.34:temporal.active&&fx.taa?fx.sharp:0
   const speedFactor=clamp((abs(speed)-1)/37,0,1)
   uniforms.blur40.value=temporal.active&&temporal.valid&&mode==='play'&&clock>0&&!paused?
    fx.blur*speedFactor*(view===1?.79:1):0
   uniforms.object40.value=fx.objectBlur
   uniforms.bloom40.value=fx.bloom
   const field=hdr?screen.render(target,q,litRain,temporal):null
   uniforms.extended.value=extended
   uniforms.rainHDR.value=litRain
   uniforms.useField.value=!!field
   uniforms.fieldDepth.value=target.depthTexture
   uniforms.fieldMap.value=field?.texture||null
   if(field)uniforms.fieldPixel.value.set(1/field.width,1/field.height)
   uniforms.autoMeter.value=hdr&&query.get('meter')!=='0'
   uniforms.exposureMap.value=uniforms.autoMeter.value?meter(target,mode==='play'?portal14:0):null
   R.setRenderTarget(null)
   R.toneMapping=hdr?(query.get('tone')==='agx'?T.AgXToneMapping:T.ACESFilmicToneMapping):T.NoToneMapping
   R.toneMappingExposure=uniforms.autoMeter.value?1.06:exposure
   R.render(output,eye)
  }finally{temporal.restore();R.setRenderTarget(null);R.toneMapping=tm;R.toneMappingExposure=e}
 }
 function reset(keepPoses=false){surface.reset(keepPoses);streetRoad?.reset();sideDrops=[];temporal.reset();stamp=-1;u.airflow.value=0;retained=phase=splash=swish=0;rewetting=false;previous=-.09;drops=[];exposure=1;portal14=0}
 function update(shot){
  const q=metro.quality,playing=mode==='play'||!!shot,t=shot?shot.time:playing?max(0,clock):0
  const roadAt=shot?shot.at:d,lane=shot?shot.lane:x
  if(t<stamp)reset(!!shot?.replay)
  const dt=stamp<0?0:min(.12,t-stamp)
  stamp=t
  const {rain,wet}=weatherAt(t),tunnel=playing&&zone(roadAt)===3
  surface.prepare(roadAt)
  const exposed=playing&&surface.shelter(X(roadAt)+lane,roadAt)?0:1
  const r=rain*exposed
  // Rain begins at the portal. The film on the car rebuilds over several
  // frames instead of restoring all the water lost under cover at once.
  if(tunnel){
   retained=max(0,retained-dt*.017)
   rewetting=!!route9?.ready
  }else{
   retained=max(rewetting?min(wet,retained+dt*.72):wet,retained-dt*.04)
   if(retained>=wet)rewetting=false
  }
  u.wet.value=playing?retained:.63;u.rain.value=r;u.timeWet.value=t
  u.qualityWet.value=q;u.airflow.value+=dt*(.16+.018*speed)
  streetRoad?.update(t,dt,rain,retained,q)
  lighting(playing?roadAt:0)
  const at=playing?localDist(roadAt):0
  // Look into the next stretch while it is already visible through the
  // mouth. Release gain quickly as daylight returns in the exit arch.
  portal14=adapt14?fade14(2242,2296,at)*(1-fade14(2687,2744,at)):0
  const targetEV=1.04+.23*(adapt14?portal14:Number(tunnel))
  exposure=playing?lerp(exposure,targetEV,1-Math.exp(-dt*(adapt14&&targetEV<exposure?4.1:1.6))):1.04
  if(sky14){
   const start=at>LAP/2?at-LAP:at,opening=fade14(-114,110,start)
   const street=opening*(1-fade14(535,749,start))
   const hill=fade14(1264,1500,at)*(1-fade14(2184,2306,at))
   const plaza=fade14(-560,-410,start)*(1-opening)
   nightDome.material.uniforms.haze14.value.set(street,plaza,hill,playing?rain:0)
  }
  litRain=playing&&streetLight?rain*streetLight.air(X(roadAt)+lane,roadAt,u.cover.value,exposed):r
  nightFog.density=.013+(q?.005*litRain:0)
  rainfall(t,q,playing?rain:0)
  splash=max(0,splash-dt*3)
  if(playing&&!shot){surface.update(dt,retained);sprayWheels()}
  else if(shot?.replay)sprayWheels(shot.replay)
  else for(const o of [...plumes,...wakes])o.visible=false
  if(playing&&!shot&&view===1)glass(dt,q,r)
  else swish=0
 }
 return {surface,wakes,plumes,streaks,primeCabin(){R.compile(output,eye)},get sideCount(){return sideDrops.length},display,screen,temporal,irradiance,u,update,render,reset,tint,bounce,get swish(){return swish},get hdr(){return !!fp16&&!failed&&metro.quality>0}}
}
