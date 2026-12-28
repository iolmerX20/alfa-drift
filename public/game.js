// Fail at boot (with the existing retry button), never after the countdown.
if(typeof createRaceAudio45!=='function'||typeof Motor494!=='object')throw Error('Missing audio script')
if(typeof contact492!=='object'||typeof footprint492!=='object'||typeof shoulder492!=='object'||typeof outlines492!=='object')throw Error('Missing contact scripts')
if(typeof tune48!=='function')throw Error('Missing handling script')
if(typeof actBots!=='function'||typeof driveRivals!=='function'||typeof advanceTraffic!=='function')
 throw Error('Missing driver scripts')
const T=THREE,$=s=>document.getElementById(s),R=renderer(),S=new T.Scene,C=new T.PerspectiveCamera(54,1,.08,350),pi=Math.PI,{sin,cos,abs,min,max}=Math
document.body.append(R.domElement)
// Put the player's first model on the wire before the scene is assembled.
let choice=1
try{
 const saved=Number(localStorage.getItem('midnight-model')??1)
 if(Number.isInteger(saved)&&saved>=0&&saved<=6)choice=saved
}catch{}
const requestedCar=new URLSearchParams(location.search).get('car')
const requestedIndex=['gt','italia','concept','priora','roadster','lowrider','antons'].indexOf(requestedCar)
if(requestedIndex>=0)choice=requestedIndex
const firstModel=choice===6?'antons':choice===2?'concept':'italia'
// Reverse scripts/pack-cars.cjs in place. Each component is a stream of
// signed 16-bit deltas. One reusable scratch block keeps peak memory low.
function restoreMesh(data){
 const n=new DataView(data).getUint32(0,true)
 const parts=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,n)))
 const bytes=new Uint8Array(data)
 let at=4+n+(n&1),scratch=new Uint8Array(0)
 function restore(count,stride){
  const words=new Int16Array(data,at,count*stride)
  if(scratch.length<words.byteLength)scratch=new Uint8Array(words.byteLength)
  scratch.set(bytes.subarray(at,at+words.byteLength))
  for(let col=0;col<stride;col++){
   let last=0,start=col*count*2
   for(let i=0;i<count;i++){
    const code=scratch[start+i]|scratch[start+count+i]<<8
    last+=(code>>>1)^-(code&1)
    words[i*stride+col]=last
   }
  }
  at+=words.byteLength
 }
 for(const [,,,vertices,indices] of parts){restore(vertices,6);restore(indices,1)}
 if(at!==data.byteLength)throw Error('Incomplete model')
 return data
}
async function modelData(name,priority){
 if((name==='italia'||name==='antons'||name==='concept')&&typeof DecompressionStream==='function'){
  try{
   const packed=await modelBytes('./'+name+'.pack?v=42',priority)
   const unpacked=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
   return restoreMesh(await new Response(unpacked).arrayBuffer())
  }catch{ /* Corrupt or unsupported transfer. Use the original mesh. */ }
 }
 return modelBytes('./'+name+'.bin?v=42',priority).catch(()=>null)
}
let initialData=R.isWebGLRenderer?modelData(firstModel,'high'):Promise.resolve(null)
const scenery=bootMenu.background
const r5Enabled=typeof PrioraR5!=='undefined'&&PrioraR5.active('PrioraDetail')
S.fog=new T.FogExp2(0x194459,.013)
function add(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
function group(p,...a){return add(p,new T.Group,...a)}
const un=c=>new T.MeshBasicMaterial({color:c}),lit=c=>new T.MeshStandardMaterial({color:c,roughness:.36,metalness:.27}),cube=new T.BoxGeometry,plane=new T.PlaneGeometry
function mesh(p,g,m,x,y,z){return add(p,new T.Mesh(g,m.isMaterial?m:un(m)),x,y,z)}
function box(p,m,x,y,z,w,h,d){let o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o}
function cyl(p,m,x,y,z,r,h,n=24){return mesh(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z)}
function tex(w,h,fn){let a=document.createElement('canvas');a.width=w;a.height=h;fn(a.getContext('2d'),w,h);let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;return t}
function panel(p,t,x,y,z,w,h){let o=mesh(p,plane,new T.MeshBasicMaterial({map:t}),x,y,z);o.scale.set(w,h,1);return o}
function label(s,b='#15102b',c='white'){return tex(512,128,g=>{g.fillStyle=b;g.fillRect(0,0,512,128);g.fillStyle=c;g.textAlign='center';g.font='900 82px Arial';g.fillText(s,256,94,484)})}
const glow=tex(128,128,g=>{let a=g.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'white');a.addColorStop(.28,'#ffffff60');a.addColorStop(1,'#ffffff00');g.fillStyle=a;g.fillRect(0,0,128,128)})
function halo(p,c,x,y,z,w,h,flat=false){let props={color:c,map:glow,transparent:true,depthWrite:false,blending:c?T.AdditiveBlending:T.NormalBlending},o=flat?mesh(p,plane,new T.MeshBasicMaterial(props),x,y,z):add(p,new T.Sprite(new T.SpriteMaterial(props)),x,y,z);o.scale.set(w,h,1);if(flat)o.rotation.x=-pi/2;return o}
let seed=71,rand=()=>((seed=seed*16807%2147483647)/2147483647)
const sky=tex(2048,1024,(g,w,h)=>{
const haze=g.createLinearGradient(0,0,0,595)
;['#020818','#061834','#215069'].forEach((c,i)=>haze.addColorStop(i*.5,c))
g.fillStyle=haze;g.fillRect(0,0,w,h)
for(let i=0;i<850;i++){g.fillStyle='#ffdcff40';g.fillRect(rand()*w,rand()*450,1,1)}
for(let k=0;k<3;k++)for(let x=0;x<w;){let b=25+rand()*74,y=420+rand()*140+k*60-abs(x-1200)*.18;g.fillStyle=['#23526a','#16394e','#081628'][k];g.fillRect(x,y,b,h);g.fillRect(x+b*.5,y-30,3,33);g.fillStyle='#ff5685';g.fillRect(x+b*.5,y-32,4,4);for(let j=y+8;j<700;j+=10)for(let l=x+3;l<x+b-6;l+=8)if(rand()<.43){g.fillStyle=rand()<.5?'#ff88b488':'#81adff88';g.fillRect(l,j,5,4)}x+=b+rand()*10}
if(typeof skyline14==='function'&&new URLSearchParams(location.search).get('skyline14')!=='0')skyline14(g,w,h)
})
S.background=sky
const streetSky=add(S,new T.HemisphereLight(0xbdeeff,0x273148,1.38))
const streetKey=add(S,new T.DirectionalLight(0xfff0df,2.15),5,7,3)
const streetRim=add(S,new T.DirectionalLight(0x13f6ec,2.55),-4,2,-3)
let black=lit(0x111022),glass=lit(0x182444),chrome=lit(0xbabde4),pink=0xff126c,blue=0x29eeff
function car(color,neon){
let p=group(S),m=lit(color)
function shell(rows,mat){let v=[],idx=[];for(let [z,w,b,t,q] of rows){let i=v.length/3;for(let [x,y] of [[-w,b],[-w,t-.09],[-q,t],[q,t],[w,t-.09],[w,b]])v.push(x,y,z);if(i)for(let j=0;j<6;j++){let a=i+j,b=i+(j+1)%6;idx.push(a,b,b-6,a,b-6,a-6)}}
let n=v.length/3-6;for(let i=1;i<5;i++)idx.push(0,i,i+1,n,n+i+1,n+i)
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g=g.toNonIndexed();g.computeVertexNormals();mat.side=T.DoubleSide;mesh(p,g,mat,0,0,0)}
shell([[-2.35,.93,.23,.69,.8],[-1.53,1.06,.19,.91,.87],[-.65,1,.18,.94,.87],[.65,1,.18,.91,.9],[1.45,1.1,.2,1.01,.92],[2.25,1.03,.22,.96,.91]],m)
shell([[-1.18,.92,.82,.96,.8],[-.34,.77,.89,1.43,.67],[.55,.76,.9,1.45,.67],[1.54,.94,.9,1.01,.85]],glass)
box(p,m,0,1.44,.12,1.4,.052,.96)
box(p,black,0,.7,2.26,1.98,.33,.06);box(p,black,0,.26,2.27,1.89,.21,.08)
box(p,black,0,1.32,2.03,2.3,.075,.36)
panel(p,label('品川  86','#f2f1ff','#15122b'),0,.49,2.339,.44,.145)
for(let s of [-1,1]){
box(p,m,s*.75,1.16,.98,.12,.1,1.19).rotation.x=.44
box(p,m,s*.77,1.14,.36,.065,.58,.11)
box(p,black,s*.74,1.13,2,.07,.36,.18).rotation.x=.36
box(p,m,s*1.14,1.32,2,.055,.17,.43)
box(p,m,s*1.08,1,-.62,.24,.13,.23)
box(p,neon,s*1.022,.19,0,.04,.034,2.36)
for(let z of [-1.46,1.48]){let x=s*1.02;for(let [r,d,mat,off] of [[.41,.29,black,0],[.306,.03,chrome,.15],[.27,.035,black,.16]])cyl(p,mat,x+s*off,.41,z,r,d).rotation.z=pi/2
for(let j=0;j<6;j++)box(p,chrome,s*1.205,.41,z,.028,.54,.033).rotation.x=j*pi/6}
for(let x of [.52,.84]){let l=s*x;mesh(p,new T.TorusGeometry(.105,.029,8,32),0xff1839,l,.715,2.31);mesh(p,new T.TorusGeometry(.103,.009,6,32),0xffdabd,l,.715,2.336);halo(p,0xff0529,l,.715,2.37,.68,.59)}
halo(p,0xff0030,.7*s,.021,3.8,.82,4.7,true)
cyl(p,chrome,.72*s,.27,2.31,.1,.2).rotation.x=pi/2;cyl(p,0x050511,.72*s,.27,2.42,.078,.01).rotation.x=pi/2
}
halo(p,0,.014,.026,0,4.6,7,true);halo(p,neon,0,.031,0,4.8,6,true)
p.fire=group(p);for(let s of [-1,1]){mesh(p.fire,new T.ConeGeometry(.115,1.15,10),0x6affff,s*.72,.27,2.96).rotation.x=pi/2;halo(p.fire,0x148bff,s*.72,.27,2.74,1.4,1.4)}
p.fire.visible=false;return p}
let hero=car(0xe4f6dd,0x02c4ba),red=car(0xff3049,pink),gold=car(0xffab11,blue)
const garage=tex(1024,512,(g,w,h)=>{
 let sky=g.createLinearGradient(0,0,0,h)
 ;['#08152a','#5a919b','#213843','#b5ffff','#1d434b','#071021','#141516'].forEach((c,i)=>sky.addColorStop(i/6,c))
 g.fillStyle=sky;g.fillRect(0,0,w,h)
 for(let i=0;i<130;i++){g.fillStyle=['#ffffff','#25fbff','#051224','#040615','#ff545a'][i%5];g.fillRect(rand()*w,75+rand()*200,rand()*12,rand()*190)}
})
garage.mapping=T.EquirectangularReflectionMapping
S.environment=garage
glass.color.set(0x06121c);glass.roughness=.15;glass.metalness=.8
chrome.metalness=.86;chrome.roughness=.23
const vinyl=tex(1024,192,(g,w,h)=>{
 g.fillStyle='#11151c';g.fillRect(0,0,w,h)
 g.fillStyle='#ceff16'
 for(let i=0;i<90;i++){g.beginPath();let x=rand()*w,y=rand()*h;g.moveTo(x,y);g.lineTo(x+rand()*360,y-50);g.lineTo(x+20,y+rand()*19);g.fill()}
 g.fillStyle='white';g.font='italic 1000 142px Arial';g.strokeStyle='black';g.lineWidth=16;g.strokeText('ALFA DRIFT',150,151);g.fillText('ALFA DRIFT',150,151)
})
function bodykit(p){
 const ink=lit(0x0b1214)
 const paint=p.children[0].material;paint.metalness=.58;paint.roughness=.235
 panel(p,vinyl,0,1.336,.9,1.22,.222).rotation.x=-1.145
 box(p,ink,0,.27,2.31,1.32,.19,.09)
 box(p,ink,0,.133,2.23,2.19,.084,.3)
 box(p,0xc3ff15,0,.125,2.39,2.2,.018,.02)
 box(p,ink,0,1.32,2.206,2.23,.055,.042)
 box(p,0xd4ff17,0,1.34,2.232,2.24,.018,.018)
 box(p,0xff2151,0,.926,2.272,.43,.025,.02)
 for(let i=-4;i<=4;i++)box(p,ink,i*.127,.203,2.386,.024,.205,.152).rotation.x=.22
 for(let s of [-1,1]){
  const side=panel(p,vinyl,1.065*s,.54,0,1.96,.415);side.rotation.y=s*pi/2
  box(p,ink,s*1.04,.195,0,.24,.14,2.18)
  box(p,0xd9ff2b,s*1.17,.142,0,.018,.035,2.19)
  box(p,ink,s*.927,.37,2.274,.18,.125,.11)
  for(let i=0;i<3;i++)box(p,0xa3b1a3,s*.93,.342+.034*i,2.334,.15,.009,.012)
  for(let z of [-1.46,1.48]){
   const fender=mesh(p,new T.TorusGeometry(.45,.074,6,36,pi),ink,s*1.117,.411,z);fender.rotation.y=pi/2
   cyl(p,ink,s*1.23,.41,z,.112,.049).rotation.z=pi/2
   cyl(p,0xd3ff00,s*1.26,.41,z,.046,.023).rotation.z=pi/2
  }
  for(let i=0;i<4;i++)box(p,ink,s*(.42+.139*i),.51,2.295,.062,.19,.03).rotation.z=-.42
  halo(p,0xfa021b,s*.68,.7,2.36,1.18,.24)
 }
}
bodykit(hero)

const road=tex(1536,1024,(g,w,h)=>{
 g.fillStyle='#192532';g.fillRect(0,0,w,h)
 for(let i=0;i<87000;i++){
  const x=rand()*w,y=rand()*h
  g.fillStyle=rand()<.52?'#b9d1c41d':'#02091872';g.fillRect(x,y,rand()*8,rand()*2.2)}
 for(const x of [133,487,1049,1403]){
  g.fillStyle='#d2e5e0';for(let j=0;j<h;j+=512)g.fillRect(x-5,j,10,x===133||x===1403?512:203)}
 for(const x of [188,1348]){g.fillStyle='#eebb37';g.fillRect(x,0,8,h)}
 for(let i=0;i<27000;i++){g.fillStyle='#05162255';g.fillRect(rand()*w,rand()*h,rand()*5,rand()*6)}
 for(let i=0;i<9;i++){g.strokeStyle='#00081078';g.lineWidth=1+rand()*2;g.beginPath();let x=rand()*w,y=rand()*h;g.moveTo(x,y);for(let n=0;n<28;n++){x+=rand()*14-4;y+=rand()*14-3;g.lineTo(x,y)}g.stroke()}
 for(const x of [188,486,1049,1349]){g.fillStyle='#e6feff';g.fillRect(x,10,9,5)}
})
road.wrapT=T.RepeatWrapping;road.anisotropy=8
const wins=tex(512,1024,g=>{
 g.fillStyle='#08121c';g.fillRect(0,0,512,1024)
 for(let y=0;y<1024;y+=32){
  let on=rand()<.76,c=['#246478','#88acb8','#f6d69d','#417b8d','#1b3648'][Math.floor(rand()*5)]
  g.fillStyle='#152834';g.fillRect(0,y,512,2)
  for(let x=0;x<512;x+=24){
   g.fillStyle=on&&rand()<.63?c:'#0e202e';g.fillRect(x+2,y+5,20,19)
   g.fillStyle='#03111b58';g.fillRect(x+2,y+9,20,13)
   if(rand()<.4)g.fillRect(x+11,y+4,2,20)
  }}
})
// The first 11 campaigns cover the main SME navigation. The rest feature
// individual products, industry solutions and special projects.
const campaigns=[
 ['Альфа-Бизнес','Расчётный счёт','Для ИП и ООО'],
 ['Регистрация','Открой своё дело','ИП или ООО онлайн'],
 ['Кредиты','Бизнес-кредит','На развитие компании'],
 ['Эквайринг','Принимай карты','Терминалы для бизнеса'],
 ['Сервисы','Альфа-Про','Сервисы в одной подписке'],
 ['Отраслевые решения','Маркетплейсы','Для продавцов на площадках'],
 ['Депозиты','Депозит онлайн','Для свободных денег компании'],
 ['Бизнес-карты','Бизнес-карта','Для расходов команды'],
 ['ВЭД','Альфа-ВЭД','Международные переводы'],
 ['Лояльность','Кэшбэк баллами','Выбирай категории каждый месяц'],
 ['Партнёрам','Стань партнёром','Рекомендуй Альфа-Банк'],
 ['Сотрудникам','Зарплатный проект','Выплаты всей команде'],
 ['Платежи','Оплата по QR','Подключи СБП для бизнеса'],
 ['Мобильный банк','Альфа-Бизнес','Управляй счетами в приложении'],
 ['Отраслевые решения','Кафе и рестораны','Платежи в зале и на доставке'],
 ['Сервисы','Бухгалтерия','Налоги и отчётность онлайн'],
 ['Карты','Альфа-Бизнес','Премиальная бизнес-карта'],
 ['События','Альфа-Конфа','Встречи предпринимателей'],
 ['Кредиты','Овердрафт','На случай кассового разрыва'],
 ['Отраслевые решения','Для интернет-магазинов','Оплата на сайте и в приложении'],
 ['Сервисы','Индикатор риска','Проверяй операции по счёту'],
 ['Счета','Валютный счёт','Работай с зарубежными партнёрами'],
 ['Приём платежей','Альфа-Касса','Для торговой точки'],
 ['Отраслевые решения','Отели','Принимай оплату за проживание'],
 ['Для поставщиков','Факторинг','Для поставок с отсрочкой'],
 ['Сервисы','Альфа-Таргет','Найди свою аудиторию'],
 ['Расчётный счёт','Тарифы для бизнеса','Сравни условия онлайн'],
 ['ВЭД','Валютный контроль','Поддержка по документам'],
 ['Сервисы','Альфа-Безопасность','Проверяй контрагентов'],
 ['Кредиты','Кредитная линия','Финансирование по частям'],
 ['Отраслевые решения','Розничная торговля','Для магазинов и торговых сетей'],
 ['Сервисы','Нейроофис','ИИ для рабочих задач'],
 ['Платежи','Автоплатежи','Настрой регулярные переводы'],
 ['Кредиты','Бизнес-ипотека','Помещение для своего дела'],
 ['Отраслевые решения','Бьюти и фитнес','Для салонов и клубов'],
 ['Торги','Банковские гарантии','Для участия в закупках'],
 ['Поддержка бизнеса','Фонд немалого бизнеса','Расскажи о своём проекте'],
 ['Карты','Кредитная карта','Для покупок компании'],
 ['Сервисы','Массовые выплаты','Переводы на карты и через СБП'],
 ['Накопления','Бизнес-копилка','Откладывай на цели компании'],
 ['Отраслевые решения','Франшизы','Решения для франшизного бизнеса'],
 ['Приём платежей','Альфа-POS','Смартфон вместо терминала'],
 ['Для руководителей','Альфа-Босс','Бизнес со смартфона'],
 ['Сервисы','Электронная подпись','Подписывай документы онлайн'],
 ['Торги','Спецсчёт','Для участия в тендерах'],
 ['Приём платежей','Alfa Pay','Для онлайн-покупок'],
 ['Сервисы','Инкассация','Сдавай выручку в банк'],
 ['ВЭД','Поиск поставщиков','Партнёры за рубежом'],
 ['Лояльность','Бонусы партнёров','Предложения для твоего дела'],
 ['Альфа-Бизнес','На старт!','Зарегистрируй ИП онлайн'],
 ['Малый бизнес','Торговый эквайринг','Оплата картой в магазине'],
 ['Малый бизнес','Интернет-эквайринг','Приём платежей на сайте'],
 ['Альфа-Лизинг','Грузовой транспорт','Обновляйте автопарк'],
 ['Для поставщиков','Факторинг','Деньги после поставки'],
 ['Средний бизнес','Лизинг техники','Оборудование для производства'],
 ['Крупный бизнес','Аккредитивы','Расчёты с контрагентами'],
 ['ВЭД','Консалтинг по ВЭД','Поддержка экспортёров'],
 ['Крупный бизнес','Роботизация','Автоматизация производства'],
 ['Средний бизнес','Зарплатный проект','Выплаты сотрудникам'],
 ['Крупный бизнес','Альфа-Босс','Банк для руководителя']
]
// Feed decoded images to the existing texture and atlas callbacks. The
// underlying bytes pass through the same reader as the meshes exactly once.
// Three.js cannot change the orientation or the alpha convention
// during upload of an ImageBitmap. Match the normal HTML image path.
function textureBitmap(data){
 return createImageBitmap(data,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
}
function sceneImage(url,apply,failed,asTexture=false){
 if(!R.isWebGLRenderer){
  const image=new Image()
  image.onload=()=>apply(image);image.onerror=failed||null;image.src=url
  return
 }
 return prepareScene(async()=>{
  let src
  try{
   const bytes=await modelBytes(url)
   const data=new Blob([bytes],{type:url.endsWith('.jpg')?'image/jpeg':'image/webp'})
   if(asTexture&&typeof createImageBitmap==='function'){
    const bitmap=await textureBitmap(data).catch(()=>null)
    if(bitmap){apply(bitmap);return}
   }
   src=URL.createObjectURL(data)
   const image=new Image()
   image.src=src
   await image.decode()
   apply(image)
  }catch(error){
   if(failed)failed(error)
   else console.warn('Using default texture',url,error)
  }finally{if(src)URL.revokeObjectURL(src)}
 })
}
function loadStartTexture(url,loaded,failed){
 const map=new T.Texture()
 sceneImage(url,image=>{map.image=image;map.needsUpdate=true;loaded?.(map)},failed,true)
 return map
}
const pushImage=new Image()
function atlas(file,apply){return sceneImage('./art/'+file+'.webp',apply)}
let products,industry
// Each tile has a subject. Keep copy paired with the right business.
const campaignPhotos=[6,1,6,0,7,2,6,0,4,0,7,7,0,7,1,2,-1,7,6,2,7,4,0,6,3,7,-1,4,7,5,0,-1,7,6,1,8,2,-1,7,6,1,0,7,-1,8,0,3,4,-1,1,0,2,3,3,8,6,4,5,7,7]
function paintPoster(g,i,w,h){
 const [category,title,detail]=campaigns[i]
 const wide=w>h,tall=h>w,round=boardKind(i)===4
 const ink=['#e8271e','#101217','#90131c','#e62920','#121013','#b30f12','#fe3928'][i%7]
 g.fillStyle=ink;g.fillRect(0,0,w,h)
 if(round){
  g.textAlign='center';g.fillStyle='white'
  g.font='900 260px Arial';g.fillText('А',256,295);g.fillRect(166,316,180,30)
  g.font='bold 34px Arial';g.fillText('Альфа-Банк',256,412);return
 }
 const topic=category+' '+title
 const panel=/ВЭД|перевод|логист|поставщи|экспорт|Торги/i.test(topic)?3:/карт|кредит|терминал|платеж|банк|счёт|депозит|POS|pay/i.test(topic)?1:/коф|каф|ресторан|ритейл|эквайринг|сезон/i.test(topic)?2:[0,1,2,0][i%4]
 const side=wide?284:w,dx=wide?w-side:0,dy=wide?-30:tall?h-w:0
 if(products){
  const image=industry&&campaignPhotos[i]>=0?industry:products
  const n=image===products?2:3,u=image.width/n,tile=image===products?panel:campaignPhotos[i]
  g.drawImage(image,(tile%n)*u+4,Math.floor(tile/n)*u+4,u-8,u-8,dx,dy,side,side)
  const blend=wide?g.createLinearGradient(dx,0,dx+85,0):g.createLinearGradient(0,dy,0,dy+side)
  blend.addColorStop(0,ink);blend.addColorStop(wide?.92:.14,ink+'00')
  if(!wide&&!tall){blend.addColorStop(.4,'#05050b19');blend.addColorStop(1,'#080204f8')}
  g.fillStyle=blend;g.fillRect(dx,dy,side,side)
 }
 g.fillStyle='white';g.textAlign='left'
 const logo=wide?46:68
 g.font='900 '+logo+'px Arial';g.fillText('А',27,logo+6);g.fillRect(28,logo+10,logo*.7,logo*.12)
 g.font='bold '+(wide?23:33)+'px Arial';g.fillText(wide?'Альфа-Банк   /   '+category:'Альфа-Банк',logo+41,logo*.87+4,wide?402:349)
 if(wide){
  g.font='900 70px Arial';g.fillText(title,26,142,483)
  g.font='bold 30px Arial';g.fillText(detail,29,192,457)
 }else{
  const words=title.split(' '),rows=words.length<2?words:[words[0],words.slice(1).join(' ')]
  const y=tall?284:416
  g.font='900 '+(tall?76:60)+'px Arial'
  rows.forEach((v,k)=>g.fillText(v,26,y+(k+1-rows.length)*(tall?77:62),459))
  g.font='bold 31px Arial';g.fillText(detail,29,y+55,450)
 }
}
// LED tiles behind glazing. Fade the pixel mask as the display recedes
// to keep the typography stable in the rear-view probe and road reflection.
function ledGlass(o,tiles=false){
 const m=o.material
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 boardPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   boardPos=(modelMatrix*vec4(transformed,1.)).xyz;`)
  shader.fragmentShader='varying vec3 boardPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 st=vMapUv;
   vec2 lattice=st*vec2(220.,92.);
   float px=max(fwidth(lattice.x),fwidth(lattice.y));
   float grid=1.-smoothstep(.2,.62,length(fract(lattice)-.5));
   float mask=mix(1.,.72+grid*.47,1.-smoothstep(.22,.88,px));
   vec2 cell=abs(fract(st*vec2(8.,4.))-.5);
   vec2 seams=vec2(1.)-smoothstep(vec2(.015),vec2(.09),fwidth(st)*vec2(8.,4.));
   vec2 divider=smoothstep(vec2(.468),vec2(.5),cell)*seams;
   float gap=max(divider.x,divider.y);
   vec3 look=normalize(cameraPosition-boardPos);
   vec3 surface=normalize(cross(dFdx(boardPos),dFdy(boardPos)));
   float fresnel=pow(1.-abs(dot(look,surface)),3.);
   float glass=pow(max(0.,1.-abs(st.x+.27*st.y-.47+look.x*.62)),19.);
   float edgeFade=smoothstep(.0,.034,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
   float wash=pow(.5+.5*cos(st.x*18.85),3.)*exp(-abs(st.y-.92)*6.);
   float rain=.95+.05*sin(st.x*325.+sin(st.y*13.))*(1.-smoothstep(.002,.009,fwidth(st.x)));
   diffuseColor.rgb*=mask*(1.-gap*.13)*(.67+.24*edgeFade+.27*wash)*(1.-.52*fresnel);
   diffuseColor.rgb+=vec3(.11,.18,.23)*(.39*glass+.04+fresnel*.63)*rain;
   ${tiles?`float distance14=length(cameraPosition-boardPos);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.029,.062,.102),.965*smoothstep(89.,176.,distance14));`:''}
  `)
  if(tiles){
   shader.vertexShader='attribute vec2 panelUV;varying vec2 tileUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n tileUV=panelUV;')
   shader.fragmentShader='varying vec2 tileUV;\n'+shader.fragmentShader.replace('vec2 st=vMapUv;', 'vec2 st=tileUV;')
  }
 }
 m.customProgramCacheKey=()=>tiles?'led-tiles-v3':'led-glass-v1'
 return o
}
const posters=new Map()
function updatePosters(){
 for(const [i,t] of posters){
  const f=t.image;paintPoster(f.getContext('2d'),i,f.width,f.height);t.needsUpdate=true
 }
}
const night14=R.isWebGLRenderer&&typeof printHouse14==='function'&&new URLSearchParams(location.search).get('r14')!=='0'
const press14=night14?printHouse14():null
const photos14=[atlas('ads',image=>{products=image;updatePosters()}),
 atlas('campaign',image=>{industry=image;updatePosters()})]
pushImage.src='./push.webp'
if(press14)prepareScene(async()=>{
 await Promise.all(photos14)
 press14.print()
 // Do not hold a race for the optional sticker. Repaginate only when
 // the mascot arrived after both of the larger photo sheets.
 if(!pushImage.complete)pushImage.addEventListener('load',press14.print,{once:true})
})
// Absolute track coordinates keep panels fixed as street blocks recycle.
const ribbons=[]
function marquee(p,n,level,z){
 const t=tex(2048,96,(g,w,h)=>{
  g.fillStyle='#0a0c1a';g.fillRect(0,0,w,h)
  const title=campaigns[(n*5+4)%campaigns.length][1]
  g.textAlign='center';g.font='900 62px Arial'
  g.fillStyle=n%2?'#ffde72':'#46ffeb';g.fillText('東京  ●  Альфа-Бизнес    >>>    新宿    /    '+title+'    •    Альфа-Банк    /    ナイトレース',1024,73,2015)
  g.fillStyle='#07091470'
  for(let i=0;i<96;i+=4)g.fillRect(0,i,w,1)
  for(let i=0;i<w;i+=4)g.fillRect(i,0,1,h)
 })
 t.wrapS=T.RepeatWrapping;t.repeat.x=.72;t.anisotropy=4;ribbons.push(t)
 box(p,black,0,level,z,16.9,1.31,.24)
 const ribbon=panel(p,t,0,level,z+.138,16.67,1.092)
 ledGlass(ribbon)
 for(const x of [-7.88,7.88]){
  box(p,chrome,x,level,z-.186,.18,1.56,.19)
  box(p,black,x,level+.78,z,.31,.069,.51)
 }
 for(let s of [-1,1])box(p,n%2?0xffba39:0x56ffff,0,level+s*.61,z+.142,16.72,.023,.012)
}
function boardKind(i){return [0,1,2,3,1,0,2,3,0,1,3,2,0,1,2,0,1,3,0,4][i%20]}
function fittedPoster(i){
 if(!posters.has(i)){
  const style=boardKind(i),wide=style===0||style===3
  const t=tex(wide?768:512,wide?224:style===1?1024:512,(g,w,h)=>paintPoster(g,i,w,h))
  t.anisotropy=8;posters.set(i,t)
 }
 return posters.get(i)
}
function billboard(p,s,i){
 if(press14)return cantilever14(p,s,i,press14)
 const kind=boardKind(i),[width,height]=[[8.4,2.45],[3.68,7.36],[5,5],[11.3,3.3],[4.8,4.8]][kind]
 const area=zone(-p.position.z),urban=area===0||area===4
 // Keep the frame within the clear envelope of the tunnel, viaduct
 // cables and facades. Scale both axes equally to preserve artwork.
 const scale=min(1,(urban?9:6.7)/width,(urban?7.1:5.16)/height)
 const w=width*scale,h=height*scale
 const edge=area===3?9.81:urban?13.92:9.33
 const yaw=urban?(kind===1?.46:1.16):kind===1?.49:.91
 const cx=min(urban?12.06:8.42,edge-w*.5*cos(yaw))
 const lift=urban?1.67:0
 const board=group(p,s*cx,3.1+lift+h/2,0),c=[0xff3d31,0xffad81,0xffcb92,0xff5143,0xef3124][kind]
 board.rotation.y=-s*yaw
 board.userData.panel={width:w,height:h,kind,area,id:i}
 if(kind===4){
  ledGlass(mesh(board,new T.CircleGeometry(w/2,64),new T.MeshBasicMaterial({map:fittedPoster(i)}),0,0,.03))
  mesh(board,new T.TorusGeometry(w/2,.055,8,64),c,0,0,0)
 }else{
  box(board,black,0,0,-.17,w+.18,h+.18,.31)
  ledGlass(panel(board,fittedPoster(i),0,0,.02,w,h))
  for(let k of [-1,1])box(board,chrome,0,k*(h*.5+.061),.037,w+.16,.095,.08)
  if(kind===0||kind===3)for(let k of [-1,0,1]){
   const x=k*w*.333,y=h*.5+.12
   box(board,black,x,y,.21,.046,.045,.58)
   box(board,black,x,y-.02,.5,.5,.11,.17)
   box(board,0xffefd6,x,y-.08,.48,.42,.015,.1)
   halo(board,0xffcbb1,x,y-.092,.5,.92,.35).material.opacity=.51
  }
 }
 if(kind!==4)for(const side of [-1,1])box(board,black,side*(w*.5+.047),0,.02,.08,h+.17,.075)
 // Cantilever from the verge, keeping supports out of the racing line.
 const pole=area===3?10.07:urban?12.24:10.18
 const at=-p.position.z,foot=hill(at-pole*s*sin(slope(at))+.39)-hill(at)-.16
 box(p,black,pole*s,1.56+(foot+lift)/2,-.39,.19,3.12+lift-foot,.2)
 box(p,chrome,pole*s,1.58+(foot+lift)/2,-.28,.032,3.06+lift-foot,.025)
 box(p,black,s*(pole+cx)*.5,2.99+lift,-.39,abs(pole-cx)+.32,.16,.22)
 box(board,black,0,-h/2-.095,-.19,w*.76,.14,.12)
 halo(p,c,s*cx,3.1+lift+h*.5,-.31,w*1.48,h*2.35).material.opacity=.31
 halo(p,c,s*7.7,.035,3,3.8,11,true).material.opacity=.55
}

// A dedicated 16 m cell keeps the panel away from gantries and lamps.
const adAt=i=>32+i*48
function gantryNear(at){
 return spans.some(v=>abs(v.at-at)<13)
}
const sideAt=i=>i%2?-1:1
const adGroups=new Map()
function placeAds(distance){
 const start=max(0,Math.floor((distance-36)/48)),end=min(Math.floor((FINISH-95)/48),Math.ceil((distance+170)/48))
 for(const [i,p] of adGroups)if(i<start||i>end)p.visible=false
 for(let i=start;i<=end;i++){
  if(!adGroups.has(i)){
   const a=adAt(i);if(zone(a)===3||gantryNear(a)||pitAt(a)!==undefined||terrace(a,sideAt(i))>0||zone(a)===2&&i%3!==0)continue;const p=group(city,X(a),hill(a),-a);p.rotation.y=-slope(a)
   const fallback=(i*17+3*Math.floor(i/60))%campaigns.length
   const ad=press14?press14.id(a,fallback):fallback
   billboard(p,cityBank(a,sideAt(i))>=0?-sideAt(i):sideAt(i),ad);adGroups.set(i,p)
  }
  const p=adGroups.get(i)
  if(p.userData.aura14){
   const ahead=p.userData.station14-distance
   const t=clamp((ahead-81)/78,0,1)
   p.userData.aura14.material.opacity=.166*(1-t*t*(3-2*t))
   p.visible=ahead> -24&&ahead<207
  }else p.visible=true
 }
}
const displays=cityDisplays()
const LAP=3200
let selectedLaps=1,laps=1,FINISH=LAP
for(const n of [1,2])$('lap'+n).onclick=()=>{
 selectedLaps=n
 for(const i of [1,2])$('lap'+i).setAttribute('aria-pressed',String(i===n))
 $('routeKm').textContent=n===1?'3,2 км':'6,4 км'
}
const localDist=v=>((v%LAP)+LAP)%LAP
const lapOf=v=>v<LAP?1:laps
const districts=['SHINJUKU','TOKYO BAY','OKUTAMA','METRO TUNNEL','AKASAKA']
function zone(v){const l=localDist(v);return l<672?0:l<1376?1:l<2256?2:l<2736?3:4}
function hill(v){
 const l=localDist(v)
 const hump=(a,b,h)=>l<a||l>b?0:h*(1-cos((l-a)*2*pi/(b-a)))/2
 return hump(505,1464,17)+hump(1312,2528,35)+hump(1480,1930,6)+hump(1976,2304,5)
}
const grade=v=>Math.atan((hill(v+1)-hill(v-1))*.5)
function X(v){
 const l=localDist(v)
 const bend=(a,b,n)=>l<=a||l>=b?0:n*(1-cos((l-a)*2*pi/(b-a)))
 return bend(35,455,21)-bend(320,800,26)+bend(710,1375,18)+bend(1290,1660,24)-bend(1550,1870,17)+bend(1800,2080,17)-bend(2000,2340,21)+bend(2300,2790,25)-bend(2700,2990,12)+bend(2920,3150,10)
}
const slope=v=>Math.atan((X(v+1)-X(v-1))/2)

let city=group(S),blocks=[],facade=new T.MeshBasicMaterial({map:wins})
// Keep the horizon in world space. The same panorama lights the two
// ends of the race, with a different white point and exposure at night.
const atmosphereMap=loadStartTexture('./dawn.webp')
atmosphereMap.colorSpace=T.SRGBColorSpace
const nightDome=mesh(city,new T.SphereGeometry(62,48,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{clouds:{value:atmosphereMap},towers:{value:sky},coast:{value:0},haze14:{value:new T.Vector4()}},
 vertexShader:`
  varying vec3 ray;
  void main(){
   ray=position;
   gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
   gl_Position.z=gl_Position.w*.99998;
  }`,
 fragmentShader:`
  varying vec3 ray;uniform sampler2D clouds,towers;uniform float coast;uniform vec4 haze14;
  void main(){
   vec3 dir=normalize(ray);
   float h=asin(dir.y),a=atan(dir.x,-dir.z);
   vec2 uv=vec2(fract(.559+a*.159155),clamp(.087+h*.69,.006,.996));
   vec3 high=texture2D(clouds,uv).rgb;
   float scatter=pow(max(.002,dot(high,vec3(.39,.46,.15))),1.6);
   vec3 shade=mix(vec3(.026,.126,.184),vec3(.002,.006,.024),smoothstep(-.1,.37,h));
   float moon=length(vec2(a-.265,h-.184));
   shade+=vec3(.064,.118,.181)*scatter*(.54+smoothstep(.06,.3,h));
   shade+=vec3(.075,.189,.226)*exp(-moon*10.);
   shade+=vec3(.53,.73,.77)*(1.-smoothstep(.029,.031,moon))*(.9+.08*cos(h*376.+sin(a*428.)));
   vec3 horizon=texture2D(towers,vec2(fract(a*.32+.55),clamp(.355+h*1.72,.0,1.))).rgb;
   shade=mix(shade,horizon*.8+vec3(.005,.023,.04),.85*(1.-smoothstep(.053,.151,h)));
   if(coast>0.){
    vec3 fogBank=vec3(.039,.099,.154)+horizon*.22;
    float horizon9=1.-smoothstep(-.045,.154,h);
    shade=mix(shade,fogBank,horizon9*coast*.86);
   }
   // Scattered light over the two business districts. On the ridge
   // the city sinks behind the mountains but the moon stays bright.
   float band=1.-smoothstep(.012,.312,h);
   vec3 vapour=haze14.x*vec3(.064,.008,.034)+haze14.y*vec3(.051,.032,.015);
   shade+=band*vapour*(.43+.68*scatter+.42*haze14.w);
   shade=mix(shade,vec3(.009,.026,.052)+.38*shade,
    haze14.z*(.24+.71*(1.-smoothstep(.02,.132,h))));
   gl_FragColor=vec4(shade,1.);
   #include <colorspace_fragment>
  }`
}),0,0,0)
nightDome.frustumCulled=false;nightDome.renderOrder=-10
// Planar reflection pass. The road samples a reflected camera through a wet asphalt normal field.
// A shared, rectified facade atlas. Scale glazing by metres, not tower height.
atlas('faces',image=>{
 const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;t.anisotropy=8
 facade.map=t;facade.needsUpdate=true
})
const interiors={value:wins}
facade.onBeforeCompile=shader=>{
 shader.uniforms.interiors=interiors
 shader.vertexShader='varying vec3 blockPos;varying vec2 blockSize;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  #include <project_vertex>
  blockPos=(modelMatrix*vec4(transformed,1.)).xyz;
  blockSize=vec2(length(modelMatrix[1].xyz),floor(fract(sin(dot(modelMatrix[3].xz,vec2(4.93,2.77)) )*219.)*6.));`)
 shader.fragmentShader='uniform sampler2D interiors;varying vec3 blockPos;varying vec2 blockSize;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
  float y=fract(vMapUv.y*blockSize.x/39.+blockSize.y*.193);
  vec2 pane=vec2((blockSize.y+.01+.98*vMapUv.x)*.25,.006+y*.988);
  vec3 incoming=normalize(blockPos-cameraPosition);
  vec3 n=normalize(cross(dFdx(blockPos),dFdy(blockPos)));
  vec3 reflected=reflect(incoming,n);
  vec3 second=texture2D(map,vec2(fract(reflected.z*.25+.28),.41+reflected.y*.38)).rgb;
  float grazing=pow(1.-abs(dot(incoming,n)),2.);
  float gleam=pow(.5+.5*cos(blockPos.z*.39+.73*sin(blockPos.y*.26)),7.);
  vec3 spill=mix(vec3(.006,.17,.22),vec3(.27,.012,.042),.5+.5*sin(blockPos.z*.096));
  vec3 windows=texture2D(map,pane).rgb;
  if(blockSize.y>=4.){
   vec2 atlasUV=vec2(.01+.5*(blockSize.y-4.)+.48*vMapUv.x,.5+.49*fract(vMapUv.y*blockSize.x/21.));
   windows=texture2D(interiors,atlasUV).rgb;
  }
  float floorLight=fract(sin(floor(blockPos.y*.31)*17.2+floor(blockPos.z*.063))*772.35);
  diffuseColor.rgb=windows*(.98+.49*floorLight)+second*(.07+.28*grazing);
  diffuseColor.rgb+=spill*(.08+.91*gleam)*exp(-abs(blockPos.y-5.)*.17);
 `)
}
const mirror=new T.PerspectiveCamera(), reflection=new T.WebGLRenderTarget(768,432,{depthBuffer:true}), reflectedVP=new T.Matrix4()
function wetMap(path){
 if(!R.isWebGLRenderer)return road
 const t=tex(1,1,g=>{g.fillStyle=path.endsWith('nor_gl.jpg')?'#8080ff':'#606060';g.fillRect(0,0,1,1)})
 // These are data maps. Leave normals and roughness in linear space.
 t.colorSpace=T.NoColorSpace
 sceneImage(path,image=>{
  // The placeholder may already have immutable 1x1 WebGL storage.
  t.dispose();t.image=image;t.needsUpdate=true
 })
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t
}
// Four linear V3 detail tiles. Keep the existing wet normal field and reflection pass.
const detailV3=wetMap('./art/surfaces-v3.webp')
const districtTime50={value:new T.Vector4(0,0,0,0)}
const route8=typeof buildDistricts==='function'?buildDistricts():null
const life50=!!(route8&&night14&&typeof buildTokyo50==='function'&&typeof buildRail50==='function'&&typeof buildAvenues50==='function'&&
 new URLSearchParams(location.search).get('tokyo')!=='0')
const railLight50={value:new T.Vector4(0,0,0,0)},windowHeight50={value:0}
const route9=typeof buildWaterfront==='function'?buildWaterfront():null
const route10=typeof buildAkasaka==='function'?buildAkasaka():null
const drivingLights=buildDrivingLights()
const streetLight=typeof buildShinjukuLight==='function'?buildShinjukuLight():null
const streetRoad=typeof buildShinjukuRoad==='function'?buildShinjukuRoad():null
const weather=buildWeather()
const asphalt=new T.ShaderMaterial({
 uniforms:{indoor:{value:0},...drivingLights.uniforms,...streetLight?.uniforms,...streetRoad?.uniforms,...weather.u,detailV3:{value:detailV3},patchLoad12:{value:Array.from({length:3},()=>new T.Vector4(1,1,1,1))},axles42:{value:Array.from({length:3},()=>new T.Vector4())},footprints:{value:Array.from({length:3},()=>new T.Vector4())},aggregate:{value:wetMap("./Diffuse.jpg")},bumps:{value:wetMap("./nor_gl.jpg")},roughTex:{value:wetMap("./Rough.jpg")},mirrorMap:{value:reflection.texture},roadMap:{value:road},reflectedVP:{value:reflectedVP},head:{value:new T.Vector4()},stopGlow:{value:0},rearPower49:{value:new T.Vector2(1,1)}},
 vertexShader:`
 uniform mat4 reflectedVP;
 varying vec2 tc; varying vec3 world; varying vec4 refl;
 void main(){tc=uv;vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;refl=reflectedVP*p;gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));}`,
 fragmentShader:`
 uniform float indoor;
 uniform sampler2D detailV3,mirrorMap,roadMap,aggregate,bumps,roughTex;
 uniform samplerCube roadSky;
 uniform sampler2D tracks;
 uniform vec4 cover;
 uniform vec3 brakes;
 uniform vec2 rearPower49;
 float tail49(float lateral){return lateral<0.?rearPower49.x:rearPower49.y;}
 uniform float wet,rain,timeWet;uniform vec4 head;uniform float stopGlow;uniform vec4 footprints[3],axles42[3],patchLoad12[3];
 vec2 contactSize12(int i,vec2 p){
  vec4 loads=patchLoad12[min(i,2)];
  vec2 axle=p.y<0.?loads.xy:loads.zw;
  float load=i<3?(p.x<0.?axle.x:axle.y):1.;
  return vec2(.91+.09*load,.73+.27*load);
 }
 varying vec2 tc;varying vec3 world;varying vec4 refl;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 ${streetLight?.road||drivingLights.glsl}
 ${streetRoad?.surface||''}
 void main(){
 vec2 w=world.xz; float dist=length(world-cameraPosition);
 float lane=abs(tc.x-.5)*22.;
 vec3 roadN=normalize(cross(dFdx(world),dFdy(world)));
 #ifdef SHINJUKU_ROAD
 float street4=r4Region(world);
 Asphalt4 layer4;
 if(street4<1.){
 #endif
 vec2 uv1=w*.195;
 vec2 uv2=mat2(.8,.6,-.6,.8)*w*.116;
 float stone=mix(texture2D(aggregate,uv1).r,texture2D(aggregate,uv2).r,.32);
 vec2 dent=texture2D(bumps,uv1).rg-.5;
 float rough=texture2D(roughTex,uv1).r;
 float grain=noise(w*vec2(54.,114.))-.5;
 vec2 gritUV=vec2(.004,.504)+fract(w/6.7)*.492;
 float aggregateV3=texture2D(detailV3,gritUV,-.5).r;
 stone*=1.+(aggregateV3-.5)*.49*(1.-smoothstep(8.,34.,dist));
 float rut=1.-smoothstep(.15,.55,abs(mod(lane+2.86,5.72)-2.86));
 float track=1.-smoothstep(.18,.63,abs(abs(mod(lane+2.86,5.72)-2.86)-.88));
 float route=mod(-w.y,3200.);
 float pit=min(abs(route-416.),abs(route-2000.));
 float roof=(1.-smoothstep(14.,16.,pit))*smoothstep(8.9,9.7,(tc.x-.5)*22.);
 float bridge=abs(dot(vec2(w.x-cover.x,w.y+cover.y),cover.zw));
 float shade=max(roof,1.-smoothstep(5.2,6.6,bridge));
 shade=max(shade,smoothstep(2256.,2264.,route)*(1.-smoothstep(2728.,2736.,route)));
 float damp=wet*(1.-.94*shade);
 float tyre=texture2D(tracks,w/vec2(32.,64.)).a*(1.-smoothstep(15.,29.,dist));
 float depth=smoothstep(.52,.88,.5+.3*sin(1.7*w.x+.83*w.y)+.2*sin(2.4*w.x-.97*w.y));
 float patches=noise(w*.56)+.37*noise(w*2.7);
 float water=mix(smoothstep(.36,1.03,patches+.42*(.79-rough)-.14*track),depth,.57);
 water*=damp*(1.-.79*tyre);
 vec2 pool=w*2.7;
 float phase=fract(timeWet*2.55+hash(floor(pool)));
 float radius=length(fract(pool)-.5);
 float ripple=rain*(1.-shade)*water*(1.-phase)*sin((radius-phase*.48)*58.)*exp(-abs(radius-phase*.48)*23.);
 ripple+=.42*rain*water*sin(104.*radius-18.*phase)*exp(-27.*abs(radius-phase*.31))*(1.-phase);
 float abrasion=noise(w*vec2(8.,24.))-.5;
 vec2 offset=vec2(abrasion,grain)*.012+dent*.072;
 offset+=.014*ripple*(fract(pool)-.5);
 offset*=mix(1.7,.32,water)*clamp(20./dist,.24,1.);
 if(indoor>.5)offset*=.14;
 vec2 q=refl.xy/refl.w*.5+.5+offset;
 vec3 light=texture2D(mirrorMap,q).rgb*.58;
 float blur=.0015+.011*rough*(1.-.77*water);
 vec2 radiusUV=vec2(blur*.38,blur);
 light+=.21*(texture2D(mirrorMap,q+radiusUV).rgb+texture2D(mirrorMap,q-radiusUV).rgb);
 vec3 ray=reflect(normalize(world-cameraPosition),roadN);
 vec3 sky=textureCube(roadSky,ray).rgb;
 float margin=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
 light=mix(sky,light,.94*smoothstep(0.,.065,margin));
 light*=mix(.16+.84*damp,1.,indoor);
 vec3 base=texture2D(roadMap,tc).rgb;
 float paint=smoothstep(.15,.38,max(base.r,base.g));
 vec3 col=vec3(.041,.056,.069)*pow(max(.12,stone*2.77),1.68)*(.93-.26*water-.23*track);
 col=mix(col,base*(.84+.16*grain),paint*smoothstep(.16,.29,stone));
 col+=vec3(.006,.009,.012)*grain;
 col+=light*vec3(.77,.94,1.)*(.108+.66*water+.09*grain)*(1.-paint*.78);
 col+=vec3(.16,.24,.31)*abs(ripple);
 col*=1.-.22*damp*tyre;
 col*=.93+.26*grain+.15*abrasion;
 if(indoor>.5){
  float rBay=length(w);
  vec2 seam=abs(mod(w+.9,1.8)-.9);
  float joint=(1.-smoothstep(.002,.012,min(seam.x,seam.y)))*step(3.2,rBay);
  float deck=1.-smoothstep(3.11,3.14,rBay);
  float worn=noise(w*2.7)*.21+noise(w*17.)*.11;
  col=vec3(.048,.055,.064)*(.53+.45*stone+worn+.078*grain-.42*joint-.16*deck);
  col+=light*(.13+.095*rough+.03*grain+.07*deck);
  float rim=1.-smoothstep(.012,.024,abs(rBay-3.18));
  float stripe=1.-smoothstep(.009,.022,abs(rBay-2.96));
  float phaseBay=atan(w.y,w.x)*19.098593;
  float majorBay=1.-step(.5,mod(phaseBay+.5,5.));
  float ticks=(1.-smoothstep(.022,.061,abs(fract(phaseBay+.5)-.5)))*step(3.,rBay)*step(rBay,3.035+.055*majorBay);
  vec2 sideBay=abs(w);
  float channel=step(abs(sideBay.x-3.55),.14)*step(sideBay.y,3.55);
  col*=1.-channel*(.32+.54*step(.028,mod(sideBay.y,.12)));
  col+=vec3(.16,.16,.15)*(rim+stripe*.45+ticks)*(.62+.37*stone);
  col+=vec3(.35,.15,.022)*majorBay*ticks;
  col*=1.-.72*smoothstep(3.1,7.,length(w));
 }
 #ifdef SHINJUKU_ROAD
 layer4=Asphalt4(col,light,dent,grain,rough,paint,water,stone,damp,vec2(0.));
 }
 if(street4>0.){
  Asphalt4 local4=r4Surface(world,dist,roadN);
  if(street4>=1.)layer4=local4;
  else layer4=r4Mix(layer4,local4,street4);
 }
 vec3 col=layer4.col,light=layer4.mirror;
 vec2 dent=layer4.normal;
 float grain=layer4.grain,rough=layer4.rough,paint=layer4.paint,water=layer4.water,stone=layer4.stone,damp=layer4.damp;
 #endif
 ${streetLight?'float fieldR3=r3Region(world);vec3 baseR3=col;if(fieldR3<1.){':''}
 vec2 rel=w-head.xy;
 float f=dot(rel,head.zw);
 float side=dot(rel,vec2(-head.w,head.z));
 float lanes=abs(abs(side)-.7);
 col+=vec3(.11,.155,.184)*r3Beam(world)*(.84+grain*.36);
 if(stopGlow>0.&&f< -1.7){
  float back=-f-1.7;
  float falloff=smoothstep(0.,.66,back)*exp(-back*mix(1.55,.65,wet));
  float stripe=lanes/(.31+back*.14);
  col+=vec3(1.,.017,.006)*stopGlow*tail49(side)*falloff*exp(-stripe*stripe)*(.52+wet)*(.88+grain*.52);
 }
 // Contact shadows stay on the road and soften as the car lifts.
 for(int i=0;i<3;i++){
  vec4 p=footprints[i];
  vec2 delta=w-p.xy;
  if(p.w>0.&&dot(delta,delta)<64.){
   vec2 local=mat2(cos(p.z),-sin(p.z),sin(p.z),cos(p.z))*delta;
   float ao=1.-smoothstep(.68,1.31,length(local/vec2(1.13,2.52)));
   vec4 axle=axles42[i];
   vec2 contact=local.y<0.?axle.xy:axle.zw;
   vec2 tyrePatch=(vec2(abs(local.x),local.y)-contact)/(vec2(.18,.29)*contactSize12(i,local));
   float tyreAO=(1.-smoothstep(.17,1.55,dot(tyrePatch,tyrePatch)))*p.w*p.w;
   col*=(1.-.84*ao*p.w)*(1.-.81*tyreAO);
   float red=exp(-abs(abs(local.x)-.68)*4.7-abs(local.y-2.67)*1.32);
   col+=vec3(.21,.006,.003)*red*p.w*(.2+water)*(i==0?tail49(local.x):1.);
   if(i>0&&local.y>1.9){
    float trail=local.y-1.9;
    float dx=(abs(local.x)-.68)/(.32+.135*trail);
    col+=vec3(.94,.014,.005)*brakes[i]*damp*p.w*smoothstep(0.,.6,trail)*exp(-.74*trail-dx*dx);
   }
  }
 }
 float shoulder=exp(-abs(abs(lane)-7.55)*.34)*(1.-smoothstep(.0,7.5,abs(mod(world.z+1.3,16.)-8.)));
 col+=mix(vec3(.017,.041,.067),vec3(.081,.033,.011),.5+.5*sin(world.z*.094))*shoulder*(.85+grain);
 ${streetLight?'}if(fieldR3>0.)col=r3Road(col,baseR3,light,world,dent,grain,rough,paint,water,stone,damp,fieldR3,roadN);':''}
 #ifdef SHINJUKU_ROAD
 // A wiped path also interrupts the long reflection of tail lights.
 // Preserve pigment and scatter a narrow rim of the displaced film.
 vec2 flow4=layer4.displacement;
 col*=1.-flow4.x*(.72-.33*paint);
 col+=flow4.y*(vec3(.006,.011,.014)+.27*min(col,vec3(.18)));
 #endif
 col*=1.-.29*smoothstep(8.35,9.8,lane);
 vec3 roadHaze=vec3(.022,.105,.15);
 #ifdef R9_BASIS
  float passage9=-world.z-r3Origin;
  roadHaze=mix(roadHaze,vec3(.071,.064,.062),r9On*r9Warm(passage9));
 #endif
 col=mix(col,roadHaze,smoothstep(45.,175.,dist));
 // Opaque road stores reflection weight in HDR alpha for the screen pass.
 gl_FragColor=vec4(col,.98-.82*water*(1.-.52*rough));
 #include <colorspace_fragment>
 }`
})
// One face per frame during motion. The paint sees the actual light boxes,
// bridge and tunnel surrounding the player without rendering the cars again.
const probeMap=new T.WebGLCubeRenderTarget(matchMedia('(pointer:coarse)').matches?128:256,{minFilter:T.LinearFilter,generateMipmaps:false})
const streetSampler={value:probeMap.texture}
const probe=new T.CubeCamera(.25,96,probeMap)
asphalt.uniforms.roadSky=streetSampler
let probeYaw=0,probeFace=0,probeStamp=-100,probeReady=false
function capturePaint(){
 if(!R.isWebGLRenderer||!R.coordinateSystem||!R.getRenderTarget||!city.visible)return
 const size=[128,256,512][metro.quality]
 if(probeMap.width!==size){probeMap.setSize(size,size);probeFace=0;probeReady=false}
 const distance=mode==='home'?0:d
 const turning=abs(hero.rotation.y-probeYaw)>.065
 if(!turning&&probeReady&&abs(distance-probeStamp)<.12&&probeFace%6===0&&!route10?.show.active)return
 if(probe.coordinateSystem!==R.coordinateSystem){probe.coordinateSystem=R.coordinateSystem;probe.updateCoordinateSystem()}
 // Never sample the attachment being rendered. A null cube sampler binds
 // Three's empty cube for other vehicles visible in the High capture.
 const nearby=metro.quality===2&&mode==='play'
 const hidden=(nearby?[hero,...fleet.slice(1).filter(o=>abs(o.position.z+d)>18),...traffic.filter(o=>abs(o.position.z+d)>18)]:[...fleet,trafficRoot]).filter(o=>o.visible)
 streetSampler.value=null;streetRoad?.auxiliary(2)
 const dest=R.getRenderTarget()
 for(const o of hidden)o.visible=false
 try{
  probe.position.copy(hero.position);probe.position.y+=1.02;probe.updateMatrixWorld()
  const count=probeReady&&!(turning&&metro.quality===2)?1:2
  if(turning){
   probeYaw=hero.rotation.y
   const x=-sin(probeYaw),z=-cos(probeYaw)
   probeFace=abs(x)>abs(z)?(x>0?0:1):(z>0?4:5)
  }
  for(let i=0;i<count;i++){
   const face=probeFace++%6
   R.setRenderTarget(probeMap,face);R.render(S,probe.children[face])
  }
  probeReady=true;probeStamp=distance
 }finally{streetRoad?.auxiliary(0);streetSampler.value=probeMap.texture;R.setRenderTarget(dest);for(const o of hidden)o.visible=true}
}
function varnish(m,amount,model=-1,skin=''){
 const rainFilm=skin==='glass'||skin==='lacquer'||skin==='candy'
 const rearTint=m.name==='Carbon tint'
 const compactBody=m.userData.compactBody={value:0}
 const livery=m.userData.livery={value:0}
 const scuff=m.userData.scuff={value:0}
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,weather.u,streetLight?.uniforms,model===3||rearTint||rainFilm?streetRoad?.uniforms:null)
  shader.uniforms.railLight50=railLight50;shader.uniforms.windowHeight50=windowHeight50
  shader.uniforms.street=streetSampler;shader.uniforms.scuff=scuff;shader.uniforms.livery43=livery;shader.uniforms.compact43=compactBody
  shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n surfacePoint=position;')
  const rivulets=(model===3||rearTint||rainFilm)&&streetRoad?.coat
  shader.fragmentShader=(rivulets||'')+(streetLight?.paint||'')+'uniform vec4 railLight50;uniform float windowHeight50;varying vec3 surfacePoint; uniform samplerCube street;uniform float compact43,livery43,scuff,wet,timeWet,qualityWet,airflow,soil,rain;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 sight=normalize(vViewPosition);
   vec3 bounce=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
   vec3 neon=textureCube(street,bounce).rgb;
   ${model===3||skin==='lacquer'?`if(qualityWet>.5){
    vec3 u=normalize(cross(bounce,abs(bounce.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)))*.026;
    vec3 v=cross(u,bounce);
    neon=.28*neon+.18*(textureCube(street,bounce+u).rgb+textureCube(street,bounce-u).rgb+textureCube(street,bounce+v).rgb+textureCube(street,bounce-v).rgb);
   }`:''}
   float fres=pow(1.-clamp(dot(normal,sight),0.,1.),3.);
   float rim=fres*fres;
   outgoingLight+=vec3(.055,.078,.099)*rim;
   outgoingLight*=.51+.49*smoothstep(.04,.74,surfacePoint.y);
   // Tight clear-coat highlights, dark ambient occlusion below the belt line.
   vec3 tint=mix(vec3(.71),normalize(diffuseColor.rgb+vec3(.001)),.29);
   ${rivulets?`
   vec3 shell4=cameraPosition-inverseTransformDirection(sight,viewMatrix)*length(vViewPosition);
   float runoff4=r4Region(shell4);`:'const float runoff4=0.;'}
   float flakes=.5;
   float film=0.;
   if(qualityWet>.5){
    vec3 dp=surfacePoint*590.;
    float fade=1.-smoothstep(.5,2.,length(fwidth(dp)));
    flakes=mix(.5,fract(sin(dot(floor(dp),vec3(3.21,17.41,7.53)))*13472.3),fade);
    if(wet>.01){
     vec2 grid=vec2(surfacePoint.x+.58*surfacePoint.y,surfacePoint.z+.7*surfacePoint.y)*77.;
     if(qualityWet>1.5)grid.y-=airflow;
     float seed=fract(sin(dot(floor(grid),vec2(17.2,38.4)))*3421.);
     float drop=(1.-smoothstep(.04,.19,length(fract(grid)-.5)))*step(.46,seed);
     film=wet*((1.-runoff4)*drop*(1.-smoothstep(.28,1.,length(fwidth(grid))))+(qualityWet>1.5?.14:0.));
    }
   }
   // A film fills the pits in lacquer. On a dry panel the reflection is
   // strongest at grazing angles, while the coloured base stays diffuse.
   float gloss14=mix(.102,.166,wet)+fres*(.58+.05*wet);
   outgoingLight+=neon*tint*(gloss14+film*.34)*(1.-roughnessFactor)*${amount.toFixed(2)};
   // The moving window strip lights the shoulder and roof from above.
   // Its phase is relative to each point on the lacquer, not the camera.
   if(railLight50.z>.001){
    vec3 surface50=cameraPosition-inverseTransformDirection(sight,viewMatrix)*length(vViewPosition);
    vec3 towards50=vec3(railLight50.x-surface50.x,windowHeight50-surface50.y,-railLight50.y-surface50.z);
    float band50=dot(bounce,normalize(towards50));
    float sweep50=.55+.35*railLight50.w+.1*cos(4.475*surface50.z);
    outgoingLight+=railLight50.z*vec3(1.,.51,.185)*sweep50*(.054*max(0.,bounce.y)+.79*pow(max(0.,band50),13.));
   }
   outgoingLight*=.986+.028*flakes;
   ${skin?'':paintDetails(model)}
   ${model===3||model===5?`
    if(livery43>.5){
     vec3 q=${model===5?'surfacePoint':'(compact43>.5?surfacePoint.yzx:vec3(-surfacePoint.z,surfacePoint.y,surfacePoint.x))'};
     float along=q.y-.035*q.z;
     float trim=abs(along-${model===5?'.61':'.393'});
     float stripe43=1.-smoothstep(.0,.006,trim-${model===5?'.093':'.023'});
     float edge43=1.-smoothstep(.002,.006,abs(trim-${model===5?'.113':'.036'}));
     float sides=smoothstep(.55,.74,abs(q.x));
     outgoingLight=mix(outgoingLight,outgoingLight*.3+${model===5?'vec3(.89,.73,.45)':'vec3(.83,.013,.008)'},sides*(.83*stripe43+.66*edge43));
    }`:''}
   ${model<0?'':`
   if(qualityWet>.5){
    // Fine wash marks only catch grazing highlights at close range.
    vec2 coat42=vec2(surfacePoint.x+surfacePoint.z,surfacePoint.y+.24*surfacePoint.z);
    float row42=coat42.y*390.+sin(coat42.x*4.)*1.6;
    float hair42=(1.-smoothstep(.012,.11,abs(fract(row42)-.5)))*(1.-smoothstep(.15,.9,fwidth(row42)));
    float glint42=step(.86,fract(sin(floor(row42)*16.7)*1324.))*hair42;
    outgoingLight+=glint42*(.025+fres*.28)*(.2+neon);
    if(qualityWet>1.5 && wet>.02){
     vec2 beadUV=coat42*vec2(127.,169.);
     vec2 cell=floor(beadUV);
     vec2 jitter=fract(sin(vec2(dot(cell,vec2(18.,9.)),dot(cell,vec2(5.,19.))))*8341.);
     vec2 offset=fract(beadUV)-.25-.5*jitter;
     float beadMask=(1.-smoothstep(.09,.19,length(offset)))*step(.57,jitter.x)
                  *(1.-smoothstep(.32,1.,length(fwidth(beadUV))));
     outgoingLight+=(1.-runoff4)*wet*beadMask*(.11+.47*neon)*clamp(.48+offset.y*5.,0.,1.);
    }
    float h=surfacePoint.y;
    float panel=surfacePoint.z+surfacePoint.x*.77;
    float column=panel*34.+.18*sin(h*12.+panel);
    float seed39=fract(sin(floor(column)*38.67)*1712.);
    float streak=(1.-smoothstep(.012,.115,abs(fract(column)-.5)))*step(.69,seed39);
    float run=fract(h*1.7+seed39*5.+timeWet*(.16+.14*seed39));
    float bead=streak*(1.-smoothstep(.01,.53,run))*(1.-smoothstep(.3,1.3,fwidth(column)));
    outgoingLight+=(1.-runoff4)*wet*bead*(.055+.13*rain)*(.3+neon);
    float spray=fract(sin(dot(floor(vec2(panel,h)*vec2(132.,204.)),vec2(7.23,31.9)))*758.3);
    float dirt=soil*(1.-smoothstep(.12,.59,h+.12*spray))*(.09+.26*step(.61,spray));
    outgoingLight=mix(outgoingLight,vec3(.108,.076,.056),dirt);
   }`}

   if(scuff>.001){
    vec2 uv=vec2(surfacePoint.x+surfacePoint.z,surfacePoint.y);
    float scratch=sin(uv.y*315.+sin(uv.x*9.)+cos(uv.x*3.)*6.);
    float exposed=smoothstep(.46,.79,abs(surfacePoint.x))*(1.-smoothstep(.47,.84,uv.y));
    float chip=smoothstep(.75,.99,scratch)*smoothstep(.31,.76,flakes);
    outgoingLight=mix(outgoingLight,vec3(.19,.178,.161),scuff*exposed*(.12+.78*chip));
   }
   ${streetLight?`if(r3On>0.){
    vec3 surface=cameraPosition-inverseTransformDirection(sight,viewMatrix)*length(vViewPosition);
    outgoingLight=r3Coat(outgoingLight,surface,inverseTransformDirection(normal,viewMatrix),bounce,
     diffuseColor.rgb,fres,wet,1.-roughnessFactor);
   }`:''}
   ${rivulets?`
    vec3 local4=${rainFilm?'surfacePoint':'compact43>.5?surfacePoint.yzx:vec3(-surfacePoint.z,surfacePoint.y,surfacePoint.x)'};
    outgoingLight=r4Film(outgoingLight,local4,shell4,neon,${rearTint||skin==='glass'?'1.':'0.'});`:''}
   #include <opaque_fragment>`)
  if(skin==='lacquer')Coachwork.pigment(shader,model)
  streetLight?.irradiance(shader)
 }
 m.customProgramCacheKey=()=> 'street-v23-'+amount+'-'+model+'-'+Number(rearTint)+skin
}

function reflect(){
 route10?.update()
 streetLight?.update()
 asphalt.uniforms.indoor.value=Number(garageOpen)
 if(mode==='split')return crossing.reflectDeck()
 if(!R.isWebGLRenderer||mode==='end')return
 route9?.update()
 // Submit all visible grid variants together. Otherwise the first paint
 // probe and road mirror each wait for the linker at every new material.
 // This does not move the waiting time onto the menu or the room clock.
 if(mode==='play'&&collection&&!primedGrids.has(collection)&&R.compile&&
    R.extensions?.has?.('KHR_parallel_shader_compile')){
  primedGrids.add(collection)
  const target=R.getRenderTarget()
  try{R.setRenderTarget(reflection);primeMaterials(S,mirror,S)}
  finally{R.setRenderTarget(target)}
 }
 capturePaint()
 const forward=C.getWorldDirection(new T.Vector3())
 mirror.position.copy(C.position);mirror.position.y=2*hill(-C.position.z)-C.position.y
 forward.y*=-1;mirror.lookAt(forward.add(mirror.position))
 mirror.projectionMatrix.copy(C.projectionMatrix);streetRoad?.projection(mirror);mirror.updateMatrixWorld()
 reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
 const yaw=hero.rotation.y
 asphalt.uniforms.head.value.set(hero.position.x,hero.position.z,-sin(yaw),-cos(yaw))
 const tail=hero.rig?.damage49?.light
 asphalt.uniforms.rearPower49.value.set(tail?.[2]??1,tail?.[3]??1)
 asphalt.uniforms.stopGlow.value=mode==='play'&&brakeLightsOn()&&!flight?1:0
 fleet.forEach((car,i)=>{
  const height=max(0,car.position.y-hill(-car.position.z))
  const hubs=car.rig?.wheels
  if(hubs){
   const f=hubs.wheel_fl.position,r=hubs.wheel_rl.position
   asphalt.uniforms.axles42.value[i].set(abs(f.x),f.z,abs(r.x),r.z)
   asphalt.uniforms.patchLoad12.value[i].set(
    hubs.wheel_fl.userData.load12.value,hubs.wheel_fr.userData.load12.value,
    hubs.wheel_rl.userData.load12.value,hubs.wheel_rr.userData.load12.value)
  }
  asphalt.uniforms.footprints.value[i].set(car.position.x,car.position.z,-car.rotation.y,
   (car.visible||car===hero)?1/(1+height*height):0)
 })
 const target=R.getRenderTarget()
 asphalt.visible=false
 try{
  roadImages14?.enter()
  R.setRenderTarget(reflection);R.render(S,mirror)
 }finally{
  roadImages14?.leave()
  R.setRenderTarget(target);asphalt.visible=true
 }
}
// Stationary highway structures, illuminated route gates and industrial supports.
const spans=[]
for(let i=0;i<50;i++){
 const at=i===0?17:28+128*i
 if([1,2,3].includes(zone(at))||abs(at-LAP)<46||pitAt(at)!==undefined)continue
 const p=group(city,X(at),hill(at),-at);p.rotation.y=-slope(at);spans.push({p,at})
 if(i%3===1||i%3===0)marquee(p,i,i%3===1?7.88:7.45,i%3===1?6.62:0)
 const stockStart=p.children.length
 if(i%3===1){
  const bridge=group(p,0,0,0);bridge.rotation.y=.17
  const heading=p.rotation.y+bridge.rotation.y
  weather.surface.bridges.push(new T.Vector4(X(at),at,sin(heading),cos(heading)))
  box(bridge,lit(0x46525c),0,9.3,0,52,1.1,13)
  for(let z of [-6.4,6.4]){
   box(bridge,black,0,9.99,z,52,.52,.25)
   box(bridge,0xffbd66,0,9.27,z+.14,52,.075,.09)
   for(let j=-12;j<=12;j++)box(bridge,black,j*2,10.5,z,.12,1,.12)
   box(bridge,chrome,0,11,z,52,.07,.07)
  }
  for(let s of [-1,1]){
   box(p,lit(0x647783),s*10.6,4.4,0,1.35,8.8,4)
   box(p,0xd3ffff,s*5,8.66,0,.26,.09,11)
   halo(p,0x33faff,s*5,8.46,4,4,1.5)
  }
 }else{
  const c=i%2?0xa9ff44:0x42ffde
  for(let s of [-1,1]){
   const post=group(p,s*10.15,0,0)
   box(post,lit(0x515e68),0,3.1,0,.39,7.08,.42)
   box(post,lit(0x373c44),0,.81,.005,.54,1.89,.57)
   box(post,c,-s*.135,3.88,.234,.088,5.32,.058)
   box(post,lit(0x586776),-s*1.04,7.2,0,.37,2.66,.35).rotation.z=s*.93
   box(post,c,-s*1.04,7.2,.198,.087,2.57,.065).rotation.z=s*.93
   halo(post,c,-s*.16,3.22,.25,1.8,10).material.opacity=.48
   halo(post,c,-s*1.55,7.7,.25,2,2)
   halo(post,c,-s*.65,.05,1,2.8,11,true)
  }
 }
 if(zone(at)===4)p.userData.oldAkasaka=true
 if(localDist(at)===156)p.userData.r2Structure=p.children.slice(stockStart)
}

const sea=lit(0x10425b),rock=lit(0x273c48),tunnel=lit(0x314456)
sea.metalness=.72;sea.roughness=.24
// Stable world-space seams: road sections recycle every 16 metres.
function surfaceShader(material,key,fragment){
 material.customProgramCacheKey=()=>key
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 streetCoord;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   #ifdef USE_INSTANCING
    streetCoord=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
   #else
    streetCoord=(modelMatrix*vec4(transformed,1.)).xyz;
   #endif
  `)
  if(material===rock)shader.uniforms.basalt={value:stoneMap}
  shader.uniforms.detailV3={value:detailV3}
  shader.fragmentShader='uniform sampler2D detailV3;uniform sampler2D basalt; varying vec3 streetCoord;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',fragment+'\n#include <opaque_fragment>')
 }
}
const pier=lit(0xa6b8ce)
pier.roughness=.69
surfaceShader(pier,'pier-v3',`
 vec2 face=vec2(streetCoord.x+streetCoord.z,streetCoord.y);
 float grit=texture2D(detailV3,vec2(.504)+fract(face/3.)*.492).r;
 float joint=smoothstep(.486,.499,abs(fract(streetCoord.y/2.5)-.5));
 outgoingLight*=(.55+.81*grit)*(1.-.33*joint);
`)
surfaceShader(tunnel,'ceramic',`
 vec2 face=vec2(streetCoord.z,streetCoord.y);
 vec2 tileUV=vec2(.004)+fract(face/3.2)*.492;
 float glaze=texture2D(detailV3,tileUV).r;
 vec2 seam=abs(fract(face*vec2(.72,1.97))-.5);
 float grout=smoothstep(.454,.496,max(seam.x,seam.y));
 float lamp=pow(.5+.5*cos(face.x*.3927),2.);
 float dampness=.5+.5*sin(face.x*13.+sin(face.x*11.)+face.y*.6);
 outgoingLight*=vec3(.77,.83,.94)*(.57+lamp*.48)*(1.-.24*grout)*(.48+.78*glaze);
 outgoingLight+=vec3(.015,.23,.26)*exp(-abs(streetCoord.y-2.)*1.35)*(.87+.13*dampness);
 outgoingLight+=vec3(.21,.105,.032)*lamp*smoothstep(3.,9.,streetCoord.y);
`)
const stoneMap=wetMap('./art/basalt.webp')
stoneMap.colorSpace=T.SRGBColorSpace
rock.side=T.DoubleSide
surfaceShader(rock,'cut-stone',`
 vec3 n=normalize(cross(dFdx(streetCoord),dFdy(streetCoord)));
 vec3 weight=pow(abs(n),vec3(3.));
 weight/=max(.001,weight.x+weight.y+weight.z);
 vec3 st=streetCoord*.153;
 vec3 mineral=texture2D(basalt,st.zy).rgb*weight.x
            +texture2D(basalt,st.xz).rgb*weight.y
            +texture2D(basalt,st.xy).rgb*weight.z;
 float detail=texture2D(basalt,st.zy*.37+.21).g;
 float wet=pow(max(0.,dot(n,normalize(vec3(.24,.56,.67)))),8.);
 float pool=.46+.54*pow(.5+.5*cos(streetCoord.z*.392699+2.64),3.);
 outgoingLight=outgoingLight*.34+mineral*vec3(.39,.65,.82)*(.48+pool+detail)*(.62+.48*abs(n.y));
 outgoingLight+=mineral*wet*.65;
`)
// Intersecting alpha-tested boughs keep a full silhouette from both
// directions. Shared geometry batches four cedar variants in each cell.
const crag=new T.DodecahedronGeometry(1,5)
const needles=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.39,color:0x9abdc5,visible:false})
atlas('sugi-v3',image=>{
 const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true
 needles.map=t;needles.visible=true;needles.needsUpdate=true
})
// Two intersecting quads per tree. Change the grove at each world
// station, not every 20 recycled blocks. Reuse the GPU buffers.
function grove(parent){
 const g=new T.BufferGeometry(),cap=24*2
 const xyz=new T.BufferAttribute(new Float32Array(cap*12),3)
 const uv=new T.BufferAttribute(new Float32Array(cap*8),2),indices=[]
 for(let i=0;i<cap*4;i+=4)indices.push(i,i+1,i+2,i+2,i+3,i)
 g.setIndex(indices);g.setAttribute('position',xyz);g.setAttribute('uv',uv)
 const trees=mesh(parent,g,needles,0,0,0)
 trees.frustumCulled=false
 parent.userData.plant=a=>{
  let count=0
  for(const s of [-1,1]){
   const density=.5+.27*cos(.044*a+2*s)+.23*sin(.173*a+s)
   const n=localDist(a)<1376?0:Math.floor(1+11*density)
   for(let j=0;j<n;j++){
    const seed=localDist(a)*31+29*j+11*s
    const at=a+6.9*sin(seed*1.717),bank=terrace(at,s)
    if(bank>1)continue
    const far=j%3===2,h=(far?11.2:5.7)+sin(seed*.38)*(far?4.7:2.9)+density*2.7
    const radius=h*(.17+.105*(1+sin(seed*.129))*.5)
    const offset=(s>0?pitOffset(at):0)+(far?16.8:13.05)+cos(seed)*.57
    const style=(Math.abs(seed+Math.floor(at/45)))%4
    for(const angle of [seed,seed+pi/2]){
     for(let k=0;k<4;k++){
      const sign=k===0||k===3?-1:1,top=k>1
      const t=at+sign*radius*sin(angle)
      const lateral=max(10.24+(s===1?pitOffset(t):0),offset+sign*radius*cos(angle))
      const q=station(a,t,s*lateral,-.52+(top?h:0))
      xyz.setXYZ(count,q.x,q.y,q.z);uv.setXY(count++,style*.25+(sign<0?.003:.247),top?1:0)
     }
    }
   }
  }
  g.setDrawRange(0,count*1.5)
  // Pad unused slots with a valid vertex for bounds / clearance checks.
  for(let k=count;k<xyz.count;k++)count?xyz.copyAt(k,xyz,0):xyz.setXYZ(k,18,0,0)
  xyz.needsUpdate=uv.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
 }
}
rock.roughness=.91;rock.metalness=.07
const cliffs=crag.attributes.position
for(let i=0;i<cliffs.count;i++){
 const x=cliffs.getX(i),y=cliffs.getY(i),z=cliffs.getZ(i)
 const r=.93+.097*sin(x*23+y*7)*cos(z*8)+.052*sin(z*17+y*23)
 cliffs.setXYZ(i,x*r,y*r,z*r)
}
// Smooth the duplicated polyhedron vertices without welding UV islands.
crag.computeVertexNormals()
const smoothNormals=new Map()
for(let pass=0;pass<2;pass++)for(let i=0;i<cliffs.count;i++){
 const key=[cliffs.getX(i),cliffs.getY(i),cliffs.getZ(i)].map(n=>Math.round(n*1e4)).join(',')
 const normal=crag.attributes.normal
 if(pass===0){
  if(!smoothNormals.has(key))smoothNormals.set(key,new T.Vector3())
  smoothNormals.get(key).add(new T.Vector3().fromBufferAttribute(normal,i))
 }else{
  const v=smoothNormals.get(key).normalize()
  normal.setXYZ(i,v.x,v.y,v.z)
 }
}
smoothNormals.clear()
function surroundings(p,j){
 const bay=group(p),ridge=group(p),tube=group(p)
 const fittings=group(tube)
 box(bay,sea,0,-12,0,226,.2,28)
 for(let s of [-1,1]){
  const y=8+8*sin(j*27+s)
  box(bay,facade,63*s,y/2-9,0,15,y+9,15)
  box(bay,chrome,9.96*s,1.52,0,.13,.13,17)
  box(bay,0x52edff,9.8*s,1.74,0,.06,.044,17)
  if(j%5===0){
   box(bay,pier,11*s,10,0,1.18,30,1.42)
   box(bay,0xff6457,11*s,25,0,1.22,.16,1.47)
   for(const level of [3,20,24.5])box(bay,chrome,11*s,level,0,1.31,.28,1.55)
   for(let q of [-1,1])for(let n=1;n<4;n++){
    const len=12*n
    const cable=box(bay,lit(0x86b6c1),0,0,0,.097,1,.097)
    cable.userData.anchor={s,ahead:q*len}
   }
  }
  box(tube,tunnel,s*11.25,4,0,1.12,10,19.5)
  box(tube,chrome,s*10.54,4,7.6,.24,10,.16)
  box(tube,black,s*9.72,8.35,0,2.59,.55,19.5).rotation.z=-s*.69
  box(tube,0x0ae7ff,s*10.56,2,0,.11,.08,18)
  box(tube,0xff6611,s*10.56,2.4,0,.11,.2,18)
  for(const z of [-6,-2,2,6]){
   box(fittings,black,s*5,8.92,z,.49,.18,3.8)
   box(fittings,0xffddaa,s*5,8.815,z,.32,.05,3.54)
   box(fittings,black,s*10.48,6.51,z,.25,.19,3.61)
   box(fittings,0xa7ddff,s*10.41,6.41,z,.23,.04,3.42)
  }
  for(const x of [2.12,2.38,7.53,7.89])box(fittings,chrome,s*x,8.75,0,.13,.16,16)
  if(j%2===0){
   box(fittings,lit(0xad2116),s*10.46,1.92,2,.34,1.91,1.13)
   box(fittings,black,s*10.274,2.22,2,.04,.71,.77)
   box(fittings,0xff381e,s*10.26,2.72,2,.09,.085,.69)
  }
  halo(tube,0xffb345,s*5,8.74,0,3.8,2)
 }
 ridge.userData.cuts=[rockCut(ridge,rock),rockCut(ridge,rock)]
 grove(ridge)
 if(j%5===0)box(bay,chrome,0,21,0,23,.66,1.2)
 batchArchitecture(fittings)
 box(tube,pier,0,9.47,0,23.5,.9,18)
 if(j%5===0)bay.userData.tower=bay.children.filter(o=>o.userData.anchor||o.material===pier||abs(o.position.y-21)<.01|| (abs(o.position.x)===11&&o.position.y>=3))
 tube.userData.lining=tube.children.filter(o=>!o.isSprite)
 return {bay,ridge,tube,verge:buildVerges(p)}
}

tunnelPortals()
const offices=bankFronts()
buildPits()
const storefront=Array.from({length:12},(_,style)=>tex(768,192,(g,w,h)=>{
 g.fillStyle='#101624';g.fillRect(0,0,w,h)
 for(let x=0;x<w;x+=96){
  let lamp=g.createLinearGradient(0,9,0,h)
  lamp.addColorStop(0,['#ffb683','#61c2ff','#89efff','#f15674','#ffc685'][style%5]);lamp.addColorStop(.12,'#637180');lamp.addColorStop(1,'#172a39')
  g.fillStyle=lamp;g.fillRect(x+5,9,87,174)
  g.fillStyle='#081521ba';g.fillRect(x+44,9,3,177);g.fillRect(x,42,96,4);g.fillRect(x+9,96,68,88)
  g.fillStyle='#e6eceb96';g.fillRect(x+8,15,67,4)
  if((x/96+style)%3===1){
   g.fillStyle='#061521d4';g.fillRect(x,0,96,h)
  }else if(style%2){
   g.fillStyle='#142238a1';for(let i=20;i<138;i+=7)g.fillRect(x+2,i,93,3)
  }else{
   g.fillStyle='#ffedcd';g.fillRect(x+32,18,2,35);g.beginPath();g.arc(x+33,55,7,0,7);g.fill()
   g.fillStyle='#0b1524';g.fillRect(x+21,83,38,10);g.fillRect(x+32,91,5,7)
  }
 }
}))
atlas('shops',image=>{
 for(const [index,t] of storefront.slice(0,4).entries()){
  const canvas=t.image,ctx=canvas.getContext('2d')
  canvas.width=1024;canvas.height=256
  const h=image.height/4
  ctx.drawImage(image,0,(index%4)*h+2,image.width,h-4,0,0,1024,256)
  t.anisotropy=8;t.needsUpdate=true
 }
})
atlas('districts',image=>{
 // The upper two elevations and eight street-level interiors use
 // different scales. Crop the gutters before generating mipmaps.
 const half=image.width/2,rows=[.519,.639,.755,.875,1]
 for(let i=0;i<8;i++){
  const t=storefront[4+i],j=i%4,canvas=t.image
  canvas.width=768;canvas.height=192
  canvas.getContext('2d').drawImage(image,Math.floor(i/4)*half+4,rows[j]*image.height+4,half-8,(rows[j+1]-rows[j])*image.height-8,0,0,768,192)
  t.anisotropy=8;t.needsUpdate=true
 }
 interiors.value=new T.Texture(image);interiors.value.colorSpace=T.SRGBColorSpace
 interiors.value.anisotropy=8;interiors.value.needsUpdate=true
})
for(let j=0;j<20;j++){
let p=group(city),g=new T.PlaneGeometry(22,16,1,16);g.rotateX(-pi/2);let ground=mesh(p,g,asphalt,0,0,0);ground.frustumCulled=false;const town=group(p);blocks.push({p,g,town,...surroundings(p,j)})
for(let s of [-1,1]){

let h=12+rand()*32,c=s<0?0x2bcbd6:0x61ffdc
box(town,facade,s*21,h/2-.91,0,13,h+1.82,15.9)
box(town,black,s*18,-1.96,0,9.33,4.22,17.4)
box(town,lit(0x525b65),s*12.44,-.58,0,4.16,1.33,16.9)
box(town,chrome,s*13.97,.203,0,.36,.19,16.2)
box(town,facade,s*32,h*.83-1.6,0,11,h*1.7+3.2,13)
let foyer=panel(town,storefront[(j*5+s+12)%12],s*14.42,2.12,0,15.8,4);foyer.rotation.y=-s*pi/2;foyer.userData.front=s
box(town,black,s*13.97,4.27,0,1.2,.27,15.98)
box(town,j%3?0xffbd9b:c,s*13.38,4.19,0,.046,.048,15.3)
if(j%4===0)box(town,c,s*14.44,h/2,7.8,.045,h,.05)
 for(let z of [-7.88,7.88])box(town,black,s*14.26,2.1,z,.35,4.2,.15)
displays.sideMesh(town,s,j,h)
box(p,lit(0x454e55),s*9.82,.23,0,.88,.46,16.9)
box(p,lit(0x66757c),s*9.64,.52,0,.4,.32,16.9)
for(let z of [-6,-2,2,6])box(p,black,s*9.57,.82,z,.1,.58,.13)
box(p,lit(0x6b757d),s*9.52,.98,0,.17,.19,16.7)
box(p,lit(0xa6acaa),s*9.48,.68,0,.12,.09,17.6);box(p,0xffc249,s*9.33,.65,0,.16,.13,.55)
// Lamp foundations are beyond the rail and share a station with the arm.
box(p,black,s*11.74,3.62,-6.7,.143,7.98,.143)
box(p,0xfce6ff,s*9.8,7.6,-6.7,4.02,.1,.24);halo(p,0x60edff,s*8,7.5,-6.7,6,4);halo(p,0xc3ffff,s*8,7.5,-6.7,3,.4)
halo(p,c,s*8,.018,-2,4,15,true).material.opacity=.34
}
 batchStreet(p)
}
// One shallow batch per material class for guard rails, posts and lamps.
// Update matrices only when the corresponding 16 m section is recycled.
function batchStreet(p){
 const groups=[]
 for(const glow of [false,true]){
  const parts=p.children.filter(o=>o.geometry===cube&&!!o.material.isMeshBasicMaterial===glow)
  if(!parts.length)continue
  const mesh=new T.InstancedMesh(cube,glow?un(0xffffff):lit(0xffffff),parts.length)
  for(const part of parts)p.remove(part)
  // Keep the old lamps at the tail. Okutama draws its own housings.
  if(route8)parts.sort((a,b)=>Number(a.position.z===-6.7)-Number(b.position.z===-6.7))
  parts.forEach((part,i)=>mesh.setColorAt(i,part.material.color))
  p.add(mesh);groups.push({mesh,parts,rails:parts.filter(o=>o.position.z!==-6.7).length})
 }
 p.userData.groups=groups
}
function placeStreet(p,a){
 const waterfront=!!route9?.ready&&(zone(a)===1||zone(a)===3)||!!route10?.ready&&zone(a)===4
 if(waterfront||p.userData.waterfront){
  p.userData.waterfront=waterfront
  for(const {mesh} of p.userData.groups)mesh.visible=!waterfront&&!p.userData.shinjuku
 }
 const rural=waterfront||okutama?.ready&&zone(a)===2
 if(!!p.userData.rural!==!!rural){
  p.userData.rural=rural
  for(const el of p.children)if(el.isSprite||el.geometry===plane)el.visible=!rural
 }
 for(const {mesh,parts,rails} of p.userData.groups){
  mesh.count=rural?rails:parts.length
  parts.forEach((part,i)=>{
   const base=part.userData.base??=part.position.clone()
   // Leave extra clearance where a straight 16 m rail spans the curved taper.
   const inward=t=>base.x+(base.x>0?pitOffset(t)*(base.x<10?1.035:1):0)
   part.position.copy(station(a,a-base.z,inward(a-base.z),base.y))
   if(part.scale.z>10){
    const from=station(a,a+8,inward(a+8),base.y),to=station(a,a-8,inward(a-8),base.y)
    part.position.lerpVectors(from,to,.5)
    part.scale.z=from.distanceTo(to)+.018
    part.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),to.sub(from).normalize())
   }else if(abs(base.z+6.7)<.01)part.rotation.y=slope(a)

   part.updateMatrix();mesh.setMatrixAt(i,part.matrix)
  })
  mesh.instanceMatrix.needsUpdate=true
  mesh.computeBoundingSphere()
 }
}
const metro=buildMetro()
const shinjuku=typeof buildShinjuku==='function'?buildShinjuku():null
const okutama=route8&&typeof buildOkutama==='function'?buildOkutama():null
const street14=press14?buildStreet14(press14):null
function layout(d){
 for(const {p,at,pit} of spans){
  if(pit&&route10?.hasBay(at)){
   p.userData.stockBay.visible=false
   p.userData.bayTrim.visible=false
  }
  const ahead=route10?.ready&&p.userData.lapClock?356:185
  p.visible=pit?at>d-117&&at<d+370:(at!==LAP||laps===2)&&at>d-22&&at<d+ahead&&
   !(route9?.ready&&p.userData.oldPortal)&&!(route10?.ready&&p.userData.oldAkasaka)
 }
 if(R.isWebGLRenderer)placeAds(d)
 blocks.forEach(({p,g,town,bay,ridge,tube,verge},i)=>{let a=(i-3+20*Math.floor((Math.floor(d/16)-i+19)/20))*16;p.visible=a-d<196;if(p.dist===a)return;p.dist=a;p.position.set(X(a),hill(a),-a);let ang=slope(a);p.rotation.y=-ang
 placeStreet(p,a);verge(a)
 const slot=(a-32)/48
 const reserved=Number.isInteger(slot)&&slot>=0&&a<FINISH-95&&!gantryNear(a)
 for(const el of town.children)if(!el.userData.displays&&el.position.x>0){
  const origin=el.userData.streetX??=el.position.x
  el.position.x=origin+max(pitOffset(a-8),pitOffset(a),pitOffset(a+8))
 }
 for(const el of town.children){
  const display=el.userData.displays
  if(!display)continue
  const side=display.s
  el.position.x=side>0?max(pitOffset(a-8),pitOffset(a),pitOffset(a+8)):0
  display.place(a,(reserved&&side===(cityBank(a,sideAt(slot))>=0?-sideAt(slot):sideAt(slot)))||(side>0&&pitAt(a)!==undefined))
 }
 for(const el of town.children)if(el.userData.front){
  const k=a/16,side=el.userData.front
  const bank=cityBank(a,side)
  el.material.map=bank>=0?offices[bank]:storefront[((5*k+side*2+Math.floor(k/12))%12+12)%12]
 }
 const zt=zone(a);town.visible=zt===0||zt===4&&!route10?.ready;bay.visible=zt===1&&!route9?.ready;ridge.visible=!okutama?.ready&&(zt===2||localDist(a)>=1264&&localDist(a)<=2272);tube.visible=zt===3&&!route9?.ready
 for(const o of p.children)if(o.geometry!==g){
  if(o.isSprite||o.geometry===plane){
   const b=o.userData.anchor??=o.position.clone()
   o.position.copy(station(a,a-b.z,b.x+(b.x>0?pitOffset(a-b.z):0),b.y))
  }
 }
 if(ridge.visible){
  ridge.userData.cuts.forEach((cut,k)=>cut(a,k?1:-1))
  ridge.userData.plant(a)
 }
 town.rotation.x=grade(a);tube.rotation.x=grade(a);bay.rotation.x=grade(a)
 if(bay.visible)for(const cable of bay.children){
  if(!cable.userData.anchor)continue
  const {s,ahead}=cable.userData.anchor
  const top=new T.Vector3(11*s,23.5,0)
  const foot=station(a,a+ahead,s*11.52,.98).applyQuaternion(bay.quaternion.clone().invert())
  cable.position.lerpVectors(top,foot,.5)
  cable.scale.y=top.distanceTo(foot)
  cable.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),top.sub(foot).normalize())
 }

const v=g.attributes.position,uv=g.attributes.uv
 for(let j=0;j<v.count;j++){
  const z=(j>>1)-8,extra=pitOffset(a-z),x=X(a-z)-X(a)+(j%2?11+extra:-11)
  v.setXYZ(j,x*cos(ang)+z*sin(ang),hill(a-z)-hill(a),z*cos(ang)-x*sin(ang))
  uv.setX(j,j%2?1+extra/22:0)
 }
 v.needsUpdate=uv.needsUpdate=true
})
 shinjuku?.place(d)
 okutama?.place(d)
 route9?.place(d)
 route10?.place(d)
 metro.place(d)
 street14?.place(d)
}
for(let base of [0,LAP]){
 highwaySign(base+85,'C1','首都高速','EXPRESSWAY')
 highwaySign(base+670,'B','東京湾','Tokyo Bay')
 highwaySign(base+1382,'41','奥多摩','Okutama')
 highwaySign(base+2253,'T2','トンネル','Metro Tunnel')
 highwaySign(base+2736,'4','赤坂','Akasaka')
}
highwaySign(LAP,'02','','',true)

const table=group(S),guests=[],sphere=new T.SphereGeometry(1,24,16)
const matte=c=>new T.MeshStandardMaterial({color:c,roughness:.8,metalness:0,envMapIntensity:.22})
const staging=buildStaging(),girl=staging.starter
const wood=matte(0x9e5430),umber=matte(0x442218),night=matte(0x182338),ivory=matte(0xffefd7),lips=matte(0x642c21),warm=un(0xffe6ac)
function oval(p,m,x,y,z,w,h,d){
 const o=mesh(p,sphere,m,x,y,z);o.scale.set(w,h,d);return o
}
function stroke3(p,m,r,...pts){
 const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)))
 return mesh(p,new T.TubeGeometry(path,12,r,7,false),m,0,0,0)
}
function sculpt(p,m,levels){
 let v=[],idx=[],N=28
 levels.forEach(([y,w,d,z=0],j)=>{
 for(let i=0;i<N;i++){
  const a=i*2*pi/N;v.push(w*sin(a),y,z+d*cos(a))
  if(j){let b=(j-1)*N+i,n=(j-1)*N+(i+1)%N;idx.push(b,n,b+N,b+N,n,n+N)}
 }})
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals()
 return mesh(p,g,m,0,0,0)
}
const amber=new T.MeshPhysicalMaterial({color:0xab4c08,metalness:.18,roughness:.15,clearcoat:1}),lime=matte(0x9fd608)
const beerLabel=label('Corona','#fff6da','#171040')
function bottle(p,x,y,z){
 let b=group(p,x,y,z)
 sculpt(b,amber,[[0,.049,.049],[.01,.058,.058],[.21,.058,.058],[.25,.049,.049],[.28,.028,.028],[.373,.022,.022],[.38,.026,.026],[.39,.026,.026]])
 panel(b,beerLabel,0,.142,.06,.114,.05)
 cyl(b,chrome,0,.38,0,.025,.009)
 cyl(b,lime,.013,.393,0,.043,.019,20).rotation.x=pi/2
 cyl(b,0xe3fc86,.013,.393,.011,.035,.005).rotation.x=pi/2
 return b
}
function guest(i,x,z,rot,skinColor,hairColor,topColor,style){
 const q=group(table,x,0,z),skinM=matte(skinColor),hair=matte(hairColor),shirt=matte(topColor),torso=group(q,0,.83,0)
 q.rotation.y=rot
 const long=style==='bob'||style==='bun',broad=long?.95:1.09
 torso.scale.x=broad
 const face=group(torso,0,.581,.046),eyes=[]
 sculpt(torso,shirt,[[-.36,.204,.163],[-.15,.202,.152],[.08,.25,.164],[.23,.281,.165],[.29,.257,.142],[.33,.15,.123],[.351,.09,.079],[.35,0,0]])
 cyl(torso,skinM,0,.363,0,.094,.172)
 const neck=mesh(torso,new T.TorusGeometry(.111,.022,10,28),i===2?night:ivory,0,.339,0);neck.rotation.x=1.38
 if(i!==2){
  for(let s of [-1,1]){
   stroke3(torso,ivory,.012,[s*.125,.309,.077],[s*.115,.246,.155],[s*.06,.155,.171],[s*.047,-.076,.164])
   if(s===1)for(let k=0;k<3;k++)box(torso,ivory,.116+k*.019,.17,.148-k*.009,.011,.036,.009).rotation.z=-.33
  }
  stroke3(torso,night,.007,[0,.177,.167],[0,.044,.17],[0,-.17,.16])
 }else{
  stroke3(torso,chrome,.005,[-.11,.34,.06],[-.103,.286,.149],[0,.182,.176],[.103,.286,.149],[.11,.34,.06])
  mesh(torso,new T.TorusGeometry(.023,.007,8,18),chrome,0,.166,.182)
 }
 sculpt(face,skinM,[[-.206,0,0,.069],[-.195,.078,.073,.06],[-.155,.131,.119,.03],[-.078,.174,.159,.008],[.011,.185,.165],[.11,.18,.159],[.169,.151,.14],[.216,.088,.085],[.235,0,0]])
 for(let s of [-1,1]){
  oval(face,skinM,s*.18,-.034,0,.036,.055,.03)
  oval(face,matte(0xae5a42),s*.198,-.036,.016,.012,.029,.012)
  if(long)oval(face,chrome,s*.189,-.091,.02,.014,.024,.014)
  const eye=group(face,s*.072,.002,.148);eye.rotation.y=s*.34;eyes.push(eye)
  oval(eye,ivory,0,0,0,.042,.026,.014)
  oval(eye,hair,-s*.005,0,.013,.018,.022,.008)
  oval(eye,0x150d13,-s*.005,0,.02,.011,.015,.006)
  oval(eye,0xffffff,-.009,.008,.027,.005,.006,.003)
  stroke3(eye,hair,.004,[-.039,.004,.002],[0,.026,.011],[.04,.003,.001])
  stroke3(eye,hair,long?.008:.012,[-.044*s,.054,.001],[-.004*s,.069,.004],[.044*s,.054,0])
  if(style==='beard'){
   oval(face,hair,s*.14,-.111,.055,.038,.071,.06).rotation.z=-s*.39
  }
 }
 oval(face,skinM,0,-.029,.163,.024,.044,.027)
 oval(face,skinM,0,-.051,.18,.033,.021,.022)
 if(style==='beard')oval(face,hair,0,-.15,.069,.137,.085,.098)
 const mouth=group(face,0,-.105,style==='beard'?.171:.16)
 oval(mouth,lips,0,0,0,.069,.025,.011)
 oval(mouth,ivory,0,.008,.008,.057,.011,.008)
 for(let s of [-1,1])stroke3(mouth,lips,.005,[.038*s,.002,.003],[.06*s,.009,-.001],[.074*s,.023,-.01])
 if(style==='beard')for(let s of [-1,1])oval(mouth,hair,s*.038,.03,-.007,.043,.012,.018).rotation.z=-s*.19
 if(style==='bob'||style==='bun'){
  oval(face,hair,0,.095,-.09,.216,.204,.177)
  oval(face,hair,0,-.06,-.121,.222,.236,.13)
  for(let s of [-1,1]){
   oval(face,hair,s*.183,-.01,-.001,.042,.191,.1).rotation.z=s*.07
   oval(face,hair,s*.084,.157,.093,.132,.065,.074).rotation.z=-s*.43
  }
  if(style==='bun')oval(face,hair,.015,.29,-.092,.119,.121,.121)
 }else if(style==='curl'){
  for(let j=0;j<20;j++){let a=j*2*pi/20;oval(face,hair,.166*sin(a),.154+.018*cos(7*a),.139*cos(a),.067,.084,.069)}
  oval(face,hair,0,.204,0,.181,.113,.155)
 }else if(style!=='bald'){
  oval(face,hair,0,.132,-.04,.197,.137,.168)
  for(let k=0;k<6;k++)oval(face,hair,-.135+k*.052,.173+.013*k,.083,.061,.071,.108).rotation.z=-.42
  if(style==='cap'){
   oval(face,night,0,.195,0,.212,.139,.209)
   oval(face,night,0,.131,.153,.197,.019,.174)
   box(face,ivory,0,.206,.206,.094,.037,.008)
  }
 }
 const lift=i===0||i===2||i===4
 let raised
 for(let s of [-1,1]){
  const arm=group(torso,s*.246,.203,.015)
  const toast=lift&&s===(i===4?-1:1)
  const elbow=[s*.096,-.225,.21]
  stroke3(arm,shirt,.094,[0,.008,-.007],[s*.04,-.079,.062],[s*.076,-.155,.142])
  oval(arm,shirt,0,0,0,.105,.114,.127)
  stroke3(arm,skinM,.066,[s*.063,-.143,.127],elbow,[s*.068,-.223,.248])
  const fore=group(arm,...elbow);fore.rotation.x=toast?-.84:-.065
  stroke3(fore,skinM,.059,[0,0,0],[-s*.059,.018,.126],[-s*.137,.041,.249])
  const hand=group(fore,-s*.14,.04,.27)
  oval(hand,skinM,0,0,0,.068,.054,.069)
  for(let k=0;k<4;k++)oval(hand,skinM,(k-1.5)*.026,-.008,.043,.016,.032,.048)
  if(toast){
   raised=fore;let b=bottle(hand,-s*.047,-.124,.043);b.rotation.x=.82
  }
  const leg=group(q,s*.135,.465,.05)
  stroke3(leg,night,.102,[0,0,-.08],[0,-.04,.327],[s*.03,-.325,.31])
  oval(leg,ivory,s*.03,-.38,.375,.104,.074,.172)
 }
 box(q,wood,0,.398,0,.54,.064,.48);box(q,wood,0,.695,-.206,.52,.56,.056)
 for(let dx of [-.21,.21])for(let dz of [-.19,.19])box(q,umber,dx,.19,dz,.05,.38,.05)
 guests.push({torso,face,raised,eyes,i})
}
function cheer(t){
 for(const {torso,face,raised,eyes,i} of guests){
  let a=t*1.24+i*1.6
  torso.position.y=.83+sin(a)*.008
  torso.rotation.x=.035+.035*cos(a)
  face.rotation.y=sin(a*.74)*.21+(2-i)*.076
  face.rotation.z=.049*cos(a*.97)
  face.rotation.x=.051*sin(a*1.7)
  for(let eye of eyes)eye.scale.y=max(.045,min(1,abs(sin(t*.9+i*3.71))*18))
  if(raised)raised.rotation.x=-.97-.32*sin(t*1.64+i*.18)
 }
}
// Only build the spare set after a failed photo request. Split the work
// across frames while driving. An immediate skip may finish it on demand.
const partyParts=assembleParty()
let partyReady=false
function buildSpareParty(oneStep=false){
 while(!partyReady){
  partyReady=partyParts.next().done
  if(oneStep)break
 }
 return partyReady
}
function* assembleParty(){
 guest(0,-1.69,-.45,.84,0x965136,0x251712,0x196568,'curl')
 yield
 guest(1,-.82,-.99,.23,0xffba87,0x29111a,0xac2539,'bob')
 yield
 guest(2,0,-1.015,0,0xd99054,0x301b12,0xffefd4,'bald')
 yield
 guest(3,.82,-.99,-.21,0xc5784c,0x18111b,0x2744a2,'bun')
 yield
 guest(4,1.69,-.45,-.84,0xf5b488,0x603113,0xe38126,'cap')
 yield
 box(table,matte(0x20182a),0,-.067,0,44,.12,22)
 for(let j=0;j<8;j++)box(table,j%2?wood:matte(0xaf6335),0,.776,-.66+j*.18,3.27,.086,.176)
 for(let dx of [-1.35,1.35])for(let dz of [-.56,.5])box(table,umber,dx,.38,dz,.12,.76,.12)
 for(let i=-2;i<=2;i++){
  let xx=i*.635,zz=abs(i)===2?-.08:-.49
  cyl(table,ivory,xx,.84,zz,.198,.025,40)
  cyl(table,matte(0xce6130),xx,.875,zz,.137,.047,12)
  for(let k=0;k<5;k++)oval(table,k%2?lime:matte(0xe53a14),xx+.104*sin(k*2),.904,zz+.093*cos(k*2),.039,.02,.036)
  if(abs(i)===1)bottle(table,xx+.247,.82,-.24)
 }
 for(let s of [-1,1]){
  bottle(table,s*1.39,.82,.39)
  cyl(table,ivory,s*.81,.86,.265,.236,.065,36)
  for(let k=0;k<12;k++)oval(table,[lime,matte(0xd94e16),matte(0xffb636)][k%3],s*.81+.16*sin(k*2.35),.93+sin(k*5)*.032,.265+.126*cos(k),.073,.057,.065)
 }
 yield
 cyl(table,umber,0,.84,.13,.317,.04)
 for(let j=0;j<3;j++){oval(table,matte(0xa0370d),-.12+j*.12,.91,.12,.074,.049,.208).rotation.y=-.28}
 for(let j=-13;j<=13;j++){
  let y=2.21+j*j*.0039
  let x=j*.37
  oval(table,warm,x,y,-2.16,.038,.058,.038);halo(table,0xff9f22,x,y,-2.12,.51,.51)
  if(j<13)stroke3(table,night,.008,[x,y+.065,-2.16],[x+.18,y+.061+.0039*j,-2.16],[x+.37,2.275+(j+1)**2*.0039,-2.16])
 }
 for(let x of [-3.1,3.1]){
  box(table,wood,x,1.5,-2.2,.13,3,.13)
  for(let z of [-1.6,-.6,.4]){
   oval(table,0xff5729,x,1.84,z,.146,.226,.146)
   halo(table,0xff6310,x,1.84,z,.85,.85)
  }
 }
 for(let j=-13;j<=13;j++){
  box(table,night,j*.36,.51,-2.42,.022,1.02,.04)
 }
 box(table,wood,0,1.02,-2.42,10,.065,.07)
 add(table,new T.PointLight(0xffac69,5.4,6),-.65,2.8,1.12)
 add(table,new T.PointLight(0xff8627,4.8,6),1.6,2.5,-1.87)
 add(table,new T.PointLight(0x55caff,2,6),-2,2,-1.5)
}
const rubber12=createRubber12()
let smoke=Array.from({length:38},()=>halo(city,0x918bad,0,-10,0,1,1)),mi=0
let mode='home',portrait,keys={},speed=0,d=0,x=0,angle=0,move=0,points=0,fuel=0,nitro=0,clock=0,combo=0,bot,paused=false,net=false,slot,done,tick=0
const art=buildRaceArt()
const tape43=buildHighlight43()
const drift43=buildDrift43(tape43.candidate)
const photo43=buildPodium43(tape43,drift43)
const rules=buildRaceRules(art.pass,drift43.stats)
let pendingViewport=false
function fitViewport(){
 if(pendingViewport){R.domElement.style.objectPosition='';pendingViewport=false}
 portrait=innerWidth<innerHeight
 C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()
 R.setPixelRatio(min(devicePixelRatio,1.6));R.setSize(innerWidth,innerHeight)
}
function resize(){
 // Updating the drawing buffer clears the last picture. During a hold,
 // let CSS crop it until the next scene can replace it in the same draw.
 if((mode==='split'||mode==='end')&&storyStart===null){
  pendingViewport=true
  // Keep the finish stripe and car (or road ahead in the cockpit) in view.
  R.domElement.style.objectPosition=view===1?'50% 43%':'50% 72%'
  return
 }
 fitViewport()
}
onresize=resize;resize()
function state(s){
 if(mode==='photo')photo43.close()
 if(s!=='split'&&s!=='end')storyStart=0
 if(s!=="play"){resetBurst();sprung.reset();trafficRoot.visible=false}else trafficRoot.visible=true
 if(s!=='end'&&spoken>=0)window.speechSynthesis?.cancel()
 if(fork.visible!==(s==='split'))crossing.set(s==='split')
 fork.visible=s==='split';patio.visible=s==='end'
 // Keep the subtitle immediately above the results, including a second
 // line of network times, without estimating their height in pixels.
 if(s==='end')$('dinner').prepend($('line'))
 else if($('line').parentElement===$('dinner'))$('dinner').before($('line'))
 $('line').hidden=!(fork.visible||patio.visible)
 mode=s;document.body.className=s;table.visible=false;city.visible=!fork.visible&&!patio.visible;hero.visible=!patio.visible;red.visible=gold.visible=girl.visible=false;paused=false;$('stop').hidden=false;$('family').hidden=net}
function menu(){drift43.reset();const returning=mode!=='home';closeGarage();leave();resetFilm();resetCars();state('home');if(returning)radio.home();layout(0);hero.position.set(0,0,0);hero.rotation.set(0,-.55,0);hero.fire.visible=false;rubber12.reset();smoke.forEach(o=>o.position.y=-10)}
function begin(delay=lens.enabled?gridSeconds:3){
 prepareCar494(choice)
 weather.reset()
 tokyo50?.reset(tokyoSeed50(net?session:null,Date.now()+performance.now()*1000))
 laps=net?session.laps:selectedLaps
 FINISH=LAP*laps
 gate.position.set(X(FINISH),hill(FINISH),-FINISH)
 gate.rotation.y=-slope(FINISH)
 if(garageOpen)closeGarage()
 resetTraffic();$('attack').hidden=choice!==3&&choice!==4&&choice!==5;wentApart=false;$('skip').textContent='Пропустить видео'
 if(patioFailed){patioFailed=patioRequested=false}
 crossing.retry()
 setup=performanceKit(choice,builds[choice]);grid(true);resetFilm();resetCars();last=performance.now();startAt=last+delay*1000;state('play');radio.startRace()
 d=speed=angle=move=points=nitro=combo=roadAccel=roadVX=0;clock=-delay;fuel=fuelLimit(choice)
 drift43.reset();tape43.reset();resetDrivers();x=net?gridLane(slot):0;done=0;bot=[0,0]
 red.visible=girl.visible=true;gold.visible=!net||rivals.length===2
 if(sound45)for(const o of [red,gold])if(o.visible&&Motor494.has(o.choice))sound45.sampled.warm(o.choice)
 girl.position.x=net&&rivals.length===1?0:-2.14;staging.signal(clock,true)
 put(hero,0,x,0)
 for(const [i,o] of [red,gold].entries())put(o,0,net?rivals[i]?.pose.x??0:botX(i),0)
 layout(0);$('special').textContent='Дрифт';rubber12.reset();smoke.forEach(o=>o.position.y=-10);$('call').textContent='';keys={}
}
function dinner(){
 loadPatio();spoken=-2;resetFilm(true);state('end');armStory()
 $('again').disabled=false;$('again').textContent=net?'Реванш':'Ещё заезд'
 renderResult()
 if(net)roomStatus(session)
}
function positionNow(){
 if(!net)return 1+bot.filter(b=>b>=(done?FINISH:d+.00001)).length
 return 1+rivals.filter(r=>!r.out&&(done?r.finish&&(r.finish<done||r.finish===done&&r.id<slot):r.finish||r.pose.d>d)).length
}
function renderResult(){
 const panel=$('result')
 panel.replaceChildren()
 panel.classList.toggle('freeToast',!done)
 if(!done){panel.textContent='ТОКИО  /  ПОСЛЕ ГОНКИ';return}
 const time=t=>Math.floor(Math.round(t*100)/6000)+':'+(Math.round(t*100)%6000/100).toFixed(2).padStart(5,'0')
 const stat=(title,value)=>{
  const div=document.createElement('div'),label=document.createElement('span'),b=document.createElement('b')
  label.textContent=title;b.textContent=value;div.append(label,b);panel.append(div)
 }
 const waiting=net&&rivals.some(r=>!r.out&&!r.finish)
 stat(waiting?'Пока на месте':'Место',positionNow()+' / '+(net?session.size:3))
 stat('Время',time(done))
 stat('Очки',Math.floor(points).toLocaleString('ru'))
 if(net){
  const list=document.createElement('p')
  list.textContent=rivals.map(r=>specs[r.car].name+' · '+(r.finish?time(r.finish):r.left?'Вышел':r.out?'Сход':'На трассе')).join('　/　')
  panel.append(list)
 }
}
const cameraNames=['Сзади','Из салона','Погоня']
const requestedView=new URLSearchParams(location.search).get('camera')
let view=max(0,['rear','driver','chase'].indexOf(requestedView)),flight=0,cooldown=0
function labelCamera(){$('cam').textContent=cameraNames[view]+' · V'}
labelCamera()
function cycleCamera(){if(mode!=='play'||paused)return;view=(view+1)%3;labelCamera();art.clearSmoke()}
$('cam').onclick=()=>{cycleCamera();$('cam').blur()}
function launch(){
 if(mode!=='play'||paused||choice!==4||clock<0||cooldown>0||d>(FINISH-215))return
 if(rules.servicing||impactDelay)return
 rules.takeoff();flight=.00001;cooldown=jumpRecovery
}
function altitude(q){return 3.32*sin(pi*q)}
function fly(o,q){
 o.position.y=(mode==='play'?hill(-o.position.z):0)+altitude(q)
 o.rotation.z=q?2*pi*q*q*(3-2*q):0
 o.rotation.x=(mode==='play'?grade(-o.position.z):0)+(q?.13*sin(2*pi*q):0)
}
function dashboard(g,w,h){
 g.save()
 const u=min(w,h*1.7)
 g.translate(w/2,h);g.scale(u,u)
 function path(color,...a){g.fillStyle=color;g.beginPath();for(let [x,y] of a)g.lineTo(x,y);g.closePath();g.fill()}
 const dash=g.createLinearGradient(0,-.153,0,0);dash.addColorStop(0,'#556073');dash.addColorStop(.14,'#1b2432');dash.addColorStop(.8,'#050813')
 path('#080d16',[-2,0],[-.526,-h/u],[-.39,-h/u],[-.54,-.14],[.54,-.14],[.39,-h/u],[.526,-h/u],[2,0])
 path(dash,[-2,0],[-2,-.12],[-.37,-.139],[-.12,-.15],[.12,-.15],[.37,-.139],[2,-.12],[2,0])
 g.fillStyle='#080d13';g.fillRect(-.135,-.126,.27,.11)
 g.fillStyle='#fff';g.textAlign='center';g.font='italic 900 .038px Arial';g.fillText(Math.round(abs(speed)*3.6),0,-.062)
 for(let i=0;i<36;i++){g.fillStyle=i/36>abs(speed)/75?'#253848':i>29?'#ff3e2e':'#8efaff';g.fillRect(-.088+i*.005,-.117,.004,.009)}
 g.translate(0,-.007);g.rotate(wheelAngle*3.9)
 for(let [r,c,l] of [[.145,'#08090c',.029],[.157,'#495260',.003],[.131,'#1d2730',.003]]){
  g.beginPath();g.arc(0,0,r,0,2*pi);g.strokeStyle=c;g.lineWidth=l;g.stroke()
 }
 path('#222932',[-.14,-.048],[-.048,-.035],[.048,-.035],[.14,-.048],[.14,-.018],[.05,.015],[0,.145],[-.05,.015],[-.14,-.018])
 g.fillStyle=specs[choice].color;g.fillRect(-.012,-.16,.024,.029)
 g.restore()
}
const fork=group(S),patio=group(S)
fork.visible=patio.visible=false
const crossing=createCrossing(fork,atmosphereMap)
let storyStart=0,spoken=-1,wentApart=false,rivalCar=red
let patioFailed=false
const plateScene=new T.Texture()
let patioRequested=false
async function loadPatio(){
 if(patioRequested)return
 patioRequested=true
 try{plateScene.image=await endingBitmap('./patio.png');plateScene.needsUpdate=true}
 catch{patioFailed=true}
}
plateScene.colorSpace=T.SRGBColorSpace
const background=panel(patio,plateScene,0,0,-4,1,1);background.material.fog=false
const liftToast=staging.toast(patio)
add(patio,new T.PointLight(0xffc97e,1.8,3),-.48,.41,-.49)
const speech=['Миллионы приходят и уходят — не в них счастье.','Самым важным на свете всегда будут люди в этой комнате.','Вот здесь.','Сейчас.','За семью!']
function speakLine(i){
 if(spoken===i)return
 spoken=i
 if(i<0||!sfx||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return
 let q=new SpeechSynthesisUtterance(speech[i]);q.lang='ru-RU';q.pitch=.82;q.rate=.99
 const voice=speechSynthesis.getVoices().find(v=>/^ru/i.test(v.lang)&&/yuri|pavel|дмитрий|maxim/i.test(v.name))
 if(voice)q.voice=voice
 speechSynthesis.speak(q)
}
// A scene is armed as soon as the result is known, but its time origin
// stays null until the renderer has submitted frame zero. During a late
// decode keep the last composited view, including the final video frame.
let armedAt=0,sparePatio=false
function armStory(){
 storyStart=null;armedAt=performance.now()
 $('line').hidden=$('endTitle').hidden=true
 document.body.classList.add('preparing')
}
function readyForStory(){
 if(storyStart!==null)return true
 const expired=performance.now()-armedAt>=4500
 if(!expired&&(document.hidden||(mode==='split'
    ?!crossing.ready||radio.cuePending
    :!plateScene.image&&!patioFailed)))return false
 if(document.hidden)return false
 if(mode==='end')sparePatio=patioFailed||!plateScene.image
 return true
}
function presentStory(){
 if(storyStart!==null)return
 storyStart=performance.now()/1000
 if(movie.classList.contains('screening'))releaseFilm()
 document.body.classList.remove('preparing')
 if(ac)radio.sync(true)
}
function epilogue(t){
 let elapsed=max(0,Math.round((t-storyStart)*1e6)/1e6)
 if(mode==='split'){
  if(elapsed<8.6){
   const f=crossing.move(elapsed)
   $('line').hidden=elapsed>6.24
   $('line').textContent=elapsed<3.2?'— До следующего заезда?':'— До следующего. Береги себя.'
   return f
  }
  // Set the new lens, backdrop and subtitle in this very draw. Returning
  // the old bridge camera here used to expose one frame of the night sky.
  dinner()
  elapsed=0
  sparePatio=patioFailed||!plateScene.image
 }
 patio.visible=!sparePatio
 if(sparePatio){
  buildSpareParty();table.visible=true;cheer(elapsed);C.position.set(.32*sin(elapsed*.4),1.81,portrait?4.65/C.aspect:max(3.55,5.68/C.aspect));C.lookAt(0,.91,-.41)
 }
 let i=elapsed<2.8?-1:elapsed<6.9?0:elapsed<12?1:elapsed<13.45?2:elapsed<14.8?3:4
 speakLine(i)
 $('line').textContent=i<0?(wentApart?'Ты всё-таки приехал. Мы тебя ждали.':done?'С возвращением! Мы оставили тебе место.':'Садись к нам. Как раз успел.') : speech[i]
 $('line').hidden=elapsed>17
 $('endTitle').hidden=elapsed<=17
 const k=clamp((elapsed-13.9)/1.32,0,1),lower=clamp((17.47-elapsed)/1.23,0,1)
 const raise=k*k*(3-2*k)*lower*lower*(3-2*lower)
 if(sparePatio)return portrait?54:39
 // A slow push toward the host stops before the glasses meet. Keep the
 // eye line near the sun's last position, even with a tall results panel.
 const patioRatio=1672/941,frameHeight=8*Math.tan(36*pi/360)
 const push=min(1,elapsed/14.8)
 const size=max(1,C.aspect/patioRatio)*(1.04+.052*push*push*(3-2*push))
 background.position.y=frameHeight*clamp(.038-.122*(size-1),-.11,(size-1)*.47)
 background.scale.set(frameHeight*size*patioRatio,frameHeight*size,1)
 C.position.set(0,0,0);C.lookAt(0,0,-1)
 liftToast(raise,elapsed)
 return 36
}
function conclude(){
 const lost=done&&positionNow()>1
 if(!lost||wentApart){dinner();return}
 bodyRoll=bodyPitch=0
 wentApart=true;loadPatio();resetFilm(true);state('split');armStory()
 rivalCar=net?rivals.slice().sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.pose.d-a.pose.d)[0].object:bot[0]>bot[1]?red:gold
 rivalCar.visible=hero.visible=true
 for(let o of [hero,rivalCar]){o.fire.visible=false;o.spinAt=0;fly(o,0)}
 $('skip').textContent='К семье'
}

let cockpit
// The road mirror normally sees each oncoming car first. Schedule its
// material variants one car at a time during the countdown. On the SDR
// path the main camera also uses a different output colour space.
const primedGrids=new WeakSet(),primedRigs=new WeakSet(),primedBindings=new WeakSet()
// Three.js links shader programs early, but reads attribute and uniform
// locations lazily on the first draw. Resolve ready programs while the
// grid is still on screen. Never wait for the linker or change a binding.
function primeLocations(){
 if(!route10?.ready||mode!=='play'||clock>=-.85||!R.extensions?.has?.('KHR_parallel_shader_compile'))return
 const start=performance.now()
 let budget=4
 for(const p of R.info.programs||[]){
  if(primedBindings.has(p)||!p.isReady?.())continue
  p.getUniforms()
  p.getAttributes()
  primedBindings.add(p)
  if(!--budget||performance.now()-start>2)break
 }
}
// The Priora's dark window hides its cabin until the pane starts to
// move. Prepare the hidden interior and driver once on the grid. Reading
// their children directly leaves the animation and visibility unchanged.
const primedWindows14=new WeakSet()
function primeWindow14(){
 const car=fleet.find((o,i)=>(!net||i<=rivals.length)&&o.rig?.index===3&&!primedWindows14.has(o.rig))
 if(!car)return
 const rig=car.rig
 primedWindows14.add(rig)
 const panes=[rig.shell.userData.inside5,rig.shell.getObjectByName('Push')].filter(Boolean)
 const dest=R.getRenderTarget()
 try{
  R.setRenderTarget(reflection)
  for(const part of panes)primeMaterials(part,mirror,S)
  if(!weather.hdr){
   R.setRenderTarget(null)
   for(const part of panes)primeMaterials(part,C,S)
  }
 }finally{R.setRenderTarget(dest)}
 return true
}
function primeRaceModels(){
 if(!route8||mode!=='play'||clock>=-.6||!R.compile||!R.extensions?.has?.('KHR_parallel_shader_compile'))return
 const incoming=traffic.find(o=>o.rig&&!primedRigs.has(o.rig))
 if(incoming){
  primedRigs.add(incoming.rig)
  const target=R.getRenderTarget()
  try{R.setRenderTarget(reflection);primeMaterials(incoming,mirror,S)}
  finally{R.setRenderTarget(target)}
  if(!weather.hdr)primeMaterials(incoming,C,S)
 }else if(view!==1&&collection?.cabins&&hero.rig?.index===choice&&!primedRigs.has(hero.rig)){
  primedRigs.add(hero.rig)
  cockpit??=Cabins.build()
  cockpit.prepare?.(choice,primeMaterials)
 }else if(!primeWindow14()){route9?.prime();route10?.prime()}
}
// A busy driver can spend longer linking the first view than the connection
// timeout. Submit the grid while everyone is still in the room. Keep the
// network timer running between small batches. No draw or race clock here.
function prepareRoomGrid(s,current,finish){
 if(!R.isWebGLRenderer||!collection||!R.compile)return finish()
 // Without KHR the renderer treats each program as ready. The time budget
 // below returns control to the room after a synchronous lookup as well.
 const version=collection,deadline=performance.now()+90000
 let programs
 function build(){
  const target=R.getRenderTarget(),old=rivals
  const group=[hero,red,gold,girl],saved=group.map(o=>o.visible)
  try{
   rivals=s.players.map((p,id)=>({id,car:p.car,kit:p.kit})).filter(o=>o.id!==slot)
   rivals.forEach((r,i)=>{r.object=fleet[i+1]})
   grid()
   for(const r of rivals)wear(r.object,0)
   hero.visible=red.visible=girl.visible=true;gold.visible=rivals.length===2
   layout(0)
   R.setRenderTarget(reflection);primeMaterials(S,mirror,S)
   R.setRenderTarget(null)
   if(!weather.hdr)primeMaterials(S,C,S)
   if(view===1&&collection.cabins){
    cockpit??=Cabins.build()
    cockpit.prepare?.(choice,primeMaterials)
   }
  }finally{
   rivals=old
   group.forEach((o,i)=>{o.visible=saved[i]})
   R.setRenderTarget(target)
  }
  programs=R.info.programs.filter(p=>p.isReady&&!primedBindings.has(p))
  R.getContext().flush()
 }
 function work(){
  if(!current())return
  try{
   if(collection!==version||performance.now()>=deadline||R.getContext().isContextLost())return finish()
   if(!programs)build()
   const start=performance.now()
   for(let n=0;programs.length&&n<8;n++){
    const p=programs.at(-1)
    if(!p.program){programs.pop();continue}
    if(!p.isReady())break
    p.getUniforms();p.getAttributes();primedBindings.add(p);programs.pop()
    if(performance.now()-start>3)break
   }
   if(programs.length)return setTimeout(work,12)
  }catch(err){console.warn('Grid preparation',err)}
  finish()
 }
 work()
}
// compile() normally traverses even hidden meshes. Only visit currently
// visible parts below the rig, keeping masked bodywork out of the cabin pass.
function primeMaterials(root,camera,scene){
 const visible=new T.Group()
 visible.traverse=visit=>{
  for(const node of root.children)node.traverseVisible(o=>{
   if(o.material&&o.material.visible!==false)visit(o)
  })
 }
 R.compile(visible,camera,scene)
}
// Both the garage and the race can use the installed R7 seats even if the
// legacy script failed to load. The HUD still has a 2D dashboard as a last resort.
function drawCockpit(){
 cockpit??=collection?.cabins?Cabins.build():window.buildLegacyCockpit?.()
 cockpit?.draw(lens)
}
// The race clock owns the edit. Joining late, pausing and replaying need no timers.
const lens=(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const travel=$('cameraTravel'),boost=$('cameraBoost')
 for(const input of [travel,boost]){
  try{const saved=localStorage.getItem(input.id)
   if(saved!==null)input.checked=saved==='1'
  }catch{}
  input.onchange=()=>{try{localStorage.setItem(input.id,input.checked?'1':'0')}catch{}}
 }
 function accessibility(){travel.disabled=boost.disabled=reduce.matches;$('cameraHint').hidden=!reduce.matches}
 reduce.addEventListener('change',accessibility);accessibility()
 const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
 const aim=new T.Vector3(),end=new T.Vector3(),rotation=new T.Quaternion()
 const fx=new T.Vector2(),up=new T.Vector3(0,1,0)
 const glance={yaw:0,pitch:0,zoom:1,lean:0,rise:0}
 let shot='',previousView=-1
 function cut(next){
  if(shot!==next||view!==previousView){weather.temporal.reset();shot=next;previousView=view}
 }
 // The dashboard and the track have separate projection matrices. Apply
 // the same head turn and focal-length ratio to both, without moving the
 // car, the mirror or any part of the shared grid.
 function glanceFrom(camera){
  camera.rotateOnWorldAxis(up,glance.yaw)
  camera.rotateX(glance.pitch)
 }
 function driver(f,left){
  cut('driver')
  const down=1-ease((6.04-left)/1.82)
  const look=ease((5.04-left)/1.96)*(1-ease((1.89-left)/1.77))
  const flag=ease((3.72-left)/1.12)*(1-ease((2.3-left)/1.42))
  // Look around the near A-pillar from the far slot. The slight
  // counter-lean on the opposite side clears the pendant in the mirror.
  const gap=girl.position.x-C.position.x
  const pillar=choice===4?.178:.136
  glance.lean=look*(gap< -4?-.124:gap< -2.35?pillar:gap>0?-.066:.045)
  glance.rise=choice===5?-.064*look*clamp((1.05-C.aspect)/.57,0,1):0
  C.position.x+=glance.lean
  C.position.y+=glance.rise
  const dx=girl.position.x+.15+.32*flag-C.position.x,dz=C.position.z-girl.position.z
  const lift=girl.position.y+1.53+.47*flag-C.position.y
  const reach=Math.hypot(dx,dz)
  glance.yaw=-Math.atan2(dx,dz)*look
  glance.pitch=-.276*down+(.047+Math.atan2(lift,reach))*look
  glance.zoom=1+.22*down+(.31+.12*flag)*look
  glanceFrom(C)
  fx.set(Math.hypot(reach,lift),look*.78)
  return 360/pi*Math.atan(Math.tan(f*pi/360)/glance.zoom)
 }
 function cabin(seat){
  // Glide through the windscreen as the eye leaves the seat.
  if(mode==='play'&&portalEnabled&&d>FINISH-62){
   const exit=ease((d-FINISH+62)/48)
   seat.fov*=1-.77*exit
   seat.rotateX(.165*exit)
  }
  if(shot!=='driver')return
  seat.position.x+=glance.lean
  seat.position.y+=glance.rise
  glanceFrom(seat)
  seat.fov=360/pi*Math.atan(Math.tan(seat.fov*pi/360)/glance.zoom)
 }
 function frame(f){
  fx.set(0,0)
  if(mode==='home'&&garageOpen){
   cut('garage')
   const offset=Number($('focus43').value)/100
   if(!studio.cabin){
    const distance=C.position.distanceTo(studio.focus)
    fx.set(max(.15,distance+offset),offset===0?0:1)
   }
   return f
  }
  if(mode!=='play'||reduce.matches||clock>=-.12||!travel.checked){
   cut('drive')
   if(mode==='play'&&view===0&&!reduce.matches&&boost.checked&&nitro>0)
    f+=4*ease((boostDuration-nitro)/.28)*ease(nitro/.45)*(portalEnabled?ease((FINISH-d-17)/38):1)
   return f
  }
  const left=-clock,side=x>0?-1:1,wide=portrait?1.55:1,high=view===2
  if(view===1)return driver(f,left)
  let weight=1,focus
  if(left>4.75){
   cut('grid')
   const k=ease((gridSeconds-left)/(gridSeconds-4.75))
   C.position.set(-5+2*k,(high?6.78:5.1)-(high?2.45:1.6)*k,wide*(13-3*k))
   aim.set(0,.8,-1.7);f=49
  }else if(left>3.2){
   cut('wheel')
   const k=ease((4.75-left)/1.55)
   const wheel=Object.entries(hero.rig.wheels).find(([name,w])=>name.startsWith('wheel_f')&&w.position.x*side>0)?.[1]
   if(wheel)wheel.getWorldPosition(aim)
   else aim.set(x+side*.82,.35,-1.32)
   aim.z-=.42;aim.y+=.13
   C.position.set(aim.x+side*(1.14+.22*k)*wide,.43+.19*k+(high?.24*(1-k):0),aim.z-(1.32-.49*k)*wide)
   f=44
  }else{
   cut('flag')
   // Hold the face in focus, then pull back between the lanes. Only the
   // final three seconds have countdown digits. Never enlarge the fallback.
   const pull=ease((2.18-left)/1.04),rear=ease((1.58-left)/.91)
   const exit=ease((1.04-left)/.92),close=staging.rig?1-pull:0
   end.copy(C.position);rotation.copy(C.quaternion)
   const gap=girl.position.x,drift=ease((3.2-left)/1.25)
   C.position.set(gap+(x-gap)*.12*rear+close*(-.26+.26*drift),
     1.24+.315*close+(high?1.67:.96)*rear,1.48+3.95*rear-close*(6.72-.27*drift))
   aim.copy(girl.position);aim.x+=.26-close*(portrait?.235:.185);aim.y+=1.17+.331*close
   aim.lerp(hero.position,rear);aim.y+=.82*rear
   focus=C.position.distanceTo(aim)-1.22*rear-.11*close
   C.lookAt(aim)
   C.position.lerp(end,exit);C.quaternion.slerp(rotation,exit)
   weight=1-exit;f+=(34+12*rear-(portrait?1:7)*close-f)*weight
  }
  if(shot==='wheel'||shot==='grid')C.lookAt(aim)
  C.rotateZ(.002*sin(clock*11)*weight)
  C.rotateX(.0013*sin(clock*17)*weight)
  fx.set(focus??C.position.distanceTo(aim),weight)
  return f
 }
 return {frame,fx,cabin,get enabled(){return travel.checked&&!reduce.matches},get shot(){return shot}}
})()
function camera(t){
 if(!readyForStory()){
  if(mode==='split')crossing.warm()
  return
 }
 if(pendingViewport)fitViewport()
 if(mode==='photo'){photo43.draw();return}
 if(inFilm&&movie.classList.contains('screening'))return

 document.body.classList.toggle('driver',view===1&&mode==='play')
 document.body.classList.toggle('convertible',choice===5&&view===1&&mode==='play')
 for(const a of ribbons)a.offset.x=t*.148%1
let f=51
if(mode==='home'){
if(hero.rig){hero.rig.shell.userData.pose?.(0);driveWheels(hero,0,garageOpen?.28:0)}
if(garageOpen)f=showroom.frame(t)
else if(portrait){C.position.set(1.2,2.1,9.4);C.lookAt(0,2.8,0)}
else{C.position.set(1.05,2.04,7.88);C.lookAt(-2.15,1.64,.55)}
}else if(mode==='end'||mode==='split'){f=epilogue(storyStart===null?0:t)}
else{hero.visible=true;let swing43=mode==='play'?drift43.offset():0,a=slope(d)+chase-swing43,u=X(d)+x,b=portrait?10.3:7.78;C.position.set(u-b*sin(a),2.73+speed*.003,-d+b*cos(a));C.lookAt(u+6*sin(a+swing43*(portrait?.18:1.35)),1.31,-d-6*cos(a+swing43*(portrait?.18:1.35)));f=51+speed*.09
if(mode==='play'&&view===1){
 const seat=hero.rig?.shell.userData.seat7?.eye
 const dir=slope(d)+angle+chassis48.pivot,seatX=seat?.x??(choice===2?0:-.32),seatZ=seat?.z??(choice===2?-.26:-.18)
 hero.visible=false
 C.position.set(u+seatX*cos(dir)-seatZ*sin(dir),(seat?.y??(choice===3?1.14:choice===2?.91:.989))+altitude(flight)+(choice===5?hydraulicHeight(raised,clock-shiftedAt):0),-d+seatX*sin(dir)+seatZ*cos(dir))
 C.lookAt(C.position.x+sin(dir)*30,C.position.y-1.42,C.position.z-30*cos(dir))
 C.rotateZ(-hero.rotation.z);f=77+speed*.077
 }else if(mode==='play'&&view===2){
 const dir=slope(d)+chase*.52-swing43,dist=portrait?14:11.85
 C.position.set(u-dist*sin(dir),5.24+altitude(flight)*.34,-d+dist*cos(dir))
 C.lookAt(u+4*sin(dir+swing43*1.4),.87+altitude(flight)*.51,-d-4*cos(dir+swing43*1.4));f=55+speed*.047
 }else if(flight&&mode==='play'){C.position.y+=altitude(flight)*.55;C.lookAt(u+4*sin(a),1.27+altitude(flight)*.78,-d-4*cos(a))}
 if(mode==='play'&&choice===3&&view!==1&&burstAge()>=0&&burstAge()<3.64){
 let k=clamp(min(burstAge()/.67,(3.64-burstAge())/.65),0,1)
 C.position.x-=k*2.7;C.lookAt(u+4*sin(a)-.45*k,1.5,-d-4*cos(a))
 }
 // Follow the service lane under the truss, including the camera offset on exit.
 const bay=pitAt(d)
 if(mode==='play'&&view!==1&&bay!==undefined){
  const pos=d-bay
  let k=clamp(min((pos-40)/24,(144-pos)/24,(x-7)/3),0,1)
  k=k*k*(3-2*k)
  if(k){
   const behind=view===2?7.2:6.5,center=clamp(x,11.35,13.35)
   C.position.lerp(new T.Vector3(X(d-behind)+center,view===2?3.12:2.49,behind-d),k)
   const aim=C.getWorldDirection(new T.Vector3()).multiplyScalar(11).add(C.position)
   C.lookAt(aim.lerp(new T.Vector3(X(d+5)+center,1.04,-d-5),k))
   f+=(62-f)*k
  }
 }
 C.position.y+=hill(-C.position.z)
 C.rotateX(grade(d)*cos(chase))
 if(mode==='play'){sprung.follow();f+=drift43.flare()+(portrait?abs(swing43)*70:0)}
 if(portalEnabled&&d>FINISH-75)f=portalCamera(f)
 else if(view!==1&&d>FINISH-75){
  // Crane up but keep the car in the lower third under the finish truss.
  // This is also the picture that stays up during a late decode.
  let k=min(1,(d-FINISH+75)/68);k=k*k*(3-2*k)
  const bearing=slope(FINISH)
  C.position.z+=(view===2?2.24:4.46)*k*cos(bearing)
  C.position.x+=k*(X(FINISH)+(portrait?.81:.69)*x-(FINISH+C.position.z)*Math.tan(bearing)-C.position.x)
  C.position.y+=k*(view===2?3.16:portrait?4.83:4.32)
  const heading=new T.Vector3(sin(bearing),view===2?-.326:-.292,-cos(bearing))
  const target=C.getWorldDirection(new T.Vector3()).lerp(heading,k)
  C.lookAt(target.add(C.position))
 }
}
if((mode!=='home'||!garageOpen)&&C.view?.enabled)C.clearViewOffset()
C.fov=lens.frame(f)
if(portalEnabled&&gate.visible){
 portalScreen.material.color.setScalar(weather.hdr?.42:1)
 // A paused, offscreen decoder may wait a quarter second for the first
 // video frame callback. Sample it on the arch while callbacks resume.
 if(hasPlayed&&movie.readyState>=2&&performance.now()<refreshFilmUntil)portalVideo.needsUpdate=true
}
C.updateProjectionMatrix();weather.update();Damage49.update();drivingLights.update()
tokyo50?.update(clock,d,null)
const hide43=garageOpen&&studio.cabin
if(hide43)hero.visible=false
if(hero.visible&&hero.rig?.shell.userData.seat7)hero.rig.shell.userData.seat7.exterior()
reflect();weather.render()
if(mode==="play")art.silhouette()
if(mode==='play'&&view===1&&R.isWebGLRenderer&&!(portalEnabled&&d>=FINISH-12))drawCockpit()
weather.display.present()
presentStory()
if((mode==='play'&&patioRequested)||(mode==='split'&&patioFailed))crossing.warm()
primeRaceModels()
primeLocations()
if(garageOpen)studio.overlay()
if(hide43)hero.visible=true
}
function note(s){$('msg').textContent=s;setTimeout(()=>$('msg').textContent='',6000)}
function fail(message){
 if($('lobby').open){leave();openLobby();roomError(message)}
 else{menu();note(message)}
}
function openLobby(){
 $('options').hidden=false;$('ready').hidden=true;$('room').textContent=''
 $('roomError').hidden=$('status').hidden=$('soloRace').hidden=true
 $('lobby').showModal();$('lobby').scrollTop=0
}
$('soloRace').onclick=()=>{
 if(session?.players.filter(Boolean).length>1)return
 leave();wantsOnline=false;begin()
}
$('online').onclick=()=>garageView(true);$('cancel').onclick=leave;$('lobby').oncancel=leave
// Data channels can reorder snapshots. Only advance the displayed car on the
// physics clock, never from a network callback. Both clients use race seconds.
let roadAccel=0,roadVX=0
// The measured shoulder can put a Priora 0.83 m beyond the older lane
// at Okutama. An extension is valid only on the matching clamped edge.
const edgeMargin492=1.1
function validEdge492(p){
 return Number.isFinite(p.d)&&Number.isFinite(p.x)&&Number.isFinite(p.edge492)&&
  abs(p.edge492-p.x)<=edgeMargin492&&
  (p.x===-7.95&&p.edge492<p.x||p.x===pitSide(p.d)&&p.edge492>p.x)
}
function resetRival(r,lane){
 Object.assign(r,{latest:null,received:0,finish:0,out:false,attack:-50,target:-1,dodged:-50,rolled:-50,charged:-50})
 r.pose={d:0,x:lane,a:0,pivot:0,speed:0,steer:0,flight:0,n:false,vz:0,vx:0,time:-Infinity,stale:false}
}
function acceptPose(r,p){
 if(!Number.isFinite(p.time)||(!p.finish&&p.time>clock+1)||!Number.isFinite(p.d)||!Number.isFinite(p.x))return false
 // Older builds use the narrower centre corridor and ignore edge492.
 if(validEdge492(p))p={...p,x:p.edge492}
 const prev=r.latest
 if(prev&&(prev.finish||p.time<prev.time||(p.time===prev.time&&!p.finish)))return false
 const span=prev?p.time-prev.time:0
 const vx=span>.01?(p.x-prev.x)/span:0
 r.latest={...p,vz:clamp(p.vz??p.speed,-8,85),vx:clamp(p.vx??vx,-15,15),
  ax:span>.025&&span<.42?clamp(((p.vx??vx)-prev.vx)/span,-15,15):0,
  acc:clamp(p.acc??0,-36,27),yaw:clamp(p.yaw??0,-2.65,2.65)}
 return true
}
function advanceRival(r,dt){
 const p=r.latest
 if(!p||dt<=0||clock<0)return
 const q=r.pose,age=max(0,clock-p.time)
 // During a gap coast briefly, then ease to a halt. Never collide with a
 // disconnected player or sweep through the track on re-connection.
 const gap=max(0,age-.38),coast=Math.exp(-gap/.21)
 const t=min(age,.38)+.21*(1-coast)
 const accelTime=min(t,.22,p.acc*p.vz<0?-p.vz/p.acc:1)
 const forward=clamp(p.vz+p.acc*accelTime,p.vz<0?-8:0,85)
 const pos=p.finish?FINISH:min(FINISH,p.d+p.vz*accelTime+.5*p.acc*accelTime**2+forward*(t-accelTime))
 const fade=Math.exp(-max(0,t-.235)/.098)
 const sideTime=min(t,.235)+.098*(1-fade)
 const sideAccel=min(sideTime,.16)
 const lateral=p.vx+sideAccel*p.ax
 const margin=p.edge492===undefined?0:edgeMargin492
 const side=clamp(p.x+p.vx*sideAccel+.5*p.ax*sideAccel**2+lateral*(sideTime-sideAccel),-7.95-margin,pitSide(pos)+margin)
 const facing=clamp(p.a+p.yaw*min(t,.112),-1.15,1.15)
 const stale=age>.52&&!p.finish
 const delta=pos-q.d
 q.recovering=stale||abs(delta)>12||(q.recovering&&abs(delta)>2)
 q.stale=stale
 // Integrate track velocity, then pay down position error over several
 // frames. Cap corrections so an irregular reply cannot teleport a car.
 q.vz=damp(q.vz,p.finish?0:forward*coast,24,dt)
 q.vx=damp(q.vx,lateral*fade,20,dt)
 const next=q.d+dt*q.vz
 const adjust=clamp((pos-next)*-Math.expm1(-10*dt),-24*dt,dt*min(55,14+abs(delta)*2))
 q.d=clamp(next+adjust,max(-12,q.d-dt*max(0,6-q.vz)),FINISH)
 q.x=clamp(q.x+dt*q.vx+clamp((side-q.x-dt*q.vx)*-Math.expm1(-14*dt),-11*dt,11*dt),-7.95-margin,pitSide(q.d)+margin)
 // Follow the short arc when the optional Priora spin crosses 2π.
 const spin=p.car===3&&Number.isFinite(p.pivot48)?p.pivot48:0
 const deltaSpin=spin-q.pivot
 q.pivot+=Math.atan2(Math.sin(deltaSpin),Math.cos(deltaSpin))*(-Math.expm1(-25*dt))
 if(!spin&&abs(Math.sin(q.pivot*.5))<.001)q.pivot=0
 q.a=damp(q.a,facing,19,dt)
 // Received snapshots share the same end stops. Limit catch-up slew
 // after reordering or a gap, and relax the rack as a lost peer stops.
 const target=clamp(p.steer||0,-.6,.6)*coast
 q.steer+=clamp(damp(q.steer,target,20,dt)-q.steer,-4*dt,4*dt)
 q.speed=damp(q.speed,p.finish?0:p.speed*coast,24,dt)
 q.lift=p.car===5&&typeof p.raised==='boolean'&&Number.isFinite(p.shiftedAt)?
  hydraulicHeight(p.raised,clock-p.shiftedAt):0
 q.flight=p.car===4&&p.flight>0&&p.flight+age/1.64<1?p.flight+age/1.64:0
 q.service=p.service;q.car=p.car;q.time=p.time;q.n=p.n&&!stale;q.damage=p.damage;q.fuel=p.fuel;q.finish=p.finish
}

// Peer transport is in duel.js.
$('create').onclick=()=>connect(true);$('join').onclick=()=>connect(false)
$('code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();connect(false)}}
$('ready').onclick=confirmRace
$('again').onclick=()=>{if(net)confirmRace();else{menu();garageView(false)}}
const fleet=[hero,red,gold]
const vehicleColors=[0xd9edfb,0xec1716,0xff9f00,0x07090e,0xf2f2f2,0xa20f16,0xe90c10]
// Arcade ability: a time-stamped burst, one effect per opponent per use.
let burstAt=-50,burstRange=0,incomingPower=1,rivalAt=-50,tagged=0,slowedUntil=-1,burstCount=-1
const burstAge=()=>clock-burstAt
function resetBurst(){
 pulseLamp.intensity=0
 evadedAt=missedAt=-50
 soloPush.rolled=soloPush.charged=-50;burstAt=rivalAt=-50;burstRange=0;incomingPower=1;tagged=0;slowedUntil=burstCount=-1
 for(const a of stars){a.root.visible=false;a.root.lastPulse=a.turn.at=-1}
 for(const o of fleet)o.rig?.shell.userData.pose?.(0)
 for(const l of bolts)l.visible=false
}
function activate(){
 if(mode!=='play'||paused||rules.servicing||impactDelay||choice!==3||clock<0||burstAge()<pushRecovery||d>=(FINISH-1))return
 burstAt=clock;burstCount=-1
 const list=net?rivals.map(r=>r.pose.d):bot
 let closest=105.001;tagged=burstRange=0
 list.forEach((v,i)=>{
  const dx=(net?rivals[i].pose.x:botX(i))-x,dist=Math.hypot(v-d,dx)
  if(dist<closest&&visibleTarget(i+1)>0){closest=dist;burstRange=dist;tagged=1<<i}
 })
}
// Chassis movement is independent of wheel contact and Roadster flight.
let raised=false,shiftedAt=-10
function hydraulicHeight(high,age){
 if(age>=.65)return high?.18:0
 const t=clamp(age/.65,0,1)
 const stroke=t*t*(3-2*t)
 const bounce=sin(pi*t)**2
 return high?.18*stroke+.075*bounce:.18*(1-stroke)
}
function switchRide(){
 if(mode!=='play'||paused||done||clock<0||rules.servicing||impactDelay||clock-shiftedAt<.85)return
 raised=!raised;shiftedAt=clock
}
function ability(){
 if(choice===5)switchRide()
 else if(choice===4)launch()
 else activate()
}
$('attack').onclick=ability
function incoming(r,i,v){
 if(choice===3&&tagged===(1<<i)&&v.dodges.some(e=>e?.id===slot&&e.at===burstAt)){
  tagged=0;missedAt=burstAt
 }
 // The third client must also see a dodge between two remote peers.
 for(const peer of rivals)if(peer.target===r.id&&v.dodges.some(e=>e?.id===peer.id&&e.at===peer.attack))peer.dodged=peer.attack
 const e=v.burst
 if(v.car!==3||!Number.isFinite(e?.at)||e.at<0||clock-e.at>3||e.at>clock+.6||e.at-r.attack<5.94)return
 r.attack=e.at
 r.range=Number.isFinite(e.range)?clamp(e.range,0,105):min(105,Math.hypot(v.d-d,v.x-x))
 r.target=e.target===slot?(abs(v.d-d)<145?slot:-1):
  rivals.some(peer=>peer!==r&&peer.id===e.target)?e.target:-1
}
// Track overlapping attacks independently. A later warning must not cancel
// a slow-down already in progress, and a dodge names its original sender.
function raceAttacks(){
 rivalAt=-50;slowedUntil=-1;incomingPower=1
 for(const r of rivals){
  const age=clock-r.attack
  if(r.out||r.target!==slot||r.dodged===r.attack||age>=pushDuration(r.range))continue
  if(resolvePush(r,r.attack)){
   evadedAt=r.dodged=r.attack;rules.evasion()
  }else{
   if(slowedUntil<0||r.attack<rivalAt)rivalAt=r.attack
   if(age>=1.3)incomingPower=min(incomingPower,pushPower(r.range))
   slowedUntil=max(slowedUntil,r.attack+pushDuration(r.range))
  }
 }
}
function botSlowed(i){return (tagged&(1<<i))&&burstAge()>1.3&&burstAge()<pushDuration(burstRange)}
// Comb short tapered strands across the mascot's ellipsoids. Root vertices
// stay on the skin, tips bend backwards in the slipstream.
function combFur(p,fur,uniforms={phase:{value:0},gust:{value:0}}){
 const roots=[],directions=[],tones=[],segments=[]
 let state=59
 const random=()=>((state=state*16807%2147483647)/2147483647)
 for(const o of p.children){
  if(o.material!==fur)continue
  o.updateMatrix()
  const main=o.scale.y>.3,N=main?23000:1900
  for(let i=0;i<N;i++){
   const h=2*random()-1,a=random()*2*pi,r=Math.sqrt(1-h*h)
   const normal=new T.Vector3(r*cos(a),h,r*sin(a))
   const root=normal.clone().applyMatrix4(o.matrix)
   if(main&&root.z>.18&&abs(root.x)<.177&&root.y>.007&&root.y<.188)continue
   const len=(.009+.022*random())*(main?1:.64)
   const v=normal.multiplyScalar(.82).add(new T.Vector3(.37*random()-.185,-.56,.36*random()-.18)).multiplyScalar(len)
   const shade=(.58+.42*random())*(.63+.37*h)
   for(let tip=0;tip<2;tip++){
    roots.push(root.x,root.y,root.z)
    directions.push(v.x,v.y,v.z)
    tones.push(shade);segments.push(tip)
   }
  }
 }
 const geo=new T.BufferGeometry()
 for(const [key,data,size] of [['position',roots,3],['comb',directions,3],['tone',tones,1],['tip',segments,1]])geo.setAttribute(key,new T.Float32BufferAttribute(data,size))
 const coat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   attribute float tone,tip; attribute vec3 comb;
   uniform float phase, gust;
   varying float shade,alpha;
   void main(){
    float ripple=sin(phase*17.+position.y*31.+position.x*16.);
    vec3 stream=vec3(.18*ripple,.27*ripple,1.)*gust*length(comb);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position+tip*(comb+stream),1.);
    shade=tone*(.87+.51*tip);alpha=.76-.37*tip;
   }`,
  fragmentShader:`
   varying float shade,alpha;
   void main(){
    gl_FragColor=vec4(vec3(.92,.008,.013)*shade+vec3(.08,.046,.026)*pow(shade,4.),alpha);
    #include <colorspace_fragment>
   }`
 })
 add(p,new T.LineSegments(geo,coat))
 return coat.uniforms
}
function pushBody(p,seated=false){
 const fur=matte(0xf21118),mouth=matte(0x43040d)
 oval(p,fur,0,.024,0,.338,.389,.286)
 for(let s of [-1,1]){
  oval(p,fur,.207*s,.319,0,.076,.113,.083).rotation.z=-s*.39
  oval(p,ivory,.097*s,.135,.255,.055,.029,.019).rotation.z=.23*s
  oval(p,black,.095*s,.135,.272,.024,.024,.009)
  oval(p,0xffffff,.095*s+.007,.145,.281,.006,.007,.004)
  oval(p,fur,.261*s,-.056,.154,.124,.095,.123)
 }
 oval(p,mouth,0,.056,.282,.113,.025,.012).rotation.z=.12
 oval(p,0xff7c80,.033,.039,.293,.051,.011,.006)
 if(seated){
  const logo=tex(96,96,g=>{
   g.fillStyle='white';g.font='900 83px Arial';g.fillText('А',18,72);g.fillRect(18,77,60,8)
  })
  const badge=panel(p,logo,0,.248,.239,.091,.091)
  badge.rotation.x=-.48;badge.material.transparent=true
  for(const s of [-1,1])oval(p,fur,s*.14,-.322,.131,.115,.118,.145)
 }else{
  const badge=panel(p,label('А','#ed1413','white'),.07,.244,.239,.21,.066)
  badge.rotation.z=.25
 }
 return fur
}
function pushStar(o){
 const root=group(o),p=group(root),mascot=group(p),fur=pushBody(mascot)
 root.visible=false
 const prop=group(p,-.054,-.057,.308),dark=lit(0x252631),accent=lit(0x7d3521)
 // Single decorative silhouette with chamfered highlights and lacquer.
 dark.metalness=.74;dark.roughness=.32;accent.roughness=.4
 const linework=new T.Shape()
 linework.moveTo(-.64,.045)
 for(const [x,y] of [[-.42,.045],[-.387,.066],[-.26,.066],[-.24,.088],[.049,.088],[.094,.047],[.295,.017],[.281,-.113],[.17,-.064],[.077,-.032],[.034,-.144],[-.033,-.131],[-.014,-.027],[-.111,-.028],[-.145,-.143],[-.2,-.223],[-.276,-.181],[-.214,-.094],[-.191,-.029],[-.394,-.029],[-.431,.011],[-.64,.011]])linework.lineTo(x,y)
 linework.closePath()
 const surface=new T.ExtrudeGeometry(linework,{depth:.054,bevelSegments:3,bevelSize:.006,bevelThickness:.006})
 mesh(prop,surface,dark,0,0,-.027)
 for(const s of [-1,1]){
  oval(prop,accent,.199,-.018,.027*s,.108,.042,.016).rotation.z=-.19
  oval(prop,accent,-.327,.016,.027*s,.093,.041,.016)
  stroke3(prop,trimSteel,.004,[-.214,.073,.035*s],[-.092,.075,.035*s],[.051,.071,.035*s])
  for(let n=0;n<3;n++)oval(prop,trimSteel,-.196+.069*n,.026,.035*s,.006,.006,.003)
 }
 oval(prop,fur,-.265,-.037,.022,.087,.082,.084)
 oval(prop,fur,.08,-.054,.034,.08,.08,.08)
 // The baked Priora hides the procedural arms. Keep their muzzle marker,
 // but put the shared flash outside that hidden branch of the scene.
 const origin=group(prop,-.657,.026,0),flash=group(root)
 halo(flash,0xff6217,0,0,0,.98,.98).material.opacity=.76
 halo(flash,0xffe6a3,0,0,0,.45,.4)
 const hot=add(flash,new T.Sprite(new T.SpriteMaterial({map:flareArt,blending:T.AdditiveBlending,transparent:true,depthWrite:false})),0,0,0)
 hot.scale.set(.73,.73,1)
 const mist=Array.from({length:5},()=>halo(prop,0xb7bdc8,0,0,0,.4,.4))
 const coat=combFur(mascot,fur)
 combFur(prop,fur,coat)
 return {root,p,mascot,prop,flash,origin,hot,mist,fur:coat,cue:new T.Vector3(),glow:new T.Vector3(),
  turn:{at:-1,angle:0,delta:new T.Vector3(),end:new T.Vector3(),cross:0}}
}
const trimSteel=lit(0x9ca3a9)
const flareArt=tex(192,192,(g,w,h)=>{
 g.translate(w/2,h/2)
 for(let i=0;i<27;i++){
  const len=22+72*rand(),wide=1+rand()*5
  const shade=g.createLinearGradient(0,0,len,0)
  shade.addColorStop(0,'#fff');shade.addColorStop(.33,'#ffb73bb8');shade.addColorStop(1,'#ff510000')
  g.rotate(2.4);g.fillStyle=shade;g.beginPath();g.moveTo(-3,-wide);g.lineTo(len,0);g.lineTo(0,wide);g.fill()
 }
})
const pulseLamp=add(S,new T.PointLight(0xff7c2d,0,4.7))
const stars=fleet.map(pushStar)
// A narrow tail and a bright leading edge, along the group's +Z axis.
const tracerShape=new T.LatheGeometry([
 new T.Vector2(0,-.48),new T.Vector2(.74,-.08),new T.Vector2(1,.38),
 new T.Vector2(.77,.45),new T.Vector2(0,.48)
],10).rotateX(pi/2)
const bolts=Array.from({length:6},()=>{
 const v=group(S)
 const trail=mesh(v,tracerShape,0xff7214,0,0,0)
 trail.scale.set(.036,.036,1)
 Object.assign(trail.material,{transparent:true,opacity:.53,depthWrite:false,blending:T.AdditiveBlending})
 const core=mesh(v,tracerShape,0xfff1b6,0,0,.045)
 core.scale.set(.017,.017,.89)
 Object.assign(core.material,{transparent:true,depthWrite:false})
 halo(v,0xff861d,0,0,.41,.235,.235).material.opacity=.69
 v.visible=false;return v
})
function attachStars(){
 for(let [i,o] of fleet.entries())if(!stars[i].root.parent)o.add(stars[i].root)
}
// The weapon, palms and luminous streaks share a single 3D target. Yaw the
// shoulders first. Pitch about a point on the barrel, so the eccentric muzzle
// stays on the line even at close range or with a pitched, rolling chassis.
const gripAnchor=new T.Vector3(),boreDir=new T.Vector3(),boreGoal=new T.Vector3()
const boreTurn=new T.Quaternion(),boreBlend=new T.Quaternion()
function sightAlong(actor,tip,end,weight,light,recoil=0){
 const q=actor.quaternion
 gripAnchor.copy(tip.position);gripAnchor.x=0
 gripAnchor.multiply(actor.scale).applyQuaternion(q).add(actor.position)
 boreDir.set(-1,0,0).applyQuaternion(q)
 actor.parent.worldToLocal(boreGoal.copy(end)).sub(gripAnchor)
 if(boreGoal.lengthSq()>1e-8){
  boreTurn.setFromUnitVectors(boreDir,boreGoal.normalize())
  if(weight<1)boreTurn.copy(boreBlend.identity().slerp(boreTurn,weight))
  actor.position.sub(gripAnchor).applyQuaternion(boreTurn).add(gripAnchor)
  q.premultiply(boreTurn)
  if(recoil)actor.position.addScaledVector(boreGoal,-recoil)
 }
 tip.getWorldPosition(light)
}
const cuePoseForward=new T.Vector3(),cuePoseAxis=new T.Vector3(),cuePoseRotation=new T.Quaternion(),cuePoseParent=new T.Quaternion()
function faceVisualCue(actor,front,x,z,weight,near=0,pivot){
 if(x*x+z*z<1e-8||weight<=0)return 0
 actor.getWorldQuaternion(cuePoseRotation)
 cuePoseForward.copy(front).applyQuaternion(cuePoseRotation)
 if(cuePoseForward.x**2+cuePoseForward.z**2<1e-8)return 0
 // During the blend, +pi and -pi lead to different intermediate poses.
 // Stay on the same side of the turn for the face and both paws.
 let angle=Math.atan2(cuePoseForward.z*x-cuePoseForward.x*z,cuePoseForward.x*x+cuePoseForward.z*z)
 angle+=2*pi*Math.round((near-angle)/(2*pi))
 actor.parent.getWorldQuaternion(cuePoseParent).invert()
 cuePoseAxis.set(0,1,0).applyQuaternion(cuePoseParent)
 actor.quaternion.premultiply(cuePoseRotation.setFromAxisAngle(cuePoseAxis,angle*weight))
 if(pivot)actor.position.sub(pivot).applyQuaternion(cuePoseRotation).add(pivot)
 return angle
}
const proceduralCueFront=new T.Vector3(0,0,1),gestureFront=new T.Vector3(-1,0,0),propFront=new T.Vector3()
function burstFX(){
 if(mode!=='play')return
 attachStars()
 pulseLamp.intensity=0
 const age=burstAge(),active=age>=0&&age<3.64
 const a=$('attack');a.disabled=clock<0||age<pushRecovery
 if(choice===5){
  a.disabled=clock<0||!!done||rules.servicing||impactDelay>0||clock-shiftedAt<.85
  a.textContent=raised?'↑ Дрифт · E':'↓ Скорость · E'
  a.setAttribute('aria-pressed',String(raised))
 }else if(choice===4){
  const closed=d>FINISH-215
  a.disabled=clock<0||closed||cooldown>0
  a.textContent=closed?'Финишная прямая':cooldown?'Взлёт · '+cooldown.toFixed(1)+' с':'Взлёт · E'
 }else if(choice===3)a.textContent=clock<0?'Пуш · E':age<1.3?'Пуш!':age<pushDuration(burstRange)?(burstAt===missedAt?'Уклонение':tagged?'Соперник замедлен':'Вне зоны'):age<pushRecovery?'Пуш · '+(pushRecovery-age).toFixed(1)+' с':'Пуш · E'
 const bursts=fleet.map((_,i)=>burstFor(i))
 for(let i=0;i<3;i++){
  const {root,p,mascot,prop,flash,turn}=stars[i],t=bursts[i].age
  mascot.rotation.set(0,0,0)
  const usable=fleet[i].choice===3&&(!net||i<=rivals.length)
  const ease=v=>{const u=clamp(v,0,1);return u*u*(3-2*u)}
  const firing=usable&&(bursts[i].target>=0||bursts[i].freeAim)
  bursts[i].firing=firing
  fleet[i].rig?.shell.userData.pose?.(usable?t:0,firing)
  root.visible=usable&&t>.36&&t<3.23
  p.visible=!fleet[i].rig?.shell.userData.pose
  if(!root.visible){flash.visible=false;root.lastPulse=turn.at=-1;continue}
  if(i&&firing&&t>1.3&&t<2.61&&root.lastPulse!==Math.floor((t-1.3)*7)){reportSound(i);root.lastPulse=Math.floor((t-1.3)*7)}
  stars[i].fur.phase.value=t
  stars[i].fur.gust.value=.22+min(1.6,bursts[i].velocity/39)
  const k=ease((t-.36)/.56)*ease((3.23-t)/.58)
  const lift=ease((t-.8)/.43),snap=Math.sin(pi*clamp((t-.92)/.29,0,1))
  root.position.set(-.37-.641*k,.858+.323*k+.055*sin(pi*k),-.22+.204*k)
  root.scale.setScalar(.68+.32*k)
  p.rotation.set(0,-.13-.16*k,-.31+.52*k+.028*sin(t*34))
  prop.position.set(-.054,-.057,.308)
  prop.rotation.set(0,0,0)
  prop.rotation.z=.81-.99*lift+.38*snap+(t>1.3&&t<2.61?.07*sin(t*44):0)
  prop.position.y=-.17+.116*lift+.046*snap
  const beat=(t-1.3)*7,phase=beat-Math.floor(beat)
  flash.visible=firing&&t>=1.3&&t<2.61&&phase<.335
  const {hot,mist,origin,cue,glow}=stars[i],id=bursts[i].target
  origin.getWorldPosition(cue)
  glow.copy(cue)
  if(t<=.9||t>=3.01||t<turn.at)turn.at=-1
  if(t>.9&&t<3.01&&(firing||t-turn.at<.32)){
   const near=t-turn.at<.32?turn.angle:0
   const car=fleet[i]
   if(id>=0){
    turn.delta.copy(fleet[id].position).sub(car.position)
    // Lift the grip over the roof for a target on the passenger side.
    const local=car.worldToLocal(cue.copy(fleet[id].position))
    turn.cross=ease((local.x+1.03)/(.18+.34*abs(local.z)))
    // Let the Roadster fly over the line of fire, even if it takes
    // off during the wind-up, before the first round has left the gun.
    if(fleet[id].choice===4)turn.delta.y=hill(-fleet[id].position.z)-car.position.y
    turn.delta.y+=.88+.32*turn.cross
   }else if(firing&&turn.at<0){
    // Out of range or joining the animation after a dodge. Otherwise
    // retain the last aim without following or acquiring another car.
    turn.delta.set(-7,1.05,-22).applyQuaternion(car.quaternion)
    turn.cross=0
   }
   if(firing)turn.at=t
   const weight=ease((t-.9)/.4)*ease((3.01-t)/.4)*ease(1-(t-turn.at)/.32)
   const end=turn.end.copy(car.position).add(turn.delta)
   const poseCue=car.rig?.shell.userData.faceCue
   if(poseCue)turn.angle=poseCue(end,turn.cross,weight,weight===1?0:near,glow)
   else{
    root.position.y+=.43*weight*turn.cross
    prop.position.y+=.18*weight*turn.cross
    p.getWorldPosition(cue)
    const dx=end.x-cue.x,dz=end.z-cue.z
    propFront.copy(gestureFront).applyQuaternion(prop.quaternion)
    turn.angle=faceVisualCue(p,propFront,dx,dz,weight,near)
    faceVisualCue(mascot,proceduralCueFront,dx,dz,weight)
    sightAlong(prop,origin,end,weight,glow,flash.visible?.029*sin(phase*pi/.335):0)
   }
  }
  for(const [n,puff] of mist.entries()){
   const f=(t*2.7+n*.2)%1,size=.126+.53*f
   puff.visible=t>1.32&&t<2.98
   puff.position.set(-.66-.08*f,.043+f*(.27+.11*sin(n*14)),f*f*.83)
   puff.scale.set(size,size,1);puff.material.opacity=.32*(1-f)*ease((2.98-t)*3)
  }
  if(flash.visible){
   root.worldToLocal(flash.position.copy(glow))
   hot.material.rotation=Math.floor(beat)*2.399
   flash.scale.setScalar((1-.99*phase)*(.84+.21*cos(beat*13.9)))
   pulseLamp.position.copy(glow)
   pulseLamp.intensity=4.75*(1-2.7*phase)
  }
 }
 if(active&&age>.98&&age<1.3&&burstCount===-1){
  if(!streetSound(7,.35,1.36,-.4))transient(2170,530,.11,.21,true);streetSound(6,.28,1.3,-.4,.079);burstCount=-2
 }
 if(active&&bursts[0].firing&&age>1.3&&age<2.61&&Math.floor((age-1.3)*7)!==burstCount){
  burstCount=Math.floor((age-1.3)*7);reportSound(0)
 }
 for(let i=0;i<6;i++){
  const v=bolts[i],j=i%3,attacker=stars[j],{age:t,firing}=bursts[j]
  // Start each stream at the muzzle, including the first half-beat.
  const beat=(t-1.3)*7-(i>=3?.5:0)
  v.visible=!!(attacker.root.visible&&firing&&beat>=0&&t<2.61)
  if(!v.visible)continue
  const src=attacker.glow,end=attacker.turn.end
  // Keep both ends inside the segment. A zero-length streak at an exact
  // beat made its matrix singular, and looking from the endpoint lost yaw.
  const length=src.distanceTo(end)
  if(length<.001){v.visible=false;continue}
  // At long range give the departing round time to clear the muzzle
  // on screen. Keep depth testing and bound the width in world space.
  const f=beat%1,k=f/(1+max(0,length/11-1)*(1-f))
  v.scale.z=min(2.35,.157*length)
  const half=.48*v.scale.z/length
  v.position.lerpVectors(src,end,half+k*(1-2*half));v.lookAt(end)
  v.scale.x=v.scale.y=clamp(C.position.distanceTo(v.position)/11,.18,2.4)
 }
}

function resetCars(){
 Damage49.reset()
 Motor494.reset()
 sound45?.reset()
 rules.reset();art.reset()
 resetBurst()
 resetChassis()
 impactDelay=0;damage=0;knock=0;impactFlash=0;wallCooldown=0;impactId=0;botHit=[0,0];contacts=[0,0];gear=0
 for(const o of fleet){wear(o,0);o.spinAt=0}
}
let damage=0,knock=0,impactFlash=0,wallCooldown=0,impactId=0,botHit=[0,0],contacts=[0,0]
function unpackCar(data){
 let n=new DataView(data).getUint32(0,true),parts=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,n))),at=4+n+n%2
 return parts.map(([name,material,parent,count,length])=>{
  const v=new Int16Array(data,at,count*6);at+=count*12
  const idx=new Uint16Array(data,at,length);at+=length*2
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3)
  for(let i=0;i<count;i++)for(let j=0;j<3;j++){pos[i*3+j]=v[i*6+j]/10000;normal[i*3+j]=v[i*6+j+3]/32767}
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setIndex(new T.BufferAttribute(idx,1))
  return {name,material,parent,g}
 })
}
const metallicGrain=tex(256,256,g=>{
 const dots=g.createImageData?.(256,256)
 if(!dots)return
 for(let k=0;k<dots.data.length;k+=4){
  const v=170+Math.floor(Math.random()*86)
  dots.data.set([v,v,v,255],k)
 }
 g.putImageData(dots,0,0)
})
const carbonTwill=tex(128,128,g=>{
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const vertical=(x+y)%4<2
  for(let n=0;n<8;n++){
   const v=18+(vertical?13:0)+Math.floor(10*sin(n*pi/8))+(n%2)*4
   g.fillStyle='rgb('+v+','+(v+3)+','+(v+6)+')'
   if(vertical)g.fillRect(x*8+n,y*8,1,8)
   else g.fillRect(x*8,y*8+n,8,1)
  }
 }
})
for(const t of [metallicGrain,carbonTwill]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
function registration(){
 return tex(520,112,g=>{
 g.fillStyle='white';g.fillRect(0,0,520,112);g.fillStyle=g.strokeStyle='#090d14';g.lineWidth=7;g.strokeRect(4,4,512,104);g.fillRect(382,0,4,112)
 g.font='900 88px Arial';g.fillText('А 095 АА',16,89,355);g.font='900 62px Arial';g.fillText('95',410,62);g.font='bold 27px Arial';g.fillText('RUS',397,94)
 g.fillStyle='#1355b2';g.fillRect(459,81,39,7);g.fillStyle='red';g.fillRect(459,88,39,7)
 })
}

// Geometry is exported in metres. Only the front wheel meshes are stored.
// Both axles share their geometry but have independent steering and spin.
function mountAntons(parts,car,shell,wheels,wing,paint,carbon,silver,lamp,glass){
 paint.metalness=.08
 glass.opacity=.24;glass.depthWrite=false
 const amber=lit(0xff6406)
 amber.emissive.set(0xa73500)
 const finishes={Rosso:paint,Graphite:carbon,Rubber:lit(0x171719),Alloy:silver,
  Tires:tyreRubber(),Reflector:silver,'Clear lamp':projectorFinish(0xfff9df),Amber:amber,'Smoked glass':glass,Ruby:lamp}
 for(const {parent,material,g} of parts){
  if(parent.startsWith('wheel')){
   const side=parent.endsWith('l')?-1:1
   if(!g.userData.hubLocal){
    g.translate(-side*.715,-.3476,1.3156);g.userData.hubLocal=true
   }
   for(const axle of ['f','r']){
    const key='wheel_'+axle+parent.slice(-1)
    const pivot=wheels[key]??=group(car,side*.715,.3476,axle==='f'?-1.3156:1.3156)
    const piece=mesh(pivot,g,finishes[material],0,0,0)
    piece.userData.keep=material==='Tires'
   }
  }else{
   const aero=parent==='wing'
   const part=mesh(aero?wing:shell,g,finishes[material],0,aero?-.7:0,aero?-1.98:0)
   if(!aero)part.userData.skin49=material==='Smoked glass'?'glass':/^(Clear lamp|Amber|Ruby|Reflector)$/.test(material)?'lamp':'skin'
  }
 }
 const coach=collection?.coach&&fleet.includes(car.parent)
 car.userData.brakes=[-1,1].map(s=>coach?halo(shell,0xf6112a,.48*s,.508,2.289,.19,.16).material:halo(car,0xff1614,.48*s,.508,2.273,.42,.29).material)
 for(const light of car.userData.brakes)light.opacity=.32
 for(const s of [-1,1])halo(shell,0xfff5e1,s*.66,.57,-2.083,.4,.14).material.opacity=coach?.19:.53
}
function equip(o,index,parts){
 const car=group(o),shell=group(car),wheels={},paint=new T.MeshPhysicalMaterial({color:vehicleColors[index],metalness:index===3?.31:.46,roughness:index===4?.23:.19,clearcoat:metro.quality?.92:.34,clearcoatRoughness:index===5?.09:.125,envMapIntensity:index===3?.52:.78,side:T.DoubleSide})
 const carbon=new T.MeshStandardMaterial({color:0x101419,roughness:.46,metalness:.35,side:T.DoubleSide})
 const lamp=new T.MeshStandardMaterial({color:0xa50008,emissive:0xff0810,emissiveIntensity:2,side:T.DoubleSide})
 const silver=lit(index===2?0x555861:0xabb1bd);silver.metalness=.85;silver.side=T.DoubleSide
 const coach=index!==3&&collection?.coach&&fleet.includes(o)
 if(coach)Coachwork.coat(paint,index)
 else varnish(paint,index===3?.85:1,index)
 const caliper=lit(index===2?0xff3308:0xa51112)
 const rotor=lit(0x878788);rotor.metalness=.84
 const mats={Body_Color:paint,Taillight_Glass:lamp,Glass_Gray:new T.MeshPhysicalMaterial({color:0x0b1621,roughness:.1,metalness:.42,clearcoat:1,transparent:true,opacity:.41,side:T.DoubleSide}),metal_chrome:chrome,metal_gray:silver,Tires:tyreRubber(),Turn_Signal_LED:un(0xfffbcd),Ferrari_Yellow:un(0xffc814),Leather_red:lit(0x701310),Projector_Glass:projectorFinish(0xeaffff),Interior_light:lit(0x282731)}
 Object.assign(mats,{Leather:lit(0x302b2d),Carpet:lit(0x191a20),plastic_gray:lit(0x393e43),Interior_dark:lit(0x16191e)})
 for(const m of [mats.Leather,mats.Leather_red])surfaceFinish(m,'leather')
 surfaceFinish(mats.Carpet,'carpet')
 for(const m of [mats.plastic_gray,mats.Interior_dark,mats.Interior_light])surfaceFinish(m,'vinyl')
 surfaceFinish(lamp,'lens')
 surfaceFinish(rotor,'disc')
 if(coach){
  Coachwork.tint(mats.Glass_Gray)
  Coachwork.fibre(carbon)
 }else varnish(mats.Glass_Gray,1.15)
 const dents=[]
 const imported=index>=3&&index<=5
 if(index!==6&&!imported)for(const {name,material,parent,g} of parts){
  let base=shell,geo=g
  if(parent.startsWith('wheel')){
   if(!wheels[parent]){
    let c=parent.endsWith('l')?-1:1,front=parent.startsWith('wheel_f')
    wheels[parent]=group(car,c*(front?.831:.818),.358,front?-1.155:1.496)
   }
   base=wheels[parent];if(index===2)base.position.set(.916*(parent.endsWith('l')?-1:1),.384,parent.startsWith('wheel_f')?-1.296:1.616)
   geo=g.clone().translate(-base.position.x,-base.position.y,-base.position.z)
   // The Concept's front meshes were exported already steered ~26 degrees.
   // Bake the inverse yaw into the vertices before rolling about local X.
   if(index===2&&parent.startsWith('wheel_f'))geo.rotateY(.457)
   if(index===2)geo.scale(1,1,.96)
   if(name.endsWith('BrakePad'))geo.userData.fixed=true
  }else if(index<=2){
   geo=dentField(g,index)
  }
  const finish=name.endsWith('BrakePad')?caliper:(name.endsWith('BrakeDisc')||/^brake_/.test(name))?rotor:mats[material]||carbon
  let part=mesh(base,geo,finish,0,0,0)
  if(base===shell)part.userData.skin49=material==='Glass_Gray'?'glass':/^(Taillight_Glass|Projector_Glass|Turn_Signal_LED)$/.test(material)?'lamp':'skin'
  if(index===2&&o===hero&&base===shell){
   const count=g.attributes.position.count
   // Include unnamed liners, rockers and mirror bases from both door assemblies.
   g.computeBoundingBox()
   const {min:lo,max:hi}=g.boundingBox
   if((lo.x>.68||hi.x<-.68)&&lo.z>-.80&&hi.z<.96&&lo.y>.15)
    part.userData.panel=hi.x<0?0:1
   if(/BodyHood|BodyHeadlights/.test(name)||material==='Body_Color'&&count===5859||name==='plastic_gray'&&count===1189)part.userData.panel=2
  }
  if(parent.startsWith('wheel'))part.userData.keep=material==='Tires'||/brake/i.test(name)
  if(finish!==carbon&&finish!==paint&&finish!==mats.Glass_Gray&&finish!==silver)part.material.side=T.FrontSide
  if(part.morphTargetInfluences)dents.push(part)
 }
 if(index===2){
  const first=shell.children.length
  conceptTrim(shell,carbon,lamp,coach)
  for(const n of shell.children.slice(first))n.userData.skin49='lamp'
 }
 if(index<3)for(const s of [-1,1]){
  const face=halo(shell,0xd4f4ff,s*(index===2?.62:.729),index===2?.648:.655,index===2?-2.13:-1.948,.55,.205)
  face.material.opacity=coach?.18:.68
 }
 if(!imported)seatDriver(shell,index,o===hero&&!!collection?.cabins)
 const wing=group(shell,0,1.08,index===3?2.052:index===4?1.956:1.98)
 if(index===3)paint.userData.compactBody.value=Number(collection.level!==2)
 if(imported)mountFleet(index,car,shell,wheels,paint,wing)
 else if(index===6)mountAntons(parts,car,shell,wheels,wing,paint,carbon,silver,lamp,mats.Glass_Gray)
 else{
 wing.scale.x=[1,.94,1,.81,.94,.9][index]
 {
  for(const s of [-1,1]){
   const depth=[.27,.27,.25,.275,.384,.29][index]
   box(wing,carbon,.56*s,.03-depth/2,0,.039,depth,.14).rotation.x=.31
   box(wing,carbon,.99*s,.049,0,.028,.14,.31)
  }
  box(wing,carbon,0,.041,0,1.99,.035,.28).rotation.x=-.12
  box(wing,index===0?0xd4ff29:paint,0,.061,.14,1.98,.016,.018)
 }
 }
 const plate=index<3?panel(shell,japanPlate(index),0,index===2?.308:.554,2.273,.413,.163):null
 if(o===hero&&collection?.cabins)Cabins.mount(index,shell)
 if(shell.userData.steering)shell.userData.steering.userData.facesDriver=true
 const flames=group(car)
 if(index===6)flames.position.set(0,-.077,.072)
 if(shell.userData.stop5)PrioraR5.outlet(shell,flames)
 if(coach)Coachwork.outlet(shell,index,flames)
 for(let s of [-1,1]){
  if(!coach&&index!==3&&index!==6)halo(car,0xff1021,(index===2?.46:index===5?.61:.758)*s,index===2?.96:index===5?.59:index>=3?.648:.87,index===2?1.963:index>=3?2.283:2.154,index===3?.53:.8,.42)
  if(!fleet.includes(o))halo(car,0xff0022,.74*s,.038,3,.8,4,true).material.opacity=.34
  if(shell.userData.stop5||coach)continue
  const jet=mesh(flames,new T.ConeGeometry(.075,1.26,9),0x6cf8ff,.115*s,.289,2.847);jet.rotation.x=pi/2
  halo(flames,0x066bff,.115*s,.285,2.64,.8,1.36)
 }
 // The road and bridge shaders own contact shadows, including elevation.
 if(!fleet.includes(o))halo(car,0,0,.021,0,3.99,5.72,true)
 if(collection?.coach)Coachwork.mount(o,index,car,shell,wheels,paint,lamp,wing,dents)
 for(const w of Object.values(wheels))fitWheel12(w)
 if(o===hero||shell.userData.stop6||shell.userData.stop5)finishHubs(wheels,index)
 // Yaw stays on the upright. Only the hub, tyre and disc spin.
 for(const w of Object.values(wheels)){
  const hub=w.userData.hub=group(w)
  for(const part of [...w.children])if(part!==hub&&!part.geometry?.userData.fixed&&!part.userData.upright)hub.add(part)
 }
 o.fire=flames;flames.visible=false;o.rig={wheels,shell,paint,lamp,wing,plate,dents,index,details:o===hero?vehicleDetails(shell,index):null}
 if(index===3&&!fleet.includes(o)&&life50&&typeof trafficRegistration50==='function')trafficRegistration50(o.rig)
 Damage49.mount(o,collection.level)
 relieveArch493(o.rig)
 o.cache[index]={car,rig:o.rig,flames};wear(o,o.damage||0)
}
function wear(o,value){
 o.damage=value
 if(!o.rig){o.scale.z=1-.08*value;return}
 o.scale.z=1
 o.rig.damage49?.unfit()
 if(o.rig.damage49?.local)value=0
 const {wing,paint,plate,lamp,index,dents}=o.rig
 for(let part of dents)part.morphTargetInfluences[0]=value
 fitKit(o,o.rig)
 paint.color.set(paintHex(o,index)).lerp(new T.Color(0x443938),value*.18)
 paint.userData.scuff.value=value
 const special=carKit(o,index)[0]===11
 paint.userData.livery.value=Number(special)
 if(index===5){
  const rig=o.rig
  if(!rig.accents){
   rig.accents=[]
   rig.shell.traverse(n=>{
    if(n.isMesh&&['Hand-lined flames','Obsidian'].includes(n.material.name))rig.accents.push([n,n.material])
   })
  }
  // Factory flames have baked red pigment. A respray replaces the whole panel.
  const respray=carKit(o,index)[0]!==0
  for(const [part,original] of rig.accents)part.material=respray?paint:original
  if(special&&!rig.sills){
   rig.sills=group(rig.shell)
   for(const s of [-1,1]){
    box(rig.sills,0x66f5ff,.87*s,.193,0,.022,.014,2.38)
    halo(rig.sills,0x21cfee,.875*s,.029,0,.57,3.55,true).material.opacity=.43
   }
  }
  if(rig.sills)rig.sills.visible=special
 }
 paint.roughness=(index===3?.154:index===4?.175:.182)+value*.137;paint.clearcoat=1-value*.28
 wing.rotation.z=.173*value;wing.rotation.y=-value*.13;wing.position.y=(index===6?.7:1.08)-.115*value
 if(plate){plate.rotation.z=-value*.034;plate.position.z=index>=3?2.287:index===2?2.269:2.283-.021*value}
 lamp.emissiveIntensity=1.94-value*.61
 if(o.rig.shell.userData.stop6)Coachwork.wear(o.rig,value)
 o.rig.damage49?.fit()
}
const specs=[
 {name:'458 GT',color:'#d9edfb',limit:60.2,acc:12.9,drift:.89,armor:.91,turn:1.04,sound:1.06},
 {name:'458 Italia',color:'#f63531',limit:59.9,acc:18.7,drift:1.06,armor:1,turn:1.1,sound:1},
 {name:'Concept X',color:'#ffad14',limit:61.6,acc:11.3,drift:.79,armor:1.74,turn:.97,sound:.78},
 {name:'Lada Priora',color:'#384860',limit:57.5,acc:15.2,drift:1.28,armor:1.12,turn:1.22,sound:1.24},
 {name:'Tesla Roadster',color:'#13c5bf',limit:59.1,acc:19.55,drift:.94,armor:.78,turn:1.03,sound:1.48},
 {name:'Lowrider 64',color:'#bc77ff',limit:60.9,acc:14.4,drift:1.16,armor:1.29,turn:1.01,sound:.83},
 {name:'Antons Car',color:'#e90c10',limit:58.55,acc:16.7,drift:1.04,armor:.94,turn:1.16,sound:1.12}
]
let setup,impactDelay=0,garageOpen=false,wantsOnline=false
const studio=buildInspector(),showroom=buildShowroom(),displayKit=buildTuner(),controls=buildControls()
const models=Array(7).fill(null)
let collection,fleetEpoch=0,fleetFailed=false
FleetResources.keep(cube,plane,sphere,black,glass,chrome,ivory,glow,carbonTwill)
function retireCars(o,priOnly,retain){
 if(!o.cache)return
 for(const {car,rig} of Object.values(o.cache)){
  if(priOnly&&rig.index!==3)continue
  car.removeFromParent()
  FleetResources.release(car,rig.accents,retain)
  delete o.cache[rig.index]
  if(o.rig===rig)o.rig=null
 }
}
function mountCollection(next,priOnly=false){
 const retain=priOnly?null:FleetResources.replace(collection?.level)
 collection=next
 cockpit?.dispose();cockpit=null
 for(const id of [3,4,5])models[id]=next
 for(const o of [...fleet,...traffic]){
  const requested=o.choice,old=o.rig
  // Keep the displayed car while a newly selected binary is still loading.
  const id=models[requested]?requested:old?.index??requested
  const color=old?.paint.color.clone(),fire=o.fire?.visible
  retireCars(o,priOnly,retain)
  if(priOnly&&id!==3)continue
  selectCar(o,id)
  o.choice=requested
  if(!o.rig)continue
  if(!fleet.includes(o)&&color)o.rig.paint.color.copy(color)
  if(old&&old.index===id){
   const lock=o.rig.displayLock=o===hero?wheelAngle:old.displayLock||0
   const seated=o.rig.shell.userData.seat7,ring=o.rig.shell.userData.steering
   if(seated)seated.steer(lock)
   else if(ring)ring.rotation.z=lock*3.16*(ring.userData?.facesDriver?-1:1)
   if(o===hero){
    // Keep an in-progress pedal stroke when an optional pack arrives.
    for(const name of ['Brake','Accelerator']){
     const prior=old.shell.getObjectByName(name),pad=o.rig.shell.getObjectByName(name)
     if(prior&&pad)pad.rotation.x=prior.rotation.x
    }
   }
   if(old.ride12){
    // Retain spring energy across profile changes, without keeping the old meshes.
    o.rig.ride12={...old.ride12,wheels:rideState12(o.rig).wheels}
    const prior=old.shell.userData.flex12
    if(prior)o.rig.shell.userData.flex12?.value.copy(prior.value)
   }
   o.rig.shell.rotation.copy(old.shell.rotation)
   o.rig.shell.position.copy(old.shell.position)
   for(const [name,w] of Object.entries(o.rig.wheels)){
    const prev=old.wheels[name]
    if(prev){
     w.rotation.copy(prev.rotation);w.userData.hub.rotation.copy(prev.userData.hub.rotation)
     w.position.y+=prev.position.y-prev.userData.restRadius
     w.userData.patch12.value.copy(prev.userData.patch12.value)
     w.userData.load12.value=prev.userData.load12.value
     w.userData.lastRoad12=prev.userData.lastRoad12
     w.userData.roadX12=prev.userData.roadX12;w.userData.roadZ12=prev.userData.roadZ12
     w.userData.roll493=prev.userData.roll493
    }
   }
   if(old.shell.userData.age5)o.rig.shell.userData.pose?.(old.shell.userData.age5)
   if(o.rig.shell.userData.stop6)
    o.rig.shell.userData.stop6.value=old.shell.userData.stop6?.value??Number(o===hero&&brakeLightsOn())
   if(o.rig.shell.userData.stop5&&old.shell.userData.stop5)
    o.rig.shell.userData.stop5.value=old.shell.userData.stop5.value
   o.fire.visible=!!fire
  }
 }
 if(models[0]&&!traffic.length)populate()
 showFleetStatus()
 // A late download may complete after a quality change or the other
 // layer's installation. An earlier file can never replace the active set.
 if(!next.previewBase)for(const [slot,name]of [['trimPending','coach'],['cabinPending','cabins']]){
  const pending=next[slot]
  pending?.then(parts=>{
   if(collection?.[slot]!==pending||collection.previewBase)return
   if(!parts){delete collection[slot];return}
   const installed={...collection,[name]:parts}
   delete installed[slot]
   mountCollection(installed)
  })
 }
}
async function applyFleet(){
 const level=metro.quality,epoch=++fleetEpoch
 // A partial upgrade still reports the base fleet level. Restore that base
 // before checking the requested level, including a return to Low.
 if(collection?.previewBase)mountCollection(collection.previewBase,true)
 fleetFailed=false
 showFleetStatus()
 const current=()=>epoch===fleetEpoch
 async function install(q){
  // A manual upgrade after entering the game can reuse the Low shell.
  const early=r5Enabled&&q===2&&collection?.level===0
  // Don't rebuild twice when the full group follows from the local cache.
  // Never combine a High driver with a Low shell or a legacy car.
  let settled=false,partial
  function ready(lada,detail){
   if(settled||!lada.userData?.r5||!detail.userData?.r5)return
   partial=setTimeout(()=>{
    if(!current()||choice!==3||collection?.level!==0)return
    mountCollection({...collection,lada,detail,previewBase:collection},true)
   },80)
  }
  const next=await loadFleet(q,early?ready:null).finally(()=>{settled=true;clearTimeout(partial)})
  if(!current()||collection?.level===level)return
  mountCollection(next)
 }
 // A cold launch requests exactly the selected profile. On a manual
 // quality change, the installed collection stays live until replacement.
 if(collection?.level===level)return
 try{await install(level)}
 catch(e){
  if(!current())return
  console.warn('Fleet',e)
  fleetFailed=true
  showFleetStatus()
 }
}
$('worldDetail').addEventListener('change',()=>applyFleet())
// The whole garage is available at launch. A manual change of graphics
// can replace the current profile while the player continues to drive.
function showFleetStatus(){
 if(!garageOpen)return
 const changing=collection&&collection.level!==metro.quality
 $('modelTransfer').textContent=changing?(fleetFailed?'Сохранена прежняя детализация':'Меняем детализацию…'):''
}
function selectCar(o,id){
 if(!specs[id])id=0
 o.choice=id
 const parts=models[id]
 if(!parts||!collection||o.rig?.index===id)return
 // Only the first installation replaces the procedural placeholder.
 // Later changes must leave the traffic headlights attached to the vehicle.
 if(!o.cache){
  FleetResources.release(o)
  o.clear()
  o.cache={}
 }else if(o.rig)o.remove(o.cache[o.rig.index].car)
 if(o.cache[id]){
  let c=o.cache[id];o.add(c.car);o.rig=c.rig;o.fire=c.flames;wear(o,o.damage||0)
 }else equip(o,id,parts)
 o.fire.visible=false
}
function grid(start=false){
 selectCar(hero,choice)
 if(net){for(const r of rivals)selectCar(r.object,r.car)}
 else{
  const pair=start?nextOpponents(choice):duelSlots[choice]
  selectCar(red,pair[0]);selectCar(gold,pair[1])
 }
}
function choose(id,remember=true){
 choice=(id+specs.length)%specs.length
 if(remember)try{localStorage.setItem('midnight-model',String(choice))}catch{}
 prepareCar494(choice)
 selectCar(hero,choice)
 $('selection').textContent=(wantsOnline?'СЕТЬ':'ГАРАЖ')+'   /   0'+(choice+1)+'  —  0'+specs.length
 $('modelTitle').textContent=specs[choice].name
 showroom.display(choice);displayKit();showFleetStatus()
}
function garageView(online){
 if(bootMenu.loading)return
 if(!garageOpen){
  probeReady=false;probeFace=0
 }
 wantsOnline=online;garageOpen=true;document.body.classList.add('garage')
 $('raceGo').textContent=online?'В комнату':'На старт'
 // A comparison link leaves the saved car alone until the user picks one.
 choose(choice,requestedIndex<0);$('raceGo').focus({preventScroll:true})
}
function closeGarage(){
 if(garageOpen){probeReady=false;probeFace=0}
 studio.hide()
 garageOpen=false;document.body.classList.remove('garage')
 hero.visible=true;showroom.release();hero.rotation.y=-.55;hero.position.set(0,0,0)
}
$('raceGo').onclick=()=>{
 if(bootMenu.loading)return
 closeGarage();if(wantsOnline)openLobby();else begin()
}
$('garageBack').onclick=closeGarage
grid()
async function requestModel(id){
 if(!R.isWebGLRenderer||models[id]||id>=3&&id<=5)return
 const [name,ids]=id===6?['antons',[6]]:id===2?['concept',[2]]:['italia',[0,1]]
 const data=name===firstModel&&initialData
 if(data)initialData=null
 try{
  const bytes=await (data||modelData(name,'high'))
  if(!bytes)throw Error('Missing model: '+name)
  const parts=unpackCar(bytes)
  for(const {g} of parts)FleetResources.keep(g)
  for(const index of ids)models[index]=parts
  for(const o of fleet)if(ids.includes(o.choice))selectCar(o,o.choice)
  if(collection&&ids.includes(0)&&!traffic.length)populate()
 }catch(e){console.warn('Car model',name,e)}
}
// The first menu must be safe to use immediately, even on a cold High
// launch or if an opponent chooses a different car. Reuse successes on retry.
async function prepareGame(){
 if(!R.isWebGLRenderer)return
 await Promise.all([requestModel(1),requestModel(2),requestModel(6),applyFleet(),staging.ready])
 const ready=!!collection&&models.every(Boolean)
 await BootAssets.finish(ready)
 if(!ready)throw Error('Missing garage models')
 // Low has no metro mesh at the start. Upload the rock map here so the
 // first distant Okutama slope at 912 m doesn't stall the bridge pass.
 if(route9?.ready&&metro.quality===0&&stoneMap.image?.width>1)R.initTexture?.(stoneMap)
}
const clamp=(v,lo,hi)=>max(lo,min(hi,v)),damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
let rack=0,slip=0,yaw=0,wheelAngle=0,lateralSpeed=0,travel=0,bodyRoll=0,bodyPitch=0,chase=0,sliding=false,loadTransfer=0
const sprung=suspension42()
function resetChassis(){
 chassis48.reset()
 chassis48.demandF=chassis48.demandR=0
 sprung.reset()
 for(const c of Object.values(hero.cache||{}))if(c.rig.details){c.rig.details.mist.visible=false;c.rig.shell.position.y=0;c.rig.shell.rotation.set(0,0,0)}
 raised=false;shiftedAt=-10
 $('attack').removeAttribute('aria-pressed')
 flight=cooldown=0;for(let o of fleet){o.position.y=0;o.rotation.order="YXZ"}
 rack=slip=yaw=wheelAngle=lateralSpeed=travel=bodyRoll=bodyPitch=chase=loadTransfer=0;sliding=false
 for(const o of fleet){o.spinAt=0;o.rotation.x=o.rotation.z=0
 if(o.rig){o.rig.displayLock=0;releaseWheels12(o.rig);o.rig.shell.position.y=0;o.rig.shell.rotation.set(0,0,0);for(const w of Object.values(o.rig.wheels)){w.rotation.set(0,0,0);w.userData.hub.rotation.x=0}}}
}
function brakeLightsOn(){
 return !!(keys.Space||speed>=0&&(keys.KeyS||keys.ArrowDown)||speed<0&&(keys.KeyW||keys.ArrowUp))
}
function driveWheels(o,dist,turn,lift=0,dt=0,pivot=0){
 if(!o.rig)return
 const {wheels,shell,index}=o.rig
 o.rig.displayLock=turn
 const driver=shell.userData.driver11
 if(driver){
  if(mode==='play'){
   const near=o.position.x>=0?1:-1
   const ride=o.rig.ride12
   driver.racePose(clock,near,turn,o===hero?roadAccel:0,index===5?clamp(abs(ride?.lastSpeed??speed)/62,0,1):0,ride)
  }else driver.show(0,0,false)
 }
 if(shell.userData.seat7)shell.userData.seat7.steer(turn)
 else if(shell.userData.steering)shell.userData.steering.rotation.z=turn*3.16*(shell.userData.steering.userData?.facesDriver?-1:1)
 const base=index===3?(shell.userData.axleDistance||2.5):index===2?2.912:index===4?2.778:index===5?2.88:index===6?2.6312:2.651
 const delta=dist-(o.spinAt??dist);o.spinAt=dist
 const steer=Math.tan(turn),curve=steer/base
 for(const [name,w] of Object.entries(wheels)){
  const front=name.startsWith('wheel_f'),ratio=clamp(1-curve*w.position.x,.68,1.32)
  const path=front?Math.hypot(ratio,steer):ratio
  w.rotation.y=front?-Math.atan2(steer,ratio):0
  const hub=w.userData.hub
  const step=dt?rollPath12(o,w,delta,delta*path,dt,pivot):delta*path
  const radius=(w.userData.restRadius??w.position.y)-(w.userData.patch12?.value.w??0)
  // Retain full turns for high-speed, low-frame-rate replay. The 32-turn
  // window keeps Float32 samples precise even at the end of the last lap.
  w.userData.roll493=((w.userData.roll493??hub.rotation.x)-step/radius)%(64*pi)
  hub.rotation.x=(hub.rotation.x-step/radius)%(2*pi)
 }
 if(shell.userData.stop6&&o===hero)shell.userData.stop6.value=Number(brakeLightsOn())
 if((index===3||index===6)&&o===hero){
  const braking=brakeLightsOn()
  if(shell.userData.stop5)shell.userData.stop5.value=Number(braking)
  for(const m of shell.parent.userData.brakes)m.opacity=braking?1:.32
 }
 if(o===hero){shell.rotation.z=bodyRoll;shell.rotation.x=bodyPitch;shell.position.y=-abs(bodyRoll)*.095}
 else shell.rotation.z=turn*.15
 if(index===5)shell.position.y=lift
}
function dynamics(dt,steer,handbrake,gas,brake){
 const m=chassis48
 if(rules.servicing){
  speed=nitro=knock=roadAccel=roadVX=lateralSpeed=slip=rack=move=angle=yaw=chase=bodyRoll=bodyPitch=loadTransfer=0
  wheelAngle=approachLock493(wheelAngle,0,dt,7,2.4)
  m.reset();sliding=false;return
 }
 impactDelay=max(0,impactDelay-dt)
 if(impactDelay>0){gas=false;nitro=0}
 const cfg=setup,h=cfg.handling,prev=speed,v=max(0,speed),t=clamp(v/43,0,1)
 const progress=clamp((clock-shiftedAt)/.42,0,1)
 const high=choice===5?(raised?progress:1-progress):0
 const limit=cfg.limit-5*high,driftGrip=cfg.drift+.32*high
 const rate=steer?h.steer:h.center
 rack=damp(rack,steer,rate*(1-.12*high),dt)
 const power=clock<slowedUntil&&clock>=rivalAt+1.3?incomingPower:1
 const cap=speedCapB1(damage,power)
 const curve=(slope(d+3)-slope(d-3))/6
 const active=handbrake&&speed>9&&!flight
 m.slideTime=active?m.slideTime+dt:max(0,m.slideTime-3*dt)
 if(choice===3)m.turn(dt,active&&brake&&v>22&&v<48&&abs(steer)>.82&&abs(x)<4&&d<FINISH-110&&pitAt(d)===undefined,steer)
 const pivot=!!m.turnDir
 if(pivot){nitro=0;gas=false}
 const wet=wetness48(d,x,weatherAt(clock))
 m.film=max(0,m.film-dt*4.8)
 const loss=flight?0:surface48(d+1.3,x+1.3*sin(angle),wet,v,h,m)
 const cg=h.cg+.18*high
 // Body load lags the pedals. Lateral transfer unloads the inner tyres.
 const longitudinal=clamp(roadAccel*cg/53,-.32,.27)
 loadTransfer=damp(loadTransfer,flight?0:longitudinal,12+h.spring,dt)
 const sideLoad=abs(m.roll)
 const grip=roadGripB1(h,loss,m.film,v)
 const throttle=Number(!!gas&&!brake)
 m.land=max(0,m.land-dt*2.7)
 if(m.air&&!flight){
  const offAxis=clamp(abs(angle-move)*1.8+abs(move)*.82+abs(yaw)*.13,0,1)
  speed*=1-landingLossB1(offAxis)
  m.land=.38+.62*offAxis
 }
 m.air=!!flight
 const planted=grip*(1-.11*sideLoad-.27*m.land)
 m.front=planted*(1-loadTransfer*.52-.13*throttle*h.front*abs(rack)-.02*h.bias*Number(!!brake))
 m.rear=planted*(1+loadTransfer*.55-.12*throttle*(1-h.front)*abs(rack)+.034*h.bias*Number(!!brake))
 // The front/rear split limits both deceleration and combined cornering loads.
 const balance=clamp(.59+.032*h.bias,.48,.7)
 const stopping=h.brake*(balance*m.front+(1-balance)*m.rear)
 // Recover part of the actual coasting energy (J/kg). Spending it on
 // the next launch never adds nitro, or bypasses gearing and damage caps.
 const regen=!flight&&!gas&&!brake&&!nitro?h.regen*min(1,v/8):0
 const resistance=.55+.00185*speed*speed+(gas?0:1.55+regen)
 if(brake)nitro=0
 if(speed<0||(!speed&&brake)){
  speed=clamp(speed+dt*(brake?-7*power:gas?20:4),-8,0)
  if(d<=-12)speed=0
 }else{
  // Keep straight-line launch ratings; wet conditions tax driven wheels.
  const traction=tractionB1(h,loss,m.film)
  const engineForce=flight?0:pivot?-5.5:brake?-stopping:(nitro?nitroThrust(cfg.acc,v,grip):gas?cfg.acc:0)*power*traction
  speed=clamp(speed+dt*(engineForce-resistance-slideDragB1(active&&!pivot,m.slideTime,slip)),0,(limit+boostHeadroom)*cap)
  if(regen)m.energy=min(104,m.energy+regen*dt*.5*(speed+v)*.58)
  if(m.energy&&gas&&!brake&&!nitro&&!flight&&speed<limit*cap&&power===1){
   const next=min(limit*cap,speed+dt*2.4,Math.sqrt(speed*speed+2*m.energy))
   m.energy=max(0,m.energy-.5*(next*next-speed*speed))
   speed=next
  }
 }
 if(!nitro&&speed>limit*cap)speed=max(limit*cap,speed-23*dt)
 const magnitude=abs(speed)
 // Steering is relative to the tangent. Preserve the arcade lane assist;
 // spare lateral grip controls how quickly the driver can change that line.
 const demand=abs(curve)*v*v
 const reserve=clamp(1-.16*demand/(21*m.front),.68,1)
 const lock=1+.045*h.diff
 const pull=h.front*throttle*abs(rack)*.12*lock
 const desired=pivot?sin(m.pivot)*min(5,v*.23):rack*cfg.turn*min(10.3,speed*.46)*(active?.84:1)*(1-pull)*clamp(m.front,.71,1.07)
 const lateralLimit=(active?12:21)*m.front*reserve/Math.sqrt(h.inertia)*(brake?.77:1)
 const accel=flight?-2.3*lateralSpeed:clamp((desired-lateralSpeed)*(active?3.9:10.8)/h.inertia,-lateralLimit,lateralLimit)
 lateralSpeed=clamp(lateralSpeed+dt*accel,-magnitude*.52,magnitude*.52)
 if(!active&&!steer&&abs(lateralSpeed)<.035)lateralSpeed=0
 move=Math.asin(clamp(lateralSpeed/(speed<0?-max(.01,magnitude):max(.01,magnitude)),-.65,.65))
 const side=clamp(accel+curve*v*v,-32,32)
 m.roll=damp(m.roll,flight?0:clamp(side*cg/18,-1,1),(9+h.spring)/h.inertia,dt)
 // Rear breakaway, sustained power slide, counter-steer, then a small
 // opposite kick on abrupt re-grip. AWD helps pull the body back in line.
 const awd=1-abs(2*h.front-1)
 const torque=throttle*(1-h.front)*lock
 const demandRear=(abs(accel)*.74+min(14,demand)*.33+torque*abs(rack)*(choice===1?10:5))/(21*m.rear)
 // Sound only. Front utilisation and rear demand relative to available grip.
 m.demandF=flight?0:abs(accel)/max(.01,lateralLimit)
 m.demandR=flight?0:demandRear
 const powerSlide=choice===1?clamp((v-20)/13,0,1)*torque*clamp((abs(rack)-.63)*3,0,1):0
 const onset=clamp(max(powerSlide,(demandRear-.94)*(choice===0?5:2.3)),0,1)
 const tail=pivot?0:active?1:abs(rack)*onset*(choice===1?.49:.25)
 m.breakaway=damp(m.breakaway,flight?0:tail,(active?14:10)/h.inertia,dt)
 const oppose=steer*slip<-.04
 const force=driftGrip*(.53+.14*torque-.057*h.front*throttle+.028*h.diff-.018*h.bias+.12*(1-m.rear))
 const desiredSlip=pivot?.58*sin(m.pivot):m.breakaway*(force*rack+.17*move)*min(1,v/16)
 if(m.held&&!active&&abs(slip)>.28&&!flight)m.catch=-slip*clamp(abs(slip)*1.8-.4,.25,.84)*clamp(m.rear,.45,1.1)
 m.held=active
 m.catch=damp(m.catch,0,5.3,dt)
 const selfAlign=(active?3.7*driftGrip/Math.sqrt(h.inertia):h.recovery*(.76+.27*m.rear))*(oppose?1.65:1)*(1+.13*awd*throttle)
 slip=damp(slip,clamp(desiredSlip+m.catch,-.89,.89),flight?1.4:selfAlign,dt)
 // In the air steering can trim yaw, but cannot create tyre force.
 const target=move+(pivot?0:slip)+(flight?.34*rack:clamp(accel*.0028,-.063,.063))*min(1,speed/12)
 const yawTarget=clamp((target-angle)*(active?7.3:12),-2.65,2.65)
 yaw=damp(yaw,yawTarget,18/h.inertia,dt)
 angle=clamp(angle+(yaw+m.spin)*dt,-1.15,1.15)
 m.spin=damp(m.spin,0,4.6/h.inertia,dt)
 if(magnitude<.15){angle=move=slip=yaw=m.spin=m.catch=m.breakaway=0}
 sliding=abs(slip)>.105&&speed>7&&!flight
 wheelAngle=frontPose493(dt,steer,curve)
 bodyRoll=damp(bodyRoll,clamp(side*.0031,-.068,.068),8,dt)
 bodyPitch=damp(bodyPitch,clamp((speed-prev)/dt*.0017,-.043,.032),8,dt)
 chase=damp(chase,move*.55+slip*.13,h.camera,dt)
 const exit=slope(d+8+v*.46)-slope(d)
 m.look=damp(m.look,clamp(exit*.32+move*.16+angle*.047,-.145,.145)*t,h.camera,dt)
 m.wall=damp(m.wall,clamp((abs(x)-5.9)/1.94,0,1)*(x<0||pitAt(d)===undefined?1:0),9,dt)
 const step=max(-12-d,speed*cos(move)*dt*lineGainB1(curve,x,slip,flight))
 travel+=step/cos(move)
 const outward=flight?0:clamp(curve*speed*speed,-22,22)*.039*t*abs(slip)/max(.56,m.front)
 roadAccel=clamp((speed-prev)/dt,-36,27);roadVX=lateralSpeed-outward+knock
 x+=(lateralSpeed-outward)*dt;d+=step
}
function crash(strength,push,scrape=false,kind=scrape?'slide':'nose',z=scrape?0:-2,other=null,offset,point){
 const mass=kind==='wall'?1:bodyResponse48(choice,other?.choice)
 const {hit,keep,wear:loss}=collisionCostB1(strength,mass,setup.armor)
 chassis48.impact(choice,hit,push,z)
 sprung.impact(hit,push,kind,z,other,point)
 rules.hit();art.impact(hit,-Math.sign(push),scrape)
 hero.rig?.damage49?.contact(hit,push,z,kind,scrape,offset,other,point)
 damage=min(1,damage+loss)
 speed*=keep;knock+=push*(2.5*mass+hit*5.7);impactFlash=hit;combo=0;nitro=0
 wear(hero,damage);impactSound(hit,scrape,kind)
}
function botX(i){return drivers[i].x}
// Pooled meshes share the same trajectory as collision detection and audio.
const trafficRoot=group(city),traffic=[],trafficLane=[-2.67,5.94,1.56,-5.7,3.8,-1.23,6,-3.3]
const roadImages14=night14&&typeof roadFleet14==='function'?roadFleet14():null
const trafficRange=158,cruising=21
let lastCollision=-1,botTraffic=[-1,-1]
function resetTraffic(){
 contact492.reset()
 approaching.clear();lastPass=-1;lastCollision=-1;botTraffic=[-1,-1]
 for(const v of traffic){v.visible=false;v.num=-1;v.crashAt=-20}
}
function populate(){
 if(traffic.length)return
 // Canvas uses the same positions and impacts, without WebGL meshes.
 if(!R.isWebGLRenderer){
  for(let i=0;i<3;i++)traffic.push(group(trafficRoot))
  return
 }
 if(!collection||!models[0])return
 for(const [index,color] of [[3,0xb3bdc1],[1,0x961618],[4,0x3c5177]]){
  const o=group(trafficRoot);selectCar(o,index)
  o.rig.paint.color.set(color);o.visible=false;o.crashAt=-20
  for(const s of [-1,1]){
   const head=halo(o,0xc0eaff,s*.624,.566,-2.16,life50?1.49:1.9,life50?.786:1.17).material
   if(life50)head.opacity=.635
   ;(o.userData.beams49??=[]).push([head,Number(s>0),head.opacity])
   const pool=halo(o,0x9bdfff,s*.68,.056,-4.45,2,7,true).material
   pool.opacity=.8
   if(!o.userData.lightPools)o.userData.lightPools=[]
   o.userData.lightPools.push(pool)
  }
  traffic.push(o)
 }
}
function encounter(dt){
 populate()
 if(!traffic.length)return
 const near=trafficIndex(d),extent=1.95+.49*(chassis48.pivot?abs(sin(angle+chassis48.pivot)):abs(angle))
 for(const o of traffic)o.visible=false
 // A stopped wreck may no longer be in the moving spawn interval.
 // Maintain the same identity and draw the closest use of a pool slot.
 const candidates=[near-1,near,near+1,near+2]
 for(const [n,v] of approaching)if(v.wreck&&n<near-1)candidates.push(n)
 for(const n of candidates){
  if(n<0)continue
  const s=trafficAt(n),ahead=s-d,lane=trafficX(n),v=incomingCar(n)
  if(ahead< -26||ahead>196||!inTraffic(s))continue
  const o=traffic[n%3]
  if(o.visible&&o.num!==n&&abs(trafficAt(o.num)-d)<abs(ahead))continue
  if(n!==o.num){
   o.rig?.damage49?.reuse()
   o.num=n;o.choice=trafficModel48[n%3];o.crashAt=-20;o.spinAt=-s
   if(o.rig?.ride12){releaseWheels12(o.rig);o.rig.ride12=null}
  }
  if(v?.crashAt>=0){
   if(o.crashAt!==v.crashAt&&v.contact49){
    const c=v.contact49
    o.rig?.damage49?.contact(c.strength,c.kick,c.p.z,c.side?'slide':'nose',c.scrape,c.offset,fleet[c.target],c.p)
   }
   o.crashAt=v.crashAt;o.side=v.side
  }
  if(o.crashAt<0&&d>90&&abs(ahead)<20)rules.pass(n,ahead,abs(lane-x)-extent,4.38,!flight&&n!==lastCollision,lane-x)
  if(v?.wreck){
   o.visible=true
   put(o,s,lane,v.wreck.a)
  }else if(o.crashAt<0){
   o.visible=true;put(o,s,lane,pi-Math.atan2(v?.vx||0,trafficSpeed(n)))
  }
  o.rotation.x=-grade(s);driveWheels(o,-s,-(v?.vx||0)*.038,0,dt)
  sprung.rival(o,dt,trafficSpeed(n),-(v?.vx||0),0,0,false,false,0)
 }
}

function handleCars(dt,steer){
 wallCooldown=max(0,wallCooldown-dt);impactFlash=max(0,impactFlash-dt*1.55)
 for(let i=0;i<2;i++)contacts[i]=max(0,contacts[i]-dt)
 x+=knock*dt;knock*=Math.exp(-dt*5.2)
 const edge=pitSide(d),pit=pitAt(d)
 // Follow the flared rail while steering into the pits. An early turn
 // should not send the car bouncing back across the lane entrance.
 const approach=pit??pitStarts.find(a=>a>d&&a-d<14)
 if(speed>=0&&approach!==undefined&&!flight&&(steer>.2||x>9.45)&&d-approach<104){
  const pos=d-approach
  if(pos>0&&pos<64&&steer>.2&&x>=0){
   // From the centre lane, waiting for x > 4 lost most of the opening at
   // racing speed. Take up the gap progressively as the rack turns. No
   // forced change of lane on a tap, after release or across the divider.
   const target=min(edge-.15,12.4)
   const need=(11.35-x)/max(1,62-pos)
   const follow=x>4?min(14,speed*.46):0
   const catchUp=speed*clamp(need,0,.48)*clamp(rack*2.2,0,1)
   const assist=max(follow,catchUp)*dt*steer
   x+=clamp(target-x,0,max(0,assist-max(0,lateralSpeed)*dt))
  }
  // The same centre limit leaves less room for a long, yawed nose
  // on the flared pit approach. Check the actual outer front corner.
  const safe=x<5.4?edge:min(edge,x+shoulder492.outer(
   footprint492.pose(choice,X(d)+x,d,slope(d)+angle+chassis48.pivot,flight,wheelAngle),1).gap-.045)
  if(x>safe){
   // A driver already near the real rail must not snap half a metre
   // inward when the pit entry assist becomes active.
   x=max(safe,contact492.laneBefore()-dt*3.2);knock=min(0,knock)
   lateralSpeed=min(lateralSpeed,max(0,pitSide(d+1)-edge)*speed)
  }
 }
 // A narrowing exit steers the car back onto the road without a phantom
 // impact. Steering hard into the outer barrier still costs bodywork.
 if(pit!==undefined&&d-pit>112&&x>edge&&rack<.2){
  const closure=max(0,pitSide(d-1)-edge)*max(0,speed)
  x=max(edge-.06,contact492.laneBefore()-dt*(closure+3.2))
  lateralSpeed=min(0,lateralSpeed);knock=min(0,knock)
 }
 if(!net&&bot.length)driveRivals(dt)
 contact492.solve(dt,steer)
 encounter(dt)
 if(!net){
  for(let i=0;i<2;i++){
   const r=drivers[i]
   if(!r||r.release||bot[i]>=FINISH)continue
   nearPassDriver(i,r)
   if(!rules.servicing){
    const reach=abs(angle)+abs(r.yaw)
    rules.pass('car'+i,bot[i]-d,abs(r.x-x)-1.94-.8*reach,4.46-.51*reach,
     !airGap(flight,r.flight)&&!flight&&contacts[i]<=0,r.x-x)
   }
  }
 }
}
let ac,vol,motor,fxGain,sfx=true,gear=0,loops=[],movieGain,sound45
const movie=document.createElement('video')
movie.playsInline=true;movie.preload='none';movie.id='movie';movie.disablePictureInPicture=true
document.body.appendChild(movie)
const gate=group(city,X(FINISH),0,-FINISH)
gate.rotation.y=-slope(FINISH)
// Keep the truss around the 16:9 portal. Only the image spans the road.
const portalFrame=group(gate,0,0,0)
finishTruss(portalFrame)
portalFrame.scale.y=1
const portalVideo=new T.VideoTexture(movie)
portalVideo.colorSpace=T.SRGBColorSpace
let portalImage=null,portalPoster=null,portalEnabled=false,creditTaps=0
const portalScreen=panel(gate,sky,0,5.935,-.5,21.28,11.97)
portalScreen.visible=false
portalScreen.material.fog=false
portalScreen.material.toneMapped=false
const finishLamp=tex(1280,224,(g,w,h)=>{
 g.fillStyle='#101115';g.fillRect(0,0,w,h);g.fillStyle='#f8fbff'
 for(let i=0;i<5;i++)for(let j=0;j<5;j++)if((i+j)%2===0)for(const x of [16,1043])g.fillRect(x+44*i,2+44*j,44,44)
 g.font='italic 900 166px Arial';g.textAlign='center';g.fillText('FINISH',640,171)
})
const finishSign=panel(gate,finishLamp,0,7.02,.28,9.06,1.59)
ledGlass(finishSign)
$('creditsBox').addEventListener('close',()=>{creditTaps=0})
$('creditsTitle').onclick=()=>{
 if(portalEnabled||!$('creditsBox').open||++creditTaps!==5)return
 portalEnabled=true
 $('creditsTitle').classList.add('unlocked')
 portalFrame.scale.y=2;finishSign.position.y=14.04
 portalScreen.visible=true
 movie.poster='./osin.jpg'
 if(R.isWebGLRenderer){
  portalPoster=new T.TextureLoader().load(movie.poster)
  portalPoster.colorSpace=T.SRGBColorSpace
  portalScreen.material.map=portalPoster
 }else{
  portalImage=new Image();portalImage.src=movie.poster
 }
}
let inFilm=false,portalElapsed=0,hasPlayed=false,filmRequested=false
let filmDue=false,filmStall=0,filmTime=-1,playToken=0,refreshFilmUntil=0
let filmLinkedAt=Infinity,waitForOutput=false
// Arrive centred on the active screen from any driving camera. In
// particular, do not fly through its back before the HTML video takes over.
const screenEye=new T.Vector3(),screenAim=new T.Quaternion()
function portalCamera(f){
 let k=clamp((d-FINISH+75)/58,0,1)
 k=k*k*(3-2*k)
 const scale=clamp(C.aspect/(16/9),.55,1.15)
 const depth=11.8/scale,gap=max(0,FINISH-d-1.35)
 screenEye.set(0,5.935,depth-.5+gap).applyQuaternion(gate.quaternion).add(gate.position)
 // Once face-on, the gate's projection matches object-fit:contain.
 // Put the original media at that exact scale, bypassing street grading.
 // The first late frames still play on the physical screen.
 // A late decoder can begin playing after the car has stopped.
 // Put the same video on the aligned screen as soon as its clock moves.
 // Waiting another 160 ms can skip a picture at the switch from WebGL.
 const docked=R.isWebGLRenderer&&k===1&&hasPlayed&&movie.readyState>=2
  &&!movie.seeking&&movie.currentTime>0&&(inFilm||movie.currentTime>.16)
 movie.classList.toggle('onGate',!!docked)
 if(docked){
  movie.style.setProperty('--gate',depth/(depth+gap))
  movie.style.setProperty('--real',clamp((d-FINISH+17)/7,0,1))
 }
 C.position.lerp(screenEye,k)
 screenAim.copy(gate.quaternion)
 C.quaternion.slerp(screenAim,k)
 const angle=360/pi*Math.atan(5.985/depth*max(1,16/9/C.aspect))
 return f+(angle-f)*k
}
function releaseFilm(){
 movie.classList.remove('screening','onGate')
 if(movie.error)filmRequested=false
 else if(filmRequested&&movie.currentTime>0)movie.currentTime=0
}
function resetFilm(hold=false){
 playToken++;filmDue=false;filmStall=0;filmTime=-1
 waitForOutput=false;movie.pause();movie.muted=!sfx
 if(!hold||!movie.classList.contains('screening'))releaseFilm()
 inFilm=hasPlayed=false;portalElapsed=0
 gate.visible=false
 portalScreen.material.map=portalPoster||sky
}
function playPortal(){
 const token=++playToken
 refreshFilmUntil=performance.now()+160
 // WebKit may report a running context with no output clock. Starting
 // unmuted then freezes the video at 0, even after a later mute.
 if(ac?.state==='running'&&ac.currentTime===0&&performance.now()-filmLinkedAt>400){
  waitForOutput=true;movie.muted=true
 }
 movie.play().catch(err=>{
  if(token!==playToken||err.name!=='NotAllowedError'||!hasPlayed||paused)return
  movie.muted=true;movie.play().catch(()=>{})
 })
}
function startFilm(){
 if(!filmDue||hasPlayed||movie.error||movie.seeking||movie.readyState<2||paused&&!net)return
 // Bind the decoded frame even if the normal load event arrived late.
 // The same VideoTexture and HTML element run continuously through the cut.
 portalScreen.material.map=portalVideo
 hasPlayed=true;playPortal()
}
function showFilm(){
 movie.classList.remove('onGate')
 movie.classList.add('screening')
 if(movie.paused&&!movie.ended)playPortal()
}
movie.addEventListener('loadeddata',startFilm)
movie.addEventListener('canplay',startFilm)
movie.addEventListener('seeked',startFilm)
function approach(){
 if(d>FINISH/2){if(!patioRequested)loadPatio();crossing.prepare()}
 gate.visible=d>FINISH-(route10?.ready?356:240)
 if(!portalEnabled){
  if(d>=FINISH){done=clock;keys={};photo43.lock();photo43.show()}
  return
 }
 if(d>=FINISH-1600&&!filmRequested){
  filmRequested=true;movie.preload='auto';movie.src='./portal.mp4'
 }
 // When available, the still inside the arch is the decoded first
 // frame of the film. Only the 160 m cue can start its clock and audio.
 if(!hasPlayed&&!movie.seeking&&movie.readyState>=2)portalScreen.material.map=portalVideo
 if(d>=FINISH-160){filmDue=true;startFilm()}
 if(d<FINISH)return
 done=clock;photo43.lock();inFilm=true;portalElapsed=0;keys={}
 if(movie.ended||movie.duration-movie.currentTime<.3){
  playToken++;movie.pause();hasPlayed=false;movie.currentTime=0;startFilm()
 }
 state('portal');gold.visible=red.visible=false
}
function filmStep(dt){
 if(movie.error||movie.ended&&!movie.seeking){photo43.show();return}
 startFilm()
 const time=movie.currentTime
 filmStall=time===filmTime?filmStall+dt:0;filmTime=time
 if(filmStall>8){photo43.show();return}
 if(!hasPlayed||movie.seeking||movie.readyState<2)return
 portalElapsed+=dt
 if((portalElapsed>=.18||time>.18)&&!movie.classList.contains('screening'))showFilm()
}
movie.onended=()=>{if(inFilm&&movie.ended)photo43.show()}
$('skip').onclick=()=>{if(mode==='split')dinner();else if(mode==='portal')photo43.show()}
// Keep cosmetic randomness independent from the traffic and driving model.
let seed45=80703
function foleyRandom45(){return (seed45=seed45*48271%2147483647)/2147483647}
function bus(parent,volume=0){let a=ac.createGain();a.gain.value=volume;a.connect(parent);return a}
function noise(frequency,q,filter='bandpass'){
 const b=sound45?.hiss||ac.createBuffer(1,Math.ceil(ac.sampleRate*.61),ac.sampleRate)
 if(!sound45){
  const v=b.getChannelData(0)
  for(let i=0;i<v.length;i++)v[i]=foleyRandom45()*2-1
 }
 let src=ac.createBufferSource(),f=ac.createBiquadFilter(),amp=bus(motor)
 f.type=filter;f.frequency.value=frequency;f.Q.value=q;src.buffer=b;src.loop=true;src.connect(f);f.connect(amp);src.start()
 return {src,f,amp}
}
function transient(freq,end,duration,level,metal=false){
 if(!ac||!sfx)return
 const now=ac.currentTime,amp=bus(fxGain),src=metal?ac.createBufferSource():ac.createOscillator()
 const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=freq*2.7
 if(metal){let n=ac.createBuffer(1,Math.ceil(ac.sampleRate*duration),ac.sampleRate),arr=n.getChannelData(0);for(let i=0;i<arr.length;i++)arr[i]=foleyRandom45()*2-1;src.buffer=n;f.frequency.exponentialRampToValueAtTime(end,now+duration)}
 else{src.frequency.value=freq;src.frequency.exponentialRampToValueAtTime(end,now+duration)}
 src.connect(f);f.connect(amp);amp.gain.setValueAtTime(level,now);amp.gain.exponentialRampToValueAtTime(.0001,now+duration);src.start(now);src.stop(now+duration)
}
// One-second cells in street.mp3. Separate dry transients from reflected
// sound, with short, dark returns in the tunnel. All paths share mute.
let streetBank
let enginePan,otherEngine,loadLegacy494
function prepareCar494(id){
 if(!sound45)return
 if(Motor494.has(id))sound45.sampled.warm(id,true)
 else loadLegacy494?.()
}
// Split the two engines along the same bend as the cars. Do not pan
// the air, music or speech. Retire the one extra source on a skip too.
function partEngines(age,now){
 if(age<0||age>=7.2){
  if(otherEngine){
   const {source,level,pan}=otherEngine
   level.gain.setTargetAtTime(0,now,.019)
   source.onended=()=>{source.disconnect();level.disconnect();pan.disconnect()}
   source.stop(now+.12);otherEngine=null
  }
  if(abs(enginePan.pan.value)>.0001)enginePan.pan.setTargetAtTime(0,now,.028)
  return
 }
 const steer=clamp((age-2.6)/3.1,0,1)
 const spread=.14+.63*steer*steer*(3-2*steer)
 enginePan.pan.setTargetAtTime(-spread,now,.055)
 const model=rivalCar.choice
 if(!otherEngine){
  const recorded=Motor494.has(model)
  const clip=sound45.sampled.finale(model)
  if(recorded&&!clip)return
  if(!recorded&&!loops[3]){loadLegacy494?.();return}
  const pan=ac.createStereoPanner(),level=bus(pan)
  const source=ac.createBufferSource()
  source.buffer=clip?.buffer||loops[3].src.buffer;source.loop=true
  pan.connect(vol);source.connect(level);source.start()
  otherEngine={source,level,pan,clip}
 }
 const {source,level,pan,clip}=otherEngine
 const recede=clamp(1-age/7.2,0,1)
 pan.pan.setTargetAtTime(spread,now,.055)
 level.gain.setTargetAtTime((clip?.volume??.104)*Math.pow(recede,1.45),now,.084)
 if(clip)source.playbackRate.setTargetAtTime(clip.rate*(.78+.22*recede),now,.09)
 else source.playbackRate.setTargetAtTime(specs[model].sound*(1.32+.48*recede+.071*cos(age*1.77)),now,.09)
}
function streetSound(index,level,rate=1,pan=0,delay=0){
 if(!ac||!sfx||!streetBank)return false
 const at=ac.currentTime+delay,src=ac.createBufferSource(),gain=bus(fxGain,level)
 src.buffer=streetBank;src.playbackRate.value=rate
 const panner=ac.createStereoPanner()
 panner.pan.value=clamp(pan,-1,1)
 src.connect(panner);panner.connect(gain)
 src.start(at,index,.975)
 return true
}
let effects,skid,lastPass=-1,previousReport=-1,previousCrash=-1,slipLevel
// Isolated effects renders can have their own output context. Only an
// effect routed into the race mixer can share its acoustic space.
function effectsRoom453(){
 const field=sound45?.field
 return field&&field.transients.context===fxGain?.context?field:null
}
function playClip(id,level,rate,pan,delay=0){
 if(!ac||!sfx||!effects||level<=0)return
 const src=ac.createBufferSource(),stereo=ac.createStereoPanner()
 src.buffer=effects;src.playbackRate.value=rate
 stereo.pan.value=clamp(pan,-1,1)
 const dry=bus(fxGain,level)
 src.connect(stereo);stereo.connect(dry)
 // Send just the dry clip to the room, never the existing delayed copy.
 const room=effectsRoom453()
 if(!delay&&room)dry.connect(room.transients)
 src.onended=()=>{src.disconnect();stereo.disconnect();dry.disconnect()}
 src.start(ac.currentTime+delay,2*id,1.987)
}
function reportSound(i){
 const level=i?.9*max(0,1-abs((net?rivals[i-1].pose.d:bot[i-1])-d)/120):1.18
 if(level>.17)radio.duck(.23)
 const pan=i?clamp(((net?rivals[i-1].pose.x:botX(i-1))-x)/8,-.94,.94):-.32
 previousReport=(previousReport+1+Math.floor(foleyRandom45()*2))%3
 const rate=.945+foleyRandom45()*.11
 if(!effects){
  if(!streetSound(previousReport,level,rate,pan)&&ac&&sfx){
   transient(147,56,.19,.61);transient(4500,360,.105,.31,true)
  }
  return
 }
 playClip(5+previousReport,level,rate,pan)
 const tunnel=zone(d)===3
 playClip(5+previousReport,level*(tunnel?.34:.105)*(1-(effectsRoom453()?.impulse||0)),rate*.82,-pan,tunnel?.078:.147)
}
function impactSound(k,scrape=false,kind=scrape?'wall':'nose'){
 if(!ac||!sfx)return
 const side=clamp(-knock*.16,-.82,.82)
 // A short body-panel tick, sustained rail friction or a bass-heavy impact.
 if(scrape&&speed>6&&k<.52){
  radio.duck(.54)
  const rasp=noise(1720,2.4,'bandpass'),now=ac.currentTime
  rasp.amp.disconnect();const pan=ac.createStereoPanner()
  rasp.amp.connect(pan);pan.pan.value=side;pan.connect(fxGain)
  rasp.f.frequency.exponentialRampToValueAtTime(620,now+.46)
  rasp.amp.gain.setValueAtTime(.32+.28*k,now)
  rasp.amp.gain.exponentialRampToValueAtTime(.008,now+.56)
  rasp.src.stop(now+.58);playClip(4,.59,.79,side)
  return
 }
 radio.duck(k<.26?.13:.43)
 if(k<.26){
  transient(kind==='nose'?530:864,165,.095,.32)
  transient(2100,1200,.085,.29,true)
  return
 }
 transient(104,34,.41,.42+.36*k)
 const pan=clamp(-knock*.16,-.82,.82)
 const rate=1.13-.32*k+foleyRandom45()*.09
 if(!effects)return streetSound(3,.4+.7*k,rate,pan)
 previousCrash=(previousCrash+1+Math.floor(foleyRandom45()*2))%3
 playClip(kind==='slide'?4:previousCrash,.38+.74*k,rate,pan)
 if(k>.33)playClip(4,.3+k*.32,.7+foleyRandom45()*.28,-pan,.058)
 if(k>.52&&kind==='nose')playClip(3,k*.8,.92+foleyRandom45()*.13,pan,.077)
 if(zone(d)===3)playClip(previousCrash,.25*k*(1-(effectsRoom453()?.impulse||0)),rate*.84,-pan,.102)
}
function unlock(){
 if(!sfx||!window.AudioContext)return
 if(ac){if(ac.state!=='running')ac.resume().catch(()=>{});return}
 ac=bootMenu.audio||new AudioContext()
 const limiter=ac.createDynamicsCompressor()
 limiter.threshold.value=-12;limiter.ratio.value=5;limiter.attack.value=.002
 // Extremely short coincident transients can outrun the compressor.
 // Unity up to -4.4 dBFS, soft knee up to 0.84. Attenuate first so
 // WaveShaper never hard-clamps the incoming signal at +/-1.
 const ceiling=ac.createWaveShaper()
 const curve=new Float32Array(8193)
 for(let i=0;i<curve.length;i++){
  const sample=i/1024-4,a=abs(sample)
  curve[i]=a<=.6?sample:Math.sign(sample)*(.6+.24*Math.tanh((a-.6)/.24))
 }
 ceiling.curve=curve;ceiling.connect(ac.destination)
 limiter.connect(bus(ceiling,.25))
 vol=bus(limiter,.77);motor=bus(vol);fxGain=bus(vol,1);movieGain=bus(vol,1)
 sound45=createRaceAudio45(ac,motor,fxGain,vol)
 enginePan=sound45.motorPan
 ac.createMediaElementSource(movie).connect(movieGain)
 filmLinkedAt=performance.now()
 radio.createLocal(ac,vol,scenery);radio.sync()
 const clip=path=>scenery.then(()=>fetch('./sound/'+path)).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b))
 clip('foley.mp3').then(b=>effects=b).catch(()=>console.warn('Foley fallback'))
 clip('skid.wav').then(b=>{
  skid=ac.createBufferSource();skid.loop=true;skid.buffer=b;slipLevel=bus(sound45.road);skid.connect(slipLevel);skid.start()
 }).catch(()=>console.warn('Tyre fallback'))
 clip('street.mp3').then(b=>streetBank=b).catch(()=>console.warn('Street audio fallback'))
 let requested=false
 loadLegacy494=()=>{
  if(requested)return
  requested=true
  for(let i=0;i<6;i++)clip(i+(i?'_0':'')+'.wav').then(buf=>{
   const src=ac.createBufferSource(),gain=bus(sound45.legacy)
   src.buffer=buf;src.loop=true;src.connect(gain);src.start();loops[i]={src,gain}
  }).catch(()=>{})
 }
 prepareCar494(choice)
 ac.resume().catch(()=>{})
}
function soundIcon(){$('wave').setAttribute('d',sfx?'M16 8Q20 12 16 16M19 5Q26 12 19 19':'M16 9L22 15M22 9L16 15');$('sound').title=sfx?'Выключить звук':'Включить звук'}
$('sound').onclick=()=>{sfx=!sfx;if(sfx)unlock();else if(mode==='end')window.speechSynthesis?.cancel();movie.muted=!sfx||waitForOutput;if(ac)vol.gain.setTargetAtTime(sfx?.77:0,ac.currentTime,.018);soundIcon()}
soundIcon()
// Hidden tabs may stop requesting frames before mix() runs again.
document.addEventListener('visibilitychange',()=>{if(document.hidden){sound45?.updateDriver();sound45?.field?.reset()}})
addEventListener('pointerdown',unlock,true);addEventListener('keydown',unlock,true)
function mix(){
 if(!ac)return
 try{radio.sync()}catch(err){console.warn("Music",err)}
 const now=ac.currentTime
 if(waitForOutput&&now>0){waitForOutput=false;movie.muted=!sfx}
 const departure=mode==='split'&&storyStart!==null
 const age=departure?max(0,performance.now()/1000-storyStart):-1
 partEngines(age,now)
 sound45.update(departure,age,hasPlayed&&!movie.ended?.13:1)
 const film=inFilm?1.32:hasPlayed?.45+.87*clamp((d-FINISH+160)/115,0,1):0
 movieGain.gain.setTargetAtTime(film,now,.048)
}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
$('start').onclick=()=>garageView(false);$('family').onclick=()=>{done=0;wentApart=false;dinner()}
function pause(){
 if(mode!=='play')return
 paused=!paused
 $('pause').querySelector('h2').textContent=net?'Сетевая гонка продолжается':'Пауза'
 if(!net&&hasPlayed){
  if(paused){playToken++;movie.pause()}
  else if(!movie.ended)playPortal()
 }
 document.body.classList.toggle('paused',paused);keys={}
}
$('stop').onclick=$('resume').onclick=pause
const boostDuration=1.65
function boost(){if(mode==='play'&&!rules.servicing&&!impactDelay&&!paused&&clock>=0&&speed>=0&&fuel>=32&&!nitro){fuel-=32;nitro=boostDuration}}
$('boost').onclick=boost
onkeydown=e=>{
if(bootMenu.loading)return
if($('workshop').open||$('lobby').open||$('creditsBox').open||$('controls').open)return
if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
if(mode==='photo'){photo43.key(e);return}
if(e.code==='KeyM'||e.code==='KeyN'){
 if(!e.repeat){if(e.code==='KeyM')radio.toggle();else radio.next()}
 return
}
if(garageOpen&&studio.open){
 if(e.code==='Escape'){e.preventDefault();studio.toggle(false)}
 return
}
if(garageOpen&&e.target?.closest?.('#custom')&&['Space','Enter'].includes(e.code)){e.target.click();return}
if(garageOpen){if(e.code==='Tab')return;e.preventDefault();if(e.repeat)return
if(['ArrowUp','ArrowDown'].includes(e.code)||document.activeElement===$('turnCar')&&e.code.startsWith('Arrow')){
 showroom.nudge(['ArrowUp','ArrowRight'].includes(e.code)?1:-1);return
}
if(e.code==='Escape')closeGarage()
if(e.code==='ArrowRight'||e.code==='KeyD')choose(choice+1)
if(e.code==='ArrowLeft'||e.code==='KeyA')choose(choice-1)
if(e.code==='Enter'||e.code==='Space'){
 const focused=document.activeElement
 if(focused===$('garageBack'))closeGarage()
 else if(focused?.closest('#custom,header')||focused?.classList.contains('carArrow'))focused.click()
 else $('raceGo').click()
}
return}
if(mode==='play'&&(e.code==='Escape'||e.code==='KeyP')){
 e.preventDefault();if(!e.repeat)pause()
 return
}
if(paused)return
if(mode==='play'&&e.code==='KeyV'){
 e.preventDefault()
 if(!e.repeat&&!keys.KeyV&&!e.ctrlKey&&!e.metaKey&&!e.altKey)cycleCamera()
 keys.KeyV=1;return
}
keys[e.code]=1;if(e.repeat)return
if(mode==='home'&&['ArrowUp','ArrowDown'].includes(e.code)){(document.activeElement===$('online')?$('start'):$('online')).focus();return}
if(mode==='home'&&e.code==='Space'&&document.activeElement.tagName==='BUTTON'){document.activeElement.click();return}
if(e.code==='Enter'&&mode==='home'&&document.activeElement.tagName!=='BUTTON'&&document.activeElement.tagName!=='A'){e.preventDefault();garageView(false)}

if(e.code==='KeyE')ability()
if(e.code.startsWith('Shift'))boost()
if(e.code==='KeyR'&&mode==='play'&&!net)begin()
if(e.code==='Escape')menu()}
onkeyup=e=>keys[e.code]=0;onblur=()=>{keys={};setTimeout(()=>{if(mode==='play'&&!paused&&!net&&!document.hasFocus())pause()},75)}
document.querySelectorAll('[data-k]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1};b.onlostpointercapture=()=>keys[b.dataset.k]=0})
function put(o,s,l,a){
 o.position.set(X(s)+l,hill(s),-s);o.rotation.set(grade(s),-slope(s)-a,0,'YXZ')
}
function race(dt){
if(clock+dt>0)contact492.begin()
clock+=dt
if(net)for(const r of rivals)advanceRival(r,dt)
let steer=(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0),drift=keys.Space&&speed>9&&!flight,gas=keys.KeyW||keys.ArrowUp||controls.auto,brake=keys.KeyS||keys.ArrowDown
if(paused)steer=drift=gas=brake=0
else if(!steer)steer=controls.steer()
if(brake)gas=false
staging.signal(clock)
if(clock>0){
nitro=max(0,nitro-dt)
cooldown=max(0,cooldown-dt)
 if(flight){flight=min(1,flight+dt/1.64);if(flight>=1)flight=0}
 advanceTraffic(dt)
 if(net)raceAttacks()
 else{
  actBots(dt)
  const previousDodge=evadedAt
  dodge()
  if(previousDodge!==evadedAt)rules.evasion()
 }
 if(dt>0)dynamics(dt,steer,drift,gas,brake)
handleCars(dt,steer)
rules.finishJump()
rules.service()
if(sliding&&!rules.servicing){combo+=dt;points+=dt*speed*(1+Math.floor(combo));fuel=min(fuelLimit(choice),fuel+dt*13)
}else combo=max(0,combo-3*dt)

}
for(let u of smoke){if(u.position.y<0)continue;u.position.y+=dt*1.55;u.material.opacity=max(0,u.material.opacity-dt*.72);u.scale.setScalar(1+max(0,u.position.y-hill(-u.position.z))*2)}
layout(d);put(hero,d,x,angle+chassis48.pivot);fly(hero,flight);hero.fire.visible=nitro>0||flight>0;hero.fire.scale.z=1+Math.random()*.15
if(net)for(const {object:o,pose:q,out,latest} of rivals){
 o.visible=!out;put(o,q.d,q.x,q.a+q.pivot);fly(o,q.flight);o.fire.visible=!!q.n||!!q.flight
 const coasting=q.stale||q.recovering||q.service||!latest||!!q.finish
 if((coasting&&abs(q.speed)<.08)||abs(q.d-o.spinAt)>5)o.spinAt=q.d
 driveWheels(o,q.d,q.steer,q.lift,dt,q.pivot)
 const side=clamp(q.vx/max(abs(q.speed),1),-.7,.7)
 sprung.rival(o,dt,q.speed,q.vx,q.flight,q.lift||0,coasting,q.n,q.a-Math.asin(side),latest?.acc,latest?.ride48)
}
else for(const [i,b] of drivers.entries()){
 const o=fleet[i+1];put(o,bot[i],botX(i),b.yaw);fly(o,b.flight);o.fire.visible=clock>0&&(b.boostUntil>clock||!!b.flight)
}
$('call').textContent=clock< -3?'':clock<0?Math.ceil(-clock):clock<.78?'СТАРТ!':''
const signal=net?(rivals.some(r=>!r.out&&r.pose.stale)?'НЕТ СВЯЗИ':rivals.some(r=>r.out)?'СХОД':Math.round(session.rtt||0)+' мс'):''
$('place').textContent=positionNow()+' / '+(net?session.size:3)+'　КРУГ '+lapOf(d)+'/'+laps+'　'+Math.floor(min(d,FINISH))+' м　'+max(0,clock).toFixed(1)+' с　'+signal
$('score').textContent=Math.floor(points)+' ОЧКОВ';$('velocity').textContent=Math.round(abs(speed)*3.6);$('bar').style.width=clamp(d*100/FINISH,0,100)+'%'
const boostLabel='Нитро «За семью!». Зарядов: '+Math.floor(fuel/32)
if($('boost').ariaLabel!==boostLabel)$('boost').ariaLabel=boostLabel
document.body.classList.toggle('fast',nitro>0)
document.body.classList.toggle('waiting',clock<0)
driveWheels(hero,travel,wheelAngle,choice===5?hydraulicHeight(raised,clock-shiftedAt):0,dt,chassis48.pivot)
 const trackSteer=v=>2.65*(slope(v+2)-slope(v-2))/4
 if(!net){
  for(let i=0;i<2;i++){
   const car=fleet[i+1],b=drivers[i]
   const lift=b.car===5?hydraulicHeight(b.raised,clock-b.shiftedAt):0
   driveWheels(car,bot[i],trackSteer(bot[i])+b.steer,lift,dt)
   sprung.rival(car,dt,b.velocity,b.vx,b.flight,lift,false,b.boostUntil>clock,b.drift)
  }
 }
 sprung.step(dt)
 rubber12.step(dt)
 drift43.step(dt)
 burstFX()
 rules.hud()
 tokyo50?.step(dt)
 tape43.step(dt,drift43.stats)
 approach()
}
let startAt=0,last=performance.now(),audioWarning=false
function frame(now){let elapsed=(now-last)/1000,dt=min(.12,elapsed);last=now;if(mode==='play'&&(!paused||net)){let gap=max(0,min(.6,elapsed));if(net)clock=(now-startAt)/1000-gap;while(gap>0&&mode==='play'){let step=min(gap,1/60);race(step);gap-=step}}
if(mode==='photo')photo43.update(dt)
if(inFilm&&(!paused||net))filmStep(dt)
if(net)sendRace(session)
if(mode!=='home'||garageOpen&&hero.visible)camera(now/1000)
// Moving sound sources use this frame’s actor positions and camera.
if(ac){try{mix()}catch(err){if(!audioWarning)console.warn('Audio mix',err);audioWarning=true}}
instruments(now/1000);requestAnimationFrame(frame)}
const fx=document.createElement('canvas'),ctx=fx.getContext('2d')
fx.id='fx';document.body.appendChild(fx)
function instruments(t){
 const g=ctx,w=innerWidth,h=innerHeight,dpr=min(1.6,devicePixelRatio)
 if(fx.width!==Math.floor(w*dpr)||fx.height!==Math.floor(h*dpr)){fx.width=w*dpr;fx.height=h*dpr}
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h)
 if(mode==='photo'){photo43.paint(g,w,h);return}
 if(mode!=='play')return
 Damage49.draw(g,w,h)
 if(impactFlash>0){const vign=g.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,w*.56);vign.addColorStop(0,'#ff401000');vign.addColorStop(1,'#ff3714');g.globalAlpha=impactFlash*.61;g.fillStyle=vign;g.fillRect(0,0,w,h);g.globalAlpha=1}

 const touch=matchMedia('(pointer:coarse)').matches
 let r=min(w*.105,h*.119,116)*(view===1?.82:1),base=h-r-(touch?110:Math.max(51,r*.48)),mx=r+w*.038,px=w-mx
 if(choice===5&&view===1&&w<h)base=min(base,h*.655)
 function arc(x,y,r,a,b,c,k=2){g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=c;g.lineWidth=k;g.stroke()}
 function fill(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()}
 function text(s,x,y,size,c='#fff'){g.fillStyle=c;g.font='italic 900 '+size+'px Arial';g.textAlign='center';g.fillText(s,x,y)}
 function shape(c,...a){g.fillStyle=c;g.beginPath();for(let [x,y] of a)g.lineTo(x,y);g.closePath();g.fill()}
 function proj(s,z=1.55,y=.22){
  if(!R.isWebGLRenderer)return [w*.5+(s*1.41-angle*y*.6)*h*.07857,h*(.7925-y*.091-altitude(flight)*.07857)]
  let a=new T.Vector3(s,y,z).applyMatrix4(hero.matrixWorld).project(C)
  return [w*(1+a.x)/2,h*(1-a.y)/2]
 }
 if(view===1&&(!R.isWebGLRenderer||!cockpit))dashboard(g,w,h)
 art.paint(g,w,h,proj)
 drift43.paint(g,w,h,proj,base,r)
 // Live road map, oriented to the road tangent at the player.
 g.save();g.translate(mx,base);g.scale(r,r);fill(0,0,1,'#0c182ac7');g.save();g.beginPath();g.arc(0,0,.965,0,7);g.clip()
 g.rotate(-.43);g.lineWidth=.014;g.strokeStyle='#c2dfe550'
 for(let i=-4;i<5;i++){g.beginPath();g.moveTo(-2,i*.28+d%48/172);g.lineTo(2,i*.28+d%48/172);g.moveTo(i*.33,-2);g.lineTo(i*.33,2);g.stroke()}
 g.rotate(.43)
 let a=slope(d)
 const map=(v,l)=>{let dx=X(v)+l-X(d)-x,dz=v-d;return [(dx*cos(a)-dz*sin(a))/136,.32-(dz*cos(a)+dx*sin(a))/136]}
 g.beginPath();for(let v=d-148;v<min((FINISH+1),d+220);v+=2)g.lineTo(...map(v,0))
 for(let [c,k] of [['#070b15',.135],['#f6fcf0',.096],['#e1ff19',.058]]){g.strokeStyle=c;g.lineWidth=k;g.stroke()}
 for(const pit of pitStarts){
  if(pit+pitLength<d-120||pit>d+180)continue
  g.strokeStyle='#48ffed';g.lineWidth=.039;g.beginPath()
  for(let i=0;i<=176;i+=4)g.lineTo(...map(pit+i,pitOffset(pit+i)*3.2))
  g.stroke()
  const [u,v]=map(pit+88,20)
  fill(u,v,.088,'#38ffdc');text('+',u,v+.061,.19,'#001d22')
 }
 const riders=net?rivals.filter(r=>!r.out).map(r=>[r.pose.d,r.pose.x]):[[bot[0],botX(0)],[bot[1],botX(1)]]
 const colors=['#ff395b','#ffca26']
 for(const car of traffic)if(car.visible){const [tx,ty]=map(-car.position.z,car.position.x-X(-car.position.z));shape('#73f9ff',[tx-.042,ty-.04],[tx+.042,ty-.04],[tx,ty+.058])}
 const crossing=d<LAP?LAP:FINISH
 function marker(u,v,finish){
  g.save();g.translate(u,v)
  if(finish){
   g.fillStyle='#fff';g.fillRect(-.105,-.162,.017,.24)
   for(let i=0;i<4;i++)for(let j=0;j<3;j++){g.fillStyle=(i+j)%2?'#10101b':'white';g.fillRect(i*.052-.088,j*.05-.165,.053,.051)}
  }else{fill(0,0,.112,'#cfff24');text('2',0,.052,.155,'#08151a')}
  g.restore()
 }
 if(crossing-d<179)marker(...map(crossing,0),crossing===FINISH)
 for(let i=0;i<riders.length;i++){
  const [v,l]=riders[i],[cx,cy]=map(v,l),radius=Math.hypot(cx,cy),k=radius>.87?.87/radius:1
  const u=cx*k+(abs(v-d)<14?Math.sign(l-x||1)*.112:0)+(radius>.87&&riders.length>1?(i?.084:-.084):0),vv=cy*k
  fill(u,vv,.079,'#070d1d');fill(u,vv,.059,colors[i])
 }
 g.translate(0,.32);g.rotate(angle+chassis48.pivot);shape('#fff',[0,-.17],[.12,.12],[0,.065],[-.12,.12]);g.restore()
 arc(0,0,.98,0,2*pi,'#ccf6ffb0',.018)
 const ring=v=>pi*.55+pi*1.90*clamp(v/FINISH,0,1)
 arc(0,0,1.067,ring(0),ring(FINISH),'#091120',.085)
 if(d>0)arc(0,0,1.067,ring(0),ring(d),'#dfff2e',.047)
 marker(0,-1.06,false);marker(.23,1.037,true)
 for(let i=0;i<riders.length;i++){let q=ring(riders[i][0]);fill(1.067*cos(q),1.067*sin(q),.061,colors[i])}
 fill(1.067*cos(ring(d)),1.067*sin(ring(d)),.047,'white')
 text(districts[zone(d)],0,1.36,.16)
 g.fillStyle='#061320ed';g.fillRect(-1.07,-1.156,.767,.217);text('КРУГ '+lapOf(d)+'/'+laps,-.685,-1,.144,'#f5fcff')

 g.restore()
 // Gear and revs follow the same shift points as the engine mix.
 g.save();g.translate(px,base);g.scale(r,r)
 const gearIndex=min(5,Math.floor(abs(speed)/12))
 // Use the cabin's telemetry in the existing dial too. In particular
 // the single-speed Roadster stays in D all the way up to full speed.
 const cluster=(Motor494.has(choice)||hero.rig?.shell.userData.seat7)?readCluster():null
 const rpm=cluster?.rpm??(gearIndex?.36+.64*min(1,(speed-gearIndex*12)/12):min(1,abs(speed)/12))
 const start=.84*pi,sweep=1.32*pi
 const calibrated=cluster?.redline>0
 const rev=calibrated?start+.073+(sweep-.156)*cluster.rev/10000:start+sweep*(.08+.92*rpm)
 const warning=calibrated?cluster.redline*.95/10000:.7
 const cyan=nitro?'#eeff2a':'#42cdff',bottles=fuelLimit(choice)/32
 // The auxiliary quarter circle reads left to right, one segment per charge.
 const ax=-.96,ay=.86
 const hit=$('boost'),size=max(48,r*1.14)+'px'
 const left=px+(ax-.43)*r+'px',top=base+(ay-.41)*r+'px'
 if(hit.style.left!==left||hit.style.top!==top||hit.style.width!==size)
  Object.assign(hit.style,{left,top,width:size,height:size})
 fill(ax,ay,.13,'#0e1221');arc(ax,ay,.106,0,2*pi,cyan,.023)
 arc(ax,ay,.51,pi,1.5*pi,'#080d20cb',.97)
 arc(ax,ay,.845,pi,1.5*pi,'#7fa2d862',.21)
 for(let i=0;i<bottles;i++){
  const a=pi+i*pi*.5/bottles+.019,b=a+pi*.5/bottles-.038
  const p=clamp(fuel/32-i,0,1)
  arc(ax,ay,.83,a,b,'#12182bc9',.184)
  if(p>0)arc(ax,ay,.83,a,a+(b-a)*p,cyan,.16)
 }
 const glow43=clamp(1-(clock-drift43.stats.refill)*2.65,0,1)
 if(glow43&&fuel>0){
  g.save();g.globalAlpha=glow43
  arc(ax,ay,1.052,pi,pi+pi*.5*fuel/fuelLimit(choice),'#91ffdc',.064)
  g.restore()
 }
 arc(ax,ay,.99,pi,pi*1.5,'#3f6587',.033)
 arc(ax,ay,.99,pi,pi+pi*.5*fuel/fuelLimit(choice),cyan,.041)
 g.save();g.translate(ax-.21,ay-.33);g.rotate(-.25)
 g.fillStyle=cyan;g.fillRect(-.037,-.139,.074,.047)
 shape(cyan,[-.072,-.07],[-.04,-.11],[.04,-.11],[.072,-.07],[.072,.125],[-.072,.125])
 shape('#091024',[.031,-.072],[-.042,.016],[-.007,.016],[-.024,.085],[.042,-.011],[.007,-.011])
 g.restore()
 fill(0,0,1.047,'#080d1ce3');arc(0,0,1.025,start,start+sweep,'#ffffff3b',.045)
 arc(0,0,.883,start,start+sweep,'#395476',.198)
 if(choice!==4)arc(0,0,.883,start+sweep*warning,start+sweep,'#962f45',.198)
 arc(0,0,1.025,start,rev,nitro?cyan:'#fff',.063)
 for(let i=0;i<=10;i++){
  const a=start+.073+(sweep-.156)*i/10
  text(String(i),cos(a)*.885,sin(a)*.885+.048,.124,choice!==4&&i/10>warning?'#ffc9ca':'#e0ecff')
  arc(0,0,.974,a-.005,a+.005,'#e7eaff',.039)
 }
 arc(0,0,.776,0,pi*2,'#b2d8ecb5',.014)
 g.save();g.scale(1.16,1)
 g.font='900 .505px Arial, sans-serif';g.textAlign='center';g.fillStyle='white'
 g.fillText(String(cluster?.km??Math.round(abs(speed)*3.6)).padStart(3,'0'),0,.085,1.22)
 g.restore()
 text('км/ч',0,.256,.142,'#dae8fb')
 g.fillStyle=nitro?cyan:'#e1e9fa';g.fillRect(-.137,.34,.274,.293)
 const selector=cluster?cluster.gear.slice(-1):speed<0?'R':''+(gearIndex+1)
 text(selector,0,.573,.246,'#101528')
 g.restore()

}

const tokyo50=life50?buildTokyo50():null
menu();bootMenu.ready(prepareGame);requestAnimationFrame(frame)
// Project the same party meshes for machines without a WebGL context.
let paintedAt=-10,cachedParty
function paintParty(g,w,h){
 if(!cachedParty)cachedParty=document.createElement('canvas')
 const t=performance.now()/1000
 if(t-paintedAt<.2&&cachedParty.width===w&&cachedParty.height===h){g.drawImage(cachedParty,0,0);return}
 paintedAt=t;cachedParty.width=w;cachedParty.height=h
 const c=cachedParty.getContext('2d');c.drawImage(sky.image,0,0,w,h)
 C.updateMatrixWorld();table.updateMatrixWorld()
 const pv=new T.Matrix4().multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse)
 const tris=[],col=new T.Color(),light=new T.Vector3(-.25,.84,.48).normalize()
 table.traverse(o=>{
  if(!o.isMesh||o.material.transparent)return
  const m=new T.Matrix4().multiplyMatrices(pv,o.matrixWorld),geo=o.geometry,ps=geo.attributes.position,ns=geo.attributes.normal,ix=geo.index
  const matrix=new T.Matrix3().getNormalMatrix(o.matrixWorld)
  let pts=[],sh=[]
  for(let i=0;i<ps.count;i++){
   const v=new T.Vector3().fromBufferAttribute(ps,i).applyMatrix4(m)
   pts.push([(1+v.x)*w*.5,(1-v.y)*h*.5,v.z])
   sh.push(o.material.isMeshBasicMaterial?1:.46+.78*max(0,new T.Vector3().fromBufferAttribute(ns,i).applyNormalMatrix(matrix).dot(light)))
  }
  for(let j=0;j<(ix?.count||ps.count);j+=3){
   const ia=ix?ix.getX(j):j,ib=ix?ix.getX(j+1):j+1,ic=ix?ix.getX(j+2):j+2
   const a=pts[ia],b=pts[ib],d=pts[ic]
   if((b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])>-.5||a[2]>1||b[2]>1||d[2]>1)continue
   let color=col.copy(o.material.color).multiplyScalar((sh[ia]+sh[ib]+sh[ic])/3).getStyle()
   tris.push([a[2]+b[2]+d[2],a,b,d,color])
  }
 })
 c.fillStyle='#20182a';c.fillRect(0,h*.57,w,h)
 tris.sort((a,b)=>b[0]-a[0]);c.lineWidth=.6
 for(let [,a,b,d,color] of tris){
  c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(d[0],d[1]);c.closePath()
  c.fillStyle=c.strokeStyle=color;c.fill();c.stroke()
 }
 g.drawImage(cachedParty,0,0)
}

function renderer(){
 try{return new THREE.WebGLRenderer({antialias:true})}catch{}
 const domElement=document.createElement('canvas'),g=domElement.getContext('2d')
 return {domElement,setPixelRatio(){},setSize(w,h){domElement.width=w;domElement.height=h},render(){
 const w=domElement.width,h=domElement.height,home=mode==='home',cx=w*(home?.72:.5),y=h*.38
 if(mode==='split')return crossing.paint(g,w,h)
 g.drawImage(sky.image,0,0,w,h)
 if(mode==='end'){
  if(plateScene.image&&!sparePatio){
   const k=h/(8*Math.tan(36*pi/360)),{x,y}=background.scale
   g.drawImage(plateScene.image,(w-x*k)/2,(h-y*k)/2-background.position.y*k,x*k,y*k)
   staging.paintToast(g,w,h)
  }else if(sparePatio)paintParty(g,w,h)
  return
 }
 const dist=home?0:d,base=home?0:x
 function projection(z){let k=h*.55/(z+7);return [cx+k*(X(dist+z)-X(dist)-Math.tan(slope(dist))*z-base),y+5.25*k,k]}
 function polygon(c,...a){g.fillStyle=c;g.beginPath();for(let [x,y] of a)g.lineTo(x,y);g.closePath();g.fill()}
 g.fillStyle='#130d2d';g.fillRect(0,y,w,h)
 for(let z=160;z>=-2;z--){let [u,v,k]=projection(z),[m,b,l]=projection(z+1)
 function strip(a,c,color){polygon(color,[u+a*k,v],[u+c*k,v],[m+c*l,b],[m+a*l,b])}
 const extra=pitOffset(dist+z)
 strip(-10,10+extra,'#24203d')
 if(extra){
  strip(9+extra,9.3+extra,'#46ffe3')
  if(pitMedian(dist+z))strip(9.2,9.6,'#ffe43b')
 }
 for(let s of [-1,1]){strip(9*s,9.3*s,s>0?'#29edff':'#ff187b');if((z+Math.floor(dist))%6<3)strip(s*3,s*3.1,'#c7c7ec')
 if((z+Math.floor(dist)-14)%18===0){let a=u+10*k*s
 g.drawImage(wins.image,s>0?a:a-11*k,v-28*k,11*k,28*k)
 }}
 const i=((z+Math.floor(dist)-40)/48)%campaigns.length
 if(Number.isInteger(i)&&i>=0&&i<campaigns.length){
  const [bu,bv,bk]=projection(z)
  const pic=fittedPoster(i).image,tw=pic.width/pic.height>2?9.6:4,th=tw*pic.height/pic.width
  g.drawImage(pic,bu+(9.5*sideAt(i)-tw/2)*bk,bv-(th+2.85)*bk,bk*tw,bk*th)
 }
 }
 if(!home&&gate.visible&&d<=FINISH){
  const [u,v,k]=projection(FINISH-d)
  const frame=movie.readyState>=2&&hasPlayed?movie:portalImage
  if(frame&&(frame===movie||frame.naturalWidth))g.drawImage(frame,u-10.64*k,v-11.97*k,21.28*k,11.97*k)
  g.fillStyle='#74808a';g.fillRect(u-10.65*k,v-(portalEnabled?12.3:6.15)*k,21.3*k,.16*k)
  g.drawImage(finishLamp.image,u-4.53*k,v-(finishSign.position.y+.795)*k,9.06*k,1.59*k)
 }
 function auto(z,l,a,c,n,hurt=0,airborne=0){
 if(z< -2||z>145)return
 let [u,v,k]=projection(z);g.save();g.translate(u+l*k,v);const air=airborne||(!home&&z===0&&l===base?flight:0);if(air){g.translate(0,-k*altitude(air));g.rotate(2*pi*air)}g.scale(k*(home?1.47:1),k*(home?1.47:1));g.transform(1,0,a*.6,1,0,0)
 g.shadowColor=n?'cyan':'#aa43ff';g.shadowBlur=22;g.fillStyle='#09091c';g.fillRect(-1.48,-.58,2.96,.6);g.shadowBlur=0
 polygon(c,[-1.54,-.22],[-1.54,-1.05],[-.92,-1.72],[.92,-1.72],[1.54,-1.05],[1.54,-.22])
 polygon('#181538',[-1.2,-1.13],[-.85,-1.63],[.85,-1.63],[1.2,-1.13])
 g.fillStyle='#101027';g.fillRect(-1.63,-1.16,3.26,.105);g.fillRect(-1.45,-.91,2.9,.45)
 g.fillStyle='white';g.fillRect(-.3,-.56,.6,.23)
 for(let s of [-1,1]){for(let r of [.8,1.19]){g.beginPath();g.arc(s*r,-.69,.13,0,7);g.lineWidth=.06;g.strokeStyle='#ff183d';g.shadowBlur=12;g.shadowColor='red';g.stroke()}
 if(hurt){g.fillStyle='rgba(16,18,21,'+hurt*.81+')';g.fillRect(-1.43,-.97,2.86,.8);g.strokeStyle='#c2b9ae';g.lineWidth=.017;for(let i=0;i<12*hurt;i++){g.beginPath();g.moveTo(-1.3+i*.2,-.63);g.lineTo(-1.17+i*.2,-.23);g.stroke()}}
 if(n)polygon('#50ffff',[s,-.26],[s+.22,-.26],[s+.12,.45])}g.restore()}
 if(!home){
 for(const car of traffic)if(car.visible)auto(-car.position.z-d,car.position.x-X(-car.position.z),0,'#cadaee',false)
 if(net){for(const {pose:q,object:o,out} of rivals)if(!out)auto(q.d-d,q.x,q.a+q.pivot,'#'+paintHex(o,o.choice).toString(16).padStart(6,'0'),q.n,q.damage,q.flight)}else bot.forEach((v,i)=>auto(v-d,botX(i),drivers[i].yaw,specs[i?gold.choice:red.choice].color,drivers[i].boostUntil>clock,botHit[i],drivers[i].flight))
 if(clock<0){g.font='54px sans-serif';g.fillText('🏁',cx-60,y+30)}}
 if(home||view!==1)auto(0,base,home?hero.rotation.y:angle+chassis48.pivot,'#'+paintHex(hero,choice).toString(16).padStart(6,'0'),!home&&nitro,damage)
 if(!home&&choice===3&&burstAge()<3.64&&pushImage.naturalWidth)g.drawImage(pushImage,cx-h*.205,y+h*.268,h*.104,h*.104)
 }}
}
