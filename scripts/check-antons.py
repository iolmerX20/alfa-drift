"""Run against public/ served over HTTP. Freeze RAF and advance actual physics deterministically."""
import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-proxy-server','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport=dict(width=1170,height=680))
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e)))
 p.on('console',lambda m: print(m.text[:300]) if m.type=='error' else None)
 p.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('midnight-model','1')")
 p.goto(sys.argv[1]+'?car=antons')
 # selectCar also needs the shared collection. A cached car can arrive first.
 p.wait_for_function('!bootMenu.loading&&!!models[6]&&!!models[0]&&!!collection',polling=80,timeout=90000)
 ev=p.evaluate
 assert ev('R.isWebGLRenderer&&choice===6&&hero.rig.index===6')
 ev("$('start').click();camera(1)")
 p.wait_for_function("!$('raceGo').disabled",polling=80,timeout=90000)
 assert ev("!$('raceGo').disabled&&$('modelTitle').textContent==='Antons Car'&&!!hero.getObjectByName('Push driver')")
 def snap(name):
  if os.getenv('SNAP'):p.screenshot(path=os.getenv('SNAP')+'/'+name+'.jpg',quality=91)
 snap('garage31')
 ev("choose(7);choose(-1);$('tuneCar').click()")
 assert ev("choice===6&&hero.rig.wing.visible")
 ev("""()=>{for(const r of [0,1,2,3])for(const w of [0,1,2]){
 previewKit=[2,r,w,1,1];wear(hero,.25);driveWheels(hero,3,.18)
 hero.updateMatrixWorld(true)
 hero.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error('invalid transform')})
 if(hero.rig.wing.visible!==!!w)throw Error('wing')
 }$('undo').click();begin(0);clock=5;speed=34}""")
 print('PASS garage, 12 kits')
 for i in [0,1,2]:
  if i:p.keyboard.press('v')
  p.keyboard.down('w');p.keyboard.down('d');p.keyboard.press('Shift')
  ev('race(1/60);camera(2);instruments(2)')
  p.keyboard.up('w');p.keyboard.up('d')
  assert ev('view')==i
  snap('anton'+str(i))
 p.keyboard.press('Escape');assert ev("paused&&mode==='play'")
 p.keyboard.press('Escape')
 assert ev("!paused&&Object.keys(hero.rig.wheels).length===4&&hero.rig.wheels.wheel_fl.userData.hub.rotation.x!==0")
 print('PASS cameras, wheels, nitro and pause')
 ev('nitro=0;clock=10;d=508;speed=34;x=0;layout(d);put(hero,d,x,0);camera(10);instruments(10)')
 snap('chase31')
 ev("menu();garageView(false);choose(6)")
 p.set_viewport_size(dict(width=390,height=844))
 ev('camera(4)')
 snap('phone31')
 assert not errors,errors
 b.close()
