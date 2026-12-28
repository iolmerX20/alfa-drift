"""Exercise the default and legacy URLs using real local recordings in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, url, root):
    errors, external, recordings = [], [], []
    page = browser.new_page(viewport=dict(width=1280, height=760))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('popup', lambda p: external.append(p.url))
    page.add_init_script('window.requestAnimationFrame=()=>0')
    songs = {p.stem for p in (root / 'sound').glob('*.mp3')}
    ambience = {p.name for p in (root / 'sound/tokyo').glob('*.mp3')}

    def local_only(route):
        resource = urlsplit(route.request.url)
        if resource.scheme in ('blob', 'data'):
            return route.continue_()
        if resource.netloc != urlsplit(url).netloc:
            external.append(route.request.url)
            return route.abort()
        path = Path(resource.path)
        if path.parent == Path('/sound/tokyo') and path.suffix == '.mp3':
            assert path.name in ambience
        elif path.suffix == '.mp3' and path.stem not in ('daybreak', 'street', 'foley'):
            assert path.stem in songs
            recordings.append(path.stem)
        route.continue_()

    page.route('**/*', local_only)
    ev = page.evaluate

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=12000)

    def current_track():
        wait("document.querySelector('#creditsBox [aria-current=true]')")
        current = ev("document.querySelector('#creditsBox [aria-current=true]').dataset.track")
        assert current in recordings, recordings
        assert ev("$('tune').textContent===document.querySelector('#creditsBox [aria-current=true]').textContent")
        return current

    def start(query):
        recordings.clear()
        page.goto(url + query)
        wait('!bootMenu.loading')
        assert len(recordings)==1, recordings
        page.mouse.click(100, 105)
        assert not page.locator('iframe, #videoRadio, #tokyoPlayer, #playTokyo').count()
        first = current_track()
        assert first == 'tokyo-drift'
        if first == 'tokyo-drift':
            assert ev("$('tune').textContent==='Teriyaki Boyz — Tokyo Drift'")
        assert recordings == [first], recordings
        return first

    first = start('')
    ev('''mix();window.meter=ac.createAnalyser();vol.connect(meter)
    window.signal=()=>{const v=new Float32Array(2048);meter.getFloatTimeDomainData(v)
     return Math.max(...v.map(Math.abs))}''')
    wait("ac.state==='running' && signal()>.001 && models[0]")
    ev("garageView(false);mix()")
    wait("performance.getEntriesByType('resource').filter(e=>[...document.querySelectorAll('#radioTracks span')].some(t=>e.name.endsWith(t.dataset.track+'.mp3'))).length>0")
    assert current_track() == first and len(recordings)==2, recordings
    ev("begin();mix()")
    race_track = current_track()
    assert race_track != first and recordings == [first,race_track], recordings
    ev("clock=0;keys.KeyW=1;race(1/60);mix()")
    ev('pause();mix()')
    assert ev("$('skipSong').hidden")
    ev('pause();mix()')
    page.keyboard.press('m')
    assert ev("!$('tune').textContent && $('skipSong').hidden")
    page.keyboard.press('m')
    assert current_track() == race_track and recordings == [first,race_track]
    page.keyboard.press('n')
    order = ev("[...document.querySelectorAll('#radioTracks span')].map(t=>t.dataset.track)")
    assert current_track() == order[(order.index(race_track)+1)%len(order)]
    ev("menu();mix()")
    assert current_track() == first
    assert not external and not errors, (external, errors)
    print('PASS legacy demo URL, local Tokyo Drift, menu → garage → race, pause, M / N, no external traffic')

    page.set_viewport_size(dict(width=393, height=852))
    start('?radio=tokyo')
    start('')
    ev('''()=>{const Native=window.Audio;window.savedAudio=[]
     window.Audio=function(url){const a=new Native(url);savedAudio.push(a);return a}
    }''')
    page.locator('#localSong').set_input_files(root / 'sound' / 'daybreak.mp3')
    wait("!savedAudio[0].paused&&savedAudio[0].currentTime>.08&&$('tune').textContent==='daybreak'")
    ev('garageView(false);begin(0);mix()')
    assert not ev('savedAudio[0].paused')
    page.keyboard.press('n')
    current_track()
    assert ev('savedAudio[0].paused&&!savedAudio[0].getAttribute("src")')
    page.locator('#localSong').set_input_files(root / 'sound' / 'daybreak.mp3')
    wait('savedAudio[1].currentTime>.08')
    ev('savedAudio[1].currentTime=savedAudio[1].duration-.12')
    current_track()
    page.locator('#localSong').set_input_files(dict(name='broken.mp3', mimeType='audio/mpeg', buffer=b'bad audio'))
    wait("$('songStatus').textContent.includes('Не удалось')")
    current_track()
    assert not external and not errors, (external, errors)
    print('PASS phone, default and legacy URLs, on-device audio, skip, end, error recovery, no external traffic')
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'public'
    handler = partial(Quiet, directory=str(root))
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required'])
        check(browser, f'http://127.0.0.1:{server.server_port}/race.html', root)
        browser.close()
        server.shutdown()
