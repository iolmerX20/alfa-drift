const {chromium}=require('playwright-core')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  for(const map of ['moscow','tokyo']){
   const page=await browser.newPage({viewport:{width:1152,height:648}})
   const errors=[]
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
   page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));if(/Shader Error|VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(0,240))}})
   await page.goto('http://127.0.0.1:8080/race.html?map='+map,{waitUntil:'domcontentloaded',timeout:90000})
   if(errors.length)throw Error(errors.join(', '))
   console.log(map,await page.evaluate(async()=>{
    if(placeMoscow){
     await placeMoscow.ready
     const kit=city.children.filter(o=>o.name.startsWith('Moscow '))
     if(kit.length!==6)throw Error('Missing architectural batch')
     for(const a of [64,3264]){
      layout(a)
      if(city.getObjectByName('Moscow clock').count!==1)throw Error('Clock missing at '+a)
     }
    }
    if(!R.isWebGLRenderer||!!placeMoscow!==(trackPicker.value==='moscow'))throw Error('wrong renderer or map')
    laps=2;FINISH=6400
    for(let a=0;a<=6400;a+=16){
     if(!Number.isFinite(X(a)+hill(a))||Math.abs(X(a)-X(a+3200))>.001)throw Error('route '+a)
     layout(a)
    }
    return districts
   }))
   if(map==='moscow'){
    for(const d of [64,99,1180,2832]){
     const jpg=await page.evaluate(a=>{
      layout(a)
      city.visible=true
      hero.visible=false
      C.position.set(X(a),hill(a)+2.45,-a)
      C.lookAt(X(a+30),hill(a+30)+3.8,-a-30)
      C.fov=58
      C.updateProjectionMatrix()
      R.setRenderTarget(null)
      R.render(S,C)
      return R.domElement.toDataURL('image/jpeg',.88).split(',')[1]
     },d)
     if(!jpg||jpg.length<4000)throw Error('Empty render '+d)
     for(const piece of jpg.match(/.{1,2400}/g))console.log('FRAME'+d+' '+piece)
    }
   }
   if(errors.length)throw Error(errors.join(', '))
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
