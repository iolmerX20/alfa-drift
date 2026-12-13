// A mask from the actual car, including dents, wheel pose and optional wing.
// Only render this pass during the leading frames of a boost or heavy hit.
function buildBodyPrint(){
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const ink=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,depthTest:false,depthWrite:false})
 const copies=new WeakMap(),mask=new T.Scene(),overlay=new T.Scene(),eye=new T.Camera()
 mask.matrixWorldAutoUpdate=false
 const uniforms={car:{value:target.texture},size:{value:new T.Vector2()},amount:{value:0},hit:{value:0},frame:{value:0}}
 const paint=new T.ShaderMaterial({
  uniforms,depthWrite:false,depthTest:false,transparent:true,
  vertexShader:`
   varying vec2 uv0;
   void main(){ uv0=uv; gl_Position=vec4(position.xy*2.,0.,1.); }`,
  fragmentShader:`
   uniform sampler2D car;
   uniform vec2 size;
   uniform float amount,hit,frame;
   varying vec2 uv0;
   float random(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
   void main(){
    vec2 p=uv0*size;
    float grain=random(floor(p)+frame);
    float dry=random(floor(p/vec2(4.,2.))+frame);
    float inside=texture2D(car,uv0).r;
    float rim=0.;
    vec2 stepSize=(2.3+1.5*dry+grain)*clamp(size.y/790.,.54,1.35)/size;
    for(int i=0;i<8;i++){
     float a=float(i)*.785398;
     vec2 v=vec2(cos(a),sin(a))*stepSize;
     rim=max(rim,abs(inside-texture2D(car,uv0+v).r));
    }
    if(max(inside,rim)<.025)discard;
    vec2 grid=mat2(.866,-.5,.5,.866)*p/clamp(size.y/130.,3.,8.);
    float dots=1.-smoothstep(.15,.28,length(fract(grid)-.5));
    float spray=clamp(2.45-uv0.y*4.8,0.,1.);
    vec3 fill=mix(vec3(.48,.16,1.)+vec3(.39,.17,-.07)*spray,vec3(.045,.015,.077),hit);
    fill+=dots*spray*mix(vec3(.32,.68,.3),vec3(.36,.08,.23),hit);
    vec3 border=mix(vec3(.87,1.,.08),vec3(1.,.46,.74),hit);
    vec3 col=mix(fill,border,rim)+.09*(grain-.5);
    float opacity=max(rim,inside*mix(.56+dots*.2,.87,hit));
    gl_FragColor=vec4(col,opacity*amount);
   }`
 })
 const quad=new T.Mesh(plane,paint)
 quad.frustumCulled=false;overlay.add(quad)
 return (amount,hit)=>{
  const w=innerWidth,h=innerHeight,scale=min(1,960/w,640/h)
  target.setSize(Math.round(w*scale),Math.round(h*scale))
  uniforms.size.value.set(w,h);uniforms.amount.value=amount
  uniforms.hit.value=hit;uniforms.frame.value=Math.floor(clock*20)
  // Reuse the game's geometry and pose without changing the race hierarchy.
  mask.clear()
  hero.traverseVisible(o=>{
   if(!o.isMesh||o.parent===hero.fire||!o.material.depthWrite)return
   let part=copies.get(o)
   if(!part){
    part=new T.Mesh(o.geometry,ink)
    part.matrixAutoUpdate=false;part.matrixWorldAutoUpdate=false
    part.morphTargetInfluences=o.morphTargetInfluences
    copies.set(o,part)
   }
   part.matrixWorld.copy(o.matrixWorld)
   mask.add(part)
  })
  const dest=R.getRenderTarget(),clear=R.autoClear
  try{
   R.setRenderTarget(target);R.render(mask,C)
   R.setRenderTarget(dest);R.autoClear=false;R.render(overlay,eye)
  }finally{R.autoClear=clear;R.setRenderTarget(dest)}
 }
}

// Race time drives the line work, including the stepped animation of the ink.
// A short queue preserves simultaneous left/right passes without building up
// particles while the game is paused or the renderer is catching up.
function buildRaceArt(){
 const events=[],puffs=[],stamps=[]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const black='#080711',lemon='#f1ff22',mint='#27ff96',chalk='#fffbe9',pink='#ff3963',violet='#a466ff'
 const hash=i=>{const n=Math.sin(87.43*i+4.31)*12445.188;return n-Math.floor(n)}
 const sides=[-1,1]
 let print,lastPuff=-1
 function clearSmoke(){puffs.length=0;lastPuff=-1}
 function reset(){events.length=0;clearSmoke()}
 function add(kind,side,force){
  if(events.length===6)events.shift()
  events.push({kind,side,force,at:clock})
 }
 function pass(side,n){add('pass',side,n===3?.7:1)}
 function impact(strength,side,scrape){add(scrape?'scrape':'hit',side,strength)}
 function silhouette(){
  if(!R.isWebGLRenderer||view===1||reduced.matches||!hero.visible)return
  const hard=events.find(e=>e.kind==='hit'&&e.force>.55&&clock-e.at<.19)
  const amount=hard?min(1,(.19-clock+hard.at)*9):clamp((nitro-(boostDuration-.35))*4,0,1)
  if(amount){print??=buildBodyPrint();print(amount,hard?1:0)}
 }
 // Tapered strokes with a split tip, not uniformly weighted polylines.
 function brush(g,color,x,y,dx,dy,width){
  const inv=width/(Math.hypot(dx,dy)||1),a=-dy*inv,b=dx*inv
  g.beginPath();g.moveTo(x,y)
  g.lineTo(x+.26*dx+a*.59,y+.26*dy+b*.59)
  g.lineTo(x+.66*dx+a*.38,y+.66*dy+b*.38)
  g.lineTo(x+dx,y+dy)
  g.lineTo(x+.53*dx-a*.14,y+.53*dy-b*.14)
  g.lineTo(x+.84*dx-a*.36,y+.84*dy-b*.36)
  g.lineTo(x+.22*dx-a*.48,y+.22*dy-b*.48)
  g.fillStyle=color;g.fill()
 }
 function sign(g,type,x,y,r,angle,color){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r)
  g.strokeStyle=color;g.lineWidth=.21;g.lineCap='round';g.lineJoin='round'
  g.beginPath()
  if(type===0){
   g.moveTo(-.81,.88);g.lineTo(-.1,-1.23);g.lineTo(.64,.99);g.lineTo(-1.07,-.47)
   g.lineTo(1.11,-.25);g.lineTo(-1,.71)
  }else if(type===1){
   g.ellipse(0,0,1.26,.45,-.04,0,pi*2.35)
   g.moveTo(-.85,-.37);g.lineTo(-1.56,-.39)
  }else if(type===2){
   g.moveTo(-.86,-.87);g.lineTo(.75,.79);g.moveTo(-.84,.77);g.lineTo(.91,-.6)
  }else{
   g.arc(0,0,.79,0,2*pi);g.moveTo(-.29,1.31);g.lineTo(.36,-1.51)
   g.moveTo(-1.25,-.28);g.lineTo(.97,.16)
  }
  g.stroke();g.restore()
 }
 // Stamp the dense dry-brush and halftone work once, then roll and scale
 // independent copies along both rear tyre paths.
 function smokeStamp(index){
  if(stamps[index])return stamps[index]
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=360;c.height=272
  const seed=index*391
  g.translate(180,141);g.scale(1,.86+.044*index)
  g.rotate((index-1.5)*.064)
  const puff=new Path2D('M-150 37 C-173 4 -155 -30 -128 -41 C-125 -81 -93 -103 -52 -91 C-26 -126 38 -119 56 -88 C98 -103 138 -61 134 -29 Q175 -10 153 38 C153 78 102 97 82 84 Q31 120 -16 92 C-60 108 -99 99 -115 74 Q-142 72 -150 37Z')
  g.fillStyle=black;g.fill(puff);g.lineWidth=7;g.strokeStyle=black;g.stroke(puff)
  g.save();g.clip(puff);g.lineWidth=13;g.strokeStyle=lemon;g.stroke(puff)
  g.fillStyle=lemon
  const arcs=[
   'M-151 0 Q-123 -52 -81 -35 Q-58 -30 -52 -3 C-85 -52 -148 -17 -151 0',
   'M-128 -34 Q-105 -108 -46 -80 Q-87 -85 -104 -43 L-99 -60Z',
   'M-60 -70 C-31 -140 39 -113 56 -69 Q-5 -130 -60 -70',
   'M-86 71 Q-82 -13 -14 -22 Q46 -30 67 21 Q48 -9 15 -7 L34 -1 Q-58 -35 -86 71',
   'M16 -49 C73 -115 128 -49 126 -7 Q99 -78 48 -55 L65 -65Z',
   'M56 74 C46 29 89 -7 125 15 Q64 8 56 74',
   'M-140 15 Q-132 -4 -107 1 L-121 2 L-111 3 Q-127 4 -140 15']
  for(const [i,path] of arcs.entries())if(i<4||index!==i-4)g.fill(new Path2D(path))
  for(let y=-111;y<68;y+=5)for(let x=-160;x<162;x+=5){
   const f=hash(seed+x*41+y),k=(x*.27+y+65)/88
   if(f<.21||k>.73)continue
   g.fillStyle=k>0?'#ebfe3c4d':'#100d19b0'
   g.fillRect(x+(y%2)*2.5,y,1.3+f,1.3+f)
  }
  for(let i=0;i<390;i++){
   const x=hash(i+seed)*314-157,y=hash(i+591+seed)*220-115
   g.fillStyle=i%4?black:'#fdff7a66';g.fillRect(x,y,hash(i*.75)*8,1.3)
  }
  g.restore()
  for(let i=0;i<32;i++){
   const a=hash(seed+i)*pi*2,r=1+hash(seed+i+11)*.19
   brush(g,i%3?black:lemon,139*r*cos(a),105*r*sin(a),14*cos(a)-7,13*sin(a),2+i%4)
  }
  return stamps[index]=c
 }
 function smoke(g,project,u){
  const level=clamp(abs(slip)*1.95,0,1)
  const life=reduced.matches?.28:.64
  while(puffs.length&&clock-puffs[0].at>life)puffs.shift()
  if(!sliding&&!puffs.length)return
  const wheels=Object.values(hero.rig?.wheels||{})
  const tyre=sides.map(side=>{
   const rear=wheels.find(w=>w.position.z>0&&w.position.x*side>0)
   return project((abs(rear?.position.x??.86)+.13)*side,rear?.position.z??1.48,.06)
  })
  const bottom=project(0,2.24,0)[1]
  if(sliding&&!flight&&!rules.servicing&&clock-lastPuff>.06){
   lastPuff=clock
   const frame=Math.floor(clock*17)
   for(const side of sides){
    puffs.push({at:clock,side,drift:slip,level,index:(frame+(side+1))%4,seed:hash(frame*side)})
   }
  }
  for(const p of puffs){
   const k=(clock-p.at)/life
   const rz=(.018+Math.pow(k,.83)*.139)*(.63+p.level*.38)*(.87+p.seed*.28)*u
   const [tx,ty]=tyre[p.side>0?1:0]
   const x=tx+(p.side*(.29+.1*(p.seed-.5))-p.drift*.34)*k*u
   const y=max(ty,bottom-.026*u)+u*(.235*k+.067*k*k-.032*sin(k*pi))+(p.seed-.55)*rz*.48
   if(y-rz>innerHeight||x+rz*1.35<0||x-rz*1.35>innerWidth)continue
   g.save();g.translate(x,y);g.scale(p.side,1);g.rotate(-.05+p.seed*.35-k*.56)
   g.globalAlpha=min(1,(1-k)*3.1)*(reduced.matches?.52:1)
   g.drawImage(smokeStamp(p.index),-1.35*rz,-rz,2.7*rz,2*rz)
   g.restore()
  }
  if(!sliding||flight||reduced.matches||rules.servicing)return
  for(const s of sides){
   const [x,y]=tyre[s>0?1:0]
   const size=u*(.039+.059*level)
   g.save();g.translate(x,y);g.scale(s*size,size)
   for(let j=0;j<20;j++){
    const k=(clock*(1.9+hash(j)*.8)+hash(j+12))%1,a=hash(81+j)*1.34+.09
    const r=.18+k*2.7,b=cos(a)*r,c=-sin(a)*r*.9
    g.globalAlpha=clamp((1-k)*4,0,1)
    const color=j%4===0?chalk:j%3===0?black:lemon
    if(j%3)sign(g,j%4,b,c,(.035+.082*hash(j*7))*sin(pi*k),k*3+2*j,color)
    else brush(g,color,b,c,b*.51,c*.51,.027+hash(j)*.04)
   }
   g.restore()
  }
 }
 // Hollow, cross-hatched lightning marks appear only on the side that cleared.
 function lightning(g,x,y,side,scale,k){
  g.save();g.translate(x,y);g.scale(scale*side,scale);g.rotate(-.05-k*.12)
  const bolt=new Path2D('M0 0 L.43 -.34 L.36 -.16 L.97 -.42 Q1.29 -.54 1.48 -.21 L1.16 -.25 L.81 -.08 L.96 .05 L.31 .02 L.33 .18 Z')
  g.lineJoin='round';g.lineWidth=.065;g.strokeStyle=black;g.stroke(bolt)
  g.fillStyle='#141126b8';g.fill(bolt)
  g.save();g.clip(bolt);g.lineWidth=.012;g.strokeStyle='#e3a9ff'
  for(let i=-6;i<22;i++){
   for(const dir of sides){g.beginPath();g.moveTo(i*.09,-.55);g.lineTo(i*.09+.63*dir,.35);g.stroke()}
  }
  g.restore();g.strokeStyle=mint;g.lineWidth=.034;g.stroke(bolt)
  brush(g,chalk,.34,-.16,.5,-.232,.013)
  brush(g,mint,.12,.15,.65,-.07,.022)
  g.restore()
 }
 function near(g,project,u,event,k){
  const p=1-(1-k)**3
  for(const s of sides){
   if(event.side&&event.side!==s)continue
   const [x,y]=project(s*1.03,1.85,.78)
   const size=u*(.088+.054*event.force)
   g.save();g.globalAlpha=clamp((1-k)*2.9,0,1)
   if(!reduced.matches)lightning(g,x+s*size*(.07+p*.49),y-size*(.13+p*.51),s,size*(.85+.22*sin(k*pi)),k)
   for(let j=0;j<(reduced.matches?5:27);j++){
    const a=hash(j*2.1)*1.85-1.53,r=(.36+p*(.58+hash(j+8.81)*1.85))*size
    const b=r*cos(a),c=r*sin(a),color=[pink,lemon,chalk,lemon][j%4]
    if(j%3===0)brush(g,color,x+s*b*.59,y+c*.59,s*b*.7,c*.7,u*(.004+.005*(1-k)))
    else sign(g,j%4,x+s*b,y+c,(.027+.056*hash(j*12))*size,k*3+j,color)
   }
   g.restore()
  }
 }
 function collision(g,project,u,e,k){
  const side=e.side||1,rough=e.kind==='scrape'
  const [x,y]=project(side*(rough?1.01:.88),rough?1.35:.4,rough?.37:.89)
  const count=reduced.matches?9:Math.ceil(23+e.force*45)
  const dist=u*(.12+e.force*.36)*(reduced.matches?.38:1)
  const elapsed=1-(1-k)**2
  g.save()
  for(let j=0;j<count;j++){
   const a=rough?hash(j)*1.63-.43:hash(j)*5.35-3.43
   const r=(.04+elapsed*(.25+hash(j+8)*.96))*dist
   const dx=side*cos(a)*r,dy=sin(a)*r*.82+dist*k*k*.59
   const color=j%6===1?black:j%5===0?pink:j%3?chalk:'#ffad3b'
   g.globalAlpha=min(1,(1-k)*2.2)
   if(j%3===0){
    g.save();g.translate(x+dx,y+dy);g.rotate(k*12+j)
    const b=u*(.004+hash(j+7)*.015)*(1-.64*k)
    brush(g,color,-b,0,b*2.4,-b*.63,b*.96)
    brush(g,black,-b,0,1.37*b,.28*b,b*.53);g.restore()
   }else{
    const tail=(1-k)*.52+.08
    brush(g,color,x+dx*(1-tail),y+dy*(1-tail),dx*tail,dy*tail,u*(.001+hash(j*1.34)*.006))
   }
  }
  if(k<.34&&!reduced.matches){
   const f=(1-k/.34)*dist
   brush(g,'#ff9b4199',x-f*.78,y+.04*f,1.7*f,-.12*f,.08*f)
   brush(g,chalk,x-f*.33,y+.14*f,.74*f,-.33*f,.085*f)
   brush(g,chalk,x-.08*f,y-.39*f,.16*f,.71*f,.059*f)
  }
  g.restore()
 }
 function acceleration(g,project,u){
  const age=boostDuration-nitro,burst=reduced.matches?0:clamp(1-age/.53,0,1)
  const frame=Math.floor(clock*22)
  g.save()
  for(const s of sides){
   if(view!==1){
    const [x,y]=project(s*[.76,.76,.46,.64,.76,.61,.59][choice],choice===2?1.99:2.27,[.87,.87,.96,.61,.65,.59,.51][choice])
    const [bx,by]=project(s*.98,1.7,.14)
    // Rear lights and low road streaks converge at the moving vehicle.
    g.globalAlpha=min(1,nitro*4)
    for(const [a,b,spread,len,c] of [[x,y,.11,.41,'#ff1544'],[bx,by,.28,.46,'#15ff9b']]){
     const dx=u*(s*spread-move*.59),dy=len*u
     brush(g,c+'42',a,b,dx,dy,.029*u)
     brush(g,c+'c7',a,b,dx,dy,.006*u)
     brush(g,c==='#ff1544'?'#ffb191':'#afffe9',a,b,dx*.59,dy*.59,.0019*u)
    }
   }
   if(reduced.matches)continue
   const [x,y]=project(.94*s,2.1,.38)
   // Violet shards open into a fan, then thin down to brief dry streaks.
   const n=view===1?6:14
   for(let j=0;j<n;j++){
    const f=hash(j*7+s),phase=(clock*2.35+f)%1
    const a=hash(j*19+s)*1.52-.23
    const radius=u*(.024+phase*(.45-.17*burst))
    const dx=cos(a)*s,dy=sin(a)
    const length=u*(.11+.18*f+burst*.29)
    const xx=x+dx*radius,yy=y+dy*radius
    const width=u*(.003+.026*burst)*(.66+f)
    g.globalAlpha=(.36+.6*burst)*min(1,nitro*4,4*(1-phase))
    brush(g,'#6e35ff58',xx,yy,dx*length,dy*length,width*2.2)
    if(burst>.3){
     for(let q=1;q<=5;q++){
      const cut=width*(hash(15*j+q+frame)-.5)*2.5
      const stretch=length*(.5+.7*hash(q+j))
      brush(g,q%2?'#c989ff':'#f9dfff',xx+cut,yy-cut,dx*stretch,dy*stretch,width*(.06+q*.018))
     }
    }
    brush(g,j%2?'#643aff':violet,xx,yy,dx*length,dy*length,width)
    const jiggle=width*(hash(frame+j)-.5)
    brush(g,chalk,xx+jiggle,yy+jiggle,dx*length*.76,dy*length*.81,width*.38)
    brush(g,'#e1caff',xx+width,yy,dx*length*.9,dy*length*.82,.0019*u)
   }
   if(!burst)continue
   for(let j=0;j<29;j++){
    const a=hash(j*11+s)*2.65-1.67
    const r=u*(.035+hash(j+3*s)*.14+(1-burst)*(.2+hash(j)*.39))
    const xx=x+s*cos(a)*r,yy=y+sin(a)*r,size=u*(.003+hash(j+1)*.014)
    g.globalAlpha=min(1,burst*2.4)
    sign(g,j%4,xx,yy,size,a*s+burst*.34,j%5===1?lemon:'#f6edff')
    if(j%3===0)brush(g,'#ccacff',xx,yy,s*cos(a)*size*5,sin(a)*size*5,size*.31)
   }
  }
  g.restore()
 }
 function paint(g,w,h,project){
  if(clock<=0)return
  const u=min(w*.91,h)*(view===2?.73:view===1?.59:1)
  // Cockpit cues stay on the windscreen edges. No wheel smoke over the dash.
  const anchor=view===1?(side,z,y)=>[w*(side<0?.12:.88),h*(.56-.065*y)]:project
  if(view!==1)smoke(g,project,u)
  if(nitro)acceleration(g,anchor,u)
  while(events.length&&clock-events[0].at>.68)events.shift()
  for(const e of events){
   const k=clamp((clock-e.at)/(e.kind==='pass'?.68:e.kind==='scrape'?.38:.58),0,1)
   if(k===1)continue
   if(e.kind==='pass')near(g,anchor,u,e,k)
   else collision(g,anchor,u,e,k)
  }
 }
 return {reset,clearSmoke,impact,pass,paint,silhouette}
}
