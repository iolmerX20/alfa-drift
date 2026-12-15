"""Surface regression for R4. Run from the repository root with Playwright.
Set CHROMIUM_PATH for a locally installed browser. No in-game test mode.
"""
import gzip
import json
import os
import struct
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
FIELD = 'art/metro/shinjuku-road.bin.gz'


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
        else:
            super().do_GET()


def check_atlas():
    raw = gzip.decompress((PUBLIC / FIELD).read_bytes())
    assert len(raw) == 4_980_960
    assert struct.unpack_from('<4sHHHHI', raw) == (b'R4S2', 320, 3072, 512, 512, 13)
    for i, (x, at, size, tile) in enumerate(struct.iter_unpack('<4f', raw[16:224])):
        assert abs(x) < 8 and 80+16*i+size/2 < at < 96+16*i-size/2
        assert .5 < size < 1 and tile in (0, 2, 3)
    start, n = 224, 320*3072
    for limit in [63, 31, 31, 15]:
        plane = bytearray(raw[start:start+n])
        for i in range(320, n):
            plane[i] = (plane[i]+plane[i-320]) % 256
        assert 0 <= min(plane) < max(plane) <= limit
        assert len(set(plane)) > 8
        start += n
    assert start + 4*512*512 == len(raw)


def check(browser, url, profile, variant=''):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:1200]) if m.type == 'error' else None)
    if variant in ('broken', 'unpacked', 'truncated', 'corrupt'):
        body = b'bad surface' if variant == 'broken' else gzip.decompress((PUBLIC / FIELD).read_bytes())
        if variant == 'truncated':
            body = gzip.compress(body)[:150]
        elif variant == 'corrupt':
            body = body[:224]+bytes([251])+body[225:]
        page.route('**/'+FIELD+'*', lambda r: r.fulfill(body=body, content_type='application/octet-stream'))
    if variant == 'missing':
        page.route('**/shinjuku-road.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','{profile}')
        localStorage.setItem('midnight-model','3')
        let seed=771;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    # These assertions pin the 80/280 m feather of the isolated reference.
    # check-districts.py exercises its joins with R8 enabled.
    page.goto(url+'?r8=0'+('&' + variant if '=' in variant else ''), timeout=90000)
    page.wait_for_function("""typeof shinjuku!=='undefined'&&!bootMenu.loading&&!!models[0]&&
        !!models[2]&&!!models[3]&&!!staging.ready&&(!metro.quality||metro.ready)&&
        (!streetLight||streetLight.ready||streetLight.failed)&&
        (!streetRoad||streetRoad.ready||streetRoad.failed)&&offices[0].version>1&&displays.material.visible""",
        polling=100, timeout=90000)
    if variant != 'shinjuku=0':
        page.wait_for_function('shinjuku.ready||shinjuku.failed', polling=100)
    page.evaluate("garageView(false);choose(3);$('lap2').click();begin(0)")
    result = page.evaluate("""variant=>{
      let samples=0,pane=null,passes=new Set()
      const gl=R.getContext()
      const check=(ok,what)=>{if(!ok)throw Error(what+' at '+d+', '+variant)}
      const draw=R.render
      R.render=function(s,c){
        const paneMap=s.children[0]?.material?.uniforms?.glassMap?.value
        if(paneMap)pane=paneMap.image
        if(streetRoad)passes.add(streetRoad.uniforms.r4Aux.value)
        return draw.call(this,s,c)
      }
      const frame=(at,t=34,v=0,offset=5.75)=>{
        view=v;clock=t;speed=30;d=at;x=offset;angle=move=0;bot=[at+14,at+37]
        race(0);camera(t)
        check(!gl.isContextLost()&&!gl.getError(),'WebGL')
        if(streetRoad)check(streetRoad.uniforms.r4Aux.value===0,'leaked probe pass')
        samples++
      }
      frame(176)
      check(hero.rig?.index===3&&laps===2,'stock Priora')
      if(['missing','r4=0','r3=0','bake=0','shinjuku=0','broken','truncated','corrupt'].includes(variant)){
        const bad=['broken','truncated','corrupt'].includes(variant)
        check(bad?streetRoad?.failed&&!streetRoad.inside&&!streetRoad.ready:!streetRoad,'fallback')
        check(shinjuku.ready===(variant!=='shinjuku=0'),'preserve R2')
        if(bad||variant==='missing'||variant==='r4=0')check(streetLight.weight===1,'preserve R3')
        frame(156,34,1,0)
        return {samples}
      }
      check(shinjuku.ready&&streetLight.ready&&streetRoad.ready,'assets')
      const a=streetRoad,u=a.uniforms,water=weather.u
      const {data,width,height}=u.r4Road.value.image
      check(width===320&&height===3072&&u.r4Iron.value.image.data.length===1048576,'field size')
      check(u.r4Lids.value.length===13&&a.inside===1,'cover count and weight')
      // Compare CPU lookup with exact texel centres and their midpoints.
      let wettest=0,driest=1
      for(let j=46;j<3000;j+=71)for(let i=40;i<280;i+=11){
        let s=76+(j+.5)/3072*208,px=X(s)+((i+.5)/320-.5)*22
        const n=(j*320+i)*4
        const value=a.retention(px,s)
        check(Math.abs(value-data[n]/255)<.00001,'retention')
        check(Math.abs(a.retention(px+11/320,s)-(data[n]+data[n+4])/510)<.00001,'filter')
        check(Math.abs(a.retention(X(s+LAP)+px-X(s),s+LAP)-value)<.00001,'repeat')
        const pool=a.localWater(px,s,1,water.cover.value)
        driest=Math.min(driest,pool.pooling);wettest=Math.max(wettest,pool.pooling)
      }
      check(wettest>.85&&driest<.01,'pools')
      const force=(p,q)=>a.localWater(X(q)+p,q,1,water.cover.value)
      for(const base of [0,LAP]){
        for(const m of [80,85,110,156,176,248,275,280,510,2256,2390,2736]){
          frame(base+m,34,Number(m===110),0)
          const k=a.inside
          if(m<=80||m>=280)check(!k,'leave')
          else if(m===85||m===275)check(k>0&&k<1,'feather')
          else check(k===1&&u.r4Lap.value===base,'active')
          if(m===156)check(force(0,d).exposure===0&&force(0,d).film<.01&&water.rain.value===0,'under roof')
          if(m===176)check(force(0,d).film>.6&&water.rain.value>.99,'rain again')
          if(m===2390)check(!water.rain.value&&!u.r4On.value,'tunnel')
          if(m===2736)check(water.rain.value>.99,'tunnel exit')
        }
      }
      weather.reset()
      for(const t of [0,11,23,34,54,64,78,95.9]){
        frame(176,t)
        const intended=weatherAt(t)
        check(u.r4Rain.value===intended.rain&&u.r4Flow.value.z===water.wet.value,'weather clock')
      }
      weather.reset()
      for(let j=0;j<20;j++)frame(166+j*.5,33+j/60,0,6.12)
      const spray=a.spray.active
      check(metro.quality?spray>0&&spray<=2496:!spray,'wheel spray')
      check(u.r4Flow.value.x>0&&u.r4Flow.value.w>0,'airflow')
      const mask=water.tracks.value.image
      check(mask.width===512,'lateral precision')
      const marks=mask.getContext('2d').getImageData(0,0,512,512).data
      check(marks.some((v,i)=>i%4===3&&v>0),'track path')
      if(metro.quality===2)check(passes.has(2),'paint probe')
      weather.reset()
      check(!a.spray.active&&!a.inside&&!u.r4Flow.value.x,'reset')
      // Use the rendered glass texture. Sample swept glass and the unwiped
      // corners once, after several passes, without a debug switch in game.
      for(let j=0;j<49;j++)frame(180+j*.37,32+j/30,1)
      check(pane&&passes.has(1)&&weather.swish>0,'cockpit')
      const w=pane.width,h=pane.height,pixels=pane.getContext('2d').getImageData(0,0,w,h).data
      const frame7=hero.rig.shell.userData.seat7?.glass(w,h)
      const axes=frame7?.axes||[.13*w,.53*w],g=pane.getContext('2d')
      check(axes.length===2&&0<axes[0]&&axes[0]<axes[1]&&axes[1]<w,'pivots')
      if(variant==='r7=0')check(!frame7,'legacy pivots')
      const n=[0,0],wet=[0,0]
      let blade=0
      for(let y=0;y<.68*h;y++)for(let x=0;x<w;x++){
        const at=(y*w+x)*4
        if(pixels[at+3]>100&&pixels[at]<80)blade++
        if(x<.09*w||x>.91*w||y<.1*h)continue
        // Compare both regions on the glass. Exclude the open space past the pillar.
        if(frame7&&!g.isPointInPath(frame7.path,x,y))continue
        const wiped=axes.some(axis=>{
          const dx=x-axis,dy=y-.76*h,deg=Math.atan2(dy,dx),r=Math.hypot(dx,dy)/Math.min(h*.66,w*.48)
          return deg>=-1.95&&deg<=-.09&&r<1&&r>.18
        })
        n[+wiped]++
        if(pixels[at]>150&&pixels[at+3]>75)wet[+wiped]++
      }
      check(n[0]>.01*w*h&&n[1]>.05*w*h,'visible glass')
      const outside=wet[0]/n[0],inside=wet[1]/n[1]
      check(blade>0&&blade<.035*w*h,'blade footprint')
      if(metro.quality===2)check(inside<outside&&outside>0,'cleared windshield')
      frame(510)
      check(water.tracks.value.image.width===256&&!a.spray.active,'release local mask')
      menu();camera(0)
      check(!a.inside&&!a.spray.active,'menu')
      return {samples,spray,blade,inside,outside}
    }""", variant)
    page.close()
    assert not errors, errors[:2]
    print(profile, variant or 'normal', json.dumps(result), flush=True)


if __name__ == '__main__':
    check_atlas()
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(PUBLIC))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f'http://127.0.0.1:{server.server_port}/race.html'
            with sync_playwright() as pw:
                path = os.getenv('CHROMIUM_PATH')
                gpu = ['--enable-gpu', '--use-angle=metal'] if 'Google Chrome.app' in (path or '') else ['--enable-unsafe-swiftshader']
                browser = pw.chromium.launch(executable_path=path, args=gpu)
                for q in (2, 1, 0):
                    check(browser, url, q)
                for mode in ('r7=0', 'hdr=0', 'ssr=0', 'unpacked', 'broken', 'truncated', 'corrupt',
                             'missing', 'r4=0', 'r3=0', 'bake=0', 'shinjuku=0'):
                    check(browser, url, 2, mode)
                browser.close()
        finally:
            server.shutdown()
