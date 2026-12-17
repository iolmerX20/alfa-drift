"""R14. Check installed artwork, placement on each lap, display fallback and mirrors.
Run from any directory with Python Playwright. CHROMIUM_PATH is optional.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / 'public'


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


TEST = r"""() => {
 const ok=(b,m)=>{if(!b)throw Error(m)}
 const gl=R.getContext()
 const pixel=new Uint8Array(4)
 const campaign=new Set(),passes=[],coverage=[]
 const tex=press14.map.image,signs=street14.cards
 ok(!!roadImages14?.ready,'full mirror fallback')
 ok(tex.width*tex.height<6100000&&press14.tiles.length===60,'print master')
 ok(signs.filter(v=>v.lining).length===4&&signs.length===15,'extra street placements')
 const sleeve=akasakaLayout().parts.filter(p=>p.zone==='utility')
 ok(sleeve.length>200&&sleeve.every(p=>p.tier>0),'service landings')
 // Check the ends of the actual batched arms in the local coordinates
 // of tier-zero structural boxes. No contact with an optional LOD counts.
 let brackets=0
 const arm=new T.Matrix4(),body=new T.Matrix4(),point=new T.Vector3()
 const fixed=(end,blocks)=>{
  for(const {o}of blocks)for(let k=0;k<o.count;k++){
   o.getMatrixAt(k,body)
   body.premultiply(o.matrixWorld).invert()
   point.copy(end).applyMatrix4(body)
   if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<.5)return true
  }
  return false
 }
 for(const {at,booth,lining}of signs)if(!lining){
  street14.place(at-25);route10.place(at-25)
  booth.updateWorldMatrix(true,true);route10.root.updateWorldMatrix(true,true)
  const blocks=route10.batches.filter(t=>t.key==='box'&&!t.tier&&t.zone==='core'&&t.o.visible&&!t.site)
  let n=0
  for(const batch of booth.children)if(batch.isInstancedMesh)for(let k=0;k<batch.count;k++){
   batch.getMatrixAt(k,arm)
   if(Math.abs(point.setFromMatrixColumn(arm,0).length()-.136)>1e-5||
      Math.abs(point.setFromMatrixColumn(arm,1).length()-.126)>1e-5)continue
   const end=new T.Vector3(0,0,.5).applyMatrix4(arm).applyMatrix4(batch.matrixWorld)
   ok(fixed(end,blocks),'floating bracket at '+at+' number '+n)
   n++
  }
  ok(n===2,'bracket count at '+at)
  brackets+=n
 }
 for(const count of [1,2,1]){
  menu();garageView(false);choose(3);$('lap'+count).click();begin(0)
  const found=new Map()
  for(let a=0;a<FINISH;a+=8){
   layout(a);const local=localDist(a)
   for(const [i,g] of adGroups)if(g.visible){
    const {station,id,width,height}=g.children[0].userData.panel
    const face=g.children[0].children[0]
    ok(face.userData.edition===id&&face.material.map===press14.map,'wrong artwork')
    ok(station>=0&&station<FINISH&&Math.abs(a-station)<=208,'stale lap')
    ok(width>0&&height>0&&Math.abs(width/height-press14.ratio(id))<1e-6,'aspect')
    found.set(station,id)
   }
   if(street14.root.visible)for(const item of signs)if(item.booth.visible){
    const station=item.at-street14.root.position.z
    if(station>=0&&station<FINISH)found.set(station,item.id)
   }
   if(local%400===0&&a<FINISH-300){
    d=a;clock=34;speed=50;x=0;bot=[d+20,d+39];race(0);camera(clock)
    gl.readPixels(162,247,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    ok(!gl.isContextLost()&&!gl.getError()&&!roadImages14.layer.visible,'WebGL or mirror leak')
    for(const rig of [hero,red,gold])if(rig.visible)ok(rig.cache[rig.rig.index].car.visible,'car hidden')
   }
  }
  const circuits=[]
  for(let lap=0;lap<count;lap++){
   const ids=[...found].filter(([s])=>Math.floor(s/LAP)===lap)
   ok(ids.length===new Set(ids.map(t=>t[1])).size,'same creative twice')
   const zones=[0,0,0,0,0]
   for(const [station,id]of ids){
    zones[zone(station)]++;campaign.add(id)
   }
   ok(zones.every(n=>n>=4)&&zones[4]>=16,'coverage')
   circuits.push(zones)
  }
  coverage.push(circuits);passes.push(found.size)
 }
 ok(campaign.size===60,'missing artwork')
 ok(passes[0]===passes[2]&&passes[1]===93,'lap restart')
 return {coverage,passes,brackets,creatives:campaign.size,pixels:tex.width*tex.height}
}"""


def check(browser, url, missing):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    if missing:
        page.route('**/'+missing+'.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','2')
      localStorage.setItem('midnight-model','3')""")
    try:
        page.goto(url, wait_until='domcontentloaded')
        assert not errors, errors
        page.wait_for_function('!bootMenu.loading && models.every(Boolean) && collection?.level===2',
                               polling=80, timeout=60000)
        if not missing:
            page.wait_for_function('route10?.ready', polling=80, timeout=60000)
            result = page.evaluate(TEST)
        else:
            result = page.evaluate("""()=>{
             garageView(false);choose(3);begin(0)
             for(const a of [29,319,939,2421,2756,3100]){
              d=a;clock=34;speed=50;bot=[a+23,a+43];race(0);camera(clock)
             }
             const gl=R.getContext()
             return [!!press14,!!route8,gl.getError(),gl.isContextLost()]
            }""")
            assert result == [missing != 'boulevard', missing != 'districts', 0, False], result
        assert not errors, errors
        return result
    finally:
        page.close()


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size=64
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(PUBLIC)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                       args=['--enable-unsafe-swiftshader','--no-proxy-server'])
            try:
                url=f'http://127.0.0.1:{server.server_port}/race.html'
                for name in ['', 'districts','boulevard']:
                    print(name or 'campaigns',json.dumps(check(browser,url,name)),flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
