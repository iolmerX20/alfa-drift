"""Software WebGPU transfer smoke test. Emulates display capability only."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--enable-unsafe-webgpu","--use-angle=swiftshader","--disable-gpu-watchdog","--enable-features=Vulkan","--disable-vulkan-surface","--use-vulkan=swiftshader","--enable-unsafe-swiftshader", "--no-proxy-server"])
    page = browser.new_page(viewport=dict(width=640, height=360))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0
      const media=window.matchMedia.bind(window)
      window.matchMedia=q=>q.includes('dynamic-range')?{matches:true}:media(q)
      localStorage.setItem('drift-world','2')
      localStorage.setItem('midnight-model','3')""")
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    ev = page.evaluate
    page.wait_for_function("""typeof collection!=='undefined'&&collection?.level===2
        &&models[2]&&!bootMenu.loading""", polling=80, timeout=90000)
    page.on("console", lambda m: print(m.text[:300]) if m.type in ["warning","error"] else None)
    print(ev("R.capabilities.isWebGL2"))
    print(ev("async()=>{$('hdrOutput').checked=true;await $('hdrOutput').onchange();return $('hdrStatus').textContent}"))
    assert ev("weather.display.active"),errors
    ev("garageView(false);choose(3);begin(0);clock=34;speed=36;d=176;x=0;race(1/60);camera(2)")
    for i in range(3):
        page.wait_for_timeout(300)
        ev("camera(2);R.getContext().finish()")
        print(ev("[weather.display.active,R.domElement.nextElementSibling.hidden,$('hdrStatus').textContent]"))
    assert not errors,errors
    assert ev("weather.display.active&&!R.domElement.nextElementSibling.hidden")
    browser.close()
