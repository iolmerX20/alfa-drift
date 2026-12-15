"""Measure the live GLSL beam and track both lenses through all seven cabins."""
import json
from fleet_review import webgl, page_for

MEASURE = r"""()=>{
 const gl=R.getContext(),lights=drivingLights,u=lights.uniforms
 function check(ok,reason){if(!ok)throw Error(reason+' / '+choice+' / '+d)}
 // Read a cross section of the actual light function on a flat, dry road.
 // Keep per-lamp contributions in red/green, combined intensity in blue.
 const target=new T.WebGLRenderTarget(401,3,{depthBuffer:false})
 const plane=new T.PlaneGeometry(2,2),material=new T.ShaderMaterial({
  uniforms:u,depthTest:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:lights.glsl+`
   void main(){
    float z=gl_FragCoord.y<1.?7.:gl_FragCoord.y<2.?19.:40.;
    vec3 p=vec3((gl_FragCoord.x-200.5)*.01,0.,r3Bulbs[0].z-z);
    gl_FragColor=vec4(.5*r3Project(p,0,0.),.5*r3Project(p,1,0.),.4*r3Beam(p),1.);
   }`
 })
 const quad=new T.Mesh(plane,material),pixels=new Uint8Array(401*3*4)
 quad.frustumCulled=false
 function sample(){
  const before=R.getRenderTarget()
  R.setRenderTarget(target);R.render(quad,C)
  R.readRenderTargetPixels(target,0,0,401,3,pixels)
  R.setRenderTarget(before)
  check(!gl.isContextLost()&&!gl.getError(),'beam readback')
 }
 function section(id){
  hero.position.set(0,0,0);hero.rotation.set(0,0,0)
  const {shell}=hero.rig
  shell.position.set(0,0,0);shell.rotation.set(0,0,0)
  for(const other of [...traffic,...fleet.slice(1)])other.visible=false
  lights.update();sample()
  const at=(i,row=0,c=2)=>pixels[4*(401*row+i)+c]
  const peak=(lo,hi,row=0)=>{
   let best=lo
   for(let i=lo+1;i<=hi;i++)if(at(i,row)>at(best,row))best=i
   return best
  }
  const left=peak(0,199),right=peak(201,400)
  const contrast=at(200)/Math.min(at(left),at(right)),overlap=at(200,1)/at(peak(0,400,1),1)
  check(left<138&&right>262&&at(left)>90&&at(right)>90,'missing two near pools')
  check(contrast>.15&&contrast<.66&&overlap>.84,'near separation and distant overlap '+contrast+' / '+overlap)
  check(!at(peak(0,400,2),2),'range')
  const near=at(left,0,0),other=at(right,0,1)
  check(at(left,0,1)<near*.18&&at(right,0,0)<other*.18,'wrong-side projector')
  u.r3Blockers.value[0].set(-.3,.3,3,1)
  sample()
  check(at(left,0,0)<near*.05&&at(right,0,1)===other,'independent shadows')
  lights.update()
  return {id,spacing:2*hero.rig.details.projector.x,nearSpacing:(right-left)*.01,contrast,overlap}
 }
 // Use the rendered glass centres as an independent coordinate reference.
 // The R5 dipped lamps are part of the Priora mesh rather than instances.
 function centre(shell,side){
  if(shell.userData.stop5)return new T.Vector3(side*.652,.491,-2.096)
  const caps=shell.getObjectByName('Projector lenses'),matrix=new T.Matrix4(),v=new T.Vector3()
  for(let i=side<0?0:1;i<caps.count;i+=2){
   caps.getMatrixAt(i,matrix);v.add(new T.Vector3().setFromMatrixPosition(matrix))
  }
  return v.multiplyScalar(2/caps.count)
 }
 function mounted(side,i){
  const shell=hero.rig.shell,p=shell.localToWorld(centre(shell,side))
  const lamp=i?lights.right:lights.lamp,b=u.r3Bulbs.value[i]
  check(p.distanceTo(lamp.position)<.00001&&p.distanceTo(b)<.00001&&b.w===side,'detached lamp '+side)
  check(lamp.intensity>0&&lamp.target.position.distanceTo(p)>.99,'disabled projector')
  check(asphalt.uniforms.r3Bulbs===u.r3Bulbs&&streetLight.uniforms.r3Head===u.r3Head,'unshared light')
 }
 const result=[],models=/\.(?:glb|pack|bin)(?:[.?]|$)/
 const requests=()=>performance.getEntriesByType('resource').filter(r=>models.test(r.name)).length
 const initial=requests()
 for(let id=0;id<7;id++){
  menu();garageView(false);choose(id);$('lap2').click();begin(0)
  check(hero.rig.index===id,'incorrect model')
  result.push(section(id))
  for(const [a,turn] of [[177,0],[970,.26],[1550,-.17],[2390,0],[4750,.19]]){
   view=1;d=a;clock=34;speed=32;x=1.14;angle=turn;move=0;bot=[a+25,a+48]
   race(0);put(hero,d,x,turn);driveWheels(hero,d,-.18*turn)
   const shell=hero.rig.shell
   shell.rotation.set(-.024,0,.048);shell.position.y=id===5?.18:.016
   camera(clock);mounted(-1,0);mounted(1,1)
   const pose=()=>JSON.stringify([u.r3Head.value,...u.r3Bulbs.value])
   const seat=pose()
   view=0;camera(clock);mounted(-1,0);mounted(1,1)
   check(pose()===seat,'light followed camera')
   check(!gl.getError()&&!gl.isContextLost(),'WebGL')
  }
 }
 check(requests()===initial,'late model request')
 menu();lights.update();sample()
 check(!lights.lamp.intensity&&!lights.right.intensity&&
       pixels.every((v,i)=>i%4===3||!v),'garage spill')
 target.dispose();material.dispose();plane.dispose()
 return result
}"""

if __name__ == '__main__':
    with webgl() as (browser, url):
        for profile in (2, 1, 0):
            with page_for(browser, url, profile, 3) as page:
                print(json.dumps(dict(profile=profile, cars=page.evaluate(MEASURE))), flush=True)
