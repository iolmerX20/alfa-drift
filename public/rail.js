// A separate railway spline, with distance along the rails rather than along
// the highway. Wheelsets follow the track. Each carriage spans its two bogies.
function elevatedLine50(){
 const knots=[[115,104,-.5],[194,63,-.43],[233,52.7,-.165],[278,46.6,-.15],
  [325,36,-.334],[367,17.4,-.538],[428,-17.2,-.592],[522,-74.7,-.591],[620,-115,-.34]]
 const x=s=>{
  let i=1
  while(i<knots.length-1&&s>knots[i][0])i++
  const [a,u,du]=knots[i-1],[b,v,dv]=knots[i],h=b-a,f=(s-a)/h
  return u+(v-u)*f*f*(3-2*f)+h*f*(1-f)*(du*(1-f)-dv*f)
 }
 // A shallow crest clears the LED trim at the approach to the garage.
 const y=s=>10.24+.000033*(s-348)**2+.19*Math.exp(-(((s-298)/88)**2))
 const distances=[0],at=s=>[x(s),y(s),-s]
 for(let s=116;s<=620;s++)distances.push(distances.at(-1)+Math.hypot(1,x(s)-x(s-1),y(s)-y(s-1)))
 const arc=s=>{
  const n=Math.floor(s)-115,k=s-115-n
  return distances[n]+k*((distances[n+1]??distances[n])-distances[n])
 }
 function station(distance){
  let a=0,b=distances.length-1
  while(a+1<b){const m=(a+b)>>1;if(distance>=distances[m])a=m;else b=m}
  return 115+a+(distance-distances[a])/(distances[b]-distances[a])
 }
 return {at,x,y,arc,station}
}

// Open two cuts in the upper floors. Ground-floor shop fronts, rail anchors
// and bank signs retain their surveyed positions on both laps.
function streetCut50(a,s){
 if(s>0&&a>=192&&a<=256)return a<=208?25:a<=224?9:4
 if(s<0&&a>=464&&a<=528)return a>=512?27:a>=496?15:6
 return 0
}

function buildRail50(scene){
 const {kit}=scene,{matrix,model}=kit,line=elevatedLine50()
 const district=group(scene.root),guide=model(),cars=group(district)
 district.name='V50/West line';cars.name='V50/West Express'
 const dark=0x203547,grey=0x798998,silver=0xd4e3e5,ice=0x9fe5fa,honey=0xffb869
 const track=(s,x,y)=>[line.x(s)+x,line.y(s)+y,-s]
 // Tapered concrete beam, service raceways, fastening plates and rails.
 for(let a=153;a<555;a+=3){
  for(const [x,y,w,h,c,e] of [[0,-.8,3.8,.74,0x495965,0],[0,-.39,4.7,.26,grey,0],
   [-2.15,-.15,.22,.46,dark,0],[2.15,-.15,.22,.46,dark,0],[-.76,-.147,.13,.28,silver,0],[.76,-.147,.13,.28,silver,0],
   [-2.276,-.22,.037,.046,ice,.87],[2.276,-.22,.037,.046,ice,.87]]){
   const b=track(a,x,y),u=track(a+3,x,y)
   // A constant-X section sweeps the exact spline at both ends, including bends.
   guide.skin(c,[u,b].map(([x,y,z])=>[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]]),e,false)
  }
  guide.block(grey,line.x(a),line.y(a)-.207,-a,3.1,.12,.25)
  if(a%12===0){
   guide.block(0x102c38,line.x(a),line.y(a)-1.17,-a,3.23,.073,.38)
   guide.block(0xffe6ab,line.x(a),line.y(a)-1.217,-a,1.63,.036,.16,2.4)
  }
 }
 for(const s of [207,243,279,326,351,387,423,459,495,531]){
  // Keep the knee of the approach pier out of the PIT sightline.
  const side=s<413?1:-1,r=s===326?13.18:side*(11.12+(side===1?pitOffset(s):0))
  const a=X(s)+r,b=line.x(s)
  const foot=hill(s)-.1,top=line.y(s)-1.25
  // Keep the two staggered advertising grids in view. The first pier
  // is directly under the elevated line, outside the shop entrance.
  const support=s===207?[b-X(s)]:Math.abs(a-b)>11.5?[-10.94,11.02+pitOffset(s)]:[r]
  for(const dx of support){
   const x=X(s)+dx,sign=Math.sign(dx)
   guide.block(0x627684,x,(top+foot)*.5,-s,1.04,top-foot,1.34)
   guide.block(0x293d4a,x,foot+.92,-s,1.27,1.85,1.61)
   guide.block(ice,x-sign*.529,foot+3.78,-s,.055,3.52,.092,1.55)
   guide.block(honey,x,foot+1.68,-s+.825,.98,.12,.04,1.3)
   guide.beam(0x566776,[x,top-2.95,-s],[x+Math.sign(b-x)*Math.min(abs(b-x),s===326?1.83:3.12),top-.38,-s],.81,.61)
  }
  const ends=[b-1.97,b+1.97,...support.map(dx=>X(s)+dx)]
  const lo=Math.min(...ends),hi=Math.max(...ends)
  guide.block(0x536673,(hi+lo)/2,top-.38,-s,hi-lo+.87,.83,1.55)
  guide.block(0x1d313f,(hi+lo)/2,top-.69,-s+.8,hi-lo+.88,.18,.059)
  guide.block(0x93ddec,(hi+lo)/2,top-.74,-s+.837,hi-lo+.3,.042,.032,1.18)
 }
 // Inspection walkway, power supply and an enclosed exit behind the blocks.
 for(let s=174;s<=546;s+=24){
  const k=line.x(s),h=line.y(s)
  guide.block(dark,k+2.17,h+2.47,-s,.123,5.57,.14)
  guide.block(grey,k+.91,h+5.14,-s,2.68,.112,.14)
  guide.beam(grey,[k+2.17,h+4.18,-s],[k+.55,h+5.14,-s],.09)
  guide.block(honey,k+2.17,h+5.39,-s,.14,.12,.14,2)
  guide.beam(0x435064,track(s,0,4.87),track(s+24,0,4.87),.037)
 }
 for(const [s,k] of [[193,-1],[522,1]]){
  for(let i=0;i<38;i+=2){
   const a=s+i*k,x=line.x(a),h=line.y(a)
   for(const side of [-1,1])guide.block(0x2d4556,x+side*3.06,h+1.99,-a,1.27,6.21,2.11)
   guide.block(0x607a8d,x,h+5.26,-a,7.39,.75,2.15)
   if(i%8===0)guide.block(0xffb763,x,h+4.82,-a,3.16,.13,.18,2.1)
  }
 }
 guide.place(district,'Railway')
 const length=19.84,number=7
 // Gloss band, recessed warm windows, seat backs and passenger profiles.
 // Cars are modelled facing -Z. The tail has red markers instead of beams.
 function car(end,tail=false){
  const g=model(),width=1.664,white=0xf4f8fc,blue=0x006e9d,shade=0x10263a
  const profile=(z,r,top,low=.34)=>{
   const w=width*r,h=top-low
   return [[-.74*w,low,z],[.74*w,low,z],[.947*w,low+h*.143,z],[w,low+h*.32,z],
    [w,low+h*.735,z],[w*.964,low+.876*h,z],[w*.84,top-.051*h,z],[w*.52,top,z],
    [-w*.52,top,z],[-.84*w,top-.051*h,z],[-.964*w,low+h*.876,z],[-w,low+h*.735,z],
    [-w,low+h*.32,z],[-w*.947,low+h*.143,z]]
  }
  const rows=end?[[-9.87,.125,1.103,.76],[-9.774,.275,1.257,.646],[-9.48,.427,1.349,.57],
   [-8.79,.641,1.526,.39],[-8.011,.749,1.64],[-7.24,.816,1.784],[-6.41,.875,1.984],
   [-5.62,.91,2.218],[-4.32,.951,2.951],[-3.46,.98,3.33],[-2.81,.995,3.51],[-2.06,1,3.59],[.64,1,3.68]]:[[-9.74,.94,3.53],[-9.53,1,3.68]]
  rows.push([9.49,1,3.68],[9.74,.948,3.55])
  const hull=rows.map(r=>profile(...r))
  g.skin(white,hull,-4,true,true)
  // Follow the same cross sections for the lower fairing, racing stripes,
  // headlamp housings and the compound curve of the cab glazing.
  function point(i,j,s,t=.012){
   if(j===8)return [0,hull[i][7][1]+t,hull[i][7][2]]
   const f=Math.floor(j),p=hull[i][f],q=hull[i][f+1],u=j-f
   const x=p[0]+(q[0]-p[0])*u,y=p[1]+(q[1]-p[1])*u
   return [(x+Math.min(1,Math.max(0,7-j))*t)*s,y+Math.max(-1,Math.min(1,j>3?j-4:j-3))*t,p[2]]
  }
  function band(s,c,path,e=0,t=.046){
   for(let j=1;j<path.length;j++){
    const [a,l,h]=path[j-1],[b,v,w]=path[j]
    const pts=[point(a,l,s,t),point(a,h,s,t),point(b,w,s,t),point(b,v,s,t)]
    g.face(c,s===1?pts:pts.reverse(),e)
   }
  }
  for(const s of [-1,1]){
   band(s,0x243849,rows.map((r,i)=>[i,.99,i<2&&end?1.67:2.18]),-4)
   if(!end)continue
   const stripe=[[2,2.81,2.818],[3,2.89,3.24],[4,2.94,3.29],[5,3.004,3.337],[6,3.044,3.392],
    [7,3.102,3.373],[8,3.134,3.337],[9,3.086,3.272],[10,3.062,3.24],[11,3.021,3.205]]
   band(s,blue,stripe,.78)
   band(s,0x2abfbf,stripe.slice(2).map(([i,v])=>[i,v-.102,v-.056]),1.08)
   band(s,shade,[[3,4.573,4.7],[4,4.336,5.51],[5,4.519,5.68],[6,4.911,5.524],[7,5.046,5.12]],-5,.02)
   band(s,tail?0xff1410:0xc2faff,[[3,4.63,4.681],[4,4.61,4.977],[5,4.78,5.031],[6,5.001,5.14]],tail?3.3:5.7,.04)
   for(let i=4;i<=5;i++)g.round(tail?0xff3026:0xe9f9ff,...point(i,5.25,s,.046),.069,.063,.17,4.8)
   // Glazing sweeps around the cab. The central spine stays opaque.
   const edge=[[7,5.06],[8,4.25],[9,3.965],[10,3.984],[11,4.145]]
   for(let j=1;j<edge.length;j++){
    const [a,v]=edge[j-1],[b,w]=edge[j]
    for(let k=3;k<8;k++){
     const l=Math.max(v,k),r=Math.max(v,k+1),h=Math.max(w,k),t=Math.max(w,k+1)
     if(l===r&&h===t)continue
     const pts=[point(a,l,s,.06),point(a,r,s,.06),point(b,t,s,.06),point(b,h,s,.06)]
     g.face(j<4&&k>=4?0x0b2433:shade,s>0?pts:pts.reverse(),-5)
    }
   }
   for(let i=7;i<=10;i++)g.beam(0x243847,point(i,8,s,.072),point(i+1,8,s,.072),.088,.041)
   g.beam(0x223653,point(9,4,s,.057),point(8,5.71,s,.064),.069)
   g.beam(0xb7d4da,point(9,4.841,s,.059),point(10,4.842,s,.059),.04,.031,.77)
   // Forward hatch and coupling cover.
   g.beam(grey,point(3,2.566,s),point(3,4.405,s),.026)
   g.beam(grey,point(2,2.556,s),point(3,2.566,s),.024)
   g.beam(0x8ba9b5,point(1,4.41,s),point(3,4.405,s),.019)
  }
  if(!end)g.block(0x344657,0,2.01,-9.89,2.82,2.93,.48)
  const start=end?-2.02:-9.59,span=9.54-start
  for(const s of [-1,1]){
   const u=s*(width+.008)
   for(const [y,h,c,e] of [[1.526,.245,blue,.83],[1.274,.069,0x23dbce,1.05],[2.416,1.04,shade,-5],[3.012,.052,0xceebff,.96]]){
    g.block(c,u,y,start+span/2,.035,h,span,e)
   }
   for(let j=0;j<(end?7:12);j++){
    const z=8.01-j*1.404,k=(j*7+Number(s>0))%5
    g.block(0x919ba3,u+s*.023,2.43,z,.023,.82,1.16)
    g.block(k===2?0xffc478:0xffe6a8,u+s*.035,2.43,z,.024,.771,1.116,k===2?1.3:1.88)
    g.block(0x76513f,u+s*.045,2.126,z-.29,.028,.193,.318)
    g.block(0xffefce,u+s*.052,2.744,z,.026,.046,1.073,2.53)
    if(k!==1){
     const y=2.444+.037*k
     g.round(0x34404a,u+s*.057,y,z+.124,.045,.146,.11,0,7,4)
     g.round(0x22334b,u+s*.047,y-.344,z+.082,.055,.266,.214,0,6,4)
    }
   }
   const door=z=>{
    g.block(0x546a7b,u+s*.019,1.944,z,.061,2.228,.947)
    g.block(0xc2d6e1,u+s*.045,1.944,z,.043,2.156,.882,-4)
    g.block(shade,u+s*.073,2.42,z,.026,.919,.433,-5)
    g.block(0x4fe0dc,u+s*.079,3.137,z,.034,.122,.499,1.38)
    g.block(blue,u+s*.079,1.525,z,.024,.241,.88,.84)
    g.block(silver,u+s*.082,1.686,z+.336,.024,.213,.057)
   }
   door(8.981);door(start+.537)
   g.block(0x687d8b,s*1.614,.877,start+span/2,.048,.057,span)
   for(let i=0;i<5;i++)g.block(dark,s*1.632,.998,i*.137+3.031,.066,.148,.061)
  }
  for(const z of end?[-3,6.65]:[-6.65,6.65]){
   g.block(dark,0,.393,z,2.51,.49,2.99)
   for(const sign of [-1,1]){
    const a=z+sign*.91
    g.tube(0x1b2532,[-1.28,.329,a],[1.28,.329,a],.129)
    for(const s of [-1,1]){
     g.tube(0x151f29,[.675*s,.328,a],[1.036*s,.328,a],.333,.333,0,12)
     g.tube(0x657480,[1.036*s,.328,a],[1.308*s,.328,a],.158)
    }
   }
  }
  g.block(0x8597a3,0,3.695,3.59,1.43,.197,5.7,-4)
  for(let i=0;i<8;i++)g.block(grey,0,3.803,1.16+i*.166,1.322,.044,.089)
  return g
 }
 const front=car(true).place(cars,'Express cab'),rear=car(true,true).place(cars,'Express tail')
 const coaches=car(false).pool(cars,'Express coaches',number-2)
 const shoe=model()
 for(const s of [-1,1]){
  const x=s*.375
  shoe.block(grey,x,3.737,-2.262,.236,.249,.856)
  shoe.beam(dark,[x,3.827,-2.174],[x,4.282,-.665],.083)
  shoe.beam(grey,[x,4.282,-.665],[x,4.803,-2.088],.074)
 }
 shoe.block(dark,0,4.811,-2.088,1.592,.102,.107)
 const collectors=shoe.pool(cars,'Pantographs',2)
 const p=new T.Vector3(),b=new T.Vector3()
 const xyz=length=>line.at(line.station(length))
 const state={start:0,run:0,dir:1,nose:0,tail:0,pass:0,near:0}
 function update(){
  const {time,local,base}=scene
  district.visible=local>-140&&local<760
  if(!district.visible){scene.glow.value.set(0,0,0,0);state.pass=0;return}
  district.position.z=-base
  const {run,dir,start,age,speed}=scene.line.rail(time)
  const nose=line.arc(dir>0?186:366)+age*speed*dir
  const tail=nose-number*length*dir
  const a=Math.min(nose,tail),z=Math.max(nose,tail)
  const pos=line.arc(Math.max(177,Math.min(552,local)))
  const nearest=Math.max(a,Math.min(z,pos)),hit=Math.max(line.arc(178),Math.min(line.arc(543),nearest))
  const [x,y,h]=xyz(hit),station=-h
  const pass=Number(z>line.arc(176)&&a<line.arc(546))
  const near=pass*scene.line.ramp(42,5,abs(local-station))*scene.line.ramp(34,7,abs(X(local)-x))
  Object.assign(state,{start,run,dir,nose,tail,pass,near,x,y,s:station,phase:(nose-hit)/length})
  scene.windowHeight.value=y+2.43
  scene.glow.value.set(x,station+base,near,.5+.5*cos((nose-hit)*4.475))
  cars.visible=!!pass
  if(!pass)return
  coaches.start();collectors.start()
  for(let j=0;j<number;j++){
   const h=nose-dir*length*(j+.5),end=j===0||j===number-1
   const show=h>line.arc(162)&&h<line.arc(555)
   const obj=j===0?front:rear
   if(end)obj.visible=show
   if(!show)continue
   p.fromArray(xyz(h+6.65*dir));b.fromArray(xyz(h-6.65*dir))
   const yaw=Math.atan2(b.x-p.x,b.z-p.z),pitch=Math.atan2(p.y-b.y,Math.hypot(b.x-p.x,b.z-p.z))
   p.lerp(b,.5)
   if(end){
    obj.rotation.set(j===0?pitch:-pitch,yaw+(j===0?0:pi),0,'YXZ')
    obj.position.copy(p)
   }else{
    const pose=matrix(p.x,p.y,p.z,yaw,pitch)
    coaches.push(pose)
    if(j===2||j===4)collectors.push(pose)
   }
  }
  coaches.end();collectors.end()
 }
 scene.track=line;scene.train=state
 return {update,inspect:()=>({rail:district.visible?{...state}:null})}
}
