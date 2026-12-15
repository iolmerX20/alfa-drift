"""Shared release asset checks and headless WebGL fixture for the seven cars."""
import gzip
import json
import os
import struct
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright
from priora_pack import decode

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
MOTORS = PUBLIC / 'art' / 'motors'
NAMES = ['gt', 'italia', 'concept', 'priora', 'roadster', 'lowrider', 'antons']
LEVELS = ['Low', 'Medium', 'High']


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
        else:
            super().do_GET()

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


def data_for(file):
    raw = decode(gzip.decompress(file.read_bytes()))
    magic, version, size, n, typ = struct.unpack_from('<4s4I', raw)
    assert (magic, version, size, typ) == (b'glTF', 2, len(raw), 0x4e4f534a)
    g = json.loads(raw[20:20+n])
    assert len(raw) - n - 28 == g['buffers'][0]['byteLength']
    assert all('uri' not in e for e in g['buffers'] + g.get('images', []))
    return g, memoryview(raw)[28+n:]


def verify(prefix, stage, mounts):
    """Check independent rigid nodes, shape, transport bounds and optical profiles."""
    previous = 0
    for level in LEVELS:
        f = MOTORS / f'{prefix}-{level}.glb.pack'
        g, body = data_for(f)
        scene = g['scenes'][g['scene']]
        detail = scene['extras']
        assert detail['upgrade'] == stage and detail['level'] == level
        assert set(detail['cars']) == mounts.keys()
        seen = {car: set() for car in mounts}
        total = 0
        for num in scene['nodes']:
            n = g['nodes'][num]
            tag = n['extras']
            car, key = tag['car'], tag['mount']
            assert key not in seen[car]
            seen[car].add(key)
            prim, = g['meshes'][n['mesh']]['primitives']
            assert prim.get('mode', 4) == 4
            a = prim['attributes']
            assert {'POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'} <= a.keys()
            pos = g['accessors'][a['POSITION']]
            assert all(-4 < lo <= hi < 4 for lo, hi in zip(pos['min'], pos['max']))
            assert pos['count'] > 0
            assert all(g['accessors'][x]['count'] == pos['count'] for x in a.values())
            idx = g['accessors'][prim['indices']]
            assert idx['count'] % 3 == 0 and idx['type'] == 'SCALAR'
            v = g['bufferViews'][idx['bufferView']]
            start = v.get('byteOffset', 0) + idx.get('byteOffset', 0)
            fmt = {5123: 'H', 5125: 'I'}[idx['componentType']]
            indices = struct.unpack_from('<' + str(idx['count']) + fmt, body, start)
            assert max(indices) < pos['count']
            total += len(indices) // 3
        assert seen == mounts, seen
        assert total > previous
        previous = total
        print(prefix, level, len(scene['nodes']), total, f.stat().st_size, flush=True)


@contextmanager
def webgl():
    ThreadingHTTPServer.request_queue_size = 64
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(PUBLIC)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            path = os.getenv('CHROMIUM_PATH')
            args = ['--enable-gpu', '--use-angle=metal'] if 'Google Chrome.app' in (path or '') else ['--enable-unsafe-swiftshader']
            browser = pw.chromium.launch(executable_path=path, args=args)
            try:
                yield browser, f'http://127.0.0.1:{server.server_port}/race.html'
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


@contextmanager
def page_for(browser, url, profile, car, query='', setup=None, width=960, height=540):
    p = browser.new_page(viewport={'width': width, 'height': height})
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text[:1200]) if m.type == 'error' else None)
    if setup:
        setup(p)
    p.add_init_script(f"""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','{profile}')
        localStorage.setItem('midnight-model','{(car+1)%7}')
        let seed=1057;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    try:
        p.goto(url + '?car=' + NAMES[car] + query, timeout=90000)
        p.wait_for_function("""typeof collection!=='undefined' && !!collection && !bootMenu.loading &&
            !!models[0] && !!models[3] && !!staging.ready""", polling=70, timeout=80000)
        p.evaluate("""async()=>{
          await staging.ready
          requestModel(6);requestModel(1);requestModel(2)
        }""")
        p.wait_for_function("!!models[1]&&!!models[2]&&!!models[6]", polling=80, timeout=80000)
        p.evaluate("$('start').click()")
        assert p.evaluate("garageOpen && choice===hero.rig.index && choice") == car
        assert p.evaluate("localStorage.getItem('midnight-model')") == str((car+1)%7)
        yield p
        assert not errors, errors[:2]
    finally:
        p.close()
