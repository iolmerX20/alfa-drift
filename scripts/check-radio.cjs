const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const buttons={},history=[],requests=[],mix=[]
const markup=fs.readFileSync('public/race.html','utf8')
const [,openingID,openingTitle]=markup.match(/<span id="demoTrack" data-track="([a-z0-9-]+)">([^<]+)<\/span>/)
const demo={dataset:{track:openingID},textContent:openingTitle,setAttribute(k,v){this[k]=v}}
assert.equal(openingID,'tokyo-drift')
assert.equal(openingTitle,'Teriyaki Boyz — Tokyo Drift')
assert.ok(fs.statSync('public/sound/'+openingID+'.mp3').size>500000)
const credits=Array.from(markup.matchAll(/<span data-track="([a-z0-9-]+)"[^>]*>([^<]+)<\/span>/g),
 ([,track,textContent])=>({dataset:{track},textContent,setAttribute(k,v){this[k]=v}}))
buttons.radioTracks={querySelectorAll(){return credits}}
const storage=new Map()
let fail=0,live=null
const state={
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
 URLSearchParams,location:{search:''},storyStart:7,performance:{now:()=>8250},mode:'home',paused:false,sfx:true,hasPlayed:false,setTimeout,clearTimeout,AbortController,
 document:{getElementById(id){if(id==='demoTrack')return demo;return buttons[id]??={setAttribute(){}}},addEventListener(){}},
 fetch:async path=>{
  requests.push(path)
  if(fail>0){fail--;throw Error('offline')}
  return {ok:true,arrayBuffer:()=>path}
 }
}
const context={
 currentTime:0,
 createGain:()=>({connect(){},gain:{setTargetAtTime(v){mix.push(v)}}}),
 decodeAudioData:async path=>({duration:95,path}),
 createBufferSource:()=>({
  connect(){},disconnect(){},stop(){live=null},
  start(_,offset){assert.equal(live,null);history.push([this.buffer.path,offset]);live=this}
 })
}
const script=fs.readFileSync('public/radio.js','utf8')+'\nradio'
const radio=vm.runInNewContext(script,state)
const tick=()=>new Promise(r=>setImmediate(r))
async function check(){
 let ready
 radio.createLocal(context,{},new Promise(resolve=>{ready=resolve}))
 radio.sync();await tick()
 assert.ok(live,'first interaction in menu')
 assert.ok(!requests.includes('./sound/daybreak.mp3'))
 ready();await tick()
 assert.equal(requests.filter(p=>p==='./sound/daybreak.mp3').length,1)
 assert.equal(credits.length,5)
 assert.ok(credits.every(link=>/^(c152|Airfox|mislaid) — .+/.test(link.textContent)))
 const checkLabel=()=>{
  const playing=credits.filter(t=>t['aria-current']==='true')
  assert.equal(playing.length,1)
  assert.equal(buttons.tune.textContent,playing[0].textContent)
  assert.equal('./sound/'+playing[0].dataset.track+'.mp3',live.buffer.path)

 }
 const intro=live,menuLevel=mix.at(-1)
 assert.equal(intro.buffer.path,'./sound/tokyo-drift.mp3')
 live=null;intro.onended()
 assert.equal(live.buffer.path,intro.buffer.path)
 state.garageOpen=true;radio.sync();await tick()
 const preparedRace=requests.at(-1),before=requests.length
 assert.equal(live.buffer.path,intro.buffer.path)
 state.garageOpen=false;state.mode='play';radio.startRace();await tick()
 assert.equal(live.buffer.path,preparedRace)
 assert.equal(requests.length,before)
 checkLabel();assert.ok(mix.at(-1)>menuLevel)
 const start=history.length-1
 for(let n=1;n<30;n++){
  if(n%2)radio.next()
  else{const ended=live.onended;live=null;ended()}
  await tick();checkLabel()
 }
 const tracks=['adrenaline','drift-anthem','need-for-speed-phonk','pa-celebrar','perun'].map(n=>'./sound/'+n+'.mp3')
 for(const path of tracks)assert.ok(fs.statSync('public/'+path).size>500000)
 const order=credits.map(t=>'./sound/'+t.dataset.track+'.mp3')
 const first=order.indexOf(preparedRace)
 assert.equal(history.length-start,30)
 for(let i=0;i<30;i++)assert.equal(history[start+i][0],order[(first+i)%5])
 const normal=mix.at(-1)
 radio.duck(.2);radio.sync();assert.ok(mix.at(-1)>0&&mix.at(-1)<normal)
 context.currentTime=12;radio.sync();assert.equal(mix.at(-1),normal)
 state.paused=true;radio.sync();assert.equal(live,null)
 state.paused=false;radio.sync();assert.equal(history.at(-1)[1],12)
 radio.toggle();assert.equal(live,null);radio.toggle()
 radio.restart();radio.sync();radio.next();await tick()
 assert.ok(live)
 fail=4;radio.next();await tick()
 assert.ok(live);assert.equal(new Set(requests.slice(-5)).size,5)
 fail=5;radio.next();await tick();assert.equal(live,null)
 radio.next();await tick();assert.ok(live)
 const total=requests.length
 context.currentTime+=72;radio.sync()
 assert.equal(requests.length,total)
 context.currentTime+=2;radio.sync();radio.sync()
 await tick()
 assert.equal(requests.length,total+1,'only one successor')
 const prepared=requests.at(-1),ended=live.onended
 live=null;ended();await tick()
 assert.equal(live.buffer.path,prepared)
 assert.equal(requests.length,total+1,'reuse the prepared buffer')
 state.hasPlayed=true;radio.sync();assert.equal(live,null)
 state.mode='split';radio.sync()
 assert.equal(history.at(-1)[0],'./sound/daybreak.mp3')
 assert.equal(history.at(-1)[1],1.25)
 const count=history.length
 radio.toggle();assert.equal(mix.at(-1),0)
 radio.toggle();assert.ok(mix.at(-1)>0)
 radio.sync();assert.equal(history.length,count)
 state.mode='end';radio.sync();assert.equal(live,null)
 assert.ok(requests.every(path=>path.startsWith('./sound/')))
 console.log('PASS five local phonk tracks, 30 plays, matching credits, cyclic order, music ducking, pause, skip, single prefetch, fallback, finish and Daybreak cue')
}
async function checkOpening(){
 const path='./sound/'+openingID+'.mp3'
 for(const missing of [false,true]){
  const start=requests.length
  const demoRadio=vm.runInNewContext(script,{...state,mode:'home',hasPlayed:false,garageOpen:true})
  fail=missing?1:0
  demoRadio.createLocal(context,{},new Promise(()=>{}))
  assert.equal(requests.length,start,'no request before first sync')
  demoRadio.sync();await tick()
  assert.equal(requests[start],path)
  if(!missing){
   assert.equal(buttons.tune.textContent,demo.textContent)
   assert.equal(demo['aria-current'],'true')
   context.currentTime+=75;demoRadio.sync();await tick()
   const prepared=requests.at(-1),ended=live.onended
   assert.equal(requests.length,start+2)
   live=null;ended();await tick()
   assert.equal(live.buffer.path,path)
   demoRadio.next();await tick()
   assert.equal(live.buffer.path,prepared)
  }
  assert.equal(requests.length,start+2)
  assert.equal(demo['aria-current'],'false')
  for(let n=0;n<11;n++){
   assert.ok(live&&live.buffer.path!==path)
   demoRadio.next();await tick()
  }
  assert.equal(requests.slice(start).filter(p=>p===path).length,1)
  demoRadio.restart()
 }
 const test={...state,mode:'home',hasPlayed:false,Math:Object.create(Math)}
 const player=vm.runInNewContext(script,test)
 player.createLocal(context,{},new Promise(()=>{}))
 test.mode='play'
 for(let i=0;i<5;i++){
  test.Math.random=()=>(i+.5)/5
  player.startRace();await tick()
  assert.equal(live.buffer.path,'./sound/'+credits[i].dataset.track+'.mp3')
 }
 player.toggle();player.startRace();await tick();assert.equal(live,null)
 player.toggle();await tick();assert.ok(live&&!live.buffer.path.includes('tokyo'))
 test.mode='home';player.home();await tick();assert.equal(live.buffer.path,path)
 player.restart()
 console.log('PASS looping menu, prefetch, fallback, random race starts, mute and return to menu')
}
check().then(checkOpening).catch(err=>{console.error(err);process.exitCode=1})
