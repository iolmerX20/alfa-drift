"""AD-003. Exercise the rear spray and a rival's wake with fixed tyre loads.

Run with Python Playwright, e.g. CHROMIUM_PATH=/path/to/chrome python3 scripts/check-spray.py
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


PROBE = """() => {
 if(sfx)$('sound').click()
 garageView(false);choose(3,false);begin(0)
 d=116;clock=34;speed=50;slip=.45;x=0
 bot=[d+18,d+80];drivers[0].velocity=50
 put(hero,d,0,.5);put(red,d+18,0,0)
 red.visible=true;gold.visible=trafficRoot.visible=false
 weatherAt=()=>({wet:1,rain:1});weather.reset();camera(clock)
 const rear=new T.Vector3(0,.68,2.1).applyQuaternion(hero.quaternion).add(hero.position)
 const plume=weather.plumes[1],wake=weather.wakes[0],tail=S.getObjectByName('V50/Road mist')
 if(!plume.visible||!wake.visible||!tail?.visible)throw Error('Missing wet spray')
 const n=tail.geometry.drawRange.count
 const puffs=Array.from({length:n},(_,i)=>tail.geometry.attributes.puff.getY(i))
 const centre=plume.position.clone()
 function look(direction){
  C.position.copy(rear).addScaledVector(direction,6)
  C.lookAt(rear);weather.update()
  if(!plume.visible||centre.distanceTo(plume.position)>1e-6)throw Error('Fan moved')
  return plume.material.opacity
 }
 const through=centre.clone().sub(rear).normalize()
 const aligned=look(through),clear=look(through.clone().negate())
 const again=look(through),mist=wake.material.opacity
 weatherAt=()=>({wet:0,rain:0});weather.reset();camera(clock)
 const dry=!tail.visible&&![...weather.plumes,...weather.wakes].some(p=>p.visible)
 const gl=R.getContext()
 return {aligned,clear,again,mist,puffs,dry,lost:gl.isContextLost(),error:gl.getError()}
}"""


def check(page, url, quality):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world',{quality})
        localStorage.setItem('drift-music','off')""")
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("""typeof gridReady51!=='undefined' && gridReady51 && !bootMenu.loading &&
        models.every(Boolean) && streetRoad.ready && streetLight.ready && (metro.quality===0||metro.ready)""",
        polling=80, timeout=90000)
    assert page.evaluate("metro.quality") == quality
    row = page.evaluate(PROBE)
    assert not errors and not row["error"] and not row["lost"], (errors, row)
    assert row["dry"] and row["again"] == row["aligned"], row
    assert 0 < row["aligned"] < .5 * row["clear"] and row["clear"] > .2, row
    assert 0 < row["mist"] < .2 and row["puffs"] and 0 < max(row["puffs"]) < .065, row
    print("PASS spray", quality, "rear", round(row["aligned"], 3), "outside",
          round(row["clear"], 3), "wake", round(row["mist"], 3), "puffs", len(row["puffs"]))


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "public"
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--mute-audio"])
            for quality in (0, 1, 2):
                p = browser.new_page(viewport=dict(width=960, height=540))
                check(p, f"http://127.0.0.1:{server.server_port}/race.html?car=priora", quality)
                p.close()
            browser.close()
        server.shutdown()
