"""WebGL and race checks for the Priora slice. Run from alfa-drift."""
import json
from fleet_review import webgl, page_for

SCENARIO = r"""q=>{
 const check=(v,desc)=>{if(!v)throw Error(desc+' / '+[q,clock,d,damage])}
 const eps=(a,b)=>Math.abs(a-b)<1e-6
 if(sfx)$('sound').click()
 const start=()=>{
  begin(0);clock=1;speed=36;d=42;bot=[118,151];x=0
  put(hero,d,x,0);race(0);camera(clock)
 }
 start()
 const r=hero.rig.damage49,l=Damage49.ledger
 check(r&&r.level===q,'wrong rig')
 check(!r.u.count49.value&&!l.marks.length,'dirty start')
 const gl=R.getContext(),lights=drivingLights
 const material=new T.ShaderMaterial({
  uniforms:lights.uniforms,depthTest:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:lights.glsl+`
   void main(){
    vec3 p=vec3((gl_FragCoord.x-200.5)*.01,0.,r3Bulbs[0].z-7.);
    gl_FragColor=vec4(.5*r3Project(p,0,0.),.5*r3Project(p,1,0.),.4*r3Beam(p),1.);
   }`
 })
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),material)
 plane.frustumCulled=false
 const target=new T.WebGLRenderTarget(401,1,{depthBuffer:false}),pixels=new Uint8Array(401*4)
 function beam(){
  const before=R.getRenderTarget()
  R.setRenderTarget(target);R.render(plane,C)
  R.readRenderTargetPixels(target,0,0,401,1,pixels);R.setRenderTarget(before)
  return [0,1].map(j=>pixels.reduce((n,v,i)=>n+(i%4===j?v:0),0))
 }
 // Actual wall path, independent of the directed comparison film.
 x=-8.02;speed=51;keys={KeyW:1,KeyA:1};race(1/60);camera(clock)
 const railGap=()=>shoulder492.outer(footprint492.pose(3,X(d)+x,d,slope(d)+angle+chassis48.pivot),-1).gap
 const firstGap=railGap()
 check(!damage&&!l.marks.length&&firstGap>.28&&firstGap<.37,'clean approach '+firstGap)
 let railStep=1
 while(railStep<15&&!damage){
  race(1/60);railStep++
  check(railGap()>=-.0001,'rail penetration')
 }
 camera(clock)
 check(contact492.events.filter(e=>e.type==='rail'&&e.first===0).length===1,'rail event')
 check(damage>0&&l.marks.length===1&&l.marks[0].k===0,'left rail')
 const dent=l.marks[0].e
 check(Damage49.zones.panel[4]===0&&hero.rig.paint.userData.scuff.value===0,'global scuff')
 clock+=1;crash(.51,.72,true,'wall',-1.42)
 check(l.marks[0].e>dent&&l.marks.length===1,'repeat')
 const first={...l.marks[0]},at=clock
 clock+=1;crash(.75,.28,false,'nose',2.08,null,-.55)
 check(l.marks.length===2&&l.marks[1].k===11&&JSON.stringify(first)===JSON.stringify(l.marks[0]),'lost contact')
 const second=clock
 clock+=1;crash(.94,.28,false,'nose',-2.08,null,-.53)
 clock+=.62;camera(clock)
 check(l.marks.length===3&&damage>.5,'front impact')
 const captured=damage
 const past=[0,at,second,clock].map(t=>{r.playback(t,24);return r.u.count49.value})
 check(String(past)==='0,1,2,3','history '+past)
 check(eps(damage,captured)&&l.marks.length===3,'playback mutated the race')
 const serve=(pit)=>{
  d=pit+61;x=12.4;angle=0;speed=12;rules.service()
  d=pit+82;put(hero,d,x,0);rules.service()
  const t=clock,before=damage,peak=l.marks[0].e
  const samples=[]
  for(let i=0;i<120;i++){
   clock=t+i/60;rules.service()
   check(rules.servicing&&speed===0&&damage===before,'early repair')
   if(i%10===0){camera(clock);samples.push(r.u.dents49.value[0].w)}
  }
  for(let j=1;j<samples.length;j++)check(samples[j]<=samples[j-1]+1e-6,'reverse repair')
  clock=t+2;rules.service();camera(clock)
  check(!rules.servicing&&eps(damage,Math.max(0,before-.5)),'wrong repair amount')
  if(damage)check(eps(l.marks[0].e,peak*damage/before),'lost residual dent')
  return [before,damage,samples]
 }
 const partial=serve(328)
 check(l.marks.length===3&&damage>0,'partial wipe')
 clock+=15
 const full=serve(1912)
 check(!l.marks.length&&!r.u.count49.value&&r.light.every(v=>v===1),'incomplete full repair')
 start()
 // Flat section and a common optical axis for the two separate GLSL beams.
 function optics(){
  put(hero,20,0,0);hero.rotation.set(0,0,0);hero.rig.shell.rotation.set(0,0,0)
  speed=20;clock+=.8;camera(clock);return beam()
 }
 const clean=optics(),base=lights.right.intensity
 check(clean.every(v=>v>1000),'unlit control '+clean)
 crash(.96,.75,false,'nose',-2.08,null,-.6)
 const left=optics()
 check(!left[0]&&eps(left[1],clean[1])&&lights.lamp.intensity===0&&base>0&&lights.right.intensity===base,'light leak '+[left,clean,lights.lamp.intensity,lights.right.intensity])
 for(view=0;view<3;view++){camera(clock);instruments(clock);check(String(beam())===String(left),'changed camera')}
 view=0;speed=24
 crash(.91,.77,false,'nose',-2.08,null,-.57)
 clock+=.08;camera(clock)
 check(!!r.loose[0]===!!q,'quality gate')
 const detached=!!r.loose[0]
 if(q){
  for(let n=0;n<60;n++){clock+=1/60;Damage49.update()}
  check(r.loose[0].bounces>0,'no road contact')
 }
 start()
 check(!r.loose[0]&&!r.rails[0].visible&&r.u.count49.value===0&&damage===0,'restart')
 crash(.95,-.74,false,'nose',-2.08,null,.56)
 const right=optics()
 check(!right[1]&&right[0]===clean[0],'wrong side')
 // Approach car 34 before contact. The old zero-time sample on 4970 m
 // started with its centre two metres behind the player's position.
 $('lap2').click()
 const pass=x0=>{
  start();d=4961.5;x=x0;view=1;speed=51;clock=33.5;angle=move=0;bot=[d+21,d+38]
  keys={KeyW:1}
  let trafficHits=0
  for(let i=0;i<20;i++){
   race(1/60)
   trafficHits+=contact492.events.filter(e=>e.first===0&&e.type==='traffic').length
   if(trafficHits)break
  }
  check(x0>0?trafficHits===1&&Math.abs(d-4970)<1.5:!trafficHits,'district contact '+[x0,trafficHits,d])
  race(0);camera(clock)
  const initial=[lastCollision,damage,lights.lamp.intensity,lights.right.intensity]
  clock+=.62;camera(clock)
  return [...initial,lights.lamp.intensity,lights.right.intensity]
 }
 const clear=pass(-1.14),struck=pass(1.14)
 check(clear[1]===0&&clear[4]===clear[5]&&clear[4]>0,'clear lane '+clear)
 check(struck[0]===34&&struck[1]>0&&struck[4]===clear[4]&&struck[5]===0,'oncoming '+struck)
 check(!gl.isContextLost()&&!gl.getError(),'WebGL')
 plane.geometry.dispose();material.dispose();target.dispose()
 return {q,firstGap,railStep,partial,full,past,clean,left,right,detached,clear,struck}
}"""

def check_remount(page):
    initial = page.evaluate("""()=>{
      begin(0);clock=5;d=175;x=-4;speed=32;bot=[255,310];race(0)
      crash(.96,.75,false,'nose',-2.08,null,-.6)
      crash(.95,.75,false,'nose',-2.08,null,-.62)
      clock+=.62;camera(clock)
      window.rig49=()=>{
        camera(clock)
        const r=hero.rig.damage49
        return [r.level,damage,r.u.count49.value,r.u.dents49.value[0].w,
          r.light[0],r.light[1],!!r.loose[0],R.getContext().getError()]
      }
      return rig49()
    }""")
    assert initial[2] == 1 and initial[4:]==[0,1,True,0], initial
    for level in [0,1,2]:
        page.evaluate("""q=>{
            $('worldDetail').value=String(q)
            $('worldDetail').dispatchEvent(new Event('change'))
        }""", level)
        page.wait_for_function("""q=>collection.level===q && metro.quality===q &&
            !collection.previewBase && !collection.cabinPending && !collection.trimPending""",
            arg=level, polling=60, timeout=60000)
        actual=page.evaluate("rig49()")
        assert actual==[level]+initial[1:],(level,initial,actual)
    print('PASS graphics 2-0-1-2', initial, flush=True)


def check_tape(page):
    result=page.evaluate("""()=>{
      begin(0);clock=2;d=40;speed=19;bot=[153,231];x=1.1;keys={}
      const r=hero.rig.damage49
      for(let i=0;i<200;i++){
        if(i===33)crash(.45,.7,true,'wall',-1.42)
        if(i===88)crash(.95,.75,false,'nose',-2.08,null,-.6)
        if(i===113)tape43.candidate('V49',clock,2000)
        if(i===142)crash(.91,.74,false,'nose',-2.08,null,-.6)
        race(1/60)
        if(i%5===0)camera(clock)
      }
      tape43.lock()
      const state=()=>[damage,Damage49.ledger.marks.length,r.loose[0].track.count,
        r.loose[0].age,r.loose[0].bounces,r.strain[0]]
      const before=state()
      const count=[.05,.74,1.66,2.77].map(t=>{
        const f=tape43.seek(t)
        return [r.u.count49.value,r.u.front49.value.elements[13]<-50, f[0],r.light[0]]
      })
      const sample=t=>{
        tape43.seek(t)
        const m=r.u.front49.value
        hero.rig.shell.updateWorldMatrix(true,false)
        return new T.Vector3(0,.217,-2).applyMatrix4(m).applyMatrix4(hero.rig.shell.matrixWorld).toArray()
      }
      const trace=[sample(2.77),sample(2.57),sample(.05),sample(2.77)]
      tape43.pose(tape43.finish)
      const after=state()
      return {count,before,after,trace,frames:tape43.count,gl:R.getContext().getError()}
    }""")
    print('Tape',result,flush=True)
    assert [v[0] for v in result['count']]==[0,1,2,2],result
    assert not any(v[1] for v in result['count']),result
    a,b,_,again=result['trace']
    assert a==again and abs(a[0]-b[0])>.1 and 2<result['before'][2]<=96,result
    assert result['gl']==0 and result['before']==result['after'], result
    print('PASS tape',result['frames'],flush=True)


if __name__ == '__main__':
    with webgl() as (browser, url):
        for level in range(3):
            with page_for(browser, url, level, 3) as page:
                page.wait_for_function(
                    'q=>collection.level===q&&!collection.cabinPending&&!collection.trimPending',
                    arg=level, polling=100)
                print('PASS', json.dumps(page.evaluate(SCENARIO, level)), flush=True)
                if level==2:
                    check_remount(page)
                    check_tape(page)
