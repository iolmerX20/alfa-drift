const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const buttons={},history=[],requests=[],mix=[]
let fail=0,live=null
const state={
 storyStart:7,performance:{now:()=>8250},mode:'home',paused:false,sfx:true,hasPlayed:false,setTimeout,clearTimeout,AbortController,
 document:{getElementById(id){return buttons[id]??={setAttribute(){}}},addEventListener(){}},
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
const radio=vm.runInNewContext(fs.readFileSync('public/radio.js','utf8')+'\nradio',state)
const tick=()=>new Promise(r=>setImmediate(r))
async function check(){
 radio.createLocal(context,{})
 radio.sync();await tick()
 assert.ok(live,'first interaction in menu')
 const intro=live,menuLevel=mix.at(-1)
 state.mode='play';radio.sync()
 assert.equal(live,intro);assert.ok(mix.at(-1)>menuLevel)
 for(let n=1;n<30;n++){
  if(n%2)radio.next()
  else{const ended=live.onended;live=null;ended()}
  await tick()
 }
 const tracks=['circuit','darkness-road','hot-roadway','sky-blue-street','strange-factory'].map(n=>'./sound/'+n+'.mp3')
 for(const path of tracks)assert.ok(fs.statSync('public/'+path).size>500000)
 assert.equal(history.length,30)
 for(let i=0;i<30;i+=5)assert.deepEqual(history.slice(i,i+5).map(v=>v[0]).sort(),tracks)
 for(let i=1;i<30;i++)assert.notEqual(history[i][0],history[i-1][0])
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
 console.log('PASS 30 local tracks, shuffle, music ducking, pause, skip, fallback, finish and Daybreak cue')
}
check().catch(err=>{console.error(err);process.exitCode=1})
