"""R5 Priora transport, moving parts, tuning, upgrades and failover.
Run at the repo root. Only Playwright and a Chromium browser are required.
"""
import gzip
import hashlib
import json
import os
import struct
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright
from priora_pack import decode

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
FLEET = PUBLIC / 'fleet'
LAST = 'Priora-R5-High.glb.pack.part3'


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
        else:
            super().do_GET()


def glb(parts):
    data = gzip.decompress(b''.join(p.read_bytes() for p in parts))
    if '.glb.pack' in parts[0].name:
        data = decode(data)
    magic, version, size, n, typ = struct.unpack_from('<4s4I', data)
    assert (magic, version, size, typ) == (b'glTF', 2, len(data), 0x4e4f534a)
    g = json.loads(data[20:20+n])
    assert len(data) - n - 28 == g['buffers'][0]['byteLength']
    assert all('uri' not in e for e in g['buffers'] + g.get('images', []))
    return g


def assets():
    previous = 0
    for level in ('Low', 'Medium', 'High'):
        name = f'Priora-R5-{level}.glb.pack'
        body = [FLEET / (name+f'.part{i}') for i in range(4)] if level == 'High' else [FLEET / name]
        actor = [FLEET / f'PrioraDriver-R5-{level}.glb.gz']
        size = sum(f.stat().st_size for f in body+actor)
        assert previous < size < 4_000_000
        previous = size
        export, rig = glb(body), glb(actor)
        for g in (export, rig):
            assert g['scenes'][0]['extras'] == {'r5': True, 'level': level}
        meshes = {n['name']: n for n in export['nodes']}
        points = {n['name']: n for n in rig['nodes']}
        assert {'Shell', 'Cabin.001', 'WindowTrim', 'Rim'} <= meshes.keys()
        visible = export['meshes'][meshes['WindowTrim']['mesh']]['primitives']
        assert len(visible) == 1 and 'COLOR_0' in visible[0]['attributes']
        assert export['materials'][visible[0]['material']]['name'] == 'Seat cloth'
        for code in ('FL', 'FR', 'RL', 'RR'):
            axle = meshes['Axle'+code]
            parts = {export['nodes'][index]['extras']['wheelPart'] for index in axle['children']}
            assert parts == {'Face', 'Tyre'} | ({'Rotor', 'Carrier'} if code[0] == 'F' else {'Drum'})
            assert 'mesh' not in points['Wheel_'+code]
        outer = export['meshes'][meshes['Shell']['mesh']]['primitives']
        passes = {export['materials'][p['material']]['name']: p['attributes'] for p in outer}
        for m in ['Black pearl', 'Seams', 'EPDM', 'Carbon tint']:
            assert '_CAVITY' in passes[m]
        assert 'TEXCOORD_0' in passes['Carbon tint']
        assert {'Garnet', 'Red glass', 'Stop strip', 'Outer lens',
                'Optical polycarbonate', 'Prism', 'Enamel', 'Looking glass'} <= passes.keys()
        assert len(rig['animations']) == 1 and len(rig['animations'][0]['channels']) == 21
        assert 'Push' in points and 'Steering' in points
        window = rig['meshes'][points['DriverWindow']['mesh']]['primitives'][0]
        assert len(window['targets']) == 1 and 'POSITION' in window['targets'][0]
        print(level, size, 'bytes, complete pair', flush=True)


def transport(page, level):
    key = f'Priora-R5-{level}.glb.pack'
    names = [key+f'.part{i}' for i in range(4)] if level == 'High' else [key]
    data = decode(gzip.decompress(b''.join((FLEET/n).read_bytes() for n in names)))
    result = page.evaluate("""async paths=>{
      const blobs=await Promise.all(paths.map(async path=>(await fetch('./fleet/'+path)).blob()))
      const stream=new Blob(blobs).stream().pipeThrough(new DecompressionStream('gzip'))
      const src=await new Response(stream).arrayBuffer()
      const start=performance.now(),data=PrioraR5.unpack(src)
      const ms=performance.now()-start
      const hash=await crypto.subtle.digest('SHA-256',data)
      const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
      for(const [index,value] of [[0,0],[4,0xffffffff],[8,0],[12,0xffffffff],[16,0],[17,0],[18,254]]){
       const header=new DataView(src)
       const old=header.getUint32(index,true)
       header.setUint32(index,value,true)
       let bad=false
       try{PrioraR5.unpack(src)}catch{bad=true}
       if(!bad)throw Error('damaged archive accepted '+index)
       header.setUint32(index,old,true)
      }
      return {ms,digest}
    }""", names)
    assert result['digest'] == hashlib.sha256(data).hexdigest()
    print('Exact browser decode', level, result['digest'], round(result['ms'], 2), 'ms', flush=True)


def first_visit(browser, url):
    """Cold High, no storage. Select car 3 after its High files are in flight."""
    page = browser.new_page(viewport={'width': 1170, 'height': 680})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
        window.requestAnimationFrame=()=>0
        const send5=window.fetch.bind(window)
        const delay5={}
        window.unlock5={}
        for(const label of ['low','high','rest']){
          const gate=new Promise(done=>unlock5[label]=done)
          delay5[label]=gate
        }
        window.transfers5={}
        window.fetch=async (url,options)=>{
          const path=String(url).split('/').pop().split('?')[0]
          const key=path==='PrioraDriver-R5-Low.glb.gz'?'low':
            path==='Priora-R5-High.glb.pack.part3'?'high':
            path==='Roadster-High.glb'?'rest':''
          if(key){
            transfers5[key]=true
            await delay5[key]
          }
          return send5(url,options)
        }
        window.pictures5={}
        const src5=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src')
        Object.defineProperty(HTMLImageElement.prototype,'src',{...src5,set(url){
          const file=String(url).split('/').pop().split('?')[0]
          if(!pictures5[file])pictures5[file]=[]
          pictures5[file].push(this.fetchPriority)
          src5.set.call(this,url)
        }})
    """)
    page.goto(url, wait_until='domcontentloaded')

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=60000)

    wait("!bootMenu.loading && transfers5.low")
    assert page.evaluate('choice===1 && metro.quality===2 && !collection')
    page.evaluate("$('start').click()")
    # These are the visible grid, street fronts and wet-road textures.
    # Their queues must open independently of the delayed shared cars.
    files = ['ads.webp', 'dawn.webp', 'cast.webp', 'shops.webp', 'districts.webp',
             'offices.webp', 'faces.webp', 'tokyo-v3.webp', 'surfaces-v3.webp',
             'Diffuse.jpg', 'Rough.jpg', 'nor_gl.jpg', 'finish-nr.webp']
    wait("pictures5['nor_gl.jpg'] && pictures5['finish-nr.webp']")

    def check_priorities():
        pictures = page.evaluate('pictures5')
        for file in files:
            assert pictures.get(file) == ['high'], (file, pictures.get(file))

    check_priorities()
    page.evaluate("unlock5.low()")
    wait('collection?.level===0 && transfers5.high')
    page.evaluate("$('nextCar').click();$('nextCar').click()")
    assert page.evaluate("choice===3 && hero.rig.index===3 && collection.detail.scene.userData.level==='Low'")
    page.evaluate("unlock5.high()")
    wait("transfers5.rest && collection.previewBase && collection.detail.scene.userData.level==='High'")
    assert page.evaluate("hero.rig.index===3 && collection.level===0 && collection.lada.scene.userData.level==='High'")
    page.evaluate("unlock5.rest()")
    wait("collection.level===2 && !collection.previewBase && streetRoad.ready && streetLight.ready && metro.ready && shinjuku.ready")
    check_priorities()
    assert page.evaluate("hero.rig.index===3 && collection.detail.userData.r5")
    page.close()
    assert not errors, errors[:2]
    print('PASS fresh selection, single street requests, Low to High, late garage choice', flush=True)


def direct_link(browser, url):
    """The review link should leave the regular garage preference alone."""
    for tail, enabled in [('', True), ('&r5=0', False)]:
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("""window.requestAnimationFrame=()=>0
            localStorage.setItem('drift-world','0')
            localStorage.setItem('midnight-model','1')""")
        page.goto(url + '?car=priora' + tail, wait_until='domcontentloaded')
        page.wait_for_function("""!bootMenu.loading && typeof collection!=='undefined' &&
            collection?.level===0 && hero.rig""", polling=70, timeout=60000)
        page.evaluate("$('start').click()")
        assert page.evaluate("choice===3 && hero.rig.index===3 && $('modelTitle').textContent==='Lada Priora'")
        assert page.evaluate('!!collection.detail.userData.r5') == enabled
        assert page.evaluate("localStorage.getItem('midnight-model')") == '1'
        page.evaluate("$('nextCar').click()")
        assert page.evaluate("choice===4 && localStorage.getItem('midnight-model')==='4'")
        page.close()
        assert not errors, errors[:2]
    print('PASS direct link, stock comparison and saved preference', flush=True)


def check(browser, url, profile, variant=''):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors, retries = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:1200]) if m.type == 'error' else None)
    if variant in ('truncated', 'retry', 'corrupt-driver'):
        path = 'PrioraDriver-R5-High.glb.gz' if variant == 'corrupt-driver' else LAST
        data = (FLEET / path).read_bytes()

        def respond(route):
            retries.append(True)
            if variant == 'retry' and len(retries) > 1:
                return route.continue_()
            if variant == 'corrupt-driver':
                body = data[:-5] + bytes([data[-5] ^ 0xff]) + data[-4:]
            else:
                body = data[:-510]
            route.fulfill(body=body, content_type='application/octet-stream')

        page.route('**/fleet/'+path+'*', respond)
    if variant == 'missing':
        page.route('**/priora.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    upgrading = variant in ('upgrade', 'partial', 'cancel')
    if upgrading:
        # Reproduce a player arriving from the previous release. Allow the
        # previous flag, but deliberately hold one of the new High chunks.
        if variant != 'upgrade':
            page.add_init_script('window.holdRest=true')
        page.add_init_script("""localStorage.setItem('drift-fleet-33-2','ready')
            const nativeFetch=window.fetch.bind(window)
            const hold=new Promise(r=>window.finishHigh=r)
            const rest=new Promise(r=>window.finishRest=r)
            window.fetch=async (u,o)=>{
              if(window.holdRest&&String(u).includes('Roadster-High.glb')){window.restWaiting=true;await rest}
              if(String(u).includes('Priora-R5-High.glb.pack.part3')){window.waitingHigh=true;await hold}
              return nativeFetch(u,o)
            }""")
    page.add_init_script(f"""window.requestAnimationFrame=()=>0
        localStorage.setItem('drift-world','{profile}')
        localStorage.setItem('midnight-model','3')
        let seed=1057;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    page.goto(url+('?' + variant if '=' in variant else ''), timeout=90000)
    level = 0 if upgrading else profile
    page.wait_for_function(f"""typeof collection!=='undefined'&&collection?.level==={level}&&
        !bootMenu.loading&&!!models[0]&&!!models[3]&&!!staging.ready&&
        (!metro.quality||metro.ready)&&(!streetLight||streetLight.ready||streetLight.failed)&&
        (!streetRoad||streetRoad.ready||streetRoad.failed)""", polling=100, timeout=90000)
    if not variant:
        transport(page, ('Low', 'Medium', 'High')[profile])
    page.evaluate("garageView(false);choose(3);$('lap2').click();begin(0)")
    if upgrading:
        page.wait_for_function('window.waitingHigh', polling=50)
        page.evaluate("""()=>{
          view=0;clock=34;speed=27;d=162;keys={KeyS:true};race(0);camera(clock)
          builds[3]=[3,2,2,1,1];wear(hero,0)
          driveWheels(hero,162,.19);driveWheels(hero,163,.19)
          hero.rig.shell.userData.pose(1.63)
          window.snapshot5=()=>{
           const {wheels,shell,paint,wing}=hero.rig
           return [shell.userData.age5,shell.getObjectByName('Push').visible,
            shell.getObjectByName('DriverWindow').morphTargetInfluences[0],
            shell.userData.stop5.value,paint.color.getHex(),wing.visible,
            ...Object.values(wheels).flatMap(w=>[w.rotation.y,w.userData.hub.rotation.x,w.userData.rim,w.userData.compound.value]),
            hero.spinAt,clock,d,speed]
          }
          window.low5=snapshot5()
          if(!low5[1]||low5[2]!==1||!low5[3])throw Error('wrong Low pose')
          finishHigh()
        }""")
        if variant in ('partial', 'cancel'):
            page.wait_for_function("""window.restWaiting && collection.level===0 &&
                collection.detail.scene.userData.level==='High' &&
                collection.lada.scene.userData.level==='High' && !!collection.previewBase""", polling=50)
            assert page.evaluate('JSON.stringify(snapshot5())===JSON.stringify(low5)')
            if variant == 'cancel':
                page.evaluate("""()=>{
                  window.detail5=v=>{
                   const quality=$('worldDetail')
                   quality.value=String(v)
                   quality.dispatchEvent(new Event('change'))
                  }
                  detail5(0)
                }""")
                assert page.evaluate("""metro.quality===0 && !collection.previewBase &&
                    collection.detail.scene.userData.level==='Low' && collection.lada.scene.userData.level==='Low' &&
                    JSON.stringify(snapshot5())===JSON.stringify(low5)""")
            page.evaluate("finishRest()")
            if variant == 'cancel':
                page.evaluate("""async()=>{
                  await Promise.all([...fleetFiles.values()])
                  await new Promise(resolve=>setTimeout(resolve,110))
                }""")
                assert page.evaluate('collection.level===0 && collection.detail.scene.userData.level==="Low"')
                page.evaluate('detail5(2)')
        page.wait_for_function('collection.level===2 && !collection.previewBase', polling=50, timeout=80000)
        low, high = page.evaluate('[low5,snapshot5()]')
        assert low == high, (low, high)
        page.evaluate("builds[3]=stock(3);wear(hero,0);keys={};begin(0)")
    result = page.evaluate("""variant=>{
      const check=(v,m)=>{if(!v)throw Error(m+' '+variant+' '+collection.level)}
      const eq=(x,y)=>Math.abs(x-y)<1e-5
      const {shell,wheels,paint,wing}=hero.rig
      const node=k=>shell.getObjectByName(k)
      const gl=R.getContext()
      let frames=0
      function draw(at,cam=0){
       d=at;view=cam;speed=32;x=0;clock=34;angle=move=0;bot=[d+21,d+39]
       race(0);camera(clock)
       check(!gl.isContextLost()&&!gl.getError(),'WebGL')
       frames++
      }
      draw(178)
      const fresh=['','retry','upgrade','partial','cancel'].includes(variant)
      check(!!collection.lada.userData?.r5===fresh&&!!collection.detail.userData?.r5===fresh,'mixed pair')
      check(laps===2&&choice===3&&hero.rig.index===3&&node('DriverWindow')&&node('Push'),'rig')
      check(Object.keys(wheels).length===4&&!!shell.userData.stop5===fresh,'attachments')
      if(!fresh){
       check(!node('Shell')?.userData.r5&&node('Projector lenses'),'fallback')
       shell.userData.pose(1.7)
       check(node('Push').visible,'fallback actor')
       shell.userData.pose(0);draw(185,1)
       return {frames,fallback:true}
      }
      check(node('Shell')&&!node('Projector lenses')&&!node('Lens bezels'),'native optics')
      check(shell.userData.steering&&node('Pedal box')&&eq(shell.userData.axleDistance,2.492),'cabin')
      check(hero.fire.parent===shell&&eq(hero.fire.position.x,-.514)&&eq(hero.fire.position.y,.082),'outlet')
      check(paint.clearcoatRoughness<.18&&paint.userData.compactBody.value===0,'paint')
      const mats=new Map()
      node('Shell').traverse(n=>{if(n.isMesh)mats.set(n.material.name,n)})
      check(mats.get('Carbon tint').geometry.attributes.uv,'glass coordinates')
      check(mats.get('EPDM').geometry.attributes._cavity,'cavity channel')
      for(const name of ['Garnet','Red glass','Stop strip','Outer lens','Optical polycarbonate','Looking glass']){
       check(mats.has(name),'missing '+name)
      }
      const trim=node('WindowTrim'),pane=node('DriverWindow'),pu=node('Push')
      check(trim?.isMesh&&trim.parent===shell.userData.inside5&&!trim.parent.visible,'closed cabin')
      check(!node('Cabin001').visible,'hidden cockpit')
      const marker=new T.Vector3(),inv=new T.Matrix4()
      function top(){
       pane.updateWorldMatrix(true,false)
       inv.copy(shell.matrixWorld).invert().multiply(pane.matrixWorld)
       let y=-Infinity
       for(let i=0;i<pane.geometry.attributes.position.count;i++)
        y=Math.max(y,pane.getVertexPosition(i,marker).applyMatrix4(inv).y)
       return y
      }
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true}))
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',bubbles:true}))
      check(burstAt===clock,'E')
      let previous=0,samples=0,first=-1,last=-1,open=0
      const initial=top()
      for(let i=0;i<=226;i++){
       clock=34+i/60;race(0)
       const f=pane.morphTargetInfluences[0]
       check(i<40?f>=previous-.0001:f<=previous+.0001,'glass direction')
       if(f===0)check(!trim.parent.visible,'interior visible with closed glass')
       if(f>.001)check(trim.parent.visible,'interior missing with open glass')
       if(pu.visible){
        check(f>=.9999&&top()<.795&&shell.userData.inside5.visible,'early activation')
        if(first<0)first=i
        last=i
       }
       if(i===90)open=top()
       previous=f;samples++
      }
      check(first===34&&last>=185&&!pu.visible&&!shell.userData.inside5.visible,'window interval')
      check(initial>1.22&&initial-open>.43&&eq(top(),initial),'window stroke')
      for(const age of [.57,1.08,1.9,3.073]){
       shell.userData.pose(age)
       const y=pu.position.z
       for(let i=0;i<5;i++)shell.userData.pose(age)
       check(eq(y,pu.position.z),'animation drift')
      }
      shell.userData.pose(0)
      keys={KeyS:true};draw(168)
      check(shell.userData.stop5.value===1,'stop on')
      keys={};draw(177)
      check(shell.userData.stop5.value===0,'stop off')
      driveWheels(hero,177,.216);driveWheels(hero,178,.216)
      const wheelKeys=Object.entries(wheels)
      for(const [name,w] of wheelKeys){
       const front=name.startsWith('wheel_f'),left=name.endsWith('l')
       const {hub,priora}=w.userData
       check(priora&&eq(w.position.x,left?-.722:.722)&&eq(w.position.y,.302)&&eq(w.position.z,front?-1.305:1.187),'pivot')
       check(!!w.rotation.y===front&&Math.abs(hub.rotation.x)>.001,'spin')
       const child=part=>hub.children.find(n=>n.userData.wheelPart===part)
       check(child('Tyre')&&child('Face')&&child(front?'Rotor':'Drum'),'wheel components')
       const fixed=w.children.find(n=>n.userData.upright)
       check(!!fixed===front&&(!fixed||fixed.userData.wheelPart==='Carrier'),'fixed caliper')
      }
      const left=wheels.wheel_fl,right=wheels.wheel_fr
      check(!eq(left.rotation.y,right.rotation.y)&&!eq(left.userData.hub.rotation.x,right.userData.hub.rotation.x),'inside radius')
      let kits=0
      for(let i=0;i<12;i++){
       const rim=i%4,compound=i%3,aero=Math.floor(i/4)
       builds[3]=[i,rim,aero,0,compound]
       wear(hero,0)
       check(wing.visible===!!aero&&paint.userData.livery.value===Number(i===11),'finish')
       check(paint.color.getHex()===paintHex(hero,3),'colour')
       for(const [,w]of wheelKeys){
        const {hub,options,compound:tyre}=w.userData
        const part=k=>hub.children.find(n=>n.userData.wheelPart===k)
        check(part('Tyre').visible&&part('Face').visible===!rim,'stock face')
        check(tyre.value===compound&&options.filter(n=>n.visible).length===+!!rim,'tyre / rim')
        check(!rim||options[rim].visible,'selected rim')
       }
       if(i%2||!i)draw(163+i)
       kits++
      }
      builds[3]=stock(3);wear(hero,0)
      draw(178,1);draw(178)
      check(!pu.visible&&!gl.getError(),'cabin return')
      return {frames,samples,first,last,kits,stroke:initial-open,wheels:wheelKeys.length}
    }""", variant)
    page.close()
    assert not errors, errors[:2]
    if variant in ('truncated', 'retry'):
        assert len(retries) == 2, retries
    if variant == 'corrupt-driver':
        assert retries
    print(profile, variant or 'normal', json.dumps(result), flush=True)


if __name__ == '__main__':
    assets()
    ThreadingHTTPServer.request_queue_size = 64
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(PUBLIC))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f'http://127.0.0.1:{server.server_port}/race.html'
            with sync_playwright() as pw:
                path = os.getenv('CHROMIUM_PATH')
                gpu = ['--enable-gpu', '--use-angle=metal'] if 'Google Chrome.app' in (path or '') else ['--enable-unsafe-swiftshader']
                browser = pw.chromium.launch(executable_path=path, args=gpu)
                first_visit(browser, url)
                direct_link(browser, url)
                for q in (2, 1, 0):
                    check(browser, url, q)
                for mode in ('upgrade', 'partial', 'cancel', 'retry', 'truncated', 'corrupt-driver', 'missing',
                             'r5=0', 'r4=0', 'r3=0', 'shinjuku=0'):
                    check(browser, url, 2, mode)
                browser.close()
        finally:
            server.shutdown()
