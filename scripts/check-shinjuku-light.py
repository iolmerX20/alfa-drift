"""Lighting regression for R3. Run from the repository root with Playwright.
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
FIELD = 'art/metro/shinjuku-light.bin.gz'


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
    assert struct.unpack_from('<4sHH', raw) == (b'R3D1', 128, 2048)
    assert len(raw) == 8 + 4*128*2048
    raw = bytearray(raw)
    for i in range(520, len(raw)):
        raw[i] = (raw[i]+raw[i-512]) % 256
    for row in range(8, len(raw), 512):
        for i in range(row+4, row+512):
            raw[i] = (raw[i]+raw[i-4]) % 256

    def sample(m, x, direction=0):
        if direction:
            u, v = int((x/36+.5)*64) + (64 if direction > 0 else 0), 1024+int((m-76)*512/208)
        else:
            u, v = int((x/22+.5)*128), int((m-76)*1024/208)
        return struct.unpack_from('4B', raw, 8+(v*128+u)*4)

    assert sample(156, 0)[3] < 45 < 120 < sample(120, 0)[3]
    assert sample(156, 0)[0] > sample(156, 0)[2]
    assert sample(105, 6)[2] > sample(105, 6)[0]
    bank = sample(178, 6, 1)
    assert bank[0] > bank[2]*1.7 and bank[0] > sample(178, 6, -1)[0]


def check(browser, url, profile, variant=''):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:1200]) if m.type == 'error' else None)
    if variant in ('broken', 'unpacked'):
        body = b'bad light' if variant == 'broken' else gzip.decompress((PUBLIC / FIELD).read_bytes())
        page.route('**/'+FIELD+'*', lambda r: r.fulfill(body=body, content_type='application/octet-stream'))
    if variant == 'missing':
        page.route('**/shinjuku-light.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','{profile}')
        localStorage.setItem('midnight-model','3')
        let seed=771;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    # These assertions pin the 80/280 m feather of the isolated reference.
    # check-districts.py exercises its joins with R8 enabled.
    page.goto(url+'?r8=0'+('&' + variant if '=' in variant else ''), timeout=90000)
    page.wait_for_function("""typeof shinjuku!=='undefined'&&!bootMenu.loading&&!!models[0]&&
        !!models[2]&&!!models[3]&&!!staging.ready&&(!metro.quality||metro.ready)&&
        (!streetLight||streetLight.ready||streetLight.failed)&&offices[0].version>1&&displays.material.visible""",
        polling=100, timeout=90000)
    if variant != 'shinjuku=0':
        page.wait_for_function('shinjuku.ready||shinjuku.failed', polling=100)
    page.evaluate("garageView(false);choose(3);$('lap2').click();begin(0)")
    result = page.evaluate("""variant=>{
      let samples=0
      const gl=R.getContext()
      function check(ok,label){if(!ok)throw Error(label+' at '+d)}
      const frame=(at,offset=0,cam=0,rain=false,stop=false,lane=0)=>{
       d=at;x=offset;view=cam;clock=rain?34:2.8;keys=stop?{KeyS:1}:{}
       speed=30;angle=move=0;bot=[at+14,at+36]
       race(0);put(red,d+10.4,x+lane,0);camera(clock)
       check(!gl.isContextLost()&&!gl.getError(),'WebGL')
       samples++
      }
      frame(176,5.7)
      check(hero.rig?.index===3&&laps===2,'stock Priora')
      if(['missing','r3=0','bake=0','shinjuku=0','broken'].includes(variant)){
       check(variant==='broken'?streetLight?.failed&&!streetLight.weight:!streetLight,'fallback')
       check(shinjuku.ready===(variant!=='shinjuku=0'),'preserve R2')
       check(streetKey.intensity===2.15&&weather.bounce.intensity>0,'original fill')
       frame(156,0,1,true)
       return {samples}
      }
      check(shinjuku.ready&&streetLight.ready&&!streetLight.failed,'assets')
      const u=streetLight.uniforms
      const count=shinjukuSources().length
      check(count===67&&u.r3Map.value.image.data.byteLength===1048576,'light field')
      check(weather.bounce.intensity===0&&streetLight.weight===1,'R3 fill')
      check(streetKey.color.r>streetKey.color.b,'bank colour')
      const inShadow=(box)=>box.x<0&&box.y>0&&box.z>5&&box.z<12&&box.w>.99
      check(inShadow(u.r3Blockers.value[0])&&inShadow(u.r3Blockers.value[3]),'both headlights blocked')
      frame(156,0,0,false,true,1.08)
      check(asphalt.uniforms.stopGlow.value===1&&u.r3BrakeAt.value[0].z===1,'stop lamp')
      check(!inShadow(u.r3Blockers.value[0])&&inShadow(u.r3Blockers.value[3]),'one headlight blocked')
      check(u.r3Keys.value.slice(0,4).some(v=>Math.abs(v.w)>.02),'caster')
      const lampY=drivingLights.lamp.position.y
      const axis=drivingLights.forward.y
      hero.rig.shell.rotation.x=-.035
      drivingLights.update();reflect()
      check(drivingLights.forward.y<axis-.01&&drivingLights.lamp.position.y<lampY-.03,'sprung beam')
      hero.rig.shell.rotation.x=0
      frame(156,0,1,true,false,-5.7)
      check(!inShadow(u.r3Blockers.value[0])&&!inShadow(u.r3Blockers.value[3]),'clear beams')
      check(u.r3BrakeAt.value[0].z===0&&weather.u.rain.value===0,'shelter, brake release')
      check(asphalt.uniforms.footprints.value[0].w>.9,'cockpit still casts')
      const key=u.r3Keys.value[0].toArray()
      for(const base of [0,3200]){
       for(const at of [80,85,110,156,176,248,275,280,390,2258,2400,2738]){
        frame(base+at,at===176?5.7:0,Number(at===110),true)
        const k=streetLight.weight
        check(Number.isFinite(k)&&k>=0&&k<=1,'blend')
        if(at<=80||at>=280)check(!k&&streetSky.intensity===1.38&&streetKey.intensity===2.15&&streetRim.intensity===2.55,'leave')
        else if(at===85||at===275)check(k>0&&k<1,'feather')
        else check(k===1,'active')
        if(at===156){
         const lamp=u.r3Keys.value[0]
         check(u.r3Origin.value===base&&Math.abs(lamp.z+base-key[2])<.001,'lap origin')
         check(weather.u.rain.value===0&&weather.u.wet.value>.9,'roof')
        }
        if(at===2400)check(weather.u.rain.value===0&&!u.r3On.value,'tunnel')
       }
      }
      frame(187,3.8)
      const opposing=traffic[0]
      put(opposing,201,-2.67,Math.PI);opposing.visible=true
      drivingLights.update();reflect()
      check(u.r3Traffic.value.w===1&&u.r3Traffic.value.y===-201,'oncoming car')
      check(opposing.userData.lightPools.every(m=>m.opacity===0),'no double beam')
      opposing.visible=false;reflect()
      check(u.r3Traffic.value.w===0,'clear traffic')
      frame(187,3.8)
      hero.position.y=.95;reflect()
      check(u.r3Hulls.value[0].w>.9&&asphalt.uniforms.footprints.value[0].w<.6,'lift')
      frame(158)
      menu();camera(0)
      check(!streetLight.weight&&!u.r3On.value&&streetKey.intensity===2.15,'menu reset')
      return {samples,count}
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
                for mode in ('hdr=0', 'unpacked', 'broken', 'missing', 'r3=0', 'bake=0', 'shinjuku=0'):
                    check(browser, url, 2, mode)
                browser.close()
        finally:
            server.shutdown()
