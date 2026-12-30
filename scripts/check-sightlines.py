"""AD-003. Guard the cockpit PIT STOP signs and both family framings.

Uses Python Playwright and local game assets only. CHROMIUM_PATH selects Chrome.
The two sign passes differ only in the colour of the panel. Every other
occluder, including the mirror, has the same depth and colour in each pass.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


SIGNS = """() => {
 const gl=R.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
 const pixels=[0,1].map(()=>new Uint8Array(W*H*4))
 const flat=new T.MeshBasicMaterial({fog:false,toneMapped:false,side:T.DoubleSide})
 const v=new T.Vector3(),m=new T.Matrix4(),ink=new Map()
 function measure(face){
  const map=face.material.map,{width:w,height:h}=map.image
  // Sample only the printed letters and the arrow, not the logo or frame.
  if(!ink.has(map)){
   const rgba=map.image.getContext('2d').getImageData(0,0,w,h).data
   const pts=[[],[]]
   for(let y=37;y<h-42;y+=3)for(let x=254;x<1001;x+=3){
    const i=4*(y*w+x)
    const p=[(x+.5)/w-.5,.5-(y+.5)/h]
    if(x<820&&Math.min(rgba[i],rgba[i+1],rgba[i+2])>200)pts[0].push(p)
    if(x>850&&rgba[i+1]>154&&rgba[i]+rgba[i+1]>255)pts[1].push(p)
   }
   if(pts.some(a=>a.length<300))throw Error('Missing lettering or arrow')
   ink.set(map,pts)
  }
  m.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse).multiply(face.matrixWorld)
  const [a,b]=pixels
  function visible([x,y]){
   v.set(x,y,0).applyMatrix4(m)
   if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=1)return false
   const i=4*(Math.floor((v.x+1)*W/2)+W*Math.floor((v.y+1)*H/2))
   return b[i]-a[i]>112&&b[i+1]-a[i+1]>112
  }
  return ink.get(map).map(pts=>pts.filter(visible).length/pts.length)
 }
 function contrast(faces){
  const original=faces.map(f=>f.material),target=R.getRenderTarget(),clear=R.autoClear
  const {root,seat}=cockpit.seat
  if(!root.visible||!root.parent?.isScene)throw Error('Missing interior')
  try{
   R.setRenderTarget(null)
   faces.forEach(f=>f.material=flat)
   for(const [index,p] of pixels.entries()){
    flat.color.setHex(index?0xffffff:0)
    R.autoClear=true;R.render(S,C)
    R.autoClear=false;R.clearDepth();R.render(root.parent,seat)
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p)
   }
  }finally{
   faces.forEach((f,i)=>f.material=original[i])
   R.autoClear=clear;R.setRenderTarget(target)
  }
  if(gl.getError()||gl.isContextLost())throw Error('WebGL')
 }
 let frame=0
 const rows=[]
 try{
  for(let id=0;id<7;id++){
   menu();garageView(false);choose(id,false);$('lap2').click();begin(0)
   if(hero.rig.index!==id||FINISH!==6400)throw Error('Incorrect car or race length')
   view=1;labelCamera();weatherAt=()=>({wet:1,rain:1});weather.reset();weather.screen.invalidate()
   for(const at of [328,1912,3528,5112]){
    // The upper plate was hidden behind the mirror at this distance.
    resetChassis();clock=at/53;d=travel=at-11;speed=53;x=angle=move=wheelAngle=rack=0
    keys={KeyW:1};bot=[d-69,d-38];race(0)
    bodyPitch=bodyRoll=x=angle=0;put(hero,d,0,0);driveWheels(hero,d,0)
    red.visible=gold.visible=trafficRoot.visible=false
    camera(++frame/60)
    const group=spans.find(q=>q.p.userData.pit===at).p,faces=[]
    group.traverse(o=>{
     const image=o.material?.map?.image
     if(o.geometry===plane&&image?.width===1024&&image.height===256&&o.getWorldPosition(v).z< -at)faces.push(o)
    })
    if(!group.visible||!faces.length)throw Error('Missing sign at '+at)
    contrast(faces)
    rows.push({id,at,scores:faces.map(measure)})
   }
  }
 }finally{flat.dispose()}
 return rows
}"""


def check(page, url):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world',2)
        localStorage.setItem('drift-music','off')""")
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("""typeof gridReady51!=='undefined' && !bootMenu.loading &&
        gridReady51 && models.every(Boolean) && !!collection.cabins && streetLight.ready &&
        streetRoad.ready && metro.ready && route9.ready && route10.ready && shinjuku.ready && okutama.ready""",
        polling=80, timeout=90000)
    page.evaluate("async()=>{if(sfx)$('sound').click();await Promise.all([staging.ready,document.fonts.ready])}")
    rows = page.evaluate(SIGNS)
    assert len(rows) == 28
    for row in rows:
        assert any(min(pair) >= .95 for pair in row["scores"]), row
    print("PASS letters and arrow, 7 cockpits, 2 pit entries on both laps")

    page.evaluate("()=>{d=FINISH;done=127;bot=[FINISH,FINISH-15];wentApart=true;dinner()}")
    page.wait_for_function("!!plateScene.image && mode==='end'", polling=50)
    page.evaluate("()=>camera(0)")
    for width, height in [(390, 844), (844, 390), (320, 568), (1280, 720)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_function("Math.abs(C.aspect-innerWidth/innerHeight)<1e-5", polling=50)
        # Face centres on an 845 x 476 reference of the original sunset.
        for age in [.2, 15.4, 17.8]:
            visible = page.evaluate("""age=>{
              camera(storyStart+age)
              if(sparePatio||!patio.visible||storyStart===null)throw Error('Missing table')
              const faces=[[93,232],[211,207],[413,183],[613,205],[695,169],[777,205]]
              const panels=['line','result','endTitle','again','sound','full'].map($)
              return faces.filter(([x,y])=>{
               const p=new T.Vector3(x/845-.5,.5-y/476,0).applyMatrix4(background.matrixWorld).project(C)
               if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)return false
               const u=(1+p.x)*innerWidth/2,v=(1-p.y)*innerHeight/2
               return panels.every(el=>{
                const r=el.getBoundingClientRect()
                return !el.offsetWidth||getComputedStyle(el).visibility==='hidden'||
                 u<r.left||u>=r.right||v<r.top||v>=r.bottom
               })
              }).length
            }""", age)
            assert visible == 6, (width, height, age, visible)
    assert not errors, errors
    print("PASS desktop, all six faces, 4 layouts at entry, toast and results")


def check_mobile(page, url):
    """51.0 framing is intentional on touch screens, including after rotation."""
    page.add_init_script("""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-music','off')""")
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("""typeof mode!=='undefined' && !bootMenu.loading &&
        !!staging.toastMap""", polling=50)
    assert page.evaluate("matchMedia('(pointer:coarse)').matches")
    page.evaluate("if(sfx)$('sound').click(); $('family').click()")
    page.wait_for_function("mode==='end' && !!plateScene.image", polling=50)
    page.evaluate("camera(0)")
    for width, height in [(390, 844), (844, 390), (320, 568)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate("resize()")
        for age, zoom in [(0, 1.04), (15.4, 1.092), (17.8, 1.092)]:
            frame = page.evaluate("""age=>{
              camera(storyStart+age)
              const hand=patio.children.find(o=>o.material?.map===staging.toastMap)
              const k=innerHeight/(8*Math.tan(C.fov*Math.PI/360))
              return {width:background.scale.x*k,height:background.scale.y*k,
                      raised:hand.visible,handX:hand.position.x}
            }""", age)
            assert abs(min(frame["width"]/width, frame["height"]/height)-zoom) < 1e-6, frame
            assert frame["raised"] == (age == 15.4), frame
            if frame["raised"]:
                assert abs(frame["handX"] - .65*min(.252, .337*width/height)) < 1e-6, frame
    print("PASS touch close-up, toast and results through 2 rotations")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "public"
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--mute-audio"])
            url = f"http://127.0.0.1:{server.server_port}/race.html"
            desktop = browser.new_page(viewport=dict(width=1280, height=720))
            check(desktop, url)
            desktop.close()
            check_mobile(browser.new_page(viewport=dict(width=390, height=844),
                                          is_mobile=True, has_touch=True), url)
            browser.close()
        server.shutdown()
