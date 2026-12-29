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
        if key.endswith('.mp3') and 'Range' in self.headers:
            content=Path(self.translate_path(key)).read_bytes()
            first,last=self.headers['Range'].removeprefix('bytes=').split('-')
            start,end=int(first),int(last) if last else len(content)-1
            self.send_response(206)
            self.send_header('Content-type','audio/mpeg')
            self.send_header('Content-Range',f'bytes {start}-{end}/{len(content)}')
            self.send_header('Content-Length',str(end-start+1))
            self.end_headers()
            return io.BytesIO(content[start:end+1])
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
    const originalStart=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration>250)times.full=Math.round(performance.now())
      return originalStart.call(this,...args)
    }
    setInterval(()=>{
      const now=Math.round(performance.now())
      if(!times.loader&&document.getElementById('loadRail')&&document.documentElement.hasAttribute('data-loading'))times.loader=now
      if(!times.menu&&document.getElementById('start')&&!document.documentElement.hasAttribute('data-loading'))times.menu=now
      if(!times.ready&&typeof begin==='function'&&$('online').onclick)times.ready=now
      if(!times.garage&&document.body?.classList.contains('garage')&&!document.getElementById('raceGo').disabled)times.garage=now
      if(times.ready&&!times.song&&ac&&document.getElementById('tune').textContent){
        if(!window.probe){window.probe=ac.createAnalyser();vol.connect(window.probe)}
        const v=new Float32Array(2048);window.probe.getFloatTimeDomainData(v)
        if(Math.max(...v.map(Math.abs))>.001)times.song=now
      }
    },20)""")
    page.goto(url,wait_until='commit')
    page.wait_for_function('times.menu',polling=30,timeout=60000)
    assert page.evaluate("times.loader < times.menu && times.menu <= 5000 && !$('start').disabled")
    # The default URL always preloads Tokyo Drift.
    x,y=page.evaluate("""()=>{
     times.tap=Math.round(performance.now())
     const r=document.getElementById('start').getBoundingClientRect()
     return [r.x+r.width/2,r.y+r.height/2]
    }""")
    page.touchscreen.tap(x,y)
    page.wait_for_function('times.ready',polling=30)
    page.evaluate('mix()')
    page.wait_for_function("times.garage&&times.song&&times.full&&!!models[1]&&!bootMenu.loading",polling=60,timeout=60000)
    assert page.evaluate("$('loadNumber').textContent==='100'&&gridReady51&&hero.rig?.index===choice")
    result=page.evaluate("""()=>{
      const files=performance.getEntriesByType('resource')
      const mesh=files.find(r=>r.name.includes('italia.'))
      const paint=performance.getEntriesByName('first-contentful-paint')[0]
      const parts=files.filter(r=>r.name.endsWith('tokyo-drift.mp3')).map(r=>r.encodedBodySize)
      return {...times,parts,paint:Math.round(paint?.startTime||0),meshBytes:mesh.transferSize,songTitle:$('tune').textContent,
       earlyFinal:files.some(r=>/patio.png|portal.mp4/.test(r.name))}
    }""")
    assert result['song'] < result['garage'] and result['song'] < result['full'],result
    assert result['parts']==[393216,(root/'sound/tokyo-drift.mp3').stat().st_size-393216],result
    assert not errors and not result['earlyFinal'] and 'Tokyo Drift' in result['songTitle'],(errors,result)
    print(json.dumps(result,ensure_ascii=False),flush=True)
    page.close()
    return result

if __name__=='__main__':
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
            results=[check(b,f'http://127.0.0.1:{server.server_port}/race.html') for _ in range(runs)]
            b.close()
        server.shutdown()
    print('Median ms', {key:statistics.median(r[key] for r in results) for key in ('loader','paint','ready','menu','garage','song')})
