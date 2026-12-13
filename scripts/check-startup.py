"""Measure cold menu and model readiness, not GPU rendering. Run from repo root.
Usage: python scripts/check-startup.py [path/to/public] [runs]
"""
import functools, gzip, io, json, os, statistics, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv)>1 else 'public').resolve()
runs = int(sys.argv[2]) if len(sys.argv)>2 else 3
compressed = {'/'+f.name: gzip.compress(f.read_bytes(),6,mtime=0) for f in root.iterdir()
              if f.suffix in ('.js','.css','.bin','.html')}

class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError,ConnectionResetError): pass
    def send_head(self):
        key=self.path.partition('?')[0]
        if key not in compressed: return super().send_head()
        payload=compressed[key]
        self.send_response(200)
        self.send_header('Content-type',self.guess_type(key))
        self.send_header('Content-encoding','gzip')
        self.send_header('Content-length',str(len(payload)))
        self.end_headers()
        return io.BytesIO(payload)

def check(browser,url):
    page=browser.new_page(viewport=dict(width=844,height=390),has_touch=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    cdp=page.context.new_cdp_session(page)
    cdp.send('Network.enable')
    cdp.send('Network.emulateNetworkConditions',dict(offline=False,latency=65,
             downloadThroughput=1250000,uploadThroughput=625000))
    # Disable drawing on software GL. The production scripts, model decode,
    # audio and enabled state of the start button are otherwise unchanged.
    page.add_init_script("""window.requestAnimationFrame=()=>0
    window.times={}
    setInterval(()=>{
      const now=Math.round(performance.now())
      if(!times.ready&&typeof begin==='function'&&$('online').onclick)times.ready=now
      if(!times.garage&&document.body?.classList.contains('garage')&&!document.getElementById('raceGo').disabled)times.garage=now
      if(!times.song&&document.getElementById('tune')?.textContent)times.song=now
    },20)""")
    page.goto(url,wait_until='commit')
    page.wait_for_function("document.getElementById('start')&&document.styleSheets.length>9",polling=30)
    page.wait_for_timeout(450)
    # Force the same first recording on every run while the user taps Start.
    x,y=page.evaluate("""()=>{
     window.originalRandom=Math.random;Math.random=()=>.99999;times.tap=Math.round(performance.now())
     const r=document.getElementById('start').getBoundingClientRect()
     return [r.x+r.width/2,r.y+r.height/2]
    }""")
    page.touchscreen.tap(x,y)
    page.wait_for_function('times.ready',polling=30)
    page.evaluate('Math.random=originalRandom;mix()')
    page.wait_for_function("times.garage&&times.song&&!!models[1]",polling=60,timeout=60000)
    result=page.evaluate("""()=>{
      const files=performance.getEntriesByType('resource')
      const mesh=files.find(r=>r.name.includes('italia.'))
      return {...times,meshBytes:mesh.transferSize,songTitle:$('tune').textContent,
       earlyFinal:files.some(r=>/patio.png|portal.mp4/.test(r.name))}
    }""")
    assert not errors and not result['earlyFinal'] and 'Drift Anthem' in result['songTitle'],(errors,result)
    print(json.dumps(result,ensure_ascii=False),flush=True)
    page.close()
    return result

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
            results=[check(b,f'http://127.0.0.1:{server.server_port}/race.html') for _ in range(runs)]
            b.close()
        server.shutdown()
    print('Median ms', {key:statistics.median(r[key] for r in results) for key in ('ready','garage','song')})
