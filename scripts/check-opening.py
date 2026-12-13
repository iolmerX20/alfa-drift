"""Test the demo queue without contacting YouTube, plus real local audio playback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Emulate the documented IFrame API events. Playback on YouTube itself
# depends on the viewer, territory and permissions for the particular video.
PLAYER = """
window.YT={Player:class {
 constructor(id,options){
  this.options=options;window.embed=this;this.plays=0
  setTimeout(()=>options.events.onReady({target:this}),10)
 }
 setVolume(value){this.volume=value}
 playVideo(){this.plays++;this.playing=true;this.signal(1)}
 pauseVideo(){this.playing=false}
 destroy(){this.destroyed=true;this.playing=false}
 signal(data){this.options.events.onStateChange({target:this,data})}
}}
window.onYouTubeIframeAPIReady()
"""


def check(browser, url, root):
    errors, requests = [], []
    page = browser.new_page(viewport=dict(width=1280, height=760))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.add_init_script('window.requestAnimationFrame=()=>0')
    page.route('https://www.youtube.com/iframe_api',
               lambda route: route.fulfill(content_type='application/javascript', body=PLAYER))
    ev = page.evaluate

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=10000)

    def phonk():
        wait("document.querySelector('#radioTracks [aria-current=true]') && $('videoRadio').hidden")

    def start():
        page.goto(url + '?radio=tokyo')
        assert ev("!$('playTokyo').hidden")
        page.mouse.click(100, 105)
        wait('window.embed?.playing')
        assert ev("embed.options.videoId==='iuJDhFRDx9M'&&$('tune').textContent==='Teriyaki Boyz — Tokyo Drift'")

    start()
    assert not any('drift-anthem.mp3' in r or 'perun.mp3' in r for r in requests)
    ev("garageView(false);mix();begin(0);mix();keys.KeyW=1;race(1/60);mix()")
    assert ev("embed.playing&&embed.plays===1&&embed.volume>40&&!$('videoRadio').hidden")
    ev('pause();mix()')
    assert ev("!embed.playing&&$('videoRadio').hidden")
    ev('pause();mix()')
    page.keyboard.press('m')
    assert not ev('embed.playing')
    page.keyboard.press('m')
    assert ev('embed.playing')
    page.keyboard.press('n')
    phonk()
    assert ev('embed.destroyed')
    start()
    ev('embed.signal(0)')
    phonk()
    start()
    ev('embed.options.events.onError({target:embed,data:150})')
    phonk()
    print('PASS demo opening, menu → garage → race, pause, M / N, end and error fallback (stub player)')

    requests.clear()
    page.set_viewport_size(dict(width=393, height=852))
    page.goto(url + '?radio=tokyo')
    page.mouse.click(12, 405)
    phonk()
    assert not any('youtube.com' in r for r in requests)
    page.goto(url)
    ev('''()=>{const Native=window.Audio;window.savedAudio=[]
     window.Audio=function(url){const a=new Native(url);savedAudio.push(a);return a}
    }''')
    page.mouse.click(12, 405)
    phonk()
    page.locator('#localSong').set_input_files(root / 'sound' / 'daybreak.mp3')
    wait("!savedAudio[0].paused&&savedAudio[0].currentTime>.08&&$('tune').textContent==='daybreak'")
    ev('garageView(false);begin(0);mix()')
    assert ev('!savedAudio[0].paused')
    page.keyboard.press('n')
    phonk()
    assert ev('savedAudio[0].paused&&!savedAudio[0].getAttribute("src")')
    assert not any('youtube.com' in r for r in requests)
    assert not errors, errors
    print('PASS compact viewport, no YouTube on default URL, local MP3, race continuity and cleanup')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'public'
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
        check(browser, f'http://127.0.0.1:{server.server_port}/race.html', root)
        browser.close()
        server.shutdown()
