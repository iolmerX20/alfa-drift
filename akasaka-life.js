// Public gardens and hotel forecourts between the R10 office entrances.
// Keep every bank entrance, timing board, footbridge pier and the last
// approach to the finish clear, including on the offset advertising grid.
function buildGardens50(scene){
 const {kit}=scene,{model,matrix}=kit,street=group(scene.root)
 street.name='V50/Ginkgo avenue'
 const wood=model(),leaves=model(),lamp=model()
 const pick=timetable50(5219).sample
 const gold=[0x83924a,0xc0a256,0x72873d,0xc3b360,0xe1b75c,0xeabf67,0xd19841]
 const fade=0x202c37,stone=0x505e63,shell=0xa99a7c
 wood.block(stone,0,.105,0,1.3,.21,1.66)
 wood.block(0x282e2d,0,.217,0,1.201,.032,1.471)
 wood.block(0x43332a,0,1.472,0,.154,2.52,.153)
 wood.block(0x504136,.065,2.94,0,.103,2.56,.092,0,0,.026,-.066)
 for(const s of [-1,1]){
  wood.block(shell,s*.632,.128,0,.05,.106,1.59)
  wood.block(0xffc867,s*.66,.142,0,.04,.021,1.604,1.23)
  wood.block(fade,s*.233,.804,0,.071,1.196,.071)
  wood.beam(0x513129,[s*.233,.989,0],[0,1.4,0],.053)
 }
 for(let j=0;j<20;j++){
  const a=j*2.39996,u=j/20,r=1.169-.767*u+.166*pick(j+1)
  const x=r*cos(a),z=r*sin(a),h=2.592+u*1.958+.173*sin(j)
  const bend=[x*.45,h-.288,z*.45]
  wood.beam(0x564738,[0,h-.95,0],bend,.057,.046)
  wood.beam(0x705038,bend,[x,h,z],.033,.036)
  // Underlying crown is kept in the low tier. The fine fans and their
  // split blade tips are a second inexpensive instanced draw on High.
  const tone=gold[(j+3)%5]
  wood.round(tone,x*.748,h+.157,z*.748,.405-u*.101,.391,.397,-3,7,4)
  for(let n=0;n<29;n++){
   const k=j*73+n,b=pick(k+22)*6.283,off=pick(k+81)*.54
   const fx=x*.771+off*cos(b),fz=z*.773+off*sin(b),fy=h+.15+.403*sin(2.4*n)
   const theta=a+n*1.931,ct=cos(theta),st=sin(theta)
   const dx=.122+.061*pick(k+49),dy=.129+pick(k+53)*.098
   const blade=(r,w)=>[fx+dx*(ct*w+.742*st*r),fy+r*dy,fz+dx*(-st*w+.742*ct*r)]
   const c=gold[(k+3)%7]
   leaves.face(c,[blade(0,0),blade(.444,-1),blade(.912,-.683),blade(1,-.104),blade(.794,0)],-2)
   leaves.face(c,[blade(0,0),blade(.794,0),blade(1,.11),blade(.94,.572),blade(.512,1)],-2)
  }
 }
 lamp.block(0x18202d,0,.097,0,2.763,.184,6.11)
 for(const s of [-1,1]){
  lamp.block(0xa18661,s*1.33,.183,0,.135,.087,6.125)
  lamp.block(0xffdc98,s*1.35,.206,0,.115,.049,5.92,1.939)
  lamp.block(0x96673f,0,.143,s*3.06,2.799,.119,.08)
 }
 const exhibits=[[2762,1],[2779,-1],[2814,-1],[2858,1],[2884,1],[2934,-1],[2953,1],[2974,1],[2998,1]]
 // At the last bend a low cockpit can already see the finish through
 // the left-hand gap. Keep the final 200 m on the inside of the turn open.
 const alleys=[
  [1,[2747,2754,2771,2780,2785,2851,2866,2875,2910,2917,2927,2934,2942,2963,2985,3007,3016,3027]],
  [-1,[2747,2756,2766,2773,2788,2796,2805,2823,2832,2853,2860,2868,2877,2885,2894,2924,2943,2955,2963,2980,2990]]
 ]
 // Plant once, with a different silhouette on either side of the road.
 // Keep the pots parallel to the kerb, turning alternate trees half a turn.
 // Trunk, crown and leaf detail share exactly the same transform on both laps.
 const avenue=alleys.flatMap(([side,locations])=>locations.map((at,i)=>{
  const key=at+side*919,a=at+.92*(pick(key)-.5)
  const w=.852+.176*pick(key+71),h=.842+.19*pick(key+117)+.065*(i%2)
  const yaw=(i%2)*pi+.68*(pick(key+313)-.5)-slope(a)
  return [a,matrix(X(a)+side*11.825,hill(a)+.104,-a,yaw,0,0,w,h,1.883-w).clone()]
 }))
 const trees=wood.pool(street,'Ginkgo',40),fans=leaves.pool(street,'Fan leaves',30)
 const stands=lamp.pool(street,'Arrival lights',10)
 const coupe=trafficShape50(kit,'coupe')
 for(let j=-6;j<=6;j++)coupe.block(0x889699,j*.061,.496,-2.372,.026,.172,.037,.64)
 const cars=coupe.pool(street,'Gran turismo',10)
 const lifts=cityLift50(kit).pool(street,'Akasaka lifts',5)
 const lift=new T.Matrix4()
 const paint=[0xd4aa6d,0x173637,0xe7eeed,0x542124,0x2a3146,0xcacdd2]
 function update(){
  const {station,q}=scene
  const base=station>4800?LAP:0,at=station-base
  street.visible=!!(route10?.ready&&at>2512&&at<3140)
  if(!street.visible)return
  street.position.z=-base
  trees.start();fans.start();stands.start();cars.start()
  const nearby=(a,range=157)=>a-at<range&&a-at> -53
  for(const [a,m] of avenue)if(nearby(a)){
   trees.push(m)
   if(q&&nearby(a,q===2?89:56))fans.push(m)
  }
  for(const [i,[a,s]] of exhibits.entries())if(nearby(a)){
   const dir=-slope(a)+(i%3===0?0:pi)
   const x=X(a)+s*12.652,h=hill(a)+.099
   stands.push(matrix(x,h,-a,dir))
   cars.push(matrix(x,h+.192,-a,dir+.111*s,.0,0,1.058,.936,1.11),paint[i%paint.length])
  }
  lifts.start()
  if(q)for(const {a,m} of route10.lifts50||[])if(nearby(a,104)){
   const f=scene.line.wrap(scene.time*.065+scene.line.sample(1371+a),1)
   const level=scene.line.ramp(.095,.438,f)*(1-scene.line.ramp(.597,.938,f))
   lifts.push(lift.multiplyMatrices(m,matrix(0,6.135*level,0,-pi/2)))
  }
  trees.end();fans.end();stands.end();cars.end();lifts.end()
 }
 return {update,inspect:()=>({gardens:street.visible?{trees:trees.o.count,fans:fans.o.count,cars:cars.o.count,lifts:lifts.o.count}:null})}
}
