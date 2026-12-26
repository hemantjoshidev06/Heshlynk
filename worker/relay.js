// Only public assets are bundled. Secrets carried in the invite fragment stay in the browser.
const headers={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' data:; media-src data:; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
 'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
 'Permissions-Policy':'camera=(), microphone=(self), geolocation=()',
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
 'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'
};
const json=(value,status=200)=>Response.json(value,{status,headers});
const fail=(code,error)=>json({error},code);
const minute=60000;
const pack=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const token=(n=32)=>pack(crypto.getRandomValues(new Uint8Array(n)));
const hash=async text=>pack(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
const validKey=k=>typeof k==='string'&&/^B[A-Za-z0-9_-]{86}$/.test(k);
const validData=(v,max)=>typeof v==='string'&&v.length>=40&&v.length<=max&&!/[^A-Za-z0-9_-]/.test(v);
const closed=()=>fail(410,'Chat closed or expired.');
const denied=()=>fail(403,'This session has ended.');

async function run(request,db){
 const url=new URL(request.url);
 if(['GET','HEAD'].includes(request.method)){
  const path=url.pathname==='/'?'/index.html':url.pathname;
  if(!Object.hasOwn(assets,path))return fail(404,'Page unavailable.');
  const type=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
  return new Response(request.method==='HEAD'?null:assets[path],{headers:{...headers,'Content-Type':type+'; charset=utf-8'}});
 }
 const h=request.headers;
 if(request.method!=='POST'||url.pathname!=='/room'||h.get('content-type')!=='application/json'||
  (h.has('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin')||
  (h.has('origin')&&h.get('origin')!==url.origin))return fail(403,'Request blocked.');
 if(Number(h.get('content-length'))>1800000)return fail(413,'Attachment too large.');
 let q;
 try{
  const reader=request.body.getReader(),decoder=new TextDecoder();let raw='',length=0;
  while(true){
   const {done,value}=await reader.read();if(done)break;
   if((length+=value.length)>1800000){await reader.cancel();return fail(413,'Attachment too large.')}
   raw+=decoder.decode(value,{stream:true});
  }
  q=JSON.parse(raw+decoder.decode());
  if(!q||typeof q.op!=='string')throw Error();
 }catch{return fail(400,'Invalid request.')}
 const sql=(s,...p)=>p.length?db.prepare(s).bind(...p):db.prepare(s);
 const t=Date.now();
 if(q.op==='create'||Math.random()<.008){
  await db.batch([sql('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires<=? LIMIT 8)',t),
   sql('DELETE FROM quotas WHERE expires<=?',t)]);
 }
 if(q.op==='create'){
  if(!validKey(q.key))return fail(400,'Invalid key.');
  const bucket=await hash(Math.floor(t/minute)+'/'+(h.get('cf-connecting-ip')||'preview'));
  const quota=await sql('INSERT INTO quotas(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count',bucket,t+minute).first();
  if(quota.count>18)return fail(429,'Try again in a minute.');
  const id=token(16),auth=token();
  const result=await sql('INSERT INTO rooms(id,owner_token,owner_key,created,expires) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM rooms)<80',id,await hash(auth),q.key,t,t+30*minute).run();
  if(!result.meta.changes)return fail(503,'All chats are busy. Try later.');
  return json({id,auth});
 }
 if(typeof q.id!=='string'||!/^[-_a-zA-Z0-9]{22}$/.test(q.id))return closed();
 const id=q.id;
 const r=await sql('SELECT * FROM rooms WHERE id=? AND expires>?',id,t).first();
 if(!r)return closed();
 if(q.op==='join'){
  if(!validKey(q.key)||q.key===r.owner_key)return fail(400,'Invalid key.');
  const auth=token();
  const change=await sql('UPDATE rooms SET guest_token=?,guest_key=? WHERE id=? AND guest_token IS NULL AND opened=0',await hash(auth),q.key,id).run();
  return change.meta.changes?json({auth,peer:r.owner_key}):fail(409,'This invitation is already in use.');
 }
 if(typeof q.auth!=='string'||q.auth.length!==43)return denied();
 const auth=await hash(q.auth),host=auth===r.owner_token;
 if(!host&&auth!==r.guest_token)return denied();
 if(q.op==='leave'){
  if(host)await sql('DELETE FROM rooms WHERE id=?',id).run();
  else await db.batch([
   sql('UPDATE rooms SET guest_key=NULL,guest_token=NULL WHERE id=? AND opened=0 AND guest_token=?',id,auth),
   sql('DELETE FROM rooms WHERE id=? AND opened=1 AND guest_token=?',id,auth)]);
  return json({});
 }
 if(q.op==='approve'&&host&&r.guest_key&&q.peer===r.guest_key){
  const result=await sql('UPDATE rooms SET opened=1,expires=MIN(created+?,?) WHERE id=? AND guest_key=? AND guest_token=? AND opened=0',480*minute,t+30*minute,id,q.peer,r.guest_token).run();
  if(result.meta.changes)return json({});
 }
 if(q.op==='poll'){
  const mine=host?'owner_ack':'guest_ack';
  if(r.opened&&q.receipt!==r[mine]&&validData(q.receipt,250))
   await sql('UPDATE rooms SET '+mine+'=? WHERE id=? AND opened=1',q.receipt,id).run();
  const after=Number.isSafeInteger(q.after)?q.after:0;
  let messages=[],more=false;
  if(r.opened){
   const rows=await sql('SELECT seq,size FROM events WHERE room=? AND seq>? ORDER BY seq LIMIT 201',id,after).all();
   let budget=2400000,last=after;
   for(const item of rows.results){
    budget-=item.size;
    if(budget<0){more=true;break}
    last=item.seq;
   }
   if(last>after){
    const data=await sql('SELECT seq,sender,sent,payload FROM events WHERE room=? AND seq>? AND seq<=? ORDER BY seq',id,after,last).all();
    messages=data.results.map(m=>({seq:m.seq,host:!!m.sender,time:m.sent,data:m.payload}));
   }
  }
  return json({peer:(host?r.guest_key:r.owner_key)||undefined,receipt:host?r.guest_ack:r.owner_ack,open:!!r.opened,
   remaining:r.expires-t,messages,more});
 }
 if(q.op==='send'&&r.opened){
  if(!validData(q.data,1750000))return fail(400,'Invalid envelope.');
  const recent=await sql('SELECT count(*) AS n FROM events WHERE room=? AND sender=? AND sent>?',id,+host,t-3000).first();
  if(recent.n>=6)return fail(429,'Wait a few seconds before sending.');
  const out=await db.batch([
   sql('INSERT INTO events(room,sender,sent,payload,size) SELECT id,?,?,?,? FROM rooms WHERE id=? AND opened=1 AND expires>? RETURNING seq',+host,t,q.data,q.data.length,id,t),
   sql('UPDATE rooms SET expires=MIN(created+?,?) WHERE id=? AND expires>?',480*minute,t+30*minute,id,t),
   sql('DELETE FROM events WHERE room=? AND seq IN (SELECT seq FROM (SELECT seq,ROW_NUMBER() OVER (ORDER BY seq DESC) AS n,SUM(size) OVER (ORDER BY seq DESC) AS bytes FROM events WHERE room=?) WHERE n>200 OR bytes>8000000)',id,id)
  ]);
  return out[0].results.length?json({seq:out[0].results[0].seq}):closed();
 }
 return fail(409,'Chat state changed. Try again.');
}
export default {async fetch(request,env){
 try{return await run(request,env.DB)}
 catch{return fail(503,'Relay unavailable. Please try again shortly.')}
}};
