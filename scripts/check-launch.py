"""Measure title and usable garage (not GPU frame rate) on a controlled HTTP link."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer
from functools import partial
from threading import Thread
import runpy
root=Path(sys.argv[1] if len(sys.argv)>1 else 'public').resolve()
Static=runpy.run_path('scripts/check-startup.py')['Static']
class Assets(Static):
    def end_headers(self):
        self.send_header('Cache-Control','max-age=600')
        super().end_headers()
ThreadingHTTPServer.request_queue_size = 64
with ThreadingHTTPServer(('127.0.0.1',0),partial(Assets,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    c=b.new_context(viewport=dict(width=960,height=540))
    for run in ['cold','warm']:
        p=c.new_page()
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        cdp=c.new_cdp_session(p)
        cdp.send('Network.enable')
        cdp.send('Network.emulateNetworkConditions',dict(offline=False,latency=65,downloadThroughput=1250000,uploadThroughput=625000))
        p.add_init_script("""window.requestAnimationFrame=()=>0
          localStorage.setItem('drift-world','2');localStorage.setItem('midnight-model','1')
          window.metrics={}
          setInterval(()=>{
           const now=Math.round(performance.now())
           if(!metrics.menu&&document.getElementById('start')&&!document.documentElement.hasAttribute('data-loading')){
            metrics.menu=now
            document.getElementById('start').click()
           }
           if(!metrics.menu)return
           if(!metrics.car&&garageOpen&&hero.rig?.index===choice)metrics.car=now
           if(!metrics.grid&&garageOpen&&!$('raceGo').disabled)metrics.grid=now
           if(!metrics.full&&!bootMenu.loading){
            metrics.full=now
            metrics.ready=models.every(Boolean)&&collection.level===2&&!!collection.cabins&&!!collection.coach&&
               metro.ready&&streetLight.ready&&streetRoad.ready&&shinjuku.ready&&okutama.ready
            metrics.amount=$('loadDone').textContent
            metrics.left=$('loadLeft').textContent
            metrics.percent=+$('loadNumber').textContent
           }
          },20)""")
        p.goto(f'http://127.0.0.1:{server.server_port}/race.html',wait_until='commit')
        p.wait_for_function('metrics.car&&metrics.grid&&metrics.full',polling=80,timeout=100000)
        stats=p.evaluate("""()=>{
          const files=performance.getEntriesByType('resource')
          const parts=files.filter(f=>f.name.includes('/fleet/'))
          return {...metrics,bytes:files.reduce((s,f)=>s+f.transferSize,0),fleet:parts.length,
           low:parts.filter(f=>f.name.includes('-Low.')).length,
           late:parts.filter(f=>f.responseEnd>metrics.menu+1).length}
        }""")
        print(run,stats,flush=True)
        assert not errors,errors
        # Older versions can still be measured with the same clock for comparison.
        if (root / 'loading.js').exists():
            assert stats['ready'] and stats['menu']<=stats['car']<=stats['grid']<=stats['full'], stats
            assert stats['percent']==100 and stats['left']=='0,0 МБ',stats
            assert not stats['low'],stats
            if (root / 'garage.js').exists():
                assert stats['menu']<=5000 and (run=='warm' or stats['late']>0),stats
        p.close()
    b.close()
    server.shutdown()
