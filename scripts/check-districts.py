"""R8. Test the live two-lap scene in Chromium with WebGL 2.

Run with Python Playwright, optionally setting CHROMIUM_PATH. The baseline
R2–R4 scripts continue to pin the isolated reference with ?r8=0.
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
DATA = PUBLIC / 'art/metro'


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check_packed():
    raw = gzip.decompress((DATA/'districts.bin.gz').read_bytes())
    assert struct.unpack_from('<4sHH', raw) == (b'R8D1', 98, 3232)
    assert len(raw) == 8+98*3232*4
    glb = gzip.decompress((DATA/'west-gate.glb.gz').read_bytes())
    magic, version, size, n, kind = struct.unpack_from('<4sIII4s', glb)
    assert (magic, version, size, kind) == (b'glTF', 2, len(glb), b'JSON')
    doc = json.loads(glb[20:20+n])
    assert {m['name'] for m in doc['meshes']} == {'quay','sunblade','arcLight','chevronL','chevronR'}
    for module in doc['meshes']:
        primitive = module['primitives'][0]
        attrs = primitive['attributes']
        assert {'POSITION','NORMAL','TEXCOORD_0','_SURFACE','_GLOW','COLOR_0'} == set(attrs)
        assert len({doc['accessors'][i]['count'] for i in attrs.values()}) == 1


def open_game(browser, url, variant='normal'):
    errors = []
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:1000]) if m.type == 'error' else None)
    if variant == 'missing':
        page.route('**/districts.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    if variant == 'forest':
        page.route('**/okutama.js*', lambda r: r.fulfill(body='', content_type='application/javascript'))
    if variant == 'corrupt':
        for name in ['districts.bin.gz','west-gate.glb.gz']:
            page.route('**/art/metro/'+name+'*', lambda r: r.fulfill(body='bad header'))
    if variant == 'delayed':
        page.add_init_script("""const realFetch=window.fetch
          window.waiting8=0
          const hold=new Promise(resolve=>window.release8=resolve)
          window.fetch=(url,...args)=>/districts\\.bin|west-gate\\.glb/.test(String(url))
            ?(waiting8++,hold.then(()=>realFetch(url,...args))):realFetch(url,...args)""")
    page.add_init_script("""window.requestAnimationFrame=()=>0
      localStorage.setItem('drift-world','2')
      localStorage.setItem('midnight-model','3')
      let seed=78167;Math.random=()=>((seed=seed*48271%2147483647)/2147483647)""")
    page.goto(url+('?r8=0' if variant == 'off' else ''), timeout=90000)
    if variant == 'delayed':
        page.wait_for_function("waiting8===2 && collection?.level===2 && models.every(Boolean)", polling=60)
        assert page.evaluate("bootMenu.loading && !$('start').disabled && !garageOpen && !streetLight.uniforms.r8Map.value")
        page.evaluate("$('start').click();choose(3);$('queue51').click();$('raceGo').click()")
        assert page.evaluate("garageOpen && queued51 && !gridReady51 && $('raceGo').disabled && mode==='home'")
        page.evaluate("$('queue51').click();$('garageBack').click()")
        assert page.evaluate("!queued51 && !garageOpen && mode==='home'")
        page.evaluate("release8()")
    page.wait_for_function("""typeof shinjuku!=='undefined'&&!bootMenu.loading&&!!staging.ready&&
        collection?.level===2&&!!models[0]&&!!models[2]&&!!models[3]&&shinjuku.ready&&
        streetLight.ready&&streetRoad.ready&&metro.ready&&(!okutama||okutama.ready)""",
        polling=100, timeout=80000)
    if variant not in ('missing','off'):
        page.wait_for_function('streetLight.extraFailed||streetLight.extension()===1', polling=50)
        page.evaluate('route8.parts.then(()=>true)')
    page.evaluate("""() => {
      garageView(false);choose(3);$('lap2').click();begin(0)
      window.step8=(a,t=34,v=0,offset=1.14)=>{
       d=a;x=offset;view=v;speed=51;clock=t;angle=move=0;bot=[d+21,d+38];race(0);camera(t)
       const gl=R.getContext()
       if(gl.getError()||gl.isContextLost())throw Error('WebGL at '+d)
      }
    }""")
    return page, errors


GEOMETRY = """() => {
 function check(ok,what){if(!ok)throw Error(what+' at '+d)}
 const root=city.getObjectByName('R2/Shinjuku')
 check(laps===2&&root&&okutama.ready&&!okutama.failed,'scene')
 const pos=new T.Vector3(),rails=[[],[]],clearance={},counts={}
 let vertices=0,joins=0,largestGap=0
 function lot(key,a,m){
  const g=root.getObjectByName('R2/'+key)?.geometry
  check(g?.index.count>0&&m.determinant()>.99,'bad part '+key)
  const v=g.attributes.position
  counts[key]=(counts[key]||0)+1
  for(let i=0;i<v.count;i++){
   pos.fromBufferAttribute(v,i).applyMatrix4(m)
   const s=-pos.z,h=pos.y-hill(s),x=pos.x-X(s)
   const clear=Math.abs(x)-(x>0?pitOffset(s):0)
   check(Number.isFinite(clear+h),'invalid vertex')
   if(h<4.2)clearance[key]=Math.min(clearance[key]??Infinity,clear)
   vertices++
  }
  if(key==='barrier'||key==='sleeve'){
   const side=Math.sign(m.elements[2]),half=key==='barrier'?8:4
   rails[Number(side>0)].push({a,start:new T.Vector3(side*half,0,0).applyMatrix4(m),
     end:new T.Vector3(-side*half,0,0).applyMatrix4(m)})
  }
 }
 shinjukuLots(lot);districtLots(lot)
 for(const line of rails){
  line.sort((a,b)=>a.a-b.a)
  check(line.length===43&&line[0].start.z===8&&line.at(-1).end.z===-664,'rail extent')
  for(let i=1;i<line.length;i++){
   largestGap=Math.max(largestGap,line[i-1].end.distanceTo(line[i].start));joins++
  }
 }
 check(joins===84&&largestGap<.001,'rail gap')
 check(Math.min(...Object.values(clearance))>=9,'clearance '+JSON.stringify(clearance))
 check(counts.bank===5&&counts.sunblade===1&&counts.quay>=5,'office / landmark')
 const chunks=okutama.chunks
 check(chunks.length===16,'chunk count')
 let seams=0,trees=0,shrubs=0,signs=0,near=0
 const minClear={},ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
 let rootDepth=Infinity
 for(const [i,chunk] of chunks.entries()){
  trees+=chunk.trees.filter(t=>!t.broad).length
  shrubs+=chunk.trees.filter(t=>t.broad).length
  near+=chunk.trees.filter(t=>!t.layer).length
  // Check the final indexed mesh, independently of the placement algorithm.
  chunk.land.updateWorldMatrix(true,false)
  for(const tree of chunk.trees){
   ray.ray.origin.set(tree.x,180,tree.z)
   const hit=ray.intersectObject(chunk.land,false)[0]
   check(hit&&hit.point.y-tree.y>.29,'unseated root '+tree.a)
   rootDepth=Math.min(rootDepth,hit.point.y-tree.y)
  }
  for(const name of ['crowns','fans','floor','land']){
   const g=chunk[name].geometry,v=g.attributes.position
   for(let j=0;j<v.count;j++){
    const s=-v.getZ(j),x=v.getX(j)-X(s),y=v.getY(j)
    const gap=Math.abs(x)-(x>0?pitOffset(s):0)
    check(Number.isFinite(gap+y)&&gap>=9.5,'off-road '+name+' '+gap)
    minClear[name]=Math.min(minClear[name]??Infinity,gap)
   }
  }
  if(!i)continue
  for(const attr of ['position','normal']){
   const a=chunks[i-1].land.geometry.attributes[attr],b=chunk.land.geometry.attributes[attr]
   const width=a.count/(2*67)
   for(const base of [0,width*67])for(let j=0;j<width;j++){
    const k=base+j
    const l=pos.fromBufferAttribute(a,k+65*width),r=new T.Vector3().fromBufferAttribute(b,k+width)
    check(l.distanceTo(r)<.00001,'mountain seam '+[attr,i,k])
    seams++
   }
  }
 }
 // Exercise the real advertising pool on both laps. Check actual positions
 // against the reserved facades. The two grids start at different stations.
 const panels=[[],[]]
 for(const base of [0,LAP]){
  for(let a=0;a<672;a+=90)placeAds(base+a)
  for(const [index,node] of adGroups){
   const t=-node.position.z-base
   if(t<0||t>=672||t>=80&&t<280)continue
   const side=sideAt(index),face=cityBank(t,side)>=0?-side:side
   check(districtPoster(t,face)&&cityBank(t,face)<0,'unreserved panel '+(base+t))
   panels[base?1:0].push([t,face])
  }
 }
 check(panels.every(p=>p.length>1)&&panels[0][0][0]%48!==panels[1][0][0]%48,'ad grids')
 const signsByTurn={}
 for(const name of ['chevronL','chevronR']){
  const item=okutama.root.getObjectByName('R8/'+name),m=new T.Matrix4(),v=item.geometry.attributes.position
  check(item?.count>0,'missing '+name)
  // Infer the arrow direction from the frontmost raised strokes of the
  // exported mesh. A reversed export can have the correct node name.
  const tips=[],wings=[]
  for(let k=0;k<v.count;k++)if(v.getZ(k)>.15&&v.getY(k)>1){
   const band=Math.abs(v.getY(k)-1.8)<.2?tips:wings
   band.push(v.getX(k))
  }
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
  const arrow=Math.sign(mean(tips)-mean(wings))
  check(arrow===(name==='chevronL'?-1:1),'arrow mesh '+name)
  signsByTurn[name]=item.count
  for(let j=0;j<item.count;j++){
   item.getMatrixAt(j,m);signs++
   const a=-m.elements[14],dx=X(a-28)-m.elements[12]
   const facing=(dx*m.elements[8]+28*m.elements[10])/Math.hypot(dx,28)
   const bend=X(a+26)+X(a-26)-2*X(a)
   check(arrow*bend>1&&facing>.99&&arrow*(m.elements[12]-X(a))<0,'misleading sign '+a)
   for(let i=0;i<v.count;i++){
    pos.fromBufferAttribute(v,i).applyMatrix4(m)
    const s=-pos.z,x=pos.x-X(s)
    check(Math.abs(x)-(x>0?pitOffset(s):0)>9.5,'chevron over asphalt')
   }
  }
 }
 check(trees>1000&&near>100&&shrubs>32,'groves')
 const {data,width,height}=streetLight.uniforms.r8Map.value.image
 let error=0
 for(let j=0;j<height;j++){
  const t=(j+.5)/2,s=t<704?t-16:t+656
  const k=4*(j*width+96),pair=i=>(256*data[k+i]+data[k+i+1])/65535
  error=Math.max(error,Math.abs(128*pair(0)-64-X(s)),Math.abs(64*pair(2)-hill(s)),
   Math.abs(2*pair(4)-1-Math.tan(slope(s))),Math.abs(8*pair(6)-pitOffset(s)))
 }
 check(error<.001,'road basis '+error)
 return {vertices,joins,largestGap,clearance,counts,trees,near,shrubs,rootDepth,signs,signsByTurn,panels,seams,minClear,error}
}"""

ROUTE = """q=>{
 const cityRoot=city.getObjectByName('R2/Shinjuku'),woods=okutama.root
 function check(ok,why){if(!ok)throw Error(why+' at '+d+' / '+q)}
 const count=n=>cityRoot.getObjectByName('R2/'+n).count
 const seen=[],parts=[...cityRoot.children,...woods.children].map(o=>o.uuid)
 let samples=0
 const anchors=[0,24,79,80,81,156,176,279,280,281,328,416,476,544,639,671,672,
   810,1375,1376,1400,1550,1770,1912,2000,2120,2218,2255,2256,2390]
 for(const base of [0,LAP]){
  let fingerprint=[]
  for(const a of anchors){
   // At 4970 m and 34 s oncoming vehicle 34 occupies x=1.56. Use
   // the clear lane for this intact-lamp reference on both graphics paths.
   const s=base+a
   step8(s,a%2?95:34,Number(base>0),s===4970?-1.14:1.14)
   check(damage===0,'collision in lighting reference')
   const amount=districtAmount(a)
   const log=[amount,streetLight.weight,streetRoad.inside]
   check(log.every(t=>Math.abs(t-amount)<.00001),'weight '+log)
   const {right,lamp}=drivingLights
   check(lamp.intensity===right.intensity&&Math.abs(lamp.intensity-48+46.25*amount)<.0001,'headlights')
   check(Math.abs(hero.position.y-hill(a))<.002,'contact')
   if(amount>0)check(streetLight.uniforms.r3Hulls.value[0].w<.001,'caster height')
   const roof=a===416||a===2000
   if(roof){
    const s=base+a,px=X(s)+12
    const local=streetRoad.localWater(px,s,1,weather.u.cover.value)
    check(weather.surface.shelter(px,s)&&!weather.surface.shelter(X(s),s),'pit cover')
    check(local.exposure===0&&local.pooling===0&&local.amount<.05,'pit rain')
   }
   if(a<672){
    check(cityRoot.visible&&cityRoot.position.z===-base,'street origin')
    for(const {p,town} of blocks){
     const old=p.dist<base||p.dist>base+656
     check(old!==!!p.userData.shinjuku,'pool cell '+p.dist)
     for(const {mesh} of p.userData.groups)check(mesh.visible===(old&&!p.userData.waterfront),'double rail')
     if(!old)check(!p.userData.streetKit?.visible,'stock storefront')
    }
    if(a<640)check(count('barrier')>0,'missing rail')
    if(a===0)check(count('sunblade')===1,'west sign')
    if(a===639)check(count('quay')>0,'terrace')
    fingerprint.push(cityRoot.children.filter(o=>o.isInstancedMesh).map(o=>o.count))
   }
   if(a>=1376&&a<=2256){
    check(woods.visible&&woods.position.z===-base&&blocks.every(b=>!b.ridge.visible),'duplicate ridge')
    const visible=k=>okutama.chunks.filter(c=>c[k].visible).length
    check(visible('land')>0&&visible('crowns')>0&&!!visible('fans')===(q>0),'LOD')
    fingerprint.push(['land','crowns','fans','floor','lamps'].map(visible))
   }
   if(a===810||a===2390)check(!woods.visible&&!cityRoot.visible,'unrelated district')
   samples++
  }
  seen.push(JSON.stringify(fingerprint))
 }
 check(seen[0]===seen[1],'lap-dependent batches')
 for(const a of [3150,3191,3199,3200,3201,3224,3279,3280,3281]){
  step8(a,34,1)
  check(cityRoot.visible&&cityRoot.position.z===-LAP&&count('sunblade')===1,'lap line')
  check(Math.abs(streetRoad.inside-districtAmount(a-LAP))<.00001,'lap water')
  samples++
 }
 check([...cityRoot.children,...woods.children].map(o=>o.uuid).join()===parts.join(),'growing batches')
 check(city.children.filter(o=>o.name==='R8/Okutama').length===1,'extra strip')
 return {q,samples,parts:parts.length,resources:{...R.info.memory}}
}"""

DETAILS = """() => {
 function check(ok,why){if(!ok)throw Error(why+' at '+d)}
 let peak=0
 // Same sheet and sampling coordinate on both laps. A coordinate seam
 // must not introduce a step at the 192 m overlap or the old street ends.
 for(const a of [0,76,80,280,472,664,1432,1624,1816,2008,2200]){
  for(let x=-8;x<=12;x++){
   const at=s=>streetRoad.retention(X(s)+x,s)
   peak=Math.max(peak,Math.abs(at(a-.0001)-at(a+.0001)))
   check(Math.abs(at(a)-at(a+LAP))<.00001,'retention '+a)
  }
 }
 check(peak<.01,'asphalt seam '+peak)
 // Check occlusion well above sea level. A passing car blocks the beam,
 // whereas a car in flight at the same X/Z must allow the light through.
 for(const a of [116,1550,2000,4750]){
  step8(a)
  for(const other of [...traffic,...fleet.slice(1)])other.visible=false
  put(red,d+9,x,0);red.visible=true
  const hits=()=>streetLight.uniforms.r3Blockers.value.filter(v=>v.w>.5).length
  drivingLights.update();streetLight.update()
  check(hits()>=2,'missing beam occlusion')
  red.position.y+=2
  drivingLights.update();streetLight.update()
  check(!hits(),'airborne occlusion')
 }
 step8(4810)
 menu();garageView(false);$('lap1').click();choose(3);begin(0)
 step8(0)
 const street=city.getObjectByName('R2/Shinjuku')
 check(laps===1&&street.visible&&!street.position.z&&street.getObjectByName('R2/sunblade').count===1,'restart')
 step8(1550)
 check(okutama.root.visible&&!okutama.root.position.z,'mountain restart')
 step8(3176)
 if(route10?.ready){
  check(street.visible&&street.position.z===-LAP&&streetLight.weight===1,'finish sightline')
  check(!okutama.root.visible&&gate.visible&&!route10.arch.rack.visible&&laps===1,'wrong one-lap gate')
 }else check(!street.visible&&!okutama.root.visible&&streetLight.weight===0,'false second lap')
 return {peak,occlusion:4,restart:true}
}"""

# Check scope and idempotence of the countdown work. Do not require a fixed
# number of WebGL programs or a fixed compile duration from a particular GPU.
PREPARE = r"""()=>{
 const gl=R.getContext(),target=R.getRenderTarget()
 const previous={clock,view},warm=primeMaterials,passes=[]
 const parallel=R.extensions.has('KHR_parallel_shader_compile')
 const vehicles=traffic.map(o=>[o.rig,o.parent,o.visible])
 const check=(v,key)=>{if(!v)throw Error(key)}
 const rig=hero.rig,shell=rig.shell
 const panes=[shell.userData.inside5,shell.getObjectByName('Push')]
 check(rig.index===3&&panes.every(o=>o&&!o.visible),'closed Priora window')
 const snapshot=()=>JSON.stringify([shell.userData.age5,...panes.map(o=>
  [o.parent.uuid,o.visible,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()])])
 const before=snapshot()
 try{
  primeMaterials=(root,eye,scene)=>{
   const kind=scene!==S?'interior':eye===mirror?'mirror':'road'
   check(R.getRenderTarget()===(kind==='mirror'?reflection:target),'compile target')
   const j=panes.indexOf(root)
   passes.push(j<0?kind:kind+(j?' / Push':' / opening'))
   warm(root,eye,scene)
  }
  view=0;clock=0;primeRaceModels()
  check(!passes.length,'late preparation')
  clock=-2
  for(let i=0;i<8;i++){
   primeRaceModels()
   check(R.getRenderTarget()===target&&!view,'countdown camera')
   check(hero.rig===rig&&snapshot()===before,'Priora pose during countdown')
   check(traffic.every((o,j)=>o.rig===vehicles[j][0]&&o.parent===vehicles[j][1]&&
      o.visible===vehicles[j][2]),'incoming traffic changed')
  }
  const fleetPasses=traffic.flatMap(()=>weather.hdr?['mirror']:['mirror','road'])
  const windows=(weather.hdr?['mirror']:['mirror','road']).flatMap(kind=>[kind+' / opening',kind+' / Push'])
  const expected=parallel?[...fleetPasses,'interior',...windows]:[]
  check(passes.join()===expected.join(),'compile scope '+passes.join())
  // A cockpit start can leave the exterior uncompiled until the first V.
  const savedVisibility=hero.visible,count=passes.length
  try{
   view=1;hero.visible=false
   for(let i=0;i<3;i++)primeRaceModels()
   const exterior=parallel?(weather.hdr?['mirror']:['mirror','road']):[]
   check(passes.slice(count).join()===exterior.join(),'cockpit to chase prewarm')
   check(!hero.visible&&view===1&&hero.rig===rig&&snapshot()===before,'hidden exterior changed')
   check(R.getRenderTarget()===target,'lost target during cockpit preparation')
  }finally{hero.visible=savedVisibility}
  check(!gl.isContextLost()&&!gl.getError(),'countdown WebGL')
  return {parallel,passes}
 }finally{
  primeMaterials=warm
  clock=previous.clock;view=previous.view
 }
}"""

def run(browser, url):
    page, errors = open_game(browser, url)
    page.wait_for_function('!!collection.cabins && traffic.length===3 && traffic.every(o=>o.rig)',
                           polling=100, timeout=60000)
    result = {'geometry': page.evaluate(GEOMETRY), 'preparation': page.evaluate(PREPARE),
              'laps': [], 'fallback': {}}
    for q in [2, 0, 1, 2]:
        if q != page.evaluate('metro.quality'):
            page.evaluate("""q=>{
              $('worldDetail').value=String(q)
              $('worldDetail').dispatchEvent(new Event('change'))
            }""", q)
            page.wait_for_function('q=>collection?.level===q&&metro.quality===q', arg=q,
                                   polling=100, timeout=60000)
        result['laps'].append(page.evaluate(ROUTE, q))
    result['detail'] = page.evaluate(DETAILS)
    assert not errors, errors
    page.close()
    for variant in ['delayed','corrupt','missing','forest','off']:
        page, errors = open_game(browser, url, variant)
        data = page.evaluate("""async ()=>{
          const base=!!route8
          const models=Object.keys(metro.models).length
          const sign=()=>!!city.getObjectByName('R2/sunblade')
          const weights=[176,476,1550,4750].map(a=>{step8(a);return [streetLight.weight,streetRoad.inside]})
          const requested=performance.getEntriesByType('resource').map(e=>e.name)
          return {base,sign:sign(),woods:!!okutama?.ready,models,weights,
            legacy:requested.some(n=>n.includes('/ridge.glb')),
            extra:requested.filter(n=>/west-gate\\.glb|districts\\.bin/.test(n)).length}
        }""")
        enabled = variant not in ('off','missing')
        woods = enabled and variant != 'forest'
        assert data['base'] == enabled and data['woods'] == woods, (variant, data)
        assert data['legacy'] != woods and data['models'] == (14 if woods else 16), (variant, data)
        assert data['weights'][0] == [1,1], (variant, data)
        if variant in ('forest', 'delayed'):
            assert data['sign'] and data['weights'][1] == [1,1], (variant, data)
        else:
            assert not data['sign'] and data['weights'][1:] == [[0,0]]*3, (variant, data)
        if variant == 'delayed':
            # The first racing frame must already include the full extension on both laps.
            assert data['weights'] == [[1,1]]*4 and data['extra'] == 2, data
            assert page.evaluate("!!streetLight.uniforms.r8Map.value && streetLight.extension()===1")
        if not enabled:
            assert data['extra'] == 0, (variant,data)
        assert not errors, (variant,errors)
        result['fallback'][variant] = data
        page.close()
    return result


if __name__ == '__main__':
    check_packed()
    ThreadingHTTPServer.request_queue_size = 64
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(PUBLIC)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                args=['--enable-unsafe-swiftshader','--no-proxy-server'])
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}/race.html'),indent=2))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
