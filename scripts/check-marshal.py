"""Stationary marshal, grip, flag clearance and wind on a served race.html."""
import base64
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.webkit.launch() if os.environ.get('WEBKIT') else pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    page = browser.new_page(viewport=dict(width=800, height=450))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    quality=int(os.environ.get('QUALITY',0))
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','_q_')
      localStorage.setItem('midnight-model','3')""".replace('_q_',str(quality)))
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    ev = page.evaluate
    page.wait_for_function("""typeof collection!=='undefined'&&collection?.level===_q_
        &&models[2]&&!bootMenu.loading""".replace("_q_",str(quality)), polling=80, timeout=90000)
    assert ev('staging.ready'), errors
    ev('garageView(false);choose(3);begin()')
    stats=ev("""()=>{
      const {rig,pivot,flag}=staging, v=new T.Vector3(),w=new T.Vector3()
      const a=flag.geometry.attributes.position
      const feet=[rig.BootL,rig.BootR].map(o=>o.getWorldPosition(new T.Vector3()))
      const hair=rig.Pony.geometry.attributes.position,rest=hair.array.slice()
      let slip=0,grip=0,low=10,reach=0,sway=0,flutter=0,top=0,bottom=0
      const eye=rig.Head.getObjectByName('GazeL')
      const left=rig.HandL
      let closed=1,open=0,minGaze=1,maxGaze=-1,faceGap=10,handGap=10
      const center=new T.Vector3(),p=new T.Vector3(),rot=new T.Quaternion(),euler=new T.Euler()
      for(let i=-384;i<=90;i++){
        staging.signal(i/60);girl.updateMatrixWorld(true)
        for(const [j,o] of [rig.BootL,rig.BootR].entries())
          slip=Math.max(slip,feet[j].distanceTo(o.getWorldPosition(v)))
        grip=Math.max(grip,pivot.getWorldPosition(v).distanceTo(rig.Staff.getWorldPosition(w)))
        rig.Head.localToWorld(center.set(0,.1,.049))
        const yaw=euler.setFromQuaternion(rig.Head.getWorldQuaternion(rot),'YXZ').y
        minGaze=Math.min(minGaze,yaw)
        maxGaze=Math.max(maxGaze,yaw)
        handGap=Math.min(handGap,left.getWorldPosition(v).distanceTo(rig.HandR.getWorldPosition(w)))
        closed=Math.min(closed,eye.scale.y)
        if(i===-120)open=eye.scale.y
        for(let j=0;j<hair.array.length;j+=3)sway=Math.max(sway,Math.abs(hair.array[j]-rest[j]))
        for(let j=0;j<a.count;j++){
          p.fromBufferAttribute(a,j).applyMatrix4(flag.matrixWorld)
          faceGap=Math.min(faceGap,center.distanceTo(p))
          v.fromBufferAttribute(a,j).applyMatrix4(pivot.matrix)
          low=Math.min(low,v.y)
          if(i>=30)reach=Math.max(reach,v.x)
        }
        if(i===-120)top=pivot.localToWorld(v.set(0,1,0)).y
        if(i===30)bottom=pivot.localToWorld(v.set(0,1,0)).y
        if(i===-165)flutter=a.getZ(32)
        if(i===-115)flutter=Math.abs(flutter-a.getZ(32))
      }
      return {slip,grip,low,reach,sway,flutter,top,bottom,faceGap,handGap,minGaze,maxGaze,closed,open}
    }""")
    import json
    print(json.dumps(stats),flush=True)
    for tag,t,view_id,dist in [('flag',-1.34,0,0),('lift',-.37,0,0),('strike',0,0,0),('stop',.21,0,.4),('pass',.8,0,7),('cockpit',.15,1,.25),('far',.19,2,.4)]:
        raw=ev(f"view={view_id};d={dist};clock={t}-1/60;race(1/60);camera(4+clock);R.domElement.toDataURL('image/jpeg',.92)")
        if os.getenv('SNAP'):
            with open(os.path.join(os.environ['SNAP'],tag+'.jpg'),'wb') as out:
                out.write(base64.b64decode(raw.split(',')[1]))
    assert stats['slip']<1e-6 and stats['grip']<.001
    assert stats['low']>.06 and stats['reach']<1.10
    assert stats['sway']>.01 and stats['flutter']>.001
    assert stats['top']>2.5 and stats['bottom']<1
    assert stats['faceGap']>.3 and stats['handGap']>.17
    assert stats['minGaze']<-.06 and stats['maxGaze']>.13
    assert stats['closed']<.06 and stats['open']>.99
    assert not errors,errors
    browser.close()
