"""Run against race.html with CHROMIUM_PATH set to Chromium."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv("SNAP", "/tmp/water"))
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
    for q in map(int, sys.argv[2:] or [2,1,0]):
        page = browser.new_page(viewport=dict(width=720, height=405))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.add_init_script(f"""window.requestAnimationFrame=()=>0
          localStorage.setItem('drift-world','{q}')
          localStorage.setItem('midnight-model','3')
          const readParam=URLSearchParams.prototype.get
          URLSearchParams.prototype.get=function(k){{
           return k==='ssr'&&window.disableSSR?'0':readParam.call(this,k)
          }}""")
        page.goto(sys.argv[1]+'?meter=0&ssgi=0&volume=0&ao=off', wait_until="domcontentloaded")
        ev = page.evaluate
        page.wait_for_function(f"""typeof collection!=='undefined'&&collection?.level==={q}
            &&models[2]&&!bootMenu.loading""", polling=80, timeout=90000)
        ev("garageView(false);choose(3);begin(0);clock=34;speed=36")
        def snap(tag, code):
            raw = ev(code+";R.domElement.toDataURL('image/png')")
            assert not errors, errors
            assert ev("!R.getContext().isContextLost()&&R.getContext().getError()===0")
            data = base64.b64decode(raw.split(",")[1])
            (out/f"{q}-{tag}.png").write_bytes(data)
            return data

        ev("""()=>{d=176;x=0;bot=[184,218];race(1/60);drivers[0].velocity=36
          put(red,d+8,0,0);camera(2)}""")
        assert ev("weather.wakes[0].visible && weather.u.rain.value>.99")
        assert ev("weather.screen.settings.ssr") == (q==2)
        if q==2:
            ev("""()=>{const draw=R.render.bind(R)
             window.restoreDraw=draw
             R.render=(scene,cam)=>{if(scene!==S)draw(scene,cam)}
            }""")
            on = snap("ssr","weather.screen.invalidate();weather.render()")
            off = snap("fallback","window.disableSSR=true;weather.screen.invalidate();weather.render()")
            assert on != off, "SSR must affect actual pixels of a frozen frame"
            ev("R.render=window.restoreDraw;window.disableSSR=false")
        ev("""()=>{drivers[0].velocity=22;clock+=.05;weather.update()}""")
        assert ev("weather.u.brakes.value.y===1")
        ev("""()=>{for(let i=0;i<30;i++){
          clock+=1/60;d+=.6;put(hero,d,0,0);put(red,d+8,0,0);weather.update()
        }}""")
        assert ev("weather.u.soil.value>0")
        assert ev("""()=>{const c=weather.u.tracks.value.image
          return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0)}""")
        snap("wake","layout(d);camera(2)")
        ev("view=1;for(let i=0;i<48;i++){clock+=1/60;weather.update()}")
        assert ev("weather.sideCount>0")
        snap("glass","camera(2)")
        ev("view=0")
        r10=ev("!!route10?.ready")
        for station,lane,covered in [(156,0,True),(176,0,False),(416,12,True),(416,0,False),
                                     (2000,12,True),(2400,0,True),(2739,0,False),(3356,0,False),
                                     (2844,0,r10),(2972,0,False),(6044,0,r10),(6172,0,False),
                                     (6300,0,not r10)]:
            ev(f"d={station};x={lane};put(hero,d,x,0);clock+=.03;weather.update()")
            assert ev("weather.u.rain.value===0")==covered,(station,lane)
        ev("weather.reset()")
        assert ev("!weather.u.soil.value&&!weather.sideCount&&!weather.u.brakes.value.length()")
        assert not errors,errors
        print("PASS",q,"wake, wet trails, rear lights, glass, cover, reset",flush=True)
        page.close()
    browser.close()
