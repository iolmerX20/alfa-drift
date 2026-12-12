function json(data:object){return Response.json(data,{headers:{'cache-control':'no-store'}})}
export async function room(req:Request,db:D1Database){
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length'))>2000)return new Response(null,{status:400})
 const data=await req.json<any>(),now=Date.now()
 const {id,action,code}=data
 if(!/^[a-f0-9]{32}$/.test(id)||typeof id!=='string')return json({error:'Неверный ID'})
 if(action==='create'){
  const name=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('')
  await db.batch([db.prepare('DELETE FROM races WHERE t0 < ?').bind(now-180000),db.prepare('INSERT INTO races(code,u0,t0) VALUES(?,?,?)').bind(name,id,now)])
  return json({code:name,slot:0})
 }
 if(typeof code!=='string'||!/^[A-Z2-9]{6}$/.test(code))return json({error:'Проверь код комнаты'})
 if(action==='join'){
  const r=await db.prepare('UPDATE races SET u1=?,t1=? WHERE code=? AND u1 IS NULL AND t0>? AND u0<>? RETURNING code').bind(id,now,code,now-30000,id).first()
  return r?json({code,slot:1}):json({error:'Комната занята или закрыта. Проверь код.'})
 }
 const i=data.slot===1?1:0,j=1-i
 if(action==='exit'){
  await db.prepare('DELETE FROM races WHERE code=? AND u'+i+'=?').bind(code,id).run()
  return json({ok:true})
 }
 const num=(v:unknown,limit:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(-limit,Math.min(limit,v)):0
 const state=JSON.stringify({
  vz:typeof data.vz==='number'?num(data.vz,85):undefined,
  vx:typeof data.vx==='number'?num(data.vx,15):undefined,
  acc:num(data.acc,36),yaw:num(data.yaw,2.2),
  burst:data.car===3&&data.burst?{at:num(data.burst.at,86400),hit:!!data.burst.hit}:null,flight:Math.max(0,num(data.flight,1)),steer:num(data.steer,.65),car:Math.min(4,Math.max(0,Math.floor(num(data.car,4)))),speed:num(data.speed,85),time:num(data.time,86400),damage:Math.max(0,num(data.damage,1)),hit:data.hit?{id:num(data.hit.id,100000),power:Math.max(0,num(data.hit.power,1)),kick:num(data.hit.kick,1)}:null,d:num(data.d,6401),x:num(data.x,9),a:num(data.a,1),n:!!data.n,finish:num(data.finish,86400),round:num(data.round,100000)})
 const ready=Math.floor(num(data.ready,100000))
 const row=await db.prepare(`UPDATE races SET t${i}=?,s${i}=?,a${i}=CASE WHEN r${i}<? THEN ? ELSE a${i} END,r${i}=max(r${i},?) WHERE code=? AND u${i}=? RETURNING t${j} as seen,s${j} as rival,r0,r1,a0,a1`).bind(now,state,ready,now,ready,code,id).first<any>()
 if(!row||row.seen&&now-row.seen>30000)return json({error:'Соперник вышел. Создай новую комнату.'})
 return json({now:Date.now(),connected:!!row.seen,round:Math.min(row.r0,row.r1),start:Math.max(row.a0,row.a1)+3600,otherReady:row['r'+j],rival:JSON.parse(row.rival||'null')})
}
