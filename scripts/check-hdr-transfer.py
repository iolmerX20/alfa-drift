"""Check the real WebGL → WebGPU path, emulating only display capability.

Use a Chromium build with WebGPU and WebGL2 FP16 drawing buffers. The probe
checks texture contents, not light output from a physical screen.
"""
import os
import sys
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-webgpu", "--use-angle=swiftshader",
                                       "--disable-gpu-watchdog", "--enable-features=Vulkan",
                                       "--disable-vulkan-surface", "--use-vulkan=swiftshader",
                                       "--enable-unsafe-swiftshader", "--no-proxy-server"])
    page = browser.new_page(viewport=dict(width=384, height=680), is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error"
            and not m.location["url"].endswith("favicon.ico") else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
      const media=window.matchMedia.bind(window),events=new EventTarget()
      events.matches=true
      window.setRange=on=>{events.matches=on;events.dispatchEvent(new Event('change'))}
      window.matchMedia=q=>q.includes('dynamic-range')?events:media(q)
      localStorage.setItem('drift-world','1')
      localStorage.setItem('midnight-model','5')
      localStorage.setItem('drift-music','off')""")
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    ev = page.evaluate

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=90000)

    wait("typeof gridReady51!=='undefined'&&gridReady51&&collection?.cabins&&!bootMenu.loading")
    ev("""()=>{
      if(sfx)$('sound').click()
      garageView(false);choose(5);begin(0);weatherAt=()=>({wet:1,rain:1})
      window.gl=R.getContext()
      window.layer=R.domElement.nextElementSibling
      window.hdr=async on=>{$('hdrOutput').checked=on;await $('hdrOutput').onchange()}
      window.paint=(v=0,m=2385)=>{
       view=v;clock=35;d=m;x=0;speed=36;race(0);camera(35)
       if(gl.getError()||gl.isContextLost())throw Error('WebGL')
      }
      window.visible=()=>weather.display.active&&!layer.hidden
      window.transfer=async(v,m)=>{
       paint(v,m)
       if(!visible()||gl.drawingBufferFormat!==gl.RGBA16F)throw Error('SDR frame')
       const ctx=layer.getContext('webgpu'),{device}=ctx.getConfiguration()
       const texture=ctx.getCurrentTexture(),w=texture.width,h=texture.height
       if(w!==gl.drawingBufferWidth||h!==gl.drawingBufferHeight)throw Error('Stale dimensions')
       const bytes=Math.ceil(w*8/256)*256
       const buffer=device.createBuffer({size:bytes*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
       const cmd=device.createCommandEncoder()
       cmd.copyTextureToBuffer({texture},{buffer,bytesPerRow:bytes},[w,h])
       device.queue.submit([cmd.finish()])
       const frame=new Float32Array(w*h*4)
       gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,frame)
       await buffer.mapAsync(GPUMapMode.READ)
       const raw=new Uint16Array(buffer.getMappedRange())
       let peak=0,mismatch=0,lit=0
       for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<3;k++){
        const a=frame[((h-1-y)*w+x)*4+k],bits=raw[y*bytes/2+x*4+k]
        const exp=bits>>10&31,mant=bits&1023
        const b=(bits>>15?-1:1)*(exp?(1024+mant)*2**(exp-25):mant*2**-24)
        if(exp===31||!Number.isFinite(a)||Math.abs(a-b)>.002)mismatch++
        if(b>.05)lit++
        peak=Math.max(peak,b)
       }
       buffer.destroy()
       return {v,m,w,h,peak,mismatch,lit,gl:gl.getError()}
      }
    }""")
    ev("paint()")
    assert ev("!visible()&&!$('hdrOutput').disabled")
    ev("hdr(true)")
    assert ev("!visible()"), "Configuration alone must not report HDR"
    wait("()=>{paint();return visible()||!$('hdrOutput').checked}")
    assert ev("visible()&&weather.display.status().verified"), ev("$('hdrStatus').textContent")
    high = False
    for v, m in [(0, 1789), (1, 2385), (2, 3113), (0, 2744), (2, 361)]:
        row = ev("([v,m])=>transfer(v,m)", [v, m])
        print(row)
        assert not row["mismatch"] and not row["gl"] and row["lit"] > row["w"] * row["h"]
        assert .5 < row["peak"] < 1.16
        high |= row["peak"] > 1.001
    assert high, "No values above SDR white in the game output"
    page.set_viewport_size(dict(width=680, height=384))
    row = ev("()=>{resize();return transfer(1,2906)}")
    assert not row["mismatch"] and row["w"] > row["h"] and row["lit"] and not row["gl"], row
    ev("pause();setRange(false);paint()")
    assert ev("paused&&!visible()&&$('hdrOutput').disabled&&gl.drawingBufferFormat===gl.RGBA8")
    ev("setRange(true)")
    wait("()=>{paint(2);return visible()}")
    ev("pause()")
    # Simulate the loss of the GPU device while the WebGL race remains live.
    ev("layer.getContext('webgpu').getConfiguration().device.destroy()")
    wait("!visible()&&!$('hdrOutput').checked")
    ev("paint(1)")
    assert ev("gl.drawingBufferFormat===gl.RGBA8&&$('hdrStatus').textContent.includes('SDR')")
    ev("hdr(true)")
    wait("()=>{paint(0);return visible()}")
    ev("hdr(false)")
    ev("paint(2)")
    assert ev("!visible()&&gl.drawingBufferFormat===gl.RGBA8")
    assert not errors, errors
    print("PASS same-frame FP16, 3 cameras, resize, range, pause, device loss, retry, SDR")
    browser.close()
