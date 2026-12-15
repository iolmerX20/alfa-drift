"""Regression test for the playable R2 slice. Requires Playwright and Chromium.

Run from the repository root with python scripts/check-shinjuku.py.
Set CHROMIUM_PATH to use a local browser. No in-game test mode is needed.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
        else:
            super().do_GET()


def open_game(browser, url, profile, variant=''):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:1000]) if m.type == 'error' else None)
    if variant == 'broken':
        page.route('**/art/metro/shinjuku.glb.gz*', lambda r: r.fulfill(body='bad mesh'))
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','{profile}')
        localStorage.setItem('midnight-model','3')""")
    # R2 alone owns twelve 16 m cells. Check the expanded street separately.
    page.goto(url + '?r8=0' + ('&shinjuku=0' if variant == 'off' else ''), timeout=90000)
    page.wait_for_function(
        """typeof shinjuku!=='undefined' && !bootMenu.loading && !!models[0] &&
        !!models[2] && !!models[3] && !!staging.ready && (!metro.quality || metro.ready) &&
        offices[0].version>1 && displays.material.visible""", polling=100, timeout=90000)
    if variant != 'off':
        page.wait_for_function('shinjuku.ready||shinjuku.failed', polling=100)
    page.evaluate("garageView(false);choose(3);$('lap2').click();begin(0)")
    return page, errors


def check_game(browser, url):
    page, errors = open_game(browser, url, 2)
    result = page.evaluate("""() => {
      function check(ok,what){if(!ok)throw Error(what+' at '+d)}
      const root=city.getObjectByName('R2/Shinjuku')
      check(shinjuku.ready&&!shinjuku.failed&&root,'R2 load')
      check(laps===2&&FINISH===6400&&Object.keys(metro.models).length===16,'legacy layout')
      const byName=key=>root.getObjectByName('R2/'+key)
      const pos=new T.Vector3(),edges=new Map()
      const cleared={},modules=new Set()
      let points=0,placements=0,minDeck=Infinity,largestGap=0,joins=0
      shinjukuLots((key,at,m)=>{
        const g=byName(key).geometry,v=g.attributes.position
        modules.add(key);placements++
        for(const [a,dim] of Object.entries({color:4,normal:3,finishData:4,uv:2,fixtureLight:4})){
          const t=g.getAttribute(a)
          check(t.itemSize===dim&&t.count===v.count,key+' '+a)
        }
        check(g.attributes.color.normalized&&g.attributes.fixtureLight.normalized&&
              !g.attributes.finishData.normalized,key+' byte attributes')
        check(m.determinant()>.99,key+' orientation')
        for(let i=0;i<v.count;i++){
          pos.fromBufferAttribute(v,i).applyMatrix4(m)
          const r=Math.abs(pos.x-X(-pos.z))
          check(Number.isFinite(r+pos.y),key+' non-finite vertex')
          if(r<9)minDeck=Math.min(minDeck,pos.y)
          if(pos.y<4.2)cleared[key]=Math.min(cleared[key]??Infinity,r)
          points++
        }
        if(key==='barrier'||key==='railFar'||key==='sleeve'){
          const side=Math.sign(m.elements[2]),half=key==='sleeve'?4:8
          for(const s of [-1,1]){
            const p=new T.Vector3(-s*side*half,0,0).applyMatrix4(m)
            const id=[key==='railFar'?'low':'full',side,at+s*half].join('/')
            if(edges.has(id)){
              largestGap=Math.max(largestGap,p.distanceTo(edges.get(id)))
              joins++
            }else edges.set(id,p)
          }
        }
      })
      const clearance=Math.min(...Object.values(cleared))
      check(clearance>=9&&minDeck>6,'clearance '+JSON.stringify(cleared))
      check(joins===46&&largestGap<.001,'rail seams')
      check(modules.size===36&&byName('entrance')&&byName('station'),'module set')
      const profiles=[]
      for(const q of [2,0,1,2]){
        const selector=$('worldDetail')
        selector.value=String(q);selector.onchange()
        check(metro.quality===q,'profile change')
        let samples=0
        for(const base of [0,LAP]){
          for(let offset=0;offset<=408;offset+=4){
            d=base+offset;layout(d);samples++
            const on=offset<=344
            check(root.visible===on,'slice visibility')
            if(on){
              check(root.position.z===-base,'lap origin')
              const counts=new Map()
              for(const name of ['barrier','railFar']){
                const mesh=byName(name)
                for(let i=0;i<mesh.count;i++){
                  const a=mesh.instanceColor.getY(i)
                  counts.set(a,1+(counts.get(a)||0))
                }
              }
              for(let a=96;a<=272;a+=16){
                const visible=a-offset>=-64&&a-offset<=196
                check((counts.get(a)||0)===(visible?2:0),'rail pair '+a+' q'+q)
              }
            }
            for(const {p,town} of blocks){
              const swapped=on&&p.dist>=base+96&&p.dist<=base+272
              check(!!p.userData.shinjuku===swapped,'cell ownership')
              check(!swapped||!p.userData.streetKit.visible,'duplicate v3 facade')
              for(const {mesh} of p.userData.groups)check(mesh.visible!==swapped,'legacy rail')
              for(const el of town.children){
                if(el.userData.front)check(el.visible!==swapped,'legacy shop')
                if(el.userData.displays)check(el.matrixAutoUpdate!==swapped,'restored sign frame')
              }
            }
            if(offset===156||offset===176){
              weather.surface.prepare()
              check(weather.surface.shelter(X(d),d)===(offset===156),'shelter')
              check(weather.surface.bridges.filter(b=>b.y===3356).length===Number(base===LAP),'extra roof')
              check(byName('station').visible&&byName('entrance').visible,'station')
              check(byName('utilitySmall').visible===(q>0),'detail range')
            }
          }
        }
        for(const a of [80,156,176,280,3356,3376,3568]){
          d=a;view=Number(a===176||a===3356);x=view?5.7:0;clock=7;speed=30
          race(0);camera(clock)
          const gl=R.getContext()
          check(!gl.isContextLost()&&!gl.getError(),'WebGL')
        }
        profiles.push({q,samples})
      }
      check(city.children.filter(o=>o.name===root.name).length===1,'duplicate scene')
      d=3356;layout(d);clock=34;weather.update()
      check(weather.u.rain.value===0,'rain under second roof')
      menu();$('lap1').click();begin(0);layout(0)
      check(!weather.surface.bridges.some(b=>b.y===3356),'roof left after restart')
      return {modules:modules.size,placements,points,clearance,minDeck,joins,largestGap,profiles}
    }""")
    page.close()
    assert not errors, errors[:2]
    print(json.dumps(result, indent=2), flush=True)


def check_fallback(browser, url, variant):
    page, errors = open_game(browser, url, 0, variant)
    assert page.evaluate("""broken=>{
      d=176;view=0;clock=10;race(0);camera(clock)
      const p=blocks.find(b=>b.p.dist===176).p
      return !shinjuku.ready&&shinjuku.failed===broken&&
        !city.getObjectByName('R2/Shinjuku').visible&&!p.userData.shinjuku&&
        p.userData.groups.every(({mesh})=>mesh.visible)&&
        !R.getContext().getError()
    }""", variant == 'broken')
    page.close()
    assert not errors, errors[:2]
    print('PASS fallback', variant, flush=True)


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'public'
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f'http://127.0.0.1:{server.server_port}/race.html'
            with sync_playwright() as pw:
                path = os.getenv('CHROMIUM_PATH')
                gpu = ['--enable-gpu', '--use-angle=metal'] if 'Google Chrome.app' in (path or '') else ['--enable-unsafe-swiftshader']
                browser = pw.chromium.launch(executable_path=path, args=gpu)
                check_game(browser, url)
                for variant in ('off', 'broken'):
                    check_fallback(browser, url, variant)
                browser.close()
        finally:
            server.shutdown()
