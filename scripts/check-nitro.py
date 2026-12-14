import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
 p=b.new_page(has_touch=True)
 p.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('drift-world',0)")
 p.goto(sys.argv[1],wait_until='domcontentloaded')
 p.wait_for_function("typeof collection!=='undefined'&&collection&&models[3]&&!bootMenu.loading",polling=80,timeout=90000)
 p.evaluate("garageView(false);choose(5);begin(0)")
 for w,h in [(844,390),(390,844),(1366,768)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.evaluate("resize();clock=3;fuel=64;nitro=0;race(1/60);instruments(4)")
  pos=p.locator('#boost').bounding_box()
  print(w,pos)
  p.touchscreen.tap(pos['x']+pos['width']/2,pos['y']+pos['height']/2)
  assert p.evaluate("nitro>0&&fuel===32&&getComputedStyle($('boost')).backgroundImage==='none'")
  p.evaluate('nitro=0')
  p.keyboard.press('Shift')
  assert p.evaluate('nitro>0&&fuel===0')
 b.close()
