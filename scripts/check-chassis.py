"""Playwright garage, saved settings, live input, rotation and landing checks."""
import os, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv("SNAP","/tmp/chassis48"))
out.mkdir(parents=True,exist_ok=True)
def run(browser):
    p=browser.new_page(viewport=dict(width=1366,height=768),has_touch=True)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.add_init_script("""{
      const next=requestAnimationFrame.bind(window)
      window.requestAnimationFrame=fn=>fn.name==='frame'?0:next(fn)
      localStorage.setItem('drift-world','1')
      if(!sessionStorage.migrated){
        localStorage.setItem('drift-kit-3','[3,2,1]')
        localStorage.setItem('drift-chassis-3','[2,3,7,0,1,2]')
        sessionStorage.migrated='yes'
      }
    }""")
    p.goto(sys.argv[1],wait_until='domcontentloaded')
    ev=p.evaluate
    def enter():
        p.wait_for_function("typeof mode!=='undefined'&&!bootMenu.loading&&!!models[0]&&!!models[2]",polling=75,timeout=90000)
        ev("garageView(false);choose(3);requestModel(6);if(sfx)$('sound').click()")
        p.wait_for_function("!!models[6]",polling=50)
        p.locator('#tuneCar').tap()
        p.locator('#modes48 button').last.tap()
    enter()
    assert ev("String(previewKit)==='3,2,1,0,0'&&String(preview48)==='2,2,2,2,2,2'")
    p.locator('#presets48 button').last.tap()
    assert ev("String(preview48)===String(presets48[2])&&String(suspension48[3])!==String(preview48)")
    compare=p.locator('#compare43')
    compare.hover()
    p.mouse.down()
    assert ev("$('state48').textContent==='Улица'")
    p.mouse.up()
    assert ev("$('state48').textContent==='Дрифт'")
    p.keyboard.press("Escape")
    assert ev("!previewKit&&!preview48&&!$('workshop').open&&getComputedStyle($('workshop')).display==='none'&&String(suspension48[3])===String(presets48[0])")
    p.locator('#tuneCar').tap()
    p.locator('#modes48 button').last.tap()
    p.locator('#presets48 button').nth(1).tap()
    p.locator('#sliders48 input').nth(1).press("ArrowLeft")
    assert ev("$('state48').textContent==='Вручную'&&preview48[1]===0")
    p.locator('#install').tap()
    assert ev("JSON.stringify(suspension48[3])===localStorage.getItem('drift-chassis-3')&&!$('workshop').open")
    p.reload()
    enter()
    assert ev("String(preview48)==='4,0,3,3,2,4'&&String(previewKit)==='3,2,1,0,0'")
    p.locator('#undo').tap()
    assert ev("""()=>{
      for(let i=0;i<7;i++){
        choose(i);$('tuneCar').click()
        if(i!==3&&String(preview48)!==String(presets48[0]))return false
        $('modes48').lastChild.click();$('presets48').lastChild.click()
        $('install').click()
        begin(0);clock=3
        if(setup.handling.diff!==2||setup.handling.spring!==-1)return false
        keys={KeyW:1};for(let j=0;j<62;j++)race(1/60)
        if(!(speed>4))return false
        menu();garageView(false)
      }
      return true
    }""")
    print('PASS legacy kit, invalid settings, preview, held comparison, cancel, reload, isolation and actual race setup')
    ev("""choose(3);$('tuneCar').click();$('modes48').lastChild.click();$('presets48').children[1].click()""")
    sizes=[(1366,768),(1024,768),(900,600),(844,390),(740,360),(568,320),(430,932),(390,844),(375,667),(320,568),(768,1024)]
    layout=[]
    for w,h in sizes:
        p.set_viewport_size(dict(width=w,height=h))
        ev("window.dispatchEvent(new Event('resize'));camera(6);$('workshop').scrollTop=0")
        p.evaluate("document.fonts.ready")
        state=ev("""()=>{
          const box=$('workshop'),first=box.getBoundingClientRect()
          const cuts=[...box.querySelectorAll('input,button,span,label,p')].filter(el=>{
            const r=el.getBoundingClientRect()
            return r.width>0&&(r.x<first.x||r.right>first.right+.1||el.scrollWidth>el.clientWidth+2)
          }).map(el=>el.id||el.textContent)
          return {w:innerWidth,h:innerHeight,cuts,scroll:box.scrollHeight-box.clientHeight,
                  visible:first.top>=0&&first.bottom<=innerHeight+.5&&box.scrollWidth<=box.clientWidth+1}
        }""")
        layout.append(state)
        p.screenshot(path=out/f'{w}.png')
        p.locator('#install').scroll_into_view_if_needed()
        assert ev("$('install').getBoundingClientRect().bottom<=innerHeight+1")
    print('Layout',layout)
    (out/'sizes.json').write_text(json.dumps(layout,ensure_ascii=False,indent=1))
    assert all(not m['cuts'] and m['visible'] for m in layout)
    p.emulate_media(reduced_motion="reduce")
    p.wait_for_function("matchMedia('(prefers-reduced-motion: reduce)').matches",polling=70)
    assert ev("""()=>{
      $('undo').click();begin(0);clock=5;view=0
      race(1/60)
      for(const side of [-1,1]){
        C.position.set(X(120)+side*11,3,-120)
        const limit=side<0?-8.45:pitSide(120)+.5
        sprung.follow()
        if(abs(C.position.x-X(120)-limit)>.0001||C.position.y!==3||C.position.z!==-120)return false
      }
      view=1
      const pos=C.position.clone(),q=C.quaternion.clone()
      sprung.follow()
      return pos.equals(C.position)&&q.equals(C.quaternion)
    }""")
    print('PASS reduced motion retains guardrail limits and leaves the cabin still')
    assert not errors,errors
    p.close()
if __name__=='__main__':
    with sync_playwright() as pw:
        browser=(pw.webkit.launch() if os.getenv('WEBKIT') else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--no-proxy-server']))
        run(browser)
        browser.close()
