// The crossing decks also shelter airborne droplets and the outside
// microphone. Retained water and v48 tyre grip keep their original field.
let elevatedTable50
function coverStreet50(x,at){
 if(!elevatedTable50)return false
 if(at>316&&at<494&&Math.abs(elevatedTable50.x(at)-x)<2.33)return true
 return at>608&&at<655&&Math.abs((x-X(632))*sin(-.22)+(632-at)*cos(-.22))<4.62
}

function buildPuddles50(scene){
 elevatedTable50=scene.track
 const fore=vapour50(scene.root,508,'Side spray'),tail=vapour50(scene.root,144,'Road mist')
 const cloud=new T.BufferGeometry(),cap=4096
 const coords=new T.Float32BufferAttribute(new Float32Array(cap*3),3)
 const colors=new T.Float32BufferAttribute(new Float32Array(cap*4),4)
 cloud.setAttribute('position',coords);cloud.setAttribute('drop50',colors)
 coords.setUsage(T.DynamicDrawUsage);colors.setUsage(T.DynamicDrawUsage)
 const spray=new T.LineSegments(cloud,new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute vec4 drop50;
   varying vec4 pigment;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    pigment=drop50;
   }`,
  fragmentShader:`varying vec4 pigment;
   void main(){gl_FragColor=pigment;
    #include <colorspace_fragment>
   }`
 }))
 spray.frustumCulled=false;spray.name='V50/Tyre droplets';spray.renderOrder=2
 scene.root.add(spray);scene.spray=spray;scene.sideSpray=fore.o
 const point=new T.Vector3(),wheels=['wheel_fl','wheel_fr','wheel_rl','wheel_rr']
 let n=0,bursts=0,maxPool=0,cars=0
 function follower(o,i){
  const at=-o.position.z,v=i===0?scene.velocity:i>2&&!scene.replay?trafficSpeed(o.num):o.userData.wetSpeed
  if(i&&!o.visible||!Number.isFinite(v)||v<6||Math.abs(at-scene.station)>61||o.position.y>hill(at)+.26)return
  const road=localDist(at)
  if(road>2259&&road<2736||weather.surface.shelter(o.position.x,at))return
  const skid=i===0?(scene.replay?scene.replay[3]:slip):0
  const force=clamp(v/48,0,1.31)*(1+Math.min(.644,Math.abs(skid)*1.23))
  const heading=o.rotation.y
  const fx=-sin(heading),fs=cos(heading)
  const {q,wet,time,line}=scene
  if(i>0&&i<=2){
   // Diffuse spray hangs in air longer than the heavy outer crescents.
   // Ease the accumulated opacity of overlapping puffs at speed.
   const count=q?21:8,density=.087*force*wet
   const opacity=density/(1+count*density)
   for(let j=0;j<count;j++){
    const r=line.sample(811+i*31+j),phase=line.wrap(j*.306+time*1.72,1)
    const gap=1.71+phase*(3.23+.206*v)
    const side=sin(j*3.019+1.251*i)*(1+1.536*phase)
    const u=o.position.x-fx*gap+fs*side
    const a=at-fs*gap-fx*side
    const h=hill(a)+.343+phase*(.57+r*1.66)
    tail.add(u,h,-a,.881+phase*2.983,opacity*(1-phase),.438,.609)
   }
  }
  cars++
  const cycles=q===2?72:q?48:32,ages=i===0?(q?11:5):(q?13:5)
  for(const [j,key] of wheels.entries()){
   if(!q&&j>=2)continue
   const tire=o.rig?.wheels[key],side=j%2?1:-1
   if(tire?.userData.load12?.value===0)continue
   if(tire)point.copy(tire.position)
   else point.set(side*.76,.3,j<2?-1.35:1.33)
   point.applyQuaternion(o.quaternion).add(o.position)
   const stamp=time*cycles+2.17*i+1.842*j
   for(let k=0;k<ages;k++){
    const age=(k+line.wrap(stamp,1))/cycles
    const traveled=age*v,ax=point.x-fx*traveled,b=-point.z-fs*traveled
    const inside=streetRoad?.weight(b)>.5
    const depth=inside?streetRoad.retention(ax,b):poolDepth(ax,-b)
    const pool=depth*wet
    maxPool=Math.max(maxPool,pool)
    if(pool<.229)continue
    const flow=line.ramp(.229,.891,pool)*force
    const seed=401+i*7+j*717+Math.floor(stamp)-k
    const random=line.sample(seed)
    const bend=age*age*2.74
    const value=(1.74+random*3.16+1.62*flow)*force
    const fast=.209*v*age,wide=side*(.04+value*age)
    const sx=ax+fx*fast+fs*wide,ss=b+fs*fast-fx*wide
    const ground=hill(ss),y=ground+.057+(1.15+1.97*random)*age*flow-bend
    const fade=(1-age*cycles/ages)**.67
    if(y<ground)continue
    if(k<2)bursts++
    fore.add(sx,y,-ss,.083+age*(1.214+random*.77),.161*flow*fade,.605,.765)
    if(!q)continue
    const count=Math.floor(2.84*flow+1.38)
    for(let d=0;d<count&&n+2<=cap;d++){
     const u=line.sample(seed+89+d*67),r=line.sample(seed+75+d*37)
     const vx=fx*v*.218+fs*side*(3.11+u*7.42)*force
     const vz=fs*v*.218-fx*side*(3.11+u*7.42)*force
     const vy=(.718+r*3.912)*flow
     const h=ground+.049+age*(vy-4.905*age)
     if(h<=ground)continue
     const x=ax+age*vx,a=b+age*vz,dt=.0023+.0029*u
     coords.setXYZ(n,x,h,-a)
     coords.setXYZ(n+1,x+vx*dt,h+(vy-9.81*age)*dt,-a-vz*dt)
     const opacity=flow*fade*(.178+.245*r)
     colors.setXYZW(n,.642,.821,1,opacity)
     colors.setXYZW(n+1,.361,.626,.814,opacity*.071)
     n+=2
    }
   }
  }
 }
 function update(){
  n=bursts=maxPool=cars=0
  if(scene.wet>.069){
   for(let i=0;i<3;i++)follower(fleet[i],i)
   if(trafficRoot.visible)for(const [i,o] of traffic.entries())follower(o,i+3)
  }
  fore.end();tail.end()
  spray.visible=n>0;cloud.setDrawRange(0,n)
  if(n)coords.needsUpdate=colors.needsUpdate=true
 }
 return {update,inspect:()=>({water:{cars,maxPool,bursts,drops:n/2,fans:fore.o.visible?fore.o.geometry.drawRange.count:0,
  wakes:tail.o.visible?tail.o.geometry.drawRange.count:0}})}
}
