// R14 owns the text, original print atlas, supports and reflections.
// These shallow reliefs are restricted to the illustration on selected
// editions. The same parts, normals and hinges go into the street mirror.
function buildMarquees50(scene){
 const {kit,root}=scene
 const sets=[[49,48,31,9,39],[7,12,22,45],[20,28,43,59]]
 const version=new Map()
 sets.forEach((ids,n)=>ids.forEach(id=>version.set(id,n)))
 const red=0xff1716,cream=0xfff9e9,pink=0xf7525d,navy=0x141829,black=0x1d0f18
 function relief(style){
  const g=kit.model(),bones=[]
  const end=k=>{while(bones.length<g.p.length/3)bones.push(k)}
  function plate(x,y,z,w,h,r,c,e){
   const ring=(depth,radius)=>Array.from({length:20},(_,i)=>{
    const a=pi*.5*(Math.floor(i/5)+i%5*.25)
    return [x+cos(a)*radius+(i<5||i>=15?1:-1)*(w/2-r),
     y+sin(a)*radius+(i<10?1:-1)*(h/2-r),depth]
   })
   g.skin(c,[ring(z-.017,r-.008),ring(z-.012,r),ring(z+.012,r),ring(z+.017,r-.008)],e)
  }
  function card(scale){
   plate(0,0,0,1.22*scale,.766*scale,.089,0xd80918,1.07)
   plate(0,.009,.021,1.2*scale,.729*scale,.082,0xf42115,.97)
   const m=scale
   const rule=(x,y,u,v,r,c=cream)=>g.beam(c,[x*m,y*m,.044],[u*m,v*m,.044],r*m,.015,1.27)
   rule(-.476,.023,-.396,.25,.056)
   rule(-.396,.25,-.316,.023,.056)
   rule(-.465,.081,-.341,.081,.05)
   rule(-.506,-.029,-.284,-.029,.041)
   rule(-.493,-.244,-.012,-.244,.019)
   plate(.389*m,.123*m,.061,.215*m,.172*m,.033,0xfcbb6a,1.19)
   for(let j=0;j<3;j++)rule(.309,.075+.049*j,.475,.075+.049*j,.008,0xc5773e)
   for(let j=0;j<2;j++)g.round(j?0xffbe47:0xf65729,(.357+j*.087)*m,-.219*m,.054,.072*m,.072*m,.012,1.02,12,4)
  }
  if(style===0){
   // The ears, narrow eyes and small paws use the proportions of the
   // game's Priora window mascot. One articulated part index per vertex.
   g.round(cream,0,0,0,1.017,1.017,.02,1.02,32,6);end(0)
   g.round(red,0,0,0,.61,.695,.467,0,28,18)
   for(const s of [-1,1]){
    g.round(red,s*.381,.509,-.02,.148,.194,.152,0,12,9)
    g.round(0xb90a19,s*.385,.547,.067,.095,.11,.053)
   }
   const smile=u=>[.263*u,.045+.066*u*u,.493-.039*u*u]
   const lower=u=>[.263*u,-.054+.165*u*u,.493-.039*u*u]
   for(let j=0;j<20;j++){
    const u=j*.1-1,v=u+.1
    g.face(0x39071a,[smile(u),smile(v),lower(v),lower(u)],1)
   }
   g.round(pink,.023,-.023,.497,.104,.026,.008,1.08,14,6);end(1)
   g.round(red,.077,.014,0,.179,.147,.179,0,14,8);end(2)
   g.round(red,-.077,.014,0,.179,.147,.179,0,14,8);end(3)
   for(const s of [-1,1]){
    g.round(cream,0,0,0,.115,.066,.054,1.07,18,8);end(s<0?4:5)
    g.round(black,0,0,0,.055,.057,.024,1.06,14,8)
    g.round(0xffffff,.013,.024,.024,.015,.015,.009,1.71);end(s<0?6:7)
   }
   card(.892);end(8)
  }else if(style===1){
   for(let i=0;i<5;i++){
    const r=.55+.122*i
    for(let n=0;n<10;n++){
     const a=-.77+n*.154
     const dot=k=>[-.052+r*cos(k),r*sin(k),.035]
     g.beam(cream,dot(a),dot(a+.155),.053,.052,1.06)
    }
    end(10+i)
   }
   card(1.05);end(9)
  }else{
   plate(.034,.009,0,1.962,1.78,.197,navy,.986);end(0)
   for(let n=0;n<6;n++){
    g.block(n<4?0xfc4329:0xffae5f,0,.5,0,.172,1,.144,1.12)
    g.block(cream,0,1,.017,.172,.037,.139,1.52);end(15+n)
   }
   // Three seven-segment positions driven by the same plotted value.
   for(let j=0;j<3;j++)for(let n=0;n<7;n++){
    const x=(j-1)*.392,y=.521
    if(n===0||n===3||n===6)g.block(cream,x,y+(n===0?.207:n===3?-.207:0),.049,.239,.045,.02,1.33)
    else g.block(cream,x+(n<=2?.121:-.121),y+(n===1||n===5?.106:-.106),.049,.044,.177,.02,1.33)
    end(21+7*j+n)
   }
  }
  const geo=g.geometry()
  geo.setAttribute('part50',new T.Float32BufferAttribute(bones,1))
  return geo
 }
 const shapes=[0,1,2].map(relief)
 const shader={
  side:T.DoubleSide,
  vertexShader:`
   uniform vec4 show50,look50;
   attribute float part50;
   attribute vec4 pigment50;
   varying vec3 colour50;
   mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
   void main(){
    float t=show50.x,peek=show50.y,blink=show50.z,wave=show50.w;
    float gaze=look50.x,nod=look50.y,lean=look50.z;
    vec3 p=position,n=normal;
    float k=part50,light=1.;
    if(k>0.&&k<8.){
     if(k==2.||k==3.){
      float hand=k==2.?1.:-1.;
      float greet=hand*lean*.5+.5;
      float angle=(.49+wave*.58)*greet;
      p.xy+=vec2(hand*(.46+.171*cos(angle)),-.173+greet*(.384+.357*sin(angle)));
      p.z+=.133;
     }else if(k>=4.){
      float s=(k==4.||k==6.)?-1.:1.;
      if(k>5.)p+=vec3(.039*gaze,.009*nod,.046);
      p.y*=blink;
      p.xy=rot(s*.213)*p.xy+vec2(.195*s,.246);
      p.z+=.408;
     }
     p.xz=rot(-.363*gaze)*p.xz;
     n.xz=rot(-.363*gaze)*n.xz;
     p.xy=rot(.073*nod+.147*lean)*p.xy;
     p+=vec3(.135*lean,-.364+.518*peek+.023*nod,.49);
    }else if(k==8.||k==9.){
     float turn=(k==9.?.901:.48)*sin(2.87*t);
     p.xz=rot(turn)*p.xz;n.xz=rot(turn)*n.xz;
     p.xy=rot(k==8.?.177*lean:-.229)*p.xy;
     p+=k==8.?vec3(-.21*lean,-.482+.249*(1.-peek),1.216):vec3(-.336,.0,.78);
     light=.85+.37*cos(turn*2.)+.41*pow(max(0.,cos(p.x*3.+t*4.)),12.);
    }else if(k>=10.&&k<15.){
     light=.222+1.07*max(0.,1.-abs(fract(t*.73-(k-10.)*.104)-.51)*4.);
    }else if(k>=15.&&k<21.){
     float j=k-15.;
     float h=.135+(.184+.095*j+.123*sin(j*2.9))*smoothstep(.078+.046*j,.687+.032*j,peek);
     p.xy=vec2(p.x-.652+j*.276,p.y*h-.728);p.z+=.135;
    }else if(k>=21.){
     int i=int(k-21.),place=i/7;
     int digit=(int(118.+749.*peek)/(place==0?100:place==1?10:1))%10;
     int font[10]=int[10](63,6,91,79,102,109,125,7,127,111);
     light=((font[digit]>>(i%7))&1)==1?1.:.023;
    }
    vec3 rgb=pigment50.rgb;
    float key=clamp(dot(n,normalize(vec3(-.42,.651,.68))),0.,1.);
    vec3 lit=rgb*(.5+.7*key)+vec3(.39,.191,.157)*pow(key,11.);
    colour50=light*(pigment50.w>0.?rgb*pigment50.w:lit);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 colour50;
   void main(){
    gl_FragColor=vec4(colour50,1.);
    #include <colorspace_fragment>
   }`
 }
 const cache=new Map(),tmp=new T.Matrix4(),v=new T.Vector3(),active=[]
 function display(board,id,w,h,at){
  const kind=version.get(id)
  if(kind===undefined||at-scene.station>204||at-scene.station< -21)return
  let screen=cache.get(board)
  if(!screen){
   const wide=w/h>1.6,square=!wide,medal=id===39,photo=id===9
   const width=wide?768:512,height=wide?224:512
   const cx=medal?256:photo?427:wide?634:kind===1?401:kind===2?410:405
   const cy=medal?177:photo?171:wide?113:kind===2?146:128
   const radius=medal?129:photo?62:kind===1?98:kind===2&&square?79:93
   const unit=radius*w/(width-8)
   const place=new T.Matrix4().makeScale(unit,unit,unit*(square?.396:.419))
   place.setPosition((cx/width-.5)*w,(.5-cy/height)*h,.049)
   const show=new T.Vector4(),look=new T.Vector4()
   const mat=new T.ShaderMaterial({...shader,uniforms:{show50:{value:show},look50:{value:look}}})
   const o=mesh(root,shapes[kind],mat,0,0,0)
   o.name='V50/LED '+id;o.matrixAutoUpdate=false;o.frustumCulled=true
   o.geometry.boundingSphere.radius=2.3
   cache.set(board,screen={o,place,show,look,id,kind})
  }
  const {o,place,show,look}=screen
  // Pooled panels may move to another station. Reuse an animation sample
  // only on an unchanged, distant board from the preceding draw.
  if(screen.last&&screen.last.at===at&&screen.last.id===id&&!scene.plan.due(at)){
   o.visible=true;active.push(screen.last);return
  }
  board.updateWorldMatrix(true,false)
  o.matrix.multiplyMatrices(board.matrixWorld,place)
  o.matrixWorldNeedsUpdate=true;o.visible=true
  v.copy(hero.position).applyMatrix4(tmp.copy(board.matrixWorld).invert())
  const t=(localDist(at)>3030?1.38:scene.time)+scene.line.sample(411+id)*3.81
  const gaze=clamp(v.x/Math.max(3,Math.abs(v.z)*.59),-1,1)
  const blink=1-.934*scene.line.ramp(.116,.018,Math.abs(scene.line.wrap(t+.282,1.962)-.147))
  const lean=Math.tanh(2.86*sin(scene.time*.05236+.244))
  const peek=kind===2?.5-.5*cos(t*2.27):.978-.734*scene.line.ramp(.366,.947,cos(t*2.294+.708))
  show.set(t,peek,blink,sin(t*(lean<0?11.2:8.87)))
  look.set(gaze,sin(3.9*t),lean,0)
  active.push(screen.last={id,at,kind,gaze,blink,peek,lean})
 }
 function update(){
  active.length=0
  for(const s of cache.values())s.o.visible=false
  for(const p of adGroups.values())if(p.visible){
   const board=p.children[0],panel=board?.userData.panel
   if(panel)display(board,panel.id,panel.width,panel.height,panel.station)
  }
  if(street14?.root.visible)for(const {booth,id,w,h,at} of street14.cards)if(booth.visible)display(booth,id,w,h,at-street14.root.position.z)
 }
 return {update,inspect:()=>({screens:active.slice()})}
}
