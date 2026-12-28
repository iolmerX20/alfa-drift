// Continuous safety rails stay in place. These maintenance passages use
// their own openings in the R9 lining and in the concrete behind it.
const serviceTunnels50=[[5,1],[15,-1],[24,1],[36,-1],[44,1],[55,-1]]
function serviceSide50(i,side){return serviceTunnels50.some(v=>v[0]===i&&v[1]===side)}

function buildMetro50(scene){
 if(!route9?.incoming50)return {update(){}}
 const {model,matrix}=scene.kit,{lamps,axes}=route9.incoming50
 const group50=group(route9.tube),spurs=[],sources=[]
 group50.name='V50/Metro service routes'
 const metal=0x9eacb4,cement=0x6a7579,dark=0x1d2b37,steel=0x405462
 const amber=0xff9a22,white=0xeaf9ff,cyan=0x89e2fd,red=0xff3822
 const impeller=model()
 for(let n=0;n<8;n++){
  const a=pi*.25*n
  const p=(a,r,z)=>[cos(a)*r,sin(a)*r,z]
  impeller.face(metal,[p(a,.13,.027),p(a+.324,.816,.039),p(a+.85,.78,-.146),p(a+.718,.143,-.042)])
  impeller.beam(steel,p(a,.13,.027),p(a+.324,.816,.039),.048,.043)
 }
 impeller.round(0x5e7181,0,0,.066,.247,.247,.171,0,16,6)
 const fans=impeller.pool(group50,'Ventilators',6),wheel=new T.Matrix4(),v=new T.Vector3(),bearing=new T.Vector3()
 for(const [index,[i,s]] of serviceTunnels50.entries()){
  const a=2256+8*i+4
  const booth=group(group50),m=districtFrame(a,s,10.64,0,0,4)
  booth.name='V50/Service '+a
  booth.matrixAutoUpdate=false;booth.matrix.copy(m)
  const g=model(),room=index%2===1,beam=room?0xffdda7:cyan
  // Follow the line of sight forward beyond the reveal. A plain black
  // hole would disappear as soon as the player looked along the track.
  const path=(x,y,k)=>[x-s*Math.max(0,k-.56)*(room?.124:1.04),y,-k]
  const depth=room?6.86:15.64
  g.block(steel,0,7.218,-.661,8.059,3.763,1.76)
  g.block(dark,0,5.888,-.206,8.068,.873,.904)
  g.block(beam,0,5.596,.265,7.446,.082,.054,2.38)
  for(const q of [-1,1]){
   const x=q*3.828
   g.block(steel,x,2.899,-.56,.406,5.31,1.544)
   g.block(metal,x,2.884,.221,.393,5.04,.132)
   g.block(amber,x,3.023,.298,.324,4.59,.07,1.03)
   for(let j=0;j<7;j++)g.block(dark,x,1.008+j*.644,.334,.386,.267,.033,0,0,0,-.469)
   g.face(cement,[path(x,.19,0),path(x,.19,depth),path(x,5.66,depth),path(x,5.66,0)])
   g.beam(beam,path(q*2.347,.466,0),path(q*2.347,.466,depth),.101,.043,1.135)
   for(let j=0;j<3;j++){
    const y=4.11+j*.328
    g.beam(j===1?0x2a98ad:metal,path(x*.91,y,.17),path(x*.91,y,depth),.164,.164)
   }
  }
  for(const y of [.412,5.46])g.face(y>1?dark:0x263645,[path(-3.92,y,-.066),path(3.92,y,-.066),path(3.92,y,depth),path(-3.92,y,depth)])
  for(let k=1.1;k<depth;k+=2.79){
   const [u,,z]=path(0,0,k)
   g.block(steel,u,5.386,z,7.852,.177,.23)
   g.block(beam,u,5.249,z,4.663,.092,.218,2.64)
   for(const q of [-1,1]){
    g.block(steel,u+3.474*q,2.84,z,.164,4.97,.343)
    g.block(beam,u+3.355*q,2.744,z,.074,2.667,.105,1.47)
    g.block(amber,u+2.42*q,.952,z,.212,1.072,.226)
    g.block(white,u+2.42*q,1.292,z,.226,.103,.238,1.38)
   }
  }
  g.block(steel,...path(0,2.82,depth),7.915,5.43,.284)
  if(room){
   for(const j of [-2,0,2]){
    g.block(0x51677b,j-.79*s,1.049,-5.195,1.978,1.236,1.454)
    g.block(dark,j-.79*s,2.325,-5.76,1.632,1.111,.233)
    g.block(j?0x397491:0x448483,j-.79*s,2.319,-5.621,1.553,1.007,.043,1.054)
    for(let n=0;n<6;n++)g.block(n===3?red:cyan,j-.858*s,2.633-n*.129,-5.595,.864+.32*sin(4*n),.044,.027,1.342)
   }
   for(let j=-1;j<2;j++)g.block(metal,j*2.264,2.87,-.481,.101,4.977,.106)
   for(const j of [1.341,3.723])g.block(metal,0,j,-.468,7.511,.14,.164)
   g.block(0x275e74,0,.81,-.478,7.582,1.071,.198)
  }else{
   // A gated service drive, not a lane available to racers.
   g.block(steel,0,.643,.276,7.494,.363,.149)
   for(let j=-5;j<=5;j++)g.block(j%2?white:red,j*.613,1.265,.184,.619,.208,.196,.91)
   for(const q of [-1,1])g.block(amber,3.288*q,.918,.119,.404,1.229,.394)
  }
  const centre=[s*2.158,4.142,-.336]
  g.round(dark,...centre,1.064,1.064,.092,0,24,5)
  for(let n=0;n<24;n++){
   const x=pi*n/12
   g.block(metal,centre[0]+cos(x)*.935,centre[1]+sin(x)*.935,-.114,.149,.27,.468,0,0,0,x)
  }
  for(let n=-4;n<=4;n++)g.block(steel,centre[0]+n*.184,centre[1],.159,.027,2*Math.sqrt(.826-n*n*.034),.055)
  const frame=m.clone().multiply(new T.Matrix4().makeTranslation(centre[0],centre[1],-.105))
  g.place(booth,'Branch '+a)
  spurs.push({booth,frame,a,s,room})
 }
 function update(){
  for(const h of lamps)h.w=0
  sources.length=0
  group50.visible=!!(route9.ready&&route9.root.visible&&route9.tube.visible)
  if(!group50.visible)return
  const base=-route9.root.position.z,at=scene.station-base
  fans.start()
  for(const [j,{booth,frame,a,s}] of spurs.entries()){
   booth.visible=a>at-87&&a<at+181
   if(booth.visible){
    const t=scene.time*(s>0?1:-1)
    const phase=t*(5.17+.541*j)
    fans.push(wheel.multiplyMatrices(frame,matrix(0,0,0,0,0,phase)))
   }
  }
  fans.end()
  if(!trafficRoot.visible)return
  for(const [i,o] of traffic.entries()){
   if(!o.visible||!o.rig)continue
   const gap=-o.position.z-scene.station
   if(gap< -17||gap>147)continue
   o.rig.shell.updateWorldMatrix(true,false)
   const frame=o.rig.shell.matrixWorld
   v.set(0,i===1?.598:.529,i===0?-2.105:i===1?-1.926:-2.245).applyMatrix4(frame)
   bearing.set(0,0,-1).transformDirection(frame)
   const h=o.userData.beams49
   const intensity=j=>h?.[j]?Math.min(1,h[j][0].opacity/Math.max(.001,h[j][2])):1
   const power=intensity(0)+intensity(1)
   if(power<=.001)continue
   lamps[i].set(v.x,v.y,v.z,power*.5)
   axes[i].set(bearing.x,bearing.z,(intensity(1)-intensity(0))*.538,h?.[0]?.[0].color.b??1)
   sources.push([i,...lamps[i].toArray(),...axes[i].toArray()])
  }
 }
 return {update,inspect:()=>({metro:group50.visible?{fans:fans.o.count,beams:sources.slice()}:null})}
}
