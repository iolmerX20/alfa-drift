// Test playlist decisions without a network or YouTube credentials.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const ui={},history=[]
let player,deadline
const state={
 location:{origin:'http://localhost'},
 document:{getElementById(id){return ui[id]??={replaceChildren(){}}},createElement(){return {}},addEventListener(){}},
 mode:'play',paused:false,sfx:true,hasPlayed:false,innerWidth:1280,innerHeight:720,
 setTimeout(f){deadline=f},clearTimeout(){deadline=null}
}
state.window=state
state.YT={Player:class{
 constructor(slot,{playerVars,videoId,events}){
  player=this
  this.events=events
  this.loadVideoById({videoId,startSeconds:playerVars.start,endSeconds:playerVars.end})
 }
 setVolume(){}
 getCurrentTime(){return this.at}
 loadVideoById({videoId,startSeconds,endSeconds}){
  assert.equal(videoId,'E1liplOHB3Q')
  history.push([startSeconds,endSeconds])
  this.at=startSeconds
 }
 event(data){this.events.onStateChange({target:this,data})}
 playVideo(){this.event(1)}
 destroy(){}
}}
const radio=vm.runInNewContext(fs.readFileSync('public/radio.js','utf8')+'\nradio',state)
radio.sync()
player.events.onReady({target:player})
for(let i=1;i<30;i++){
 if(i%2)ui.skipSong.onclick()
 else player.event(0)
 player.event(1)
}
const segments=[[0,124],[246,439],[743,925]]
assert.equal(history.length,30)
for(let i=0;i<30;i+=3)assert.deepEqual(history.slice(i,i+3).sort((a,b)=>a[0]-b[0]),segments)
for(let i=1;i<30;i++)assert.notEqual(history[i][0],history[i-1][0])
const elapsed=player.at+=10
state.paused=true;radio.sync()
assert.ok(ui.station.hidden)
state.paused=false;radio.sync()
assert.equal(player.at,elapsed)
deadline()
assert.ok(ui.station.hidden)
assert.match(ui.radioBtn.textContent,/Электро/)
radio.toggle()
assert.match(ui.radioBtn.textContent,/Выкл/)
radio.toggle()
assert.equal(ui.station.hidden,false)
state.hasPlayed=true;radio.sync()
assert.ok(ui.station.hidden)
console.log('PASS 30 chapter changes, no adjacent repeats, resume, timeout, stations and finish')
