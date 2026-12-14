"""Measure identical HDR frames with the scene frozen. Include readback.
Usage: CHROMIUM_PATH=/path/to/chromium python scripts/check-lighting.py URL
"""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SNAP','/tmp/drift-lighting'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    page=browser.new_page(viewport=dict(width=960,height=540))
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','2')
      localStorage.setItem('midnight-model','3')""")
    page.goto(sys.argv[1]+'?meter=0')
    page.wait_for_function('!!collection&&metro.ready&&!!models[2]&&!bootMenu.loading',polling=80,timeout=90000)
    ev=page.evaluate
    assert ev('!!metro.probes && weather.hdr')
    ev("""()=>{garageView(false);choose(3);begin(0);clock=34;speed=32
      d=176;x=0;bot=[184,190];race(1/60);camera(2)
      const draw=R.render.bind(R)
      R.render=(scene,cam)=>{if(scene!==S)draw(scene,cam)}
    }""")
    for mode in ['off','ssao','gtao','ssgi','volume','all']:
        result=ev("""key=>{
         const gl=R.getContext()
         $('aoDetail').value=key==='all'||key==='gtao'?'gtao':key==='ssao'?'ssao':'off'
         $('aoDetail').onchange()
         $('giRays').checked=['ssgi','all'].includes(key);$('giRays').onchange()
         $('lightFog').checked=['volume','all'].includes(key);$('lightFog').onchange()
         const times=[]
         for(let i=0;i<8;i++){
          const start=performance.now()
          weather.render()
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
          if(gl.getError()||gl.isContextLost())throw Error('WebGL')
          if(i>=3)times.push(performance.now()-start)
         }
         return [times.sort((a,b)=>a-b)[2],R.domElement.toDataURL('image/png')]
        }""",mode)
        print(mode,round(result[0],2),'ms',flush=True)
        (out/(mode+'.png')).write_bytes(base64.b64decode(result[1].split(',')[1]))
    assert not errors,errors
    assert len({(out/(m+'.png')).read_bytes() for m in ['off','ssao','gtao','ssgi','volume','all']})==6
    browser.close()
