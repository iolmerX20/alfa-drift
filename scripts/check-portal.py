"""Regression checks against the actual game in Chromium.
Run with Python Playwright, optionally setting CHROMIUM_PATH.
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


def check(page):
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script('window.requestAnimationFrame=()=>0')
    page.goto(f'http://127.0.0.1:{server.server_port}/race.html')
    ev=page.evaluate
    def wait(expr):
        print(expr)
        page.wait_for_function(expr,polling=100,timeout=60000)
    wait('!bootMenu.loading && !!models[choice]')
    requests=[]
    page.on('request',lambda r: requests.append(r.url))
    assert ev("!filmRequested && !movie.poster && !portalScreen.visible")
    ev("unlock();begin(0);clock=60;d=FINISH-100;approach()")
    assert ev("gate.visible && !hasPlayed && !filmRequested && !movie.src")
    assert ev("d=FINISH;approach();mode==='photo'&&done===60")
    assert ev("$('photoNext').click();mode==='end'&&done===60")
    ev("menu()")
    page.click('#credits')
    for _ in range(4):
        page.click('#creditsTitle')
    assert ev("!portalEnabled && !movie.poster")
    page.keyboard.press('Escape')
    ev("begin(0);clock=55;bot[0]=FINISH+1;d=FINISH;approach()")
    assert ev("mode==='photo' && !inFilm && !filmRequested")
    assert ev("$('photoNext').click();mode==='split' && !inFilm && !filmRequested")
    assert not any('osin.jpg' in u or 'portal.mp4' in u for u in requests)
    ev("menu()")
    page.click('#credits')
    page.click('#creditsTitle',click_count=5)
    assert ev("portalEnabled && portalScreen.visible")
    page.keyboard.press('Escape')
    ev("unlock();begin(0);clock=60;d=FINISH-180;approach()")
    assert ev("gate.visible && !hasPlayed && movie.paused")
    ev("d=FINISH-100;approach()")
    wait('movie.currentTime>.25 || !!movie.error')
    print(ev('[mode,movie.currentTime,movie.error?.message,ac.state,movie.muted]'))
    assert ev("approach();portalScreen.material.map===portalVideo && !inFilm && !movie.muted && ac.state==='running'")
    ev("pause()")
    assert ev("movie.paused")
    ev("pause()")
    wait("!movie.paused")
    assert ev("""() => {
      const t=movie.currentTime
      movie.playbackRate=1;d=FINISH;approach();filmStep(.46)
      return mode==='portal'&&movie.classList.contains('screening')&&movie.currentTime>=t
    }""")
    ev("movie.playbackRate=6")
    wait("mode==='photo'")
    assert ev("!inFilm&&!movie.classList.contains('screening')&&!movie.classList.contains('onGate')")
    assert ev("$('photoNext').click();mode==='end'")
    ev("menu();$('lap2').click();begin(0);clock=80;d=FINISH-10;approach()")
    wait("movie.currentTime>.1&&!movie.paused")
    assert ev("laps===2 && !inFilm")
    ev("movie.playbackRate=6")
    wait('movie.ended')
    assert ev("mode==='play'")
    ev("movie.playbackRate=1;d=FINISH;approach();filmStep(.46)")
    wait("!movie.paused && movie.currentTime<5")
    assert ev("$('skip').click();mode==='photo' && !inFilm && movie.paused && !hasPlayed")
    assert not errors,errors
    print('PASS Osin portal, pause, continuous playback, replay after slow approach, skip')
if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'public'
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(root))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--enable-unsafe-swiftshader'])
            check(browser.new_page(viewport={'width':960,'height':540}))
            browser.close()
        server.shutdown()
