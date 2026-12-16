const {chromium}=require('playwright-core')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  for(const map of ['moscow','tokyo']){
   const page=await browser.newPage()
   const errors=[]
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
   page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,500))})
   await page.goto('http://127.0.0.1:8080/race.html?map='+map,{waitUntil:'domcontentloaded',timeout:90000})
   if(errors.length)throw Error(errors.join(', '))
   console.log(map,await page.evaluate(()=>{
    if(!R.isWebGLRenderer||!!placeMoscow!==(trackPicker.value==='moscow'))throw Error('wrong renderer or map')
    laps=2;FINISH=6400
    for(let a=0;a<=6400;a+=16){
     if(!Number.isFinite(X(a)+hill(a))||Math.abs(X(a)-X(a+3200))>.001)throw Error('route '+a)
     layout(a)
    }
    return districts
   }))
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
