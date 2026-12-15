"""Frame history, motion, settings and cut regression test on a local race.html."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    page = browser.new_page(viewport=dict(width=640, height=360))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','2')
      localStorage.setItem('midnight-model','3')""")
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    ev = page.evaluate
    page.wait_for_function("""typeof collection!=='undefined'&&collection?.level===2
        &&models[2]&&!bootMenu.loading""", polling=80, timeout=90000)
    ev("""garageView(false);choose(3);begin(0);clock=34;speed=36;d=176;x=0;bot=[184,218]
        race(1/60);put(red,d+8,0,0);camera(2)""")
    assert not errors, errors
    assert ev("weather.temporal.active&&!weather.temporal.valid")
    assert ev("document.querySelectorAll('#motion40 input:enabled').length===6")
    ev("""window.projection40=C.projectionMatrix.clone()
        driveWheels(hero,10,0);driveWheels(hero,10.36,.1)
        red.position.x+=.2;weather.render()""")
    assert ev("weather.temporal.valid&&C.projectionMatrix.equals(projection40)")
    assert ev("weather.temporal.motion.hubs40.value.some(h=>Math.abs(h.w)>.01)")
    assert ev("weather.screen.settings.ssr&&weather.screen.settings.ssgi")
    # R10 stores a pixel-centred history. Projecting a stationary point
    # onto the previous grid must cancel the complete jitter cycle.
    assert ev("""()=>{
      const draw=R.render
      let last,shift,matches=0
      R.render=function(scene,eye){
        if(eye===C)shift=C.projectionMatrix.elements.slice(8,10)
        const m=scene.children[0]?.material,j=m?.uniforms?.jitter40
        if(j&&m.defines.CENTERED_HISTORY){
          if(last){
            const dx=(last[0]-shift[0])*.5,dy=(last[1]-shift[1])*.5
            if(Math.abs(j.value.x-dx)>1e-8||Math.abs(j.value.y-dy)>1e-8)
             throw Error('Static reprojection '+[dx,dy,j.value.x,j.value.y])
            matches++
          }
          last=shift
        }
        return draw.apply(this,arguments)
      }
      try{for(let i=0;i<9;i++)weather.render()}
      finally{R.render=draw}
      return matches===8&&C.projectionMatrix.equals(projection40)
    }""")
    assert ev("view=2;camera(2);!weather.temporal.valid")
    assert ev("weather.render();weather.temporal.valid")
    assert ev("C.position.z-=20;weather.render();!weather.temporal.valid")
    # Sample actual linear gain at both tunnel boundaries, including the
    # adjacent open road. Instrument the 1x1 meter, never the DOM overlay.
    ev("""window.draw40=R.render.bind(R);window.gains40=[]
        R.render=(s,c)=>{
          draw40(s,c)
          const t=R.getRenderTarget()
          if(t?.width===1&&t.height===1&&s.children[0]?.material.uniforms?.prior){
            const gl=R.getContext(),v=new Float32Array(4)
            gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,v)
            gains40.push(v[0])
          }
        };void 0""")
    for pos in [2255,2257,2735,2737]:
        ev(f"view=0;d={pos};layout(d);bot=[d+12,d+36];race(1/60);camera(2)")
    gains = ev("R.render=draw40;gains40")
    assert len(gains)==4 and all(.83 <= g <= 1.31 for g in gains), gains
    assert max(abs(a-b) for a,b in zip(gains,gains[1:])) < .08, gains
    print("Tunnel exposure",gains)
    assert ev("""$('fx-taa').click();$('fx-objectBlur').click()
        $('fx-blur').value=0;$('fx-blur').oninput()
        $('fx-ssrHistory').click();$('fx-bloom').value=0;$('fx-bloom').oninput()
        weather.render();$('fx-sharp').disabled&&$('fx-objectBlur').disabled&&
        localStorage.getItem('drift-taa')==='0'&&!weather.temporal.options.ssrHistory""")
    assert ev("weather.reset();weather.temporal.frame===0&&!weather.temporal.valid")
    assert ev("!R.getContext().isContextLost()&&R.getContext().getError()===0")
    assert not errors, errors
    print("PASS temporal history, wheel rotation, camera cut, teleport, controls and restart")
    browser.close()
