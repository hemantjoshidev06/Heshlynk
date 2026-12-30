const security={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 'Permissions-Policy':'microphone=(self), camera=(self), geolocation=()','X-Frame-Options':'DENY'
};
const result=(o,status=200,extra={})=>o instanceof Response?o:Response.json(o,{status,headers:{...security,...extra}});
const enc=new TextEncoder(), day=86400000;
const pack=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const random=(n=24)=>pack(crypto.getRandomValues(new Uint8Array(n)));
const hash=async s=>pack(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const assert=(ok,msg='Access denied',status=403)=>{if(!ok)throw Object.assign(new Error(msg),{status})};
const check=(ok,msg='Invalid request')=>assert(ok,msg,400);
const str=(s,n)=>typeof s==='string'&&s.length<=n;
const cipher=(s,n=18000)=>str(s,n)&&s.length>36&&!/[^a-zA-Z0-9_-]/.test(s);
const initialPrefs={last:'nobody',online:'nobody',read:false,typing:false};
const getPrefs=row=>JSON.parse(row.prefs);
const allowed=(value,contact)=>value==='everyone'||(contact&&value!=='nobody');
const text=(v,n)=>String(v||'').trim().slice(0,n);
const same=(x,y)=>{let d=x.length^y.length;for(let i=0;i<x.length;i++)d|=x.charCodeAt(i)^y.charCodeAt(i);return !d};
async function passwordHash(proof,id){
 check(cipher(proof,43)&&proof.length===43,'Invalid sign-in');
 const k=await crypto.subtle.importKey('raw',enc.encode(proof),'PBKDF2',false,['deriveBits']);
 return pack(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(id),iterations:100000},k,256));
}
function profile(row,contact=false){
 const p=getPrefs(row);
 return {id:row.id,name:row.name,handle:row.handle,pub:contact?row.pub:undefined,
  mood:contact?text(p.mood,24):'',photo:allowed(p.photo,contact)?row.photo:'',bio:allowed(p.bio,contact)?row.bio:'',
  seen:allowed(p.last,contact)&&Date.now()-row.seen>65000?row.seen:0,
  online:allowed(p.online,contact)&&Date.now()-row.seen<65000};
}
function self(row){return {aliasEnabled:!!row.alias_hash,recovery:!!row.rescue_hash,verified:!!row.verified,id:row.id,handle:row.handle,email:row.email,name:row.name,pub:row.pub,photo:row.photo,bio:row.bio,subscribed:!!row.subscribed,nativeAlerts:row.via_android===2,prefs:getPrefs(row)}}
// D1 owns authorization, idempotency and object lifecycle. R2 receives only ciphertext.
// Each upload uses a unique staging key, so a failed retry cannot remove the winner.
// Limits apply only to outstanding encrypted files. Local disk stays bounded too.
function fileLimits(local){
 const MiB=1024*1024;
 return {userLimit:2048*MiB,relayLimit:4096*MiB};
}
const pieceBytes=3*1024*1024;
function pieceLength(size,index){
 check(Number.isSafeInteger(size)&&size>5*1024*1024&&size<=500*1024*1024,'Choose a file up to 500 MiB.');
 const n=Math.ceil(size/pieceBytes);
 check(Number.isInteger(index)&&index>=0&&index<n);
 // IV + GCM tag on every part, wrapped file key only on the last part.
 return Math.min(pieceBytes,size-index*pieceBytes)+28+(index===n-1?73:0);
}
async function uploadPiece(db,env,id,q,t){
 const bytes=pieceLength(q.uploadSize,q.uploadPart),length=Math.ceil(bytes*4/3);
 check(q.nonce&&cipher(q.file,length)&&q.file.length===length);
 assert(env.BUCKET,'Large file storage unavailable.',503);
 if(q.uploadPart===0)await cleanup(db,env.BUCKET);
 const object=await stageFile(db,env.BUCKET,id,q.file,t,env.LOCAL);
 assert(await db.prepare('UPDATE file_relay SET staged=2,expires=? WHERE object_key=? AND owner=? AND staged=1 AND bytes=? RETURNING object_key').bind(t+2*3600000,object,id,bytes).first(),'Upload incomplete.',409);
 return {object};
}
// Consolidate only this sender's unclaimed parts. The single resulting row
// follows the same quota, ack, expiry and deletion paths as a legacy file.
async function combineFile(db,id,{size,keys},t){
 pieceLength(size,0);
 check(Array.isArray(keys)&&keys.length===Math.ceil(size/pieceBytes)&&new Set(keys).size===keys.length&&
  keys.every(k=>typeof k==='string'&&/^relay\/[a-f0-9-]{36}$/.test(k)));
 const where='owner=? AND staged=2 AND expires>? AND object_key IN (SELECT value FROM json_each(?))';
 const args=[id,t,JSON.stringify(keys)];
 const rows=await db.prepare('SELECT object_key,bytes FROM file_relay WHERE '+where).bind(...args).all();
 const sizes=new Map(rows.results.map(r=>[r.object_key,r.bytes]));
 assert(keys.every((key,i)=>sizes.get(key)===pieceLength(size,i)),'Upload expired or incomplete.',409);
 const object=JSON.stringify({size,keys,token:crypto.randomUUID()});
 const [claim]=await db.batch([
  db.prepare('INSERT INTO file_relay(object_key,owner,bytes,expires) SELECT ?,?,sum(bytes),? FROM file_relay WHERE '+where+' HAVING count(*)=? RETURNING object_key')
   .bind(object,id,t+15*60000,...args,keys.length),
  db.prepare('DELETE FROM file_relay WHERE '+where+' AND EXISTS(SELECT 1 FROM file_relay WHERE object_key=?)').bind(...args,object)
 ]);
 assert(claim.results.length,'Upload expired or incomplete.',409);
 return object;
}
async function fetchPiece(bucket,ref,index){
 const manifest=ref.object_key.startsWith('{')?JSON.parse(ref.object_key):null;
 if(manifest&&index===undefined)assert(false,'Update Heshlynk to open this file.',409);
 if(!manifest)check(index===undefined||index===0);
 const length=manifest?pieceLength(manifest.size,index):ref.bytes;
 const obj=await bucket?.get(manifest?manifest.keys[index]:ref.object_key);
 assert(obj&&obj.size===length,'Attachment unavailable. Retry shortly.',503);
 const file=relayText(await obj.arrayBuffer());
 return manifest?{large:true,size:manifest.size,index,file}:{file};
}
function relayBytes(value){
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(value,{alphabet:'base64url'});
 const raw=atob(value.replaceAll('-','+').replaceAll('_','/'));
 const bytes=new Uint8Array(raw.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
function relayText(buffer){
 const bytes=new Uint8Array(buffer);
 if(typeof bytes.toBase64==='function')return bytes.toBase64({alphabet:'base64url',omitPadding:true});
 let raw='';
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function reclaim(db,bucket,only){
 if(!bucket)return;
 // Do not forget an object if the storage service is down. Its retry record survives.
 const query="SELECT object_key FROM file_relay WHERE (expires<=? OR (letter IS NULL AND post IS NULL AND staged=0))";
 const expired=(await (only?db.prepare(query+" AND object_key=?").bind(Date.now(),only):db.prepare(query+" LIMIT 32").bind(Date.now())).all()).results;
 if(!expired.length)return;
 const keys=expired.flatMap(r=>r.object_key.startsWith('{')?JSON.parse(r.object_key).keys:[r.object_key]);
 for(let i=0;i<keys.length;i+=32)await bucket.delete(keys.slice(i,i+32));
 await db.batch(expired.map(r=>db.prepare("DELETE FROM file_relay WHERE object_key=? AND (expires<=? OR (letter IS NULL AND post IS NULL AND staged=0))").bind(r.object_key,Date.now())));
}
async function stageFile(db,bucket,id,file,t,local){
 if(typeof file==='object')return combineFile(db,id,file,t);
 const {userLimit,relayLimit}=fileLimits(local);
 const object='relay/'+crypto.randomUUID(),bytes=relayBytes(file);
 const claim=await db.prepare(`INSERT INTO file_relay(object_key,owner,bytes,expires)
 SELECT ?,?,?,? WHERE (SELECT coalesce(sum(bytes),0) FROM file_relay WHERE owner=?)+?<=?
 AND (SELECT coalesce(sum(bytes),0) FROM file_relay)+?<=? RETURNING object_key`)
 .bind(object,id,bytes.length,t+15*60000,id,bytes.length,userLimit,bytes.length,relayLimit).first();
 assert(claim,'File relay is full. Your outbox will retry after downloads.',429);
 try{
  const written=await bucket.put(object,bytes,{httpMetadata:{contentType:'application/octet-stream'}});
  assert(written&&written.size===bytes.length,'Attachment upload incomplete. Retrying.',503);
  return object;
 }catch(e){
  await abandon(db,bucket,object).catch(()=>{});throw e;
 }
}
async function abandon(db,bucket,object){
 await db.prepare('UPDATE file_relay SET staged=0 WHERE object_key=? AND staged=1 AND letter IS NULL').bind(object).run();
 await reclaim(db,bucket,object);
}
async function cleanup(db,bucket){
 const now=Date.now();
 await db.prepare('DELETE FROM circle_alerts WHERE expires<=?').bind(now).run();
 await db.batch(["UPDATE calls SET status='missed',offer=NULL,answer=NULL WHERE status='ringing' AND at+60000<=?", "UPDATE calls SET status='ended',offer=NULL,answer=NULL WHERE status='active' AND updated+28800000<=?", "DELETE FROM ink WHERE expires<=?","DELETE FROM parcels WHERE expires<=?","DELETE FROM circle_parts WHERE expires<=?","DELETE FROM letters WHERE expires<=?","DELETE FROM circle_posts WHERE expires<=?","DELETE FROM devices WHERE expires<=?","DELETE FROM alert_links WHERE expires<=?","DELETE FROM alert_queue WHERE expires<=?","DELETE FROM quotas WHERE expires<=?","DELETE FROM rooms WHERE expires<=?","DELETE FROM service_keys WHERE id LIKE 'grant:%' AND json_extract(value,'$.until')<=?"].map(s=>db.prepare(s).bind(now)));
 await reclaim(db,bucket);
}
const endpointOK=url=>{try{
 const u=new URL(url);
 return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname);
}catch{return false}};
async function vapid(db){
 let keys=await db.prepare("SELECT value FROM service_keys WHERE id='vapid'").first();
 if(!keys){
  const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const v={priv:await crypto.subtle.exportKey('jwk',k.privateKey),pub:pack(await crypto.subtle.exportKey('raw',k.publicKey))};
  await db.prepare("INSERT OR IGNORE INTO service_keys(id,value) VALUES('vapid',?)").bind(JSON.stringify(v)).run();
  keys=await db.prepare("SELECT value FROM service_keys WHERE id='vapid'").first();
 }
 return JSON.parse(keys.value);
}
function isQuiet(prefs,now=Date.now()){
 if(!prefs.start||!prefs.end)return false;
 const m=new Date(now-(prefs.offset||0)*60000).toISOString().slice(11,16);
 return prefs.start<prefs.end?m>=prefs.start&&m<prefs.end:m>=prefs.start||m<prefs.end;
}
// Empty Web Push messages carry no username, contact, message or account token.
async function signalDevice(db,keys,origin,endpoint,ttl){
 if(!endpointOK(endpoint))return false;
 const k=await crypto.subtle.importKey('jwk',keys.priv,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const head=pack(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+pack(enc.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:origin})));
 const jwt=head+'.'+pack(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,enc.encode(head)));
 for(let attempt=0;attempt<2;attempt++){
  try{
   const r=await fetch(endpoint,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(6500),headers:{TTL:String(ttl),Urgency:'high',Authorization:'vapid t='+jwt+', k='+keys.pub}});
   if([404,410].includes(r.status))await db.prepare('UPDATE devices SET endpoint=NULL,alert_hash=NULL,via_android=0 WHERE endpoint=?').bind(endpoint).run();
   if(r.status<500||attempt)return r.ok;
  }catch{if(attempt)return false}
  await new Promise(resolve=>setTimeout(resolve,550));
 }
 return false;
}
async function wake(db,peer,origin,caller,letter=null,call=null,preview=null,background=null,hubBinding=null){
 const prefs=getPrefs(peer);
 if(!prefs.push||isQuiet(prefs))return;
 const allowed=await db.prepare(`SELECT 1 FROM sides s JOIN sides b ON b.owner=s.peer AND b.peer=s.owner
  WHERE s.owner=? AND s.peer=? AND s.muted=0 AND s.blocked=0 AND b.blocked=0`).bind(peer.id,caller).first();
 if(!allowed)return;
 const devices=(await db.prepare('SELECT id,endpoint,alert_hash,via_android FROM devices WHERE owner=? AND expires>? AND endpoint IS NOT NULL ORDER BY active DESC LIMIT 8').bind(peer.id,Date.now()).all()).results;
 if(!devices.length)return;
 const web=[];
 let keys,nativeReady=false;
 await Promise.allSettled(devices.map(async d=>{
  if(letter&&d.alert_hash){
   await db.prepare(`INSERT OR IGNORE INTO alert_queue(device,proof,letter,expires,preview)
    SELECT d.id,d.alert_hash,l.id,?,CASE WHEN d.via_android=2 AND coalesce(l.edited,0)=0 AND l.onceonly=0 AND l.expires IS NULL THEN ? END FROM devices d JOIN letters l ON l.id=?
    WHERE d.id=? AND d.alert_hash=? AND d.endpoint=?`).bind(Date.now()+day,preview,letter,d.id,d.alert_hash,d.endpoint).run();
  }
  if(d.via_android===2){
   const marker=call?'call:'+call:'message:'+random(12);
   await db.prepare('UPDATE devices SET native_signal=? WHERE id=? AND alert_hash=? AND via_android=2').bind(marker,d.id,d.alert_hash).run();
   nativeReady=true;
  }else{
   keys??=vapid(db);
   const push=keys.then(value=>signalDevice(db,value,origin,d.endpoint,letter?86400:55)).catch(()=>false);
   if(background)background(push);else web.push(push);
  }
 }));
 // One account wake, after every Android device has its own queue entry and marker.
 if(nativeReady)await notifyHub(hubBinding,[peer.id],'n');
 await Promise.all(web);
}
const cookie=(req,name)=>req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(x=>x.startsWith(name+'='))?.split('=')[1];
async function google(req,env,u){
 const origin=env.FRONTEND_ORIGIN||u.origin,redirect_uri=origin+'/callback';
 const redirect=(location,cookie)=>new Response(null,{status:303,headers:{...security,Location:location,'Set-Cookie':cookie+'; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=300'}});
 if(!env.GOOGLE_ID||!env.GOOGLE_SECRET)return redirect('/?auth=disabled','oauth=');
 if(u.pathname==='/google'){
  const state=random();
  return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:env.GOOGLE_ID,redirect_uri,state,response_type:'code',scope:'openid email',prompt:'select_account'}),'oauth='+state);
 }
 if(!u.searchParams.get('code')||!cookie(req,'oauth')||cookie(req,'oauth')!==u.searchParams.get('state'))return redirect('/?auth=failed','oauth=');
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.GOOGLE_ID,client_secret:env.GOOGLE_SECRET,grant_type:'authorization_code',code:u.searchParams.get('code'),redirect_uri})});
 if(!r.ok)return redirect('/?auth=failed','oauth=');
 const person=await (await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+(await r.json()).access_token}})).json();
 if(!person.email_verified||!person.sub)return redirect('/?auth=failed','oauth=');
 const grant=random();
 await env.DB.prepare('INSERT INTO service_keys(id,value) VALUES(?,?)').bind('grant:'+await hash(grant),JSON.stringify({sub:person.sub,email:person.email.toLowerCase(),until:Date.now()+300000})).run();
 return redirect('/?auth=google','oauth='+grant);
}
import {instructions} from '../heshlynk/provider.js';
async function api(req,env,ctx,u,transferOnly=false){
 const db=env.DB,t=Date.now(),sql=(s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s);
 const one=(...a)=>sql(...a).first(),all=async(...a)=>(await sql(...a).all()).results,run=(...a)=>sql(...a).run();
 assert(req.method==='POST'&&req.headers.get('Content-Type')==='application/json'&&(!req.headers.get('Origin')||req.headers.get('Origin')===u.origin||req.headers.get('Origin')===env.FRONTEND_ORIGIN));
 check(Number(req.headers.get('Content-Length'))<9600000,'Upload too large');
 const raw=await req.text();check(raw.length<9600000);
 const q=JSON.parse(raw),op=q.op;
 if(transferOnly)check(op==='file'||op==='circleFile'||(op==='send'||op==='circleSend')&&!!q.file);
 const verifier=(proof,id)=>offloadVerifier(env.HUB,proof,id);
 let actor='',scheduled=false;
 const tell=(ids,kind='a',close=false)=>{if(env.HUB)defer(notifyHub(env.HUB,ids,kind,close))};
 async function limit(key,n,ms=60000){
  const bucket='h:'+await hash(key+':'+Math.floor(t/ms));
  const x=await one('INSERT INTO quotas(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count',bucket,t+ms);
  if(x.count>n)throw Object.assign(Error('Please wait before trying again.'),{status:429,retryMs:ms-t%ms});
 }
 async function assistLimit(id){
  try{await limit('assistant-burst:'+id,6,10000)}
  catch(error){if(error.status===429)error.assistFailure='app-quota';throw error}
 }
 const defer=p=>ctx?.waitUntil?ctx.waitUntil(p.catch(()=>{})):p.catch(()=>{});
 if(Math.random()<.006)defer(cleanup(db,env.BUCKET));
 const answer=await execute();
 if(env.HUB&&actor&&!scheduled&&q.uploadPart===undefined)defer(signalChange(env,db,q,actor));
 return answer;
 async function execute(){
 const gmail=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.GOOGLE_MAIL_URL)&&
  typeof env.GOOGLE_MAIL_SECRET==='string'&&env.GOOGLE_MAIL_SECRET.length>=32&&env.GOOGLE_MAIL_SECRET!==env.OTP_SECRET;
 const mail=!!((gmail||env.RESEND_API_KEY&&env.MAIL_FROM)&&typeof env.OTP_SECRET==='string'&&env.OTP_SECRET.length>=32&&env.OTP_SECRET!==env.RESEND_API_KEY);
 // All email budgets are independent of the provider's own quota. Zero disables a bucket.
 function cap(name,fallback){
  const value=String(env[name]??'');
  return /^\d{1,8}$/.test(value)?Number(value):fallback;
 }
 async function mailDigest(key,code){
  assert(typeof env.OTP_SECRET==='string'&&env.OTP_SECRET.length>=32&&env.OTP_SECRET!==env.RESEND_API_KEY,'Email verification needs server configuration.',503);
  const secret=await crypto.subtle.importKey('raw',enc.encode(env.OTP_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return pack(await crypto.subtle.sign('HMAC',secret,enc.encode(key+':'+code)));
 }
 if(op==='config')return {...(env.AI?{workersAssist:true}:{}),google:!!(env.GOOGLE_ID&&env.GOOGLE_SECRET),mail};
 const mailID=async(email,purpose)=>'grant:otp:'+await hash(purpose+':'+email);
 async function verifyMail(email,purpose,reserve=false){
  const code=text(q.otp,12);
  check(/^\d{8}$/.test(code),'Enter the eight-digit code sent to your email.');
  const key=await mailID(email,purpose);
  await limit('verify:'+key,cap('MAIL_VERIFY_10MIN',6),600000);
  const digest=await mailDigest(key,code);
  const where=" FROM service_keys WHERE id=? AND json_extract(value,'$.until')>? AND json_extract(value,'$.digest')=?";
  const match=await one((reserve?'SELECT id':'DELETE')+where+(reserve?'':' RETURNING id'),key,t,digest);
  if(reserve&&match)return async()=>assert(await one('DELETE'+where+' RETURNING id',key,Date.now(),digest),'Invalid or expired code. Request another.',403);
  assert(match,'Invalid or expired code. Request a new one.');
 }
 if(op==='mailCode'||op==='recover'||op==='recoverFinish'){
  const email=text(q.email,254).toLowerCase(),ip=req.headers.get('cf-connecting-ip')||'local';
  check(/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(email),'Enter a valid email.');
  if(op!=='mailCode')await limit('rescue-ip:'+ip,cap('RECOVERY_IP_10MIN',18),600000);
  if(op==='mailCode'){
   assert(mail,'Email delivery is unavailable.',503);
   const signup=q.signup===true,kind=signup?'signup':'account';
   const purpose=signup?'signup':q.login===true?'login':'reset',key=await mailID(email,purpose);
   await limit('mail-ip:'+kind+':'+ip,cap('MAIL_IP_HOUR',60),3600000);
   if(signup)await limit('mail-signup-ip:'+ip,cap('MAIL_SIGNUP_IP_DAY',40),day);
   await limit('mail:'+kind+':'+email,cap('MAIL_ADDRESS_10MIN',3),600000);
   await limit('mail-day:'+kind+':'+email,cap('MAIL_ADDRESS_DAY',12),day);
   async function deliver(){
    if(!signup&&!await one('SELECT 1 FROM members WHERE email=?',email))return;
    await limit('mail-budget:'+kind,signup?cap('MAIL_SIGNUP_DAY',60):cap('MAIL_ACCOUNT_DAY',30),day);
    const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0');
    const digest=await mailDigest(key,code);
    if(gmail)await sendGoogleCode(env,email,code,purpose);
    else{
    const response=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.MAIL_FROM,to:[email],subject:'Heshlynk '+purpose+' code',text:'Your '+purpose+' code is '+code+'. It expires in 10 minutes. Never share this code. Ignore this email if you did not request it.'})});
    assert(response.ok,'Unable to send verification email.',503);
    }
    await run('INSERT OR REPLACE INTO service_keys(id,value) VALUES(?,?)',key,JSON.stringify({until:t+600000,digest}));
   }
   // Never reveal membership through provider failure, budget exhaustion or latency.
   if(signup)await deliver();
   else if(ctx?.waitUntil)defer(deliver());
   else await deliver().catch(()=>{});
   return {};
  }
  await limit('recover:'+email,cap('RECOVERY_ADDRESS_10MIN',10),600000);
  const row=await one('SELECT * FROM members WHERE email=?',email);
  const solo=await hash('recovery/solo/'+q.proof);
  const independent=row?.rescue_hash&&same(row.rescue_hash,solo);
  const digest=independent?solo:await hash('recovery/'+q.proof);
  const requireCode=mail&&!independent;
  assert(cipher(q.proof,43)&&row?.rescue_hash&&same(row.rescue_hash,digest),'Check your email and recovery key.');
  if(op==='recover')return {pub:row.pub,handle:row.handle,wrapped:row.rescue_box,mail:requireCode};
  check(cipher(q.wrapped,1800));
  const newHash=await verifier(q.next,row.id),alias=await verifier(q.alias,row.id);
  if(requireCode)await verifyMail(email,'reset');
  const changed=await one('UPDATE members SET verifier=?,alias_hash=?,wrapped=?,rescue_hash=NULL,rescue_box=NULL,verified=max(verified,?) WHERE id=? AND rescue_hash=? RETURNING id',newHash,alias,q.wrapped,+requireCode,row.id,digest);
  assert(changed,'Recovery key already used.');
  await run('DELETE FROM devices WHERE owner=?',row.id);
  tell([row.id],'a',true);tell([row.id],'n',true);
  return {};
 }
 if(['register','login','googleInfo'].includes(op)){
  const ip=req.headers.get('cf-connecting-ip')||'local';
  if(op!=='register')await limit('login:'+ip,cap('LOGIN_IP_MINUTE',30));
  const g='grant:'+await hash(cookie(req,'oauth')||'none');
  const info=q.google&&JSON.parse((await one('SELECT value FROM service_keys WHERE id=?',g))?.value||'null');
  if(q.google)assert(info?.until>t,'Sign in with Google again.');
  const aliasLogin=op==='login'&&!info&&!q.email&&!!q.handle;
  const email=aliasLogin?'':info?.email||text(q.email,254).toLowerCase();
  check(aliasLogin||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&email.length<=254,'Enter a valid email.');
  let row=aliasLogin?await one('SELECT * FROM members WHERE handle=?',text(q.handle,24).toLowerCase()):await one('SELECT * FROM members WHERE email=?',email);
  if(op==='googleInfo'){assert(info);return {email,exists:!!row,linked:row?.google===info.sub,mail}}
  if(op==='register'){
   await limit('signup:'+ip,cap('SIGNUP_IP_HOUR',100),3600000);
   const id=random(15),handle=text(q.handle,24).toLowerCase();
   check(/^[a-z][a-z0-9_]{2,23}$/.test(handle)&&handle===q.handle,'Use 3–24 lowercase letters, numbers or underscores. Start with a letter.');
   // Public registrations, including Google, always prove mailbox access.
   assert(mail||db.localPreview===true&&!env.requireMail,'New sign-ups are paused until email verification is available.',503);
   const consume=mail?await verifyMail(email,'signup',true):null;
   check(!row,'That email is already in use.');
   check(!(await one('SELECT id FROM members WHERE handle=?',handle)),'That username is taken. Choose another.');
   check(cipher(q.pub,87)&&q.pub.length===87&&cipher(q.wrapped,1800));
   await consume?.();
   await run('INSERT INTO members(id,email,handle,name,verifier,pub,wrapped,google,prefs,alias_hash,verified) VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,email,handle,text(q.name,48)||handle,await verifier(q.proof,id),q.pub,q.wrapped,info?.sub||null,JSON.stringify(initialPrefs),q.alias?await verifier(q.alias,id):null,+(mail||!!info));
   row=await one('SELECT * FROM members WHERE id=?',id);
  }else{
   // Share the failure budget across both login aliases. Successful logins do
   // not spend it. Apply the first delays only to the failing network.
   const account=row?.id||email||text(q.handle,24).toLowerCase();
   const globalKey='fail:'+await hash(account),networkKey='retry:'+await hash(account+':'+ip);
   const attempts=await all('SELECT bucket,count,expires FROM quotas WHERE bucket IN (?,?) AND expires>?',globalKey,networkKey,t);
   const highRisk=attempts.some(a=>a.bucket===globalKey&&a.count>=cap('LOGIN_STEP_UP_FAILURES',12));
   for(const a of attempts){
    // Never silently drop the distributed-attempt protection if mail is disabled.
    if(a.bucket===globalKey&&(!highRisk||mail))continue;
    const delay=a.bucket===globalKey?60000:a.count<4?0:Math.min(30000,1000*2**(a.count-4));
    const retryMs=a.expires-60000+delay-t;
    if(retryMs>0)throw Object.assign(Error('Too many failed sign-ins. Try again shortly.'),{status:429,retryMs});
   }
   // For aliases use the address entered by the person signing in. Never
   // disclose the address on file or send mail just because a password failed.
   let verifiedAddress='';
   if(highRisk&&mail){
    const challenge=()=>{throw Object.assign(Error('Enter your password and a fresh email code.'),{status:401,stepUp:true})};
    verifiedAddress=aliasLogin?text(q.challengeEmail,254).toLowerCase():email;
    if(!verifiedAddress||!q.otp)challenge();
    try{await verifyMail(verifiedAddress,'login')}catch(e){
     if(e.status===400||e.status===403)challenge();
     throw e;
    }
   }
   const v=await verifier(q.proof,row?.id||random(15));
   if(!row||!same((aliasLogin?row.alias_hash:row.verifier)||'',v)||verifiedAddress&&row.email!==verifiedAddress){
    await db.batch([globalKey,networkKey].map(key=>sql('INSERT INTO quotas(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=excluded.expires',key,t+60000,t)));
    if(highRisk&&mail)throw Object.assign(Error('Enter your password and a fresh email code.'),{status:401,stepUp:true});
    assert(false,aliasLogin?'Check your username and password. Older accounts must sign in by email once.':'Check your email and password.',401);
   }
   const ban=await one('SELECT until_ms FROM account_bans WHERE person=? AND (until_ms=0 OR until_ms>?)',row.id,t);
   if(ban)assert(false,ban.until_ms?'Account suspended until '+new Date(ban.until_ms).toUTCString()+'.':'This account has been permanently banned.');
   // Challenge only after the supplied password checks out.
   // A successful risk challenge already proved this mailbox. Never consume twice.
   if(mail&&(!row.verified||env.LOGIN_REQUIRE_CODE==='1')){
    if(!verifiedAddress){
     const address=aliasLogin?text(q.challengeEmail,254).toLowerCase():email;
     const challenge=()=>{throw Object.assign(Error('Verify your email with an eight-digit code.'),{status:401,stepUp:true})};
     if(!q.otp||address!==row.email)challenge();
     try{await verifyMail(row.email,'login')}catch(e){
      if(e.status===400||e.status===403)challenge();
      throw e;
     }
    }
    assert(await one('UPDATE members SET verified=1 WHERE id=? AND email=? AND verifier=? RETURNING id',row.id,row.email,row.verifier),'Please sign in again.',401);
    row.verified=1;
   }
   if(attempts.length)await run('DELETE FROM quotas WHERE bucket IN (?,?)',globalKey,networkKey);
   if(info){assert(!row.google||row.google===info.sub);await run('UPDATE members SET google=? WHERE id=?',info.sub,row.id)}
  }
  if(info)await run('DELETE FROM service_keys WHERE id=?',g);
  const token=random(32);
  await run('INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)',await hash(token),random(12),row.id,text(q.label,80)||'Browser',t,t+30*day);
  return {token,me:self(row),wrapped:row.wrapped};
 }
 // A background subscription can fetch only its own pending encrypted
 // envelopes. It never authenticates as a member or marks anything as read.
 async function linkAlerts(device,owner,android){
  const endpoint=android===2?'native:'+device:q.endpoint;
  check(android===2||endpoint===null&&!android||str(endpoint,3000)&&endpointOK(endpoint),'Unsupported push provider.');
  if(android||q.proof!=null)check(cipher(q.proof,43)&&q.proof.length===43);
  const proof=endpoint&&q.proof?await hash(q.proof):null;
  await db.batch([
   sql('DELETE FROM alert_links WHERE device=?',device),
   sql('DELETE FROM alert_queue WHERE device=? OR device IN (SELECT id FROM devices WHERE endpoint=?)',device,endpoint),
   sql('UPDATE devices SET endpoint=NULL,alert_hash=NULL,via_android=0 WHERE endpoint=?',endpoint),
   sql("UPDATE devices SET endpoint=?,alert_hash=?,via_android=?,native_signal='' WHERE id=? AND owner=? AND expires>?",endpoint,proof,+android,device,owner,t),
   sql("UPDATE members SET prefs=json_set(prefs,'$.push',json(CASE WHEN EXISTS(SELECT 1 FROM devices WHERE owner=? AND endpoint IS NOT NULL AND expires>?) THEN 'true' ELSE 'false' END)) WHERE id=?",owner,t,owner)
  ]);
 }
 if(op==='linkAlerts'){
  check(cipher(q.ticket,43)&&q.ticket.length===43);
  const claim=await one('DELETE FROM alert_links WHERE ticket=? AND expires>? RETURNING device',await hash(q.ticket),t);
  const d=claim&&await one('SELECT id,owner FROM devices WHERE id=? AND expires>?',claim.device,t);
  assert(d,'Setup expired. Open Notifications in the app and try again.',410);
  await linkAlerts(d.id,d.owner,true);return {linked:true};
 }
 if(op==='alertInbox'||op==='alertAck'||op==='alertDecline'||op==='groupRegister'||op==='groupInbox'){
  assert(cipher(q.proof,43)&&q.proof.length===43);
  const proof=await hash(q.proof);
  // Keep a bounded request open between updates instead of waking the phone
  // for each check. Only a live native subscription can wait here.
  if(op==='alertInbox'&&q.wait===true&&str(q.since,80)){
   if(env.HUB&&q.ringState===true){
    const subscription=await one('SELECT owner,native_signal FROM devices WHERE alert_hash=? AND via_android=2 AND endpoint IS NOT NULL AND expires>?',proof,t);
    assert(subscription,'Direct alerts disabled.',410);
    if(subscription.native_signal===q.since){
     try{
      const pending=async()=>!await one(`SELECT 1 FROM devices d WHERE d.alert_hash=? AND d.native_signal=? AND d.via_android=2 AND d.expires>?
       AND NOT EXISTS(SELECT 1 FROM links l JOIN calls c ON c.pair=l.pair WHERE (l.src=d.owner OR l.dst=d.owner)
        AND l.accepted=1 AND c.caller<>d.owner AND c.status='ringing' AND c.at>?)`,proof,q.since,Date.now(),Date.now()-55000);
      const stream=await watchInbox(env.HUB,subscription.owner,req.signal,()=>{q.wait=false;return execute()},pending);
      if(stream)return stream;
     }catch{/* Older clients can fall back to the bounded wait below. */}
    }
   }
   // Check an indexed marker, never fetch the conversation in this loop.
   // Keep well inside the Android read timeout even with slow D1 round trips.
   const until=Date.now()+20000;
   for(let i=0;i<20&&Date.now()<until;i++){
    const current=await one('SELECT native_signal FROM devices WHERE alert_hash=? AND via_android=2 AND endpoint IS NOT NULL AND expires>?',proof,Date.now());
    assert(current,'Direct alerts disabled.',410);
    if(current.native_signal!==q.since||req.signal?.aborted)break;
    // A text can replace the call marker before a phone reconnects. Never park
    // a live recipient behind another long poll, regardless of the marker.
    if(i===0&&q.ringState===true&&await one(`SELECT 1 FROM devices d JOIN links l ON (l.src=d.owner OR l.dst=d.owner)
     JOIN calls c ON c.pair=l.pair WHERE d.alert_hash=? AND d.via_android=2 AND l.accepted=1
     AND c.caller<>d.owner AND c.status='ringing' AND c.at>? LIMIT 1`,proof,Date.now()-55000))break;
    await new Promise(resolve=>setTimeout(resolve,950));
   }
  }
  const clock=Date.now();
  const groups=q.groups===true&&op==='alertInbox'||op==='groupInbox';
  const extra=groups?',EXISTS(SELECT 1 FROM circle_alerts a WHERE a.device=d.id AND a.proof=d.alert_hash) pendingGroups':'';
  const d=await one('SELECT d.id,d.owner,d.via_android,d.native_signal,m.prefs'+extra+' FROM devices d JOIN members m ON m.id=d.owner WHERE d.alert_hash=? AND d.endpoint IS NOT NULL AND d.expires>?',proof,clock);
  assert(d,'Background alerts disabled.',410);
  const prefs=getPrefs(d);
  if(op==='groupRegister'){
   assert(d.via_android===2&&prefs.push);
   check(typeof q.fid==='string'&&/^[a-zA-Z0-9_-]{22}$/.test(q.fid));
   await limit('group-register:'+d.id,12);
   const linked=await one(`UPDATE OR IGNORE devices SET group_fid=? WHERE id=? AND alert_hash=? AND via_android=2
    AND expires>? RETURNING id`,q.fid,d.id,proof,clock);
   assert(linked,'Reconnect notifications on this device.',409);
   return {linked:true};
  }
  if(op==='groupInbox'){
   assert(d.via_android===2);
   const batch=d.pendingGroups?await takeGroupAlerts(db,d,proof,clock):{};
   return {groups:batch.groups||0,quiet:prefs.sound===false||isQuiet(prefs,clock)};
  }
  const allowed=` FROM alert_queue a JOIN letters l ON l.id=a.letter
   JOIN links k ON k.pair=l.pair AND k.accepted=1
   JOIN sides s ON s.owner=? AND s.peer=l.author
   JOIN sides b ON b.owner=s.peer AND b.peer=s.owner
   WHERE a.device=? AND a.proof=? AND a.expires>? AND l.at<=? AND (l.expires IS NULL OR l.expires>?)
   AND (k.src=s.owner OR k.dst=s.owner) AND s.blocked=0 AND b.blocked=0 AND s.muted=0
   AND (CASE WHEN s.owner<s.peer THEN l.hidden_a ELSE l.hidden_b END)=0
   AND l.silent=0 AND l.at>max(coalesce(s.cleared,0),coalesce(s.opened,0))`;
  const args=[d.owner,d.id,proof,clock,clock,clock];
  if(op==='alertDecline'){
   assert(d.via_android===2&&prefs.push);
   check(typeof q.ring==='string'&&/^[A-Za-z0-9_-]{22}$/.test(q.ring));
   await limit('decline:'+d.id,16);
   const ended=await one(`UPDATE calls SET status='declined',offer=NULL,updated=?
    WHERE id=? AND status='ringing' AND at>? AND caller<>? AND EXISTS(
     SELECT 1 FROM links k JOIN sides s ON s.owner=? AND s.peer=calls.caller
     JOIN sides b ON b.owner=s.peer AND b.peer=s.owner WHERE k.pair=calls.pair
     AND k.accepted=1 AND (k.src=s.owner OR k.dst=s.owner)
     AND s.blocked=0 AND b.blocked=0 AND s.muted=0)
    AND EXISTS(SELECT 1 FROM devices WHERE id=? AND alert_hash=? AND via_android=2) RETURNING id,caller`,
    clock,q.ring,clock-60000,d.owner,d.owner,d.id,proof);
   assert(ended,'Call unavailable.');tell([ended.caller,d.owner]);tell([ended.caller],'c');return {};
  }
  if(op==='alertInbox'){
   const previews=d.via_android===2&&q.previews===true;
   const fields=previews?',l.author,l.nonce,CASE WHEN l.expires IS NULL AND l.onceonly=0 AND coalesce(l.edited,0)=0 THEN a.preview END preview':'';
   const packets=await all('SELECT l.id,l.body'+fields+allowed+' ORDER BY l.at,l.id LIMIT 12',...args);
   let notices={};
   if(d.pendingGroups){
    // Never let a failed group lookup block a call or a direct delivery.
    try{notices=await takeGroupAlerts(db,d,proof,clock)}catch{notices={groups:0}}
   }
   const quiet=isQuiet(prefs,clock)||prefs.sound===false;
   // The marker only shortens a wait. A call may already have been active
   // at restart, or a message may have replaced the call's marker.
   const live=q.ringState===true&&prefs.push&&!isQuiet(prefs,clock)&&await one(`SELECT c.id,c.at,c.caller,c.video FROM calls c
    JOIN links k ON k.pair=c.pair AND k.accepted=1
    JOIN sides s ON s.peer=c.caller AND s.owner=? JOIN sides b ON b.peer=s.owner AND b.owner=s.peer
    WHERE (k.src=s.owner OR k.dst=s.owner) AND c.status='ringing' AND c.caller<>s.owner AND c.at>?
     AND s.muted=0 AND s.blocked=0 AND b.blocked=0 ORDER BY c.at DESC LIMIT 1`,d.owner,clock-55000);
   if(d.via_android===2){
    const marker=d.native_signal;
    const fresh=marker!==q.since;
    const test=fresh&&marker.startsWith('test:')&&Number(marker.slice(5))>clock-90000;
    if(q.ringState===true){
     const testRing=fresh&&!live&&!quiet&&prefs.push&&marker.startsWith('ringtest:')&&Number(marker.slice(9))>clock-15000;
     return {native:true,marker,test,quiet,packets,...notices,...(testRing?{testRing:true}:{}),call:!!live,ring:live?live.id:'',ringMs:live?Math.max(0,live.at+55000-clock):0,
      ...(previews?{owner:d.owner,caller:live?.caller,video:!!live?.video}:{})};
    }
    const call=fresh&&marker.startsWith('call:')&&!isQuiet(prefs,clock)&&!!await one(`SELECT 1 FROM calls c JOIN links k ON k.pair=c.pair
      JOIN sides s ON s.peer=c.caller AND s.owner=? JOIN sides b ON b.peer=s.owner AND b.owner=s.peer
      WHERE (k.src=s.owner OR k.dst=s.owner) AND c.id=? AND c.status='ringing' AND c.at>? AND s.muted=0 AND s.blocked=0 AND b.blocked=0`,d.owner,marker.slice(5),clock-55000);
    return {native:true,marker,test,call,quiet,packets,...notices};
   }
   // Web Push is an empty wake. A delayed second push must not turn a
   // deleted, muted or already-consumed group alert into a generic notice.
   if(groups&&!live&&!packets.length&&!notices.groups){
    const test=d.native_signal.startsWith('webtest:')&&Number(d.native_signal.slice(8))>clock-90000
     &&await one("UPDATE devices SET native_signal='' WHERE id=? AND alert_hash=? AND native_signal=? RETURNING id",d.id,proof,d.native_signal);
    notices=test?{}:{groups:0};
   }
   return {android:!!d.via_android,quiet,packets,...notices,...(live?{call:true,video:!!live.video}:{})};
  }
  check(Array.isArray(q.ids)&&q.ids.length>0&&q.ids.length<=12&&q.ids.every(Number.isSafeInteger));
  const ids=q.ids.map(()=>'?').join(',');
  const delivered=await all('SELECT l.author,max(l.at) at'+allowed+' AND l.id IN ('+ids+') GROUP BY l.author',...args,...q.ids);
  await db.batch([...delivered.map(r=>sql('UPDATE sides SET got=max(coalesce(got,0),?) WHERE owner=? AND peer=? AND EXISTS(SELECT 1 FROM devices WHERE id=? AND alert_hash=?)',r.at,d.owner,r.author,d.id,proof)),
   sql('DELETE FROM alert_queue WHERE device=? AND proof=? AND letter IN ('+ids+')',d.id,proof,...q.ids)]);
  tell(delivered.map(r=>r.author));
  return {};
 }
 const token=await hash(req.headers.get('Authorization')||'');
 // High-frequency history and drawing polls never need a profile photo or a wrapped key.
 const columnsNeeded=['sync','restoreDefaults'].includes(op)?'m.*':'m.id,m.handle,m.prefs,m.verifier';
 const deskSummary=op==='sync'&&q.desk===true?',(SELECT count(*) FROM help_threads h WHERE h.person=m.id AND user_unread=1) replies':'';
 const me=await one('SELECT '+columnsNeeded+deskSummary+',d.id device,d.active,d.desk_grant,d.via_android,d.endpoint IS NOT NULL subscribed FROM devices d JOIN members m ON m.id=d.owner WHERE d.token=? AND d.expires>? AND NOT EXISTS(SELECT 1 FROM account_bans b WHERE b.person=m.id AND (b.until_ms=0 OR b.until_ms>?))',token,t,t);
 assert(me,'Please sign in again.',401);
 const id=me.id,p=getPrefs(me);
 actor=id;
 if(op==='watch'){
  if(!env.HUB)return {stream:false};
  await limit('watch:'+id,15);
  return await watchInbox(env.HUB,id,req.signal)||{stream:false};
 }
 const owner=id===env.OWNER_ID&&cipher(env.OWNER_KEY_HASH,43)&&env.OWNER_KEY_HASH.length===43;
 const staff=!!owner&&!!me.desk_grant&&same(me.desk_grant,env.OWNER_KEY_HASH);
 if(['ownerUnlock','ownerLock','helpNew','helpReply','deskList','deskRead','deskResolve','deskBan','deskUnban'].includes(op))
  return deskApi({op,q,me,id,t,db,sql,run,one,all,limit,owner,staff,env});
 const blockActions=(other,pair,on)=>[
  sql('INSERT INTO sides(owner,peer,blocked) VALUES(?,?,?) ON CONFLICT(owner,peer) DO UPDATE SET blocked=excluded.blocked',id,other,+!!on),
  sql("UPDATE calls SET status='ended',offer=NULL,answer=NULL WHERE pair=? AND status IN ('ringing','active')",pair),
  sql('DELETE FROM ink WHERE pair=?',pair),sql('DELETE FROM letters WHERE pair=? AND at>?',pair,t)
 ];
 if(op==='report'){
  await limit('report:'+id,10,3600000);
  const {kind,target,reason,note='',attachment,block=false}=q;
  const group=kind==='group';
  check((group||kind==='user')&&typeof target==='string'&&
   (group?/^[a-f0-9-]{36}$/:/^[\w-]{20}$/).test(target)&&target!==id);
  check(['spam','harassment','impersonation','scam','unsafe','other'].includes(reason));
  check(typeof note==='string'&&note.length<=500&&!note.includes('\0')&&typeof block==='boolean'&&(!block||!group));
  const pair=[id,target].sort().join('.');
  const subject=group?await one('SELECT m.joined,c.version FROM circle_members m JOIN circles c ON c.id=m.room WHERE m.room=? AND m.person=?',target,id):
   await one('SELECT id,prefs FROM members WHERE id=?',target);
  assert(subject,'Report target unavailable.');
  if(!group&&getPrefs(subject).discoverable===false)assert(await one('SELECT 1 FROM links WHERE pair=?',pair));
  let author=null;
  if(attachment!==undefined){
   check(attachment?.consent===true&&Number.isSafeInteger(attachment.id)&&attachment.id>0&&
    typeof attachment.text==='string'&&attachment.text.trim().length>0&&attachment.text.length<=10000&&!attachment.text.includes('\0'));
   const message=group?subject.joined&&await one(`SELECT author FROM circle_posts p WHERE room=? AND seq=? AND author<>? AND media=0
     AND (expires IS NULL OR expires>?) AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.seq=p.seq AND h.person=?)
     AND (p.version=? OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=p.room AND k.person=? AND k.version=p.version))`,target,attachment.id,id,t,id,subject.version,id):
    await one(`SELECT author FROM letters WHERE pair=? AND id=? AND author=? AND at<=? AND (expires IS NULL OR expires>?)
     AND media=0 AND onceonly=0 AND hidden_${id<target?'a':'b'}=0 AND at>coalesce((SELECT cleared FROM sides WHERE owner=? AND peer=?),0)`,
     pair,attachment.id,target,t,t,id,target);
   assert(message,'Message unavailable.');author=message.author;
  }
  await db.batch([sql('INSERT INTO abuse_reports(created,reporter,kind,target,reason,note,message_id,message_author,message_text) VALUES(?,?,?,?,?,?,?,?,?)',
    t,id,kind,target,reason,note,attachment?.id??null,author,attachment?.text??null),...(block?blockActions(target,pair,true):[])]);
  return {};
 }
 if(op==='turn'){
  await limit('turn:'+id,10);
  const iceServers=[{urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'}];
  if(env.TURN_KEY_ID&&env.TURN_API_TOKEN){
   let reason='network';
   try{
    const path='https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID)+'/credentials/generate-ice-servers';
    const response=await fetch(path,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(3500),
     headers:{Authorization:'Bearer '+env.TURN_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({ttl:3600})});
    if(!response.ok)reason=response.status===401||response.status===403?'auth':response.status===429?'rate_limit':'http';
    else{
     reason='invalid_json';
     const data=await response.json();
     reason='invalid_shape';
     if(Array.isArray(data?.iceServers)){
      for(const server of data.iceServers){
       const {username,credential}=server||{};
       const urls=[].concat(server?.urls).filter(url=>typeof url==='string'&&/^turns?:turn\.cloudflare\.com:(3478|443|5349|80)(\?transport=(udp|tcp))?$/.test(url));
       if(urls.length&&username&&credential&&str(username,1024)&&str(credential,1024))iceServers.push({urls,username,credential});
      }
      if(iceServers.length>2)reason='';
     }
    }
   }catch(e){if(e?.name==='TimeoutError'||e?.name==='AbortError')reason='timeout'}
   // Only fixed codes. Provider errors may include the URL, token or response body.
   if(reason)console.warn('turn:'+reason);
  }
  return {iceServers};
 }
 if(op==='assistPermit')assert(false,'Update Heshlynk Assistant to continue.',410);
 if(op==='ask'){
  // Explicit consent, authenticated caller and a small text-only context. Never forward
  // cookies, tokens, account identifiers, contact records, file references or chat keys.
  check(q.consent===true&&Array.isArray(q.turns)&&q.turns.length>=1&&q.turns.length<=9&&q.turns.length%2===1,'Start a new assistant conversation.');
  const turns=q.turns.map((part,i)=>{
   check(str(part,i%2?6000:2000)&&part.trim().length>0,'Shorten your question.');
   return {role:i%2?'assistant':'user',content:part.trim()};
  });
  check(turns.reduce((sum,x)=>sum+x.content.length,0)<=16000,'Please start a new conversation.');
  await assistLimit(id);
  check(q.provider==='workers','Update Heshlynk Assistant to continue.');
  {
   assert(env.AI,'Heshlynk Assistant is unavailable.',503);
   let answer;
   try{
    answer=await env.AI.run('@cf/mistralai/mistral-small-3.1-24b-instruct',{
     messages:[{role:'system',content:instructions+' Heshlynk now includes Groups, QR contacts, local chat locks and nearby Offline exchange. Tap Groups in Chats to see groups. Tap a contact name to edit its private label. Use Settings search for privacy, hidden chats and appearance. Respond directly and briefly.'},...turns],
     max_tokens:720,temperature:0.45
    });
   }catch(e){
    if(e.status===429||/exceeded|quota|rate.limit|daily limit/i.test(e.message||''))throw Object.assign(Error('Heshlynk Assistant is busy. Please retry shortly.'),{status:429,assistFailure:'workers-limit',retryMs:60000});
    throw Object.assign(Error('Heshlynk Assistant could not answer. Your question is still here.'),{status:503,assistFailure:'workers-unavailable'});
   }
   const reply=answer?.response||answer?.choices?.[0]?.message?.content;
   assert(typeof reply==='string'&&reply.trim(),'The assistant returned an empty answer.',503);
   return {reply:reply.trim().slice(0,6000)};
  }

 }
 if(op==='storage'){
  await cleanup(db,env.BUCKET).catch(()=>{});
  const live=await one('SELECT count(letter)+count(post) files,coalesce(sum(bytes),0) used FROM file_relay WHERE owner=? AND expires>?',id,t);
  const old=await one('SELECT count(DISTINCT letter) files,coalesce(sum(bytes),0) used FROM parcels WHERE owner=? AND expires>?',id,t);
  return {separate:!!env.BUCKET,local:!!env.LOCAL,pending:live.files+old.files,used:env.BUCKET?live.used:old.used,prior:env.BUCKET?old.used:0,limit:env.BUCKET?fileLimits(env.LOCAL).userLimit:12000000};
 }
 if(op==='logout'){await run('DELETE FROM devices WHERE token=?',token);return {}}
 if(op==='devices')return {current:me.device,devices:await all('SELECT id,label,active FROM devices WHERE owner=? AND expires>? ORDER BY active DESC',id,t)};
 if(op==='revoke'){await run('DELETE FROM devices WHERE owner=? AND (id=? OR ?=1)',id,text(q.device,32),+(q.all===true));return {}}
 if(op==='pushKey')return {pub:(await vapid(db)).pub};
 if(op==='enableNative'){
  await limit('alert-link:'+id,6);
  await linkAlerts(me.device,id,2);
  return {linked:true};
 }
 if(op==='startAlerts'){
  await limit('alert-link:'+id,6);
  const ticket=random(32);
  await run('INSERT INTO alert_links(device,ticket,expires) VALUES(?,?,?) ON CONFLICT(device) DO UPDATE SET ticket=excluded.ticket,expires=excluded.expires',me.device,await hash(ticket),t+300000);
  return {ticket,pub:(await vapid(db)).pub};
 }
 if(op==='testAlert'){
  await limit('alert-test:'+id,4);
  const d=await one('SELECT endpoint,via_android FROM devices WHERE id=?',me.device);
  check(d?.endpoint,'Enable alerts on this device first.');
  if(d.via_android===2){
   if(q.ringTest===true){
    check(!isQuiet(getPrefs(me),t)&&getPrefs(me).sound!==false,'Call sounds are off or quiet hours are active.');
    // Leave time to lock the phone. Never overwrite a real alert in the meantime.
    const target=await one('SELECT native_signal,alert_hash FROM devices WHERE id=? AND via_android=2',me.device);
    assert(target);
    defer((async()=>{
     await new Promise(resolve=>setTimeout(resolve,6000));
     const set=await one('UPDATE devices SET native_signal=? WHERE id=? AND via_android=2 AND alert_hash=? AND native_signal=? RETURNING id',
      'ringtest:'+Date.now(),me.device,target.alert_hash,target.native_signal);
     if(set)await notifyHub(env.HUB,[id],'n');
    })());
    return {accepted:true,native:true,ringTest:true};
   }
   await run('UPDATE devices SET native_signal=? WHERE id=? AND via_android=2','test:'+t,me.device);
   return {accepted:true,native:true};
  }
  await run('UPDATE devices SET native_signal=? WHERE id=? AND endpoint=? AND via_android<>2','webtest:'+t,me.device,d.endpoint);
  assert(await signalDevice(db,await vapid(db),u.origin,d.endpoint,90),'The push service did not accept the test. Reconnect notifications.',503);
  return {accepted:true};
 }
 if(op==='subscribe'){
  await linkAlerts(me.device,id,false);return {};
 }
 if(op==='enableAlias'||op==='recoveryKey'){
  await limit('pwd:'+id,6);
  assert(same(me.verifier,await verifier(q.proof,id)),'Incorrect password');
  if(op==='enableAlias')await run('UPDATE members SET alias_hash=? WHERE id=? AND verifier=?',await verifier(q.alias,id),id,me.verifier);
  else{
   check(cipher(q.rescue,43)&&cipher(q.wrapped,1800));
   await run('UPDATE members SET rescue_hash=?,rescue_box=? WHERE id=? AND verifier=?',await hash((q.independent===true?'recovery/solo/':'recovery/')+q.rescue),q.wrapped,id,me.verifier);
  }
  return {};
 }
 // An unlocked device holds the private key. The email code alone can never
 // unwrap history or authorize a password change on a new device.
 if(op==='deviceReset'){
  assert(mail,'Email delivery is unavailable.',503);
  await limit('pwd:'+id,6);
  check(cipher(q.wrapped,1800)&&cipher(q.next,43)&&cipher(q.alias,43));
  const account=await one('SELECT email FROM members WHERE id=?',id);
  await verifyMail(account.email,'reset');
  const next=await verifier(q.next,id),alias=await verifier(q.alias,id);
  const [change]=await db.batch([
   sql('UPDATE members SET verifier=?,wrapped=?,alias_hash=?,verified=1,rescue_hash=NULL,rescue_box=NULL WHERE id=? AND verifier=? AND EXISTS(SELECT 1 FROM devices WHERE token=? AND owner=? AND expires>?) RETURNING id',next,q.wrapped,alias,id,me.verifier,token,id,Date.now()),
   sql('DELETE FROM devices WHERE owner=? AND token<>? AND EXISTS(SELECT 1 FROM members WHERE id=? AND verifier=?)',id,token,id,next)
  ]);
  assert(change.results.length,'Please sign in again.',401);
  return {};
 }
 if(op==='password'||op==='erase'){
  await limit('pwd:'+id,6);
  assert(same(me.verifier,await verifier(q.proof,id)),'Incorrect password');
  if(op==='erase'){await run('DELETE FROM members WHERE id=?',id);if(env.BUCKET)defer(reclaim(db,env.BUCKET));return {}}
  check(cipher(q.wrapped,1800));
  await db.batch([sql('UPDATE members SET verifier=?,wrapped=?,alias_hash=?,rescue_hash=NULL,rescue_box=NULL WHERE id=?',await verifier(q.next,id),q.wrapped,q.alias?await verifier(q.alias,id):null,id),sql('DELETE FROM devices WHERE owner=? AND token<>?',id,token)]);
  return {};
 }
 if(op==='restoreDefaults'){
  check(q.confirm===true,'Confirm restoring defaults.');
  const prefs={...initialPrefs};
  if(p.mood)prefs.mood=p.mood;
  await db.batch([
   sql('UPDATE members SET prefs=? WHERE id=?',JSON.stringify(prefs),id),
   sql("UPDATE sides SET muted=0,theme='',typing=0,receipt=0 WHERE owner=?",id),
   sql('UPDATE circle_members SET muted=0 WHERE person=?',id),
   sql('DELETE FROM alert_links WHERE device IN (SELECT id FROM devices WHERE owner=?)',id),
   sql('DELETE FROM alert_queue WHERE device IN (SELECT id FROM devices WHERE owner=?)',id),
   sql('UPDATE devices SET endpoint=NULL,alert_hash=NULL,via_android=0 WHERE owner=?',id)
  ]);
  return {me:self({...me,prefs:JSON.stringify(prefs),subscribed:0})};
 }
 if(op==='profile'){
  const partial=q.patch===true,prefs=q.prefs||{};
  check(JSON.stringify(prefs).length<1800&&prefs.constructor===Object);
  for(const key of ['last','photo','bio','online','calls','requests'])if(key in prefs)check(['everyone','contacts','nobody'].includes(prefs[key]));
  for(const key of ['read','typing','push','sound','byteMotion','shield','discoverable'])if(key in prefs)check(typeof prefs[key]==='boolean');
  if('lockAfter' in prefs)check([0,30,60,300,900].includes(prefs.lockAfter));
  if('ttl' in prefs)check([0,3600000,day,7*day].includes(Number(prefs.ttl)));
  if('mood' in prefs)check(str(prefs.mood,24));
  const permitted=['last','online','photo','bio','calls','requests','read','typing','mood','sound','mode','accent','byteMotion','byteScene','wall','font','ttl','start','end','offset','shield','lockAfter','discoverable'];
  check(Object.keys(prefs).every(key=>permitted.includes(key)||(!partial&&key==='push'&&prefs.push===p.push)));
  if(partial)check(JSON.stringify({...p,...prefs}).length<1800);
  else{
   if(p.push!==undefined)prefs.push=p.push;
   if(!('discoverable' in prefs)&&p.discoverable===false)prefs.discoverable=false;
  }
  // Small partial writes keep edits on another device and never resend the photo for a toggle.
  const columns=[partial?'prefs=json_patch(prefs,?)':'prefs=?'],values=[JSON.stringify(prefs)];
  if(!partial||'photo' in q){
   check(str(q.photo,190000)&&(!q.photo||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(q.photo)));
   columns.push('photo=?,photo_rev=photo_rev+1');values.push(q.photo);
  }
  if(!partial||'name' in q){columns.push('name=?');values.push(text(q.name,48)||me.handle)}
  if(!partial||'bio' in q){columns.push('bio=?');values.push(text(q.bio,150))}
  const writes=[sql('UPDATE members SET '+columns.join(',')+' WHERE id=?',...values,id)];
  if(prefs.read===false||p.read===false&&prefs.read===true)writes.push(sql('UPDATE sides SET receipt=0 WHERE owner=?',id));
  if(prefs.typing===false)writes.push(sql('UPDATE sides SET typing=0 WHERE owner=?',id));
  await db.batch(writes);
  return {};
 }
 if(op==='find'){
  await limit('find:'+id,12);
  const a=await one('SELECT id,name,handle,pub,photo,bio,seen,prefs FROM members WHERE handle=? AND id<>?',text(q.handle,24).toLowerCase(),id);
  const b=a&&await one('SELECT blocked FROM sides WHERE blocked=1 AND ((owner=? AND peer=?) OR (owner=? AND peer=?))',a.id,id,id,a.id);
  if(!a||b?.blocked)return {};
  const l=await one('SELECT accepted FROM links WHERE pair=?',[id,a.id].sort().join('.'));
  if(!l?.accepted&&getPrefs(a).discoverable===false)return {};
  const person=profile(a,!!l?.accepted);
  if(q.fingerprint!==undefined){
   assert(q.fingerprint===await hash(a.pub),'Security code does not match',409);
   person.pub=a.pub;
  }
  return {person};
 }
 if(op==='sync'){
  if(t-me.active>=30000||!me.seen||t-me.seen>30000){
   await db.batch([sql('UPDATE devices SET active=? WHERE token=?',t,token),sql('UPDATE members SET seen=? WHERE id=?',t,id)]);
  }
  const list=await all(`SELECT m.id,m.handle,m.pub,m.name,m.bio,m.photo_rev,CASE WHEN CAST(json_extract(?, '$."'||m.id||'"') AS INTEGER)=m.photo_rev THEN NULL ELSE m.photo END photo,m.prefs,m.seen,l.src,l.pair,l.accepted,l.ttl,l.revision,
    s.blocked,s.archived,s.favorite,s.muted,s.theme,s.saved_name,s.hidden_revision,s.cleared,s.opened mine,s.got delivered,b.opened,b.receipt,b.got,b.typing,
    (SELECT max(at) FROM calls WHERE pair=l.pair AND at>coalesce(s.cleared,0)) recentCall,
    (SELECT silent FROM letters WHERE pair=l.pair AND author=m.id AND (CASE WHEN s.owner<m.id THEN hidden_a ELSE hidden_b END)=0 AND at<=? ORDER BY at DESC,id DESC LIMIT 1) silent,
    msg.at latest,msg.id previewId,msg.author previewAuthor,msg.expires previewExpiry,msg.onceonly previewOnce,msg.body previewBody,
    (SELECT count(*) FROM letters WHERE pair=l.pair AND author=m.id AND (CASE WHEN s.owner<m.id THEN hidden_a ELSE hidden_b END)=0 AND at>max(coalesce(s.opened,0),coalesce(s.cleared,0)) AND at<=? AND (expires IS NULL OR expires>?)) unread
    FROM links l JOIN members m ON m.id=CASE WHEN l.src=? THEN l.dst ELSE l.src END
    LEFT JOIN sides s ON s.owner=? AND s.peer=m.id LEFT JOIN sides b ON b.owner=m.id AND b.peer=?
    LEFT JOIN letters msg ON msg.id=(SELECT v.id FROM letters v WHERE v.pair=l.pair AND (CASE WHEN s.owner<m.id THEN v.hidden_a ELSE v.hidden_b END)=0 AND v.at<=? AND v.at>coalesce(s.cleared,0)
      AND (v.expires IS NULL OR v.expires>?) ORDER BY v.at DESC,v.id DESC LIMIT 1)
    WHERE (l.src=? OR l.dst=?) AND NOT coalesce(s.blocked,0) AND NOT coalesce(b.blocked,0)
    ORDER BY max(coalesce(latest,0),coalesce(recentCall,0)) DESC,m.handle LIMIT 150`,JSON.stringify(q.photos&&typeof q.photos==='object'&&Object.keys(q.photos).length<=151?q.photos:{}),t,t,t,id,id,id,t,t,id,id);
  const changes=[];
  const contacts=list.map(r=>{
   const prefs=getPrefs(r);
   if(r.unread&&(!r.delivered||r.delivered<r.latest))changes.push(sql('UPDATE sides SET got=max(coalesce(got,0),?) WHERE owner=? AND peer=?',t,id,r.id));
   return {...profile(r,!!r.accepted),photoRev:r.photo_rev,state:r.accepted?'friend':r.src===id?'sent':'received',archived:r.archived,favorite:r.favorite,muted:r.muted,theme:r.theme,ttl:r.ttl,revision:r.revision,hiddenRevision:r.hidden_revision,recentCall:r.recentCall,latest:r.latest,unread:r.unread,silent:r.silent,
    preview:q.previews&&r.accepted&&r.previewId&&r.latest>=(r.recentCall||0)?{
     key:r.previewId+'-'+r.previewBody.slice(-24),author:r.previewAuthor,expires:r.previewExpiry,
     once:!!r.previewOnce,body:r.previewOnce?undefined:r.previewBody
    }:undefined,
    savedName:r.accepted&&r.saved_name||undefined,
    typing:prefs.typing!==false&&r.typing>t-4800,read:prefs.read!==false?(r.receipt??r.opened):0,got:r.got};
  });
  // Advance this user's delivery cursor only when incoming messages exist.
  if(changes.length){
   await db.batch(changes.slice(0,30));
   tell(list.filter(r=>r.unread&&(!r.delivered||r.delivered<r.latest)).slice(0,30).map(r=>r.id));
  }
  const calls=await all(`SELECT c.id,c.at,c.video,c.caller,CASE WHEN c.status='ringing' AND c.at<=? THEN 'missed' ELSE c.status END status,c.connected,c.updated,CASE WHEN l.src=? THEN l.dst ELSE l.src END peer
   FROM calls c JOIN links l ON l.pair=c.pair WHERE (l.src=? OR l.dst=?) AND NOT EXISTS (SELECT 1 FROM sides WHERE blocked=1 AND ((owner=l.src AND peer=l.dst) OR (owner=l.dst AND peer=l.src))) ORDER BY c.at DESC LIMIT 50`,t-60000,id,id,id);
  const snapshot={me:self(me),contacts,calls,mail,...(env.HUB?{live:true}:{})};
  if(q.desk===true){
   snapshot.desk={replies:me.replies,owner:!!owner,staff};
   if(staff)Object.assign(snapshot.desk,await one(`SELECT
    (SELECT count(*) FROM abuse_reports WHERE closed=0 AND reviewed=0) reports,
    (SELECT count(*) FROM help_threads WHERE closed=0 AND staff_unread=1) requests`));
  }
  if(q.groups===true){
   if(q.groupRows===true){
    snapshot.rooms=await roomsForInbox();
    snapshot.groupNews=snapshot.rooms.some(r=>!r.joined||r.unread);
   }else snapshot.groupNews=!!(await one(`SELECT 1 FROM circle_members m WHERE m.person=? AND (m.joined=0 OR
    EXISTS(SELECT 1 FROM circle_posts p JOIN circles c ON c.id=p.room WHERE p.room=m.room AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.person=m.person AND h.seq=p.seq) AND p.seq>m.seen AND p.author<>?
     AND (p.expires IS NULL OR p.expires>?) AND (p.version=c.version OR EXISTS(
      SELECT 1 FROM circle_keys k WHERE k.room=m.room AND k.person=m.person AND k.version=p.version)))) LIMIT 1`,id,id,t));
   const pending=await all(`SELECT c.id FROM circles c JOIN circle_members m ON m.room=c.id AND c.creator=m.person
    WHERE c.creator=? AND c.pending=1 AND m.joined=1 LIMIT 6`,id);
   if(pending.length)snapshot.rotations=pending.map(r=>r.id);
  }
  if(typeof q.stamp==='string'){
   const stamp=await hash(JSON.stringify(snapshot,(key,value)=>key==='body'?undefined:key==='photo'&&(value===null||String(value).startsWith('data:'))?true:value)+me.photo_rev);
   if(stamp===q.stamp)return {unchanged:true,now:t,...(env.HUB?{live:true}:{})};
   // Stamp the complete snapshot before omitting ciphertext the client already has.
   for(const person of contacts)if(person.preview&&q.previews[person.id]===person.preview.key)delete person.preview.body;
   return {...snapshot,stamp,now:t};
  }
  return {...snapshot,now:t};
 }
 // Only accepted contacts can be invited. Each member's copy of the room
 // key is sealed on the creator's device with the existing pairwise channel.
 if(op==='circleCreate'){
  const {room,boxes,title}=q;
  check(typeof room==='string'&&/^[a-f0-9-]{36}$/.test(room)&&cipher(title,500));
  check(Array.isArray(boxes)&&boxes.length>=3&&boxes.length<=12&&boxes.every(b=>b&&str(b.person,32)&&cipher(b.box,300)));
  const ids=new Set(boxes.map(b=>b.person));check(ids.size===boxes.length&&ids.delete(id));
  await limit('circle-new:'+id,12,3600000);
  const allowed=await all(`SELECT s.peer FROM sides s JOIN links l ON (l.src=s.owner AND l.dst=s.peer OR l.src=s.peer AND l.dst=s.owner)
    JOIN sides b ON b.owner=s.peer AND b.peer=s.owner
    WHERE s.owner=? AND s.blocked=0 AND b.blocked=0 AND l.accepted=1`,id);
  assert([...ids].every(x=>allowed.some(a=>a.peer===x)),'Invite accepted contacts only.');
  const clashes=await one('SELECT 1 FROM sides WHERE blocked=1 AND owner IN (SELECT value FROM json_each(?)) AND peer IN (SELECT value FROM json_each(?))',JSON.stringify([...ids]),JSON.stringify([...ids]));
  assert(!clashes,'Some of these contacts cannot share a group.');
  const pub=(await one('SELECT pub FROM members WHERE id=?',id)).pub;
  await db.batch([sql('INSERT INTO circles(id,creator,creator_pub,title,created) VALUES(?,?,?,?,?)',room,id,pub,title,t),
   ...boxes.map(b=>sql('INSERT INTO circle_members(room,person,envelope,joined) VALUES(?,?,?,?)',room,b.person,b.box,+(b.person===id)))]);
  return {room};
 }
 async function roomsForInbox(){
  const visible=`p.room=c.id AND (p.expires IS NULL OR p.expires>?)
   AND (p.version=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=c.id AND k.person=m.person AND k.version=p.version))
   AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.person=m.person AND h.seq=p.seq)`;
  const rooms=await all(`SELECT c.id,c.creator,c.creator_pub pub,
    CASE WHEN c.pending=1 THEN (SELECT id FROM members WHERE pub=c.creator_pub LIMIT 1) ELSE c.creator END issuer,
    CASE WHEN c.pending=1 THEN (SELECT handle FROM members WHERE pub=c.creator_pub LIMIT 1) ELSE u.handle END issuerHandle,
    c.title,c.ttl,c.version,c.roster,c.pending,c.board_owner_only ownerOnly,m.envelope,m.joined,m.seen,m.muted,u.handle,
    last.seq latest,coalesce(last.created,c.created) activity,
    (SELECT count(*) FROM circle_posts p WHERE ${visible} AND p.seq>m.seen AND p.author<>m.person) unread,
    (SELECT count(*) FROM circle_members WHERE room=c.id) total FROM circle_members m
    JOIN circles c ON c.id=m.room LEFT JOIN members u ON c.creator=u.id
    LEFT JOIN circle_posts last ON last.seq=(SELECT max(p.seq) FROM circle_posts p WHERE ${visible}) WHERE m.person=?
    AND NOT EXISTS(SELECT 1 FROM sides s WHERE s.blocked=1 AND ((s.owner=? AND s.peer=c.creator) OR (s.peer=? AND s.owner=c.creator)))
    ORDER BY coalesce(last.created,c.created) DESC`,t,t,id,id,id);
  return rooms;
 }
 if(op==='circles')return {rooms:await roomsForInbox()};
 if(op==='circleMute'){
  check(typeof q.room==='string'&&/^[a-f0-9-]{36}$/.test(q.room)&&typeof q.muted==='boolean');
  await limit('group-mute:'+id,30);
  const changed=await one('UPDATE circle_members SET muted=? WHERE room=? AND person=? AND joined=1 RETURNING muted',+q.muted,q.room,id);
  assert(changed,'Join the group first.');
  if(q.muted)await run('UPDATE circle_alerts SET expires=0 WHERE room=? AND person=?',q.room,id);
  return changed;
 }
 if(['boardPolicy','boardList','boardAdd','boardRemove','circleFile','circleAck','circleReact','circleJoin','circleLeave','circleSend','circleHistory','circleHide','circleEdit','circleDelete','circleTimer','circleRotate','circleRoster'].includes(op)){
  if(op==='circleHide'||op==='circleEdit'){
   check(typeof q.room==='string'&&/^[a-f0-9-]{36}$/.test(q.room)&&Number.isSafeInteger(q.seq)&&q.seq>0);
   if(op==='circleEdit')check(cipher(q.body,12500)&&Number.isSafeInteger(q.version)&&q.version>0);
   await limit(op+':'+id,60);
  }
  const room=text(q.room,36);
  const seat=await one(`SELECT m.joined,m.muted,c.creator,c.version,c.roster,c.pending,c.ttl,c.board_owner_only ownerOnly,c.revision+m.hidden_revision revision
   FROM circle_members m JOIN circles c ON c.id=m.room WHERE m.room=? AND m.person=?`,room,id);
  assert(seat,'This group is unavailable.');
  if(op==='circleLeave'){
   await run('DELETE FROM circle_members WHERE room=? AND person=?',room,id);
   return {};
  }
  if(op==='circleDelete'){
   check(Number.isSafeInteger(q.seq));
   assert(seat.joined&&await one(`DELETE FROM circle_posts WHERE room=? AND author=? AND seq=?
    AND (delivered_at IS NULL OR delivered_at>?)
    AND EXISTS(SELECT 1 FROM circle_members WHERE room=? AND person=? AND joined=1) RETURNING seq`,room,id,q.seq,t-600000,room,id),'Only the author can delete within 10 minutes of delivery.');
   if(env.BUCKET)defer(reclaim(db,env.BUCKET));
   return {};
  }
  const people=()=>all(`SELECT u.id,u.handle,m.joined,CASE WHEN c.creator=? THEN u.pub END pub FROM circle_members m
   JOIN members u ON m.person=u.id JOIN circles c ON c.id=m.room WHERE m.room=?
   AND EXISTS(SELECT 1 FROM circle_members WHERE room=m.room AND person=? AND joined=1)`,id,room,id);
  if(['circleRotate','circleTimer','circleRoster'].includes(op)){
   assert(seat.joined&&seat.creator===id,'Only the group creator can do that.');
   if(op==='circleRoster')return {people:await people(),...seat};
   if(op==='circleTimer'){
    check([0,3600,86400,604800].includes(q.ttl));
    assert(await one('UPDATE circles SET ttl=? WHERE id=? AND creator=? RETURNING id',q.ttl,room,id));
    return {ttl:q.ttl};
   }
   await limit('circle-rotate:'+id,30);
   const {boxes,title,add,remove}=q;
   check(cipher(title,500)&&Array.isArray(boxes)&&boxes.length>=1&&boxes.length<=12&&boxes.every(b=>b&&str(b.person,32)&&cipher(b.box,300)));
   const stale='Group changed. Refresh and try again.';
   assert(q.version===seat.version&&q.roster===seat.roster,stale,409);
   const members=new Set((await people()).map(p=>p.id));
   if(add){
    check(!remove&&str(add,32)&&!members.has(add)&&members.size<12);
    assert(await one(`SELECT 1 FROM links l JOIN sides a ON a.owner=? AND a.peer=? JOIN sides b ON b.peer=a.owner AND b.owner=a.peer
     WHERE l.accepted=1 AND a.blocked=0 AND b.blocked=0 AND ((l.src=a.owner AND l.dst=a.peer) OR (l.dst=a.owner AND l.src=a.peer))`,id,add),'Invite accepted contacts only.');
    assert(!await one(`SELECT 1 FROM circle_members m JOIN sides s ON (s.peer=m.person AND s.owner=? OR s.owner=m.person AND s.peer=?) WHERE m.room=? AND s.blocked=1`,add,add,room),'Some contacts cannot share a group.');
    members.add(add);
   }else if(remove){
    check(remove!==id&&members.size>3&&members.delete(remove),'Keep at least three people.');
   }else assert(seat.pending,stale,409);
   check(boxes.length===members.size&&boxes.every(b=>members.delete(b.person)),'Supply exactly one key for each remaining member.');
   // A per-request guard makes every statement in a stale batch a no-op.
   const token=crypto.randomUUID(),guard='EXISTS(SELECT 1 FROM circles WHERE id=? AND mutation=?)';
   const batch=[sql('UPDATE circles SET mutation=? WHERE id=? AND creator=? AND version=? AND roster=? RETURNING id',token,room,id,q.version,q.roster),
    sql(`INSERT INTO circle_keys(room,person,version,pub,envelope) SELECT m.room,m.person,c.version,c.creator_pub,m.envelope
     FROM circle_members m JOIN circles c ON m.room=c.id WHERE c.id=? AND c.mutation=?`,room,token)];
   if(remove)batch.push(sql('DELETE FROM circle_members WHERE room=? AND person=? AND '+guard,room,remove,room,token));
   for(const b of boxes)batch.push(sql('INSERT INTO circle_members(room,person,envelope) SELECT ?,?,? WHERE '+guard+
    ' ON CONFLICT(room,person) DO UPDATE SET envelope=excluded.envelope',room,b.person,b.box,room,token));
   batch.push(sql(`UPDATE circles SET version=version+1,roster=roster+1,title=?,creator_pub=(SELECT pub FROM members WHERE id=?),
    pending=0,mutation=NULL WHERE id=? AND mutation=?`,title,id,room,token));
   const [result]=await db.batch(batch);
   assert(result.results.length,stale,409);
   return {version:seat.version+1};
  }
  const conflict=await one(`SELECT 1 FROM circle_members m JOIN sides s ON (s.peer=m.person AND s.owner=? OR s.owner=m.person AND s.peer=?) WHERE m.room=? AND s.blocked=1`,id,id,room);
  assert(!conflict,'A blocked contact is in this group. You can leave the group.');
  if(op==='circleJoin'){await run('UPDATE circle_members SET joined=1 WHERE room=? AND person=?',room,id);return {}}
  assert(seat.joined,'Accept the invitation first.');
  const source=`FROM circle_posts p JOIN circles c ON c.id=p.room
    JOIN circle_members m ON m.room=p.room AND m.person=? AND m.joined=1
    WHERE p.room=? AND p.seq=? AND (p.expires IS NULL OR p.expires>?)
    AND (p.version=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=m.room AND k.person=m.person AND k.version=p.version))
    AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.person=m.person AND h.seq=p.seq)`;
  const roomKeys=async versions=>versions.length?all(`SELECT version,pub,envelope,(SELECT id FROM members WHERE pub=k.pub LIMIT 1) issuer,
   (SELECT handle FROM members WHERE pub=k.pub LIMIT 1) issuerHandle FROM circle_keys k WHERE room=? AND person=? AND version IN (SELECT value FROM json_each(?))`,room,id,JSON.stringify(versions)):[];
  if(op==='boardPolicy'){
   check(typeof q.ownerOnly==='boolean');
   assert(await one('UPDATE circles SET board_owner_only=? WHERE id=? AND creator=? RETURNING id',+q.ownerOnly,room,id));
   return {};
  }
  if(op==='boardList'){
   const entries=await all(`SELECT b.seq,b.version,b.author,b.body,b.created,p.expires,u.handle
    FROM circle_board b JOIN members u ON u.id=b.author JOIN circle_posts p ON b.seq=p.seq
    JOIN circle_members m ON m.room=b.room AND m.person=? AND m.joined=1 JOIN circles c ON c.id=m.room
    WHERE b.room=? AND (p.expires IS NULL OR p.expires>?)
     AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.person=m.person AND h.seq=b.seq AND h.room=b.room)
     AND (p.version=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=b.room AND k.person=m.person AND k.version=p.version))
     AND (b.version=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=b.room AND k.person=m.person AND k.version=b.version))
    ORDER BY b.created DESC LIMIT 100`,id,room,t);
   return {entries,keys:await roomKeys([...new Set(entries.map(b=>b.version).filter(v=>v!==seat.version))]),...seat,now:t};
  }
  if(['boardAdd','boardRemove','circleReact','circleFile','circleAck'].includes(op)){
   check(Number.isSafeInteger(q.seq)&&q.seq>0);
   const args=[id,room,q.seq,t];
   if(op==='circleFile'&&Number.isInteger(q.part)&&q.part>0)await limit('get-piece:'+id,240);
   else await limit(op+':'+id,op==='boardAdd'?20:90);
   if(op==='boardRemove'){
    assert(await one(`DELETE FROM circle_board WHERE room=? AND seq=? AND (author=? OR EXISTS(
     SELECT 1 FROM circles c WHERE c.id=circle_board.room AND c.creator=?)) RETURNING seq`,room,q.seq,id,id),'Only the author or owner can remove this entry.');
    return {};
   }
   if(op==='boardAdd'||op==='circleReact'){
    const board=op==='boardAdd';
    check(Number.isSafeInteger(q.version)&&q.version>0&&(cipher(q.body,board?12500:320)||!board&&q.body===null));
    const eligible=source+' AND c.pending=0 AND c.version=?';
    if(board){
     const added=await one(`INSERT INTO circle_board(room,seq,author,version,body,created)
      SELECT p.room,p.seq,m.person,c.version,?,? `+eligible+`
      AND (c.board_owner_only=0 OR c.creator=m.person) AND (SELECT count(*) FROM circle_board WHERE room=c.id)<100
      ON CONFLICT(room,seq) DO NOTHING RETURNING seq`,q.body,t,...args,q.version);
     assert(added,'Check Board permissions, space and whether this post is already on the Board.');
    }else if(q.body===null){
     assert(await one('SELECT 1 '+eligible,...args,q.version));
     await run('DELETE FROM circle_reactions WHERE seq=? AND person=?',q.seq,id);
    }else assert(await one(`INSERT INTO circle_reactions(seq,person,version,body)
      SELECT p.seq,m.person,c.version,? `+eligible+`
      ON CONFLICT(seq,person) DO UPDATE SET version=excluded.version,body=excluded.body RETURNING seq`,q.body,...args,q.version));
    return {};
   }
   const post=await one('SELECT p.version,p.author '+source+' AND p.media=1',...args);
   assert(post,'Attachment unavailable.');
   if(op==='circleAck'){
    await run('INSERT OR IGNORE INTO circle_downloads(seq,person) VALUES(?,?)',q.seq,id);
    // The relay copy is shared. A single download cannot delete another member's file.
    const outstanding=await one(`SELECT 1 FROM circle_members m JOIN circles c ON c.id=m.room WHERE m.room=? AND m.person<>?
     AND (?=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=m.room AND k.person=m.person AND k.version=?))
     AND NOT EXISTS(SELECT 1 FROM circle_downloads d WHERE d.seq=? AND d.person=m.person)
     AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=m.room AND h.seq=? AND h.person=m.person) LIMIT 1`,
     room,post.author,post.version,post.version,q.seq,q.seq);
    if(!outstanding){
     await db.batch([sql('UPDATE file_relay SET post=NULL WHERE post=?',q.seq),sql('DELETE FROM circle_parts WHERE seq=?',q.seq)]);
     if(env.BUCKET)defer(reclaim(db,env.BUCKET));
    }
    return {};
   }
   const ref=await one('SELECT object_key,bytes FROM file_relay WHERE post=? AND expires>?',q.seq,t);
   const payload=ref?await fetchPiece(env.BUCKET,ref,q.part):
    {file:(await all('SELECT payload FROM circle_parts WHERE seq=? AND expires>? ORDER BY part',q.seq,t)).map(x=>x.payload).join('')};
   assert(payload.file&&await one('SELECT 1 '+source,id,room,q.seq,Date.now()),'No longer available on this device.',410);
   return payload;
  }
  if(op==='circleHide'||op==='circleEdit'){
   const args=[id,room,q.seq,t];
   if(op==='circleHide')assert(await one('INSERT INTO circle_hidden(room,person,seq) SELECT p.room,m.person,p.seq '+source+' RETURNING seq',...args),'Message unavailable.');
   else assert(await one('UPDATE circle_posts SET body=?,edited=? WHERE media=0 AND author=? AND version=? AND seq IN (SELECT p.seq '+source+' AND c.pending=0) RETURNING seq',q.body,t,id,q.version,...args),'You can only edit your own available messages.');
   return {};
  }
  if(op==='circleSend'){
   check(cipher(q.body,12500)&&typeof q.nonce==='string'&&/^[a-f0-9-]{36}$/.test(q.nonce));
   if(q.uploadPart===undefined)await limit('circle-send:'+id,75);
   else await limit('file-piece:'+id,240);
   const existing=()=>one('SELECT seq FROM circle_posts WHERE room=? AND author=? AND nonce=?',room,id,q.nonce);
   const prior=await existing();if(prior)return prior;
   const file=q.file??'';
   check(file===''||cipher(file,9400000)||env.BUCKET&&typeof file==='object','Choose a file up to 500 MiB.');
   const version=q.version??1;
   assert(!seat.pending&&version===seat.version,'Group key changed. Try sending again.',409);
   if(q.uploadPart!==undefined)return uploadPiece(db,env,id,q,t);
   let object;
   if(file){
    await cleanup(db,env.BUCKET);
    if(env.BUCKET)object=await stageFile(db,env.BUCKET,id,file,t,env.LOCAL);
    else{
     const usage=await one('SELECT sum(bytes) total,sum(CASE WHEN owner=? THEN bytes ELSE 0 END) own FROM (SELECT owner,bytes FROM parcels UNION ALL SELECT owner,bytes FROM circle_parts)',id);
     assert(usage.total+file.length<64000000&&usage.own+file.length<12000000,'Temporary storage is full.',429);
    }
   }
   const parts=[sql(`INSERT INTO circle_posts(room,author,nonce,body,created,version,expires,media)
    SELECT c.id,m.person,?,?,?,c.version,CASE WHEN c.ttl>0 THEN ?+1000*c.ttl END,?
    FROM circles c JOIN circle_members m ON m.room=c.id WHERE c.id=? AND m.person=? AND m.joined=1 AND c.pending=0 AND c.version=?
    ON CONFLICT(room,author,nonce) DO NOTHING RETURNING seq`,q.nonce,q.body,t,t,+!!file,room,id,version)];
   const match=' FROM circle_posts WHERE room=? AND author=? AND nonce=? AND media=1 AND body=? AND created=?';
   const args=[room,id,q.nonce,q.body,t];
   if(object)parts.push(sql('UPDATE file_relay SET post=(SELECT seq'+match+'),staged=0,expires=? WHERE object_key=? AND staged=1',...args,Math.min(t+3*day,seat.ttl?t+seat.ttl*1000:Infinity),object));
   else for(let i=0;i<file.length;i+=350000){
    const part=file.slice(i,i+350000);
    parts.push(sql('INSERT INTO circle_parts(seq,part,payload,owner,expires,bytes) SELECT seq,?,?,?,min(?,coalesce(expires,?)),?'+match,
     parts.length-1,part,id,t+3*day,t+3*day,part.length,...args));
   }
   try{
    const posted=(await db.batch(parts))[0].results[0];
    if(posted){
     defer(wakeGroup(env,u.origin,posted.seq));
     return posted;
    }
   }catch(e){
    if(object)await abandon(db,env.BUCKET,object).catch(()=>{});
    const retry=await existing();if(retry)return retry;throw e;
   }
   if(object)await abandon(db,env.BUCKET,object).catch(()=>{});
   const retry=await existing();assert(retry,'Group key changed. Try sending again.',409);return retry;
  }
  check(q.deferSeen===undefined||typeof q.deferSeen==='boolean');
  if(q.seenThrough!==undefined)check(q.deferSeen===true&&q.room===room&&Number.isSafeInteger(q.seenThrough)&&q.seenThrough>0);
  const before=Number.isSafeInteger(q.before)?q.before:Number.MAX_SAFE_INTEGER;
  const after=Number.isSafeInteger(q.after)?q.after:0;
  const data=await all(`SELECT p.seq,p.body,p.created,p.nonce,p.author,p.version,p.edited,p.expires,p.media,u.handle,p.delivered_at deliveredAt FROM circle_posts p
   JOIN members u ON u.id=p.author JOIN circle_members m ON m.room=p.room AND m.person=? AND m.joined=1
   WHERE NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.person=m.person AND h.seq=p.seq)
    AND p.room=? AND p.seq<? AND p.seq>? AND (p.expires IS NULL OR p.expires>?) AND (p.version=? OR
    EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=m.room AND k.person=m.person AND k.version=p.version))
   ORDER BY p.seq `+(after?'ASC':'DESC')+' LIMIT 40',id,room,before,after,t,seat.version);
  if(after)data.reverse();
  // Start once, when another member first receives a visible post. This
  // is independent of acknowledging it as read or opening its attachment.
  const received=[];
  for(const post of data)if(post.author!==id){
   if(post.deliveredAt==null)received.push(post.seq);
   delete post.deliveredAt;
  }
  if(received.length){
   await run(`UPDATE circle_posts SET delivered_at=?
   WHERE room=? AND author<>? AND delivered_at IS NULL AND seq IN (SELECT value FROM json_each(?))`,t,room,id,JSON.stringify(received));
   tell(data.filter(post=>received.includes(post.seq)).map(post=>post.author));
  }
  // New clients acknowledge an already displayed post, never the unread page
  // returned by this poll. A stale acknowledgment after deletion is a no-op.
  const seen=q.deferSeen?q.seenThrough:!q.before&&data[0]?.seq;
  if(seen&&await one('UPDATE circle_members SET seen=? WHERE room=? AND person=? AND joined=1 AND seen<? AND EXISTS(SELECT 1 '+source+') RETURNING person',
   seen,room,id,seen,id,room,seen,t))tell([id]);
  const targets=Array.isArray(q.reactions)?q.reactions.filter(Number.isSafeInteger).slice(-80):[];
  const reactions=q.reactions?await all(`SELECT r.seq,r.person,r.version,r.body FROM circle_reactions r
    JOIN circle_posts p ON p.seq=r.seq JOIN circles c ON c.id=p.room JOIN circle_members m ON m.room=p.room AND m.person=? AND m.joined=1
    WHERE p.room=? AND r.seq IN (SELECT value FROM json_each(?)) AND (p.expires IS NULL OR p.expires>?)
     AND (p.version=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=m.room AND k.person=m.person AND k.version=p.version))
     AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.seq=p.seq AND h.person=m.person)`,
    id,room,JSON.stringify([...targets,...data.map(p=>p.seq)]),t):undefined;
  const versions=[...new Set([...data,...(reactions||[])].map(p=>p.version).filter(v=>v!==seat.version))];
  const waiting=Array.isArray(q.deliveryFor)?q.deliveryFor.filter(Number.isSafeInteger).slice(0,80):[];
  const deliveries=waiting.length?await all(`SELECT seq,delivered_at deliveredAt FROM circle_posts p WHERE room=? AND author=?
   AND delivered_at IS NOT NULL AND seq IN (SELECT value FROM json_each(?)) AND (expires IS NULL OR expires>?)
   AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.seq=p.seq AND h.person=?)`,room,id,JSON.stringify(waiting),t,id):[];
  return {data,keys:await roomKeys(versions),reactions,deliveries,people:after?undefined:await people(),...seat,now:t};
 }
 if(op==='blocked')return {people:await all('SELECT id,name,handle FROM members JOIN sides ON peer=id WHERE owner=? AND blocked=1',id)};
 const peer=await one('SELECT id,prefs,pub FROM members WHERE id=? AND id<>?',text(q.peer,32),id);
 check(peer,'Contact unavailable.');
 const other=peer.id,pair=[id,other].sort().join('.'),side=id<other?'a':'b',prefs=getPrefs(peer);
 const rel=await one(`SELECT l.*,s.blocked,s.cleared,s.got,b.blocked denied FROM links l LEFT JOIN sides s ON s.owner=? AND s.peer=? LEFT JOIN sides b ON b.owner=? AND b.peer=? WHERE pair=?`,id,other,other,id,pair);
 if(op==='block'){
  await db.batch(blockActions(other,pair,q.on));
  return {};
 }
 if(op==='request'){
  await limit('request:'+id,20,3600000);
  if(q.fingerprint!==undefined)assert(q.fingerprint===await hash(peer.pub),'Security code does not match',409);
  assert(!rel&&prefs.discoverable!==false&&(!prefs.requests||prefs.requests==='everyone'),'Requests are unavailable.');
  assert(!(await one('SELECT owner FROM sides WHERE blocked=1 AND ((owner=? AND peer=?) OR (owner=? AND peer=?))',id,other,other,id)));
  await db.batch([sql('INSERT INTO links(pair,src,dst) VALUES(?,?,?)',pair,id,other),
    sql('INSERT OR IGNORE INTO sides(owner,peer) VALUES(?,?)',id,other),sql('INSERT OR IGNORE INTO sides(owner,peer) VALUES(?,?)',other,id)]);
  return {};
 }
 assert(rel&&!rel.blocked&&!rel.denied,'Contact unavailable.');
 if(op==='respond'){
  assert(!rel.accepted&&(!q.accept||other===rel.src));
  await run(q.accept?'UPDATE links SET accepted=1 WHERE pair=? AND accepted=0':'DELETE FROM links WHERE pair=? AND accepted=0',pair);
  return {};
 }
 assert(rel.accepted,'Accept this contact first.');
 // Ink Relay v2. The server owns the turn clock and score. Drawing data,
 // guesses and prompts stay sealed. A per-turn tag lets either phone finish
 // a turn even if the other phone is temporarily disconnected.
 if(op==='inkMatch'){
  const game=q.game,action=q.action||'poll';
  check(typeof game==='string'&&/^[a-zA-Z0-9_-]{15,50}$/.test(game));
  check(['create','join','poll','pick','draw','guess'].includes(action));
  const tagOK=v=>cipher(v,43)&&v.length===43;
  if(action==='create'){
   const {seconds,rounds,seed,deck}=q;
   check(Number.isInteger(seconds)&&seconds>=15&&seconds<=300,'Choose 15 to 300 seconds.');
   check(Number.isInteger(rounds)&&rounds>=1&&rounds<=10,'Choose 1 to 10 rounds.');
   check(cipher(seed,220)&&Array.isArray(deck)&&deck.length===rounds*2);
   const validateCard=card=>{
    check(card&&cipher(card.word,200)&&tagOK(card.tag)&&Number.isInteger(card.length)&&card.length>=2&&card.length<=32);
    return {word:card.word,tag:card.tag,length:card.length};
   };
   // Existing one-word matches remain playable. New turns have four sealed
   // candidates until the artist commits one and the other three are discarded.
   const multi=Array.isArray(deck[0]);
   const cards=deck.map(entry=>{
    if(!multi)return validateCard(entry);
    check(Array.isArray(entry)&&entry.length===4);
    const choices=entry.map(validateCard);
    check(new Set(choices.map(c=>c.tag)).size===4);
    return choices;
   });
   await limit('new-ink:'+id,12);
   const state={host:id,seconds,rounds,seed,cards,turn:0,joined:false,start:0,points:[0,0],solved:false};
   await run(`INSERT INTO ink(pair,game,artist,board,expires,match_state) VALUES(?,?,?,'',?,?)
     ON CONFLICT(pair) DO UPDATE SET game=excluded.game,artist=excluded.artist,board='',guess='',revision=1,
     expires=excluded.expires,match_state=excluded.match_state WHERE ink.game<>excluded.game`,
     pair,game,id,t+900000,JSON.stringify(state));
   return {game};
  }
  if(action==='pick'){
   check(Number.isInteger(q.turn)&&q.turn>=0&&q.turn<20);
   check(Number.isInteger(q.index)&&q.index>=0&&q.index<4);
  }
  if(action==='draw'||action==='guess'){
   check(Number.isInteger(q.turn)&&q.turn>=0&&q.turn<20);
   check(action==='draw'?cipher(q.board,52000):cipher(q.guess,500)&&tagOK(q.tag));
  }
  for(let attempt=0;attempt<5;attempt++){
   const row=await one(`SELECT artist,revision,expires,match_state,guess,CASE WHEN revision<>? THEN board END board
    FROM ink WHERE pair=? AND game=? AND match_state IS NOT NULL`,Number(q.revision)||0,pair,game);
   const now=Date.now();
   assert(row&&row.expires>now,'Match expired or replaced. Start a new match from Chat tools.',410);
   const s=JSON.parse(row.match_state),total=s.rounds*2,width=s.seconds*1000;
   let artist=row.artist,expires=row.expires,board=row.board,guess=row.guess,changed=false;
   const choosing=()=>Array.isArray(s.cards[s.turn]);
   const finish=(solved,at)=>{
    if(solved)s.points[artist===s.host?1:0]++;
    s.solved=solved;s.turn++;s.start=at+3000;
    artist=artist===id?other:id;board='';guess='';changed=true;
    if(s.turn===total||choosing())expires=now+900000;
   };
   if(action==='join'&&id!==s.host&&!s.joined){s.joined=true;changed=true}
   // The first picker is available once both players have joined.
   if(s.joined&&!s.start&&id===s.host){
    s.start=choosing()?now:now+3000;
    expires=now+900000+(choosing()?0:(width+3000)*total);changed=true;
   }
   while(s.start&&s.turn<total&&!choosing()&&now>=s.start+width)finish(false,s.start+width);
   if(action==='pick'&&q.turn===s.turn&&s.turn<total){
    assert(artist===id,'Only the artist can choose a word.');
    assert(s.start&&now>=s.start,'Wait for your turn.',409);
    if(choosing()){
     s.cards[s.turn]=s.cards[s.turn][q.index];
     s.start=now;expires=now+width+900000;changed=true;
    }
   }
   if((action==='draw'||action==='guess')&&q.turn===s.turn&&s.turn<total){
    assert(!choosing()&&s.start&&now>=s.start,'Wait for the drawing to start.',409);
    assert((action==='draw')===(artist===id),'Wait for your turn.');
    if(action==='draw'){board=q.board;changed=true}
    else if(same(s.cards[s.turn].tag,q.tag))finish(true,now);
    else{guess=q.guess;changed=true}
   }
   let revision=row.revision;
   if(changed){
    // Atomically commit against the frame read above. Delayed uploads and
    // duplicated guesses can never advance or repaint a later turn.
    const won=await one(`UPDATE ink SET artist=?,board=coalesce(?,board),guess=?,expires=?,match_state=?,
      revision=revision+1 WHERE pair=? AND game=? AND revision=? AND match_state IS NOT NULL RETURNING revision`,
     artist,board??null,guess,expires,JSON.stringify(s),pair,game,revision);
    if(!won)continue;
    revision=won.revision;
   }
   if(revision===q.revision)return {same:true,now};
   const done=s.turn===total,picking=choosing(),card=picking?null:s.cards[s.turn];
   return {now,revision,turn:s.turn,rounds:s.rounds,seconds:s.seconds,joined:s.joined,start:s.start,
    until:s.start&&!done&&!picking?s.start+width:0,done,artist:done?null:artist,host:s.host,points:s.points,
    picking,options:picking&&s.start&&artist===id?s.cards[s.turn].map(c=>c.word):null,
    word:artist===id&&card?card.word:null,length:card?.length||0,seed:s.seed,
    reveal:s.turn?s.cards[s.turn-1].word:null,solved:s.solved,guess,board};
  }
  assert(false,'Board changed. Syncing again.',409);
 }
 if(op==='ink'){
  const game=text(q.game,50);
  check(/^[a-zA-Z0-9_-]{15,50}$/.test(game));
  if(q.start){
   await limit('new-ink:'+id,12);
   check(cipher(q.board,52000));
   await run('INSERT INTO ink(pair,game,artist,board,expires) VALUES(?,?,?,?,?) ON CONFLICT(pair) DO UPDATE SET game=excluded.game,artist=excluded.artist,board=excluded.board,guess=\'\',revision=1,expires=excluded.expires,match_state=NULL WHERE ink.match_state IS NULL OR ink.expires<=?',pair,game,id,q.board,t+600000,t);
   return {revision:1};
  }
  if(q.board||q.guess){
   const drawing=!!q.board;
   check(cipher(drawing?q.board:q.guess,drawing?52000:500));
   const changed=await one('UPDATE ink SET '+(drawing?'board':'guess')+'=?,revision=revision+1 WHERE pair=? AND game=? AND artist'+(drawing?'=':'<>')+'? AND expires>? AND match_state IS NULL RETURNING revision',drawing?q.board:q.guess,pair,game,id,t);
   assert(changed,'Round unavailable.',410);
  }
  const frame=await one('SELECT revision,artist,CASE WHEN revision<>? THEN board END board,guess FROM ink WHERE pair=? AND game=? AND expires>? AND match_state IS NULL',Number(q.revision)||0,pair,game,t);
  assert(frame,'Round finished. Start a new one.',410);
  return frame;
 }
 if(op==='contactName'){
  check((q.box===''||cipher(q.box,512))&&str(q.previous,512));
  const result=await one('UPDATE sides SET saved_name=? WHERE owner=? AND peer=? AND saved_name=? RETURNING peer',q.box,id,other,q.previous);
  assert(result,'Name changed on another device. Reopen the contact and try again.',409);
  return {saved:true};
 }
 if(op==='side'){
  const options={favorite:+!!q.value,theme:text(q.value,20),muted:+!!q.value,archived:+!!q.value,cleared:t,typing:p.typing===false?0:t,opened:Math.min(t,Number(q.value)||t)};
  check(Object.hasOwn(options,q.key));
  if(q.key==='typing'&&p.typing===false||q.key==='opened'&&p.read===false)actor='';
  if(q.key==='opened'){
   await run("UPDATE sides SET opened=max(opened,?),receipt=CASE WHEN (SELECT json_extract(prefs,'$.read') FROM members WHERE id=?)=0 THEN 0 ELSE max(coalesce(receipt,0),?) END WHERE owner=? AND peer=?",options.opened,id,options.opened,id,other);
  }else await run('UPDATE sides SET '+q.key+'=? WHERE owner=? AND peer=?',options[q.key],id,other);
  return {};
 }
 const hiddenColumn='hidden_'+side;
 if(op==='history'){
  const timeline=q.timeline===true&&!q.mode;
  const callCursor=timeline&&typeof q.prev==='string'&&q.prev.startsWith('call:')?q.prev.slice(5):null;
  const before=Number.isSafeInteger(q.before)?q.before:t+1,prev=callCursor?0:Number.isSafeInteger(q.prev)?q.prev:Number.MAX_SAFE_INTEGER;
  const mode=q.mode==='moments'?' AND moment=1':q.mode==='saved'?' AND s'+side+'=1':q.mode==='pinned'?' AND pinned=1':q.mode==='planned'?' AND author=? AND at>?':'';
  const scheduled=q.mode==='planned';
  const dates=q.mode==='memories'?q.ranges:null;
  if(q.mode==='memories')check(Array.isArray(dates)&&dates.length>0&&dates.length<=32&&dates.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isSafeInteger)&&a[1]>a[0]&&a[1]-a[0]<=26*3600000));
  const memories=dates?' AND onceonly=0 AND expires IS NULL AND ('+dates.map(()=>'(at>=? AND at<?)').join(' OR ')+')':'';
  const data=await all('SELECT id,author,body,nonce,at,expires,edited,flags,pinned,moment,onceonly,media,CASE WHEN author=? THEN delivered_at END deliveredAt,CASE WHEN author=? AND (?=0 OR viewed=2) THEN 0 ELSE viewed END viewed,ra,rb,s'+side+' saved FROM letters WHERE pair=? AND '+hiddenColumn+'=0 AND at>? AND (expires IS NULL OR expires>?) AND (at<? OR (at=? AND id<?))'+(scheduled?mode:' AND at<=?'+mode)+memories+' ORDER BY at DESC,id DESC LIMIT 36',
   id,id,+(prefs.read!==false),pair,rel.cleared||0,t,scheduled&&!q.before?Number.MAX_SAFE_INTEGER:before,before,prev,...(scheduled?[id,t]:[t]),...(dates?dates.flat():[]));
  if(timeline){
   // At equal timestamps letters precede calls. The cursor includes the type so
   // a page boundary inside a run of calls cannot repeat earlier messages.
   const events=await all(`SELECT 'call:'||id id,caller,at,video,CASE WHEN status='ringing' AND at<=? THEN 'missed' ELSE status END status,connected,updated
    FROM calls WHERE pair=? AND at>? AND at<=? AND (at<? OR (at=? AND id<?))
    ORDER BY at DESC,id DESC LIMIT 36`,t-60000,pair,rel.cleared||0,t,before,before,callCursor||'~');
   let i=0;
   for(const event of events){
    while(i<data.length&&data[i].at>=event.at)i++;
    if(i>=36)break;
    data.splice(i++,0,event);
   }
   if(data.length>36)data.length=36;
  }
  // History can reach an open chat before the next inbox sync.
  const received=data.find(m=>m.author===other&&m.at>(rel.got||0));
  if(received){await run('UPDATE sides SET got=? WHERE owner=? AND peer=? AND coalesce(got,0)<?',received.at,id,other,received.at);tell([other])}
  if(typeof q.stamp==='string'){
   const stamp=await hash(JSON.stringify(data));
   if(stamp===q.stamp)return {unchanged:true};
   return {data,stamp,now:t};
  }
  return {data,now:t};
 }
 if(op==='timer'){
  check([null,0,3600000,day,7*day].includes(q.value));
  await run('UPDATE links SET ttl=? WHERE pair=?',q.value,pair);
  return {};
 }
 if(op==='space'){
  if(q.body===undefined)return {body:rel.space,revision:rel.revision};
  check((q.body===null||cipher(q.body,24000))&&Number.isSafeInteger(q.revision));
  const saved=await one('UPDATE links SET space=?,revision=revision+1 WHERE pair=? AND revision=? RETURNING revision',q.body,pair,q.revision);
  assert(saved,'Your contact updated this space. Review the latest version before saving.',409);
  return saved;
 }
 if(op==='send'){
  const nonce=q.nonce??null;
  check(nonce===null||typeof nonce==='string'&&/^[a-f0-9-]{36}$/.test(nonce));
  const existing=async()=>nonce&&await one('SELECT id,expires FROM letters WHERE author=? AND nonce=? AND pair=?',id,nonce,pair);
  const prior=await existing();
  if(prior){
   // A retry of a future message must not wake its recipient early.
   scheduled=true;
   return prior;
  }
  if(q.uploadPart===undefined)await limit('send:'+id,85);
  else await limit('file-piece:'+id,240);
  const at=Math.max(t,Number(q.at)||0),ttl=rel.ttl??(Number(q.ttl)||0),file=q.file||'';
  check(cipher(q.body,26000)&&Number.isSafeInteger(at)&&at<t+368*day&&[0,3600000,day,7*day].includes(ttl));
  if(q.uploadPart!==undefined){check(at===t);return uploadPiece(db,env,id,q,t)}
  let object;
  if(file){
   check(at===t&&(cipher(file,9400000)||nonce&&env.BUCKET&&typeof file==='object'),'Choose a file up to 500 MiB.');
   await cleanup(db,env.BUCKET);
   if(env.BUCKET)object=await stageFile(db,env.BUCKET,id,file,t,env.LOCAL);
   else{
   const usage=await one('SELECT sum(bytes) total,sum(CASE WHEN owner=? THEN bytes ELSE 0 END) own FROM (SELECT owner,bytes FROM parcels UNION ALL SELECT owner,bytes FROM circle_parts)',id);
   assert(usage.total+file.length<64000000&&usage.own+file.length<12000000,'Temporary storage is full. Retrying after delivery.',429);
   }
  }
  // One transaction makes a message and all its file chunks visible together.
  const tag=nonce||crypto.randomUUID();
  const parts=[sql('INSERT INTO letters(pair,author,body,at,expires,moment,onceonly,media,silent,nonce) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id',pair,id,q.body,at,ttl?at+ttl:null,+!!q.moment,+!!q.once,file?1:0,+!!q.silent,tag)];
  if(object)parts.push(sql('UPDATE file_relay SET letter=(SELECT id FROM letters WHERE author=? AND nonce=?),staged=0,expires=? WHERE object_key=? AND staged=1',id,tag,Math.min(t+3*day,ttl?at+ttl:Infinity),object));
  else for(let i=0;i<file.length;i+=350000){
   const v=file.slice(i,i+350000);
   parts.push(sql('INSERT INTO parcels(letter,part,payload,owner,expires,bytes) SELECT id,?,?,?,?,? FROM letters WHERE author=? AND nonce=?',parts.length-1,v,id,t+3*day,v.length,id,tag));
  }
  parts.push(sql('UPDATE sides SET typing=0 WHERE owner=? AND peer=?',id,other));
  let posted;
  try{posted=(await db.batch(parts))[0].results[0]}
  catch(error){if(object)await abandon(db,env.BUCKET,object).catch(()=>{});const retry=await existing();if(retry)return retry;throw error}
  scheduled=at!==t;
  if(scheduled&&env.HUB)defer(scheduleDelivery(env.HUB,posted.id,at,u.origin));
  if(at===t&&!q.silent)defer(wake(db,peer,u.origin,id,posted.id,null,nonce&&cipher(q.preview,1400)?q.preview:null,null,env.HUB));
  return {id:posted.id,expires:ttl?at+ttl:null};
 }
 if(op==='call'||op==='signal'){
  const cid=text(q.call,48);
  if(op==='call'){
   await limit('calls:'+id,8);
   assert(allowed(prefs.calls,true),'Calls are disabled.');check(cipher(q.data,90000));
   const newId=random(16);
   await run("INSERT INTO calls(id,pair,caller,video,at,status,offer,updated) VALUES(?,?,?,?,?,'ringing',?,?)",newId,pair,id,+!!q.video,t,q.data,t);
   await wake(db,peer,u.origin,id,null,newId,null,defer,env.HUB).catch(()=>{});return {id:newId};
  }
  const c=await one('SELECT * FROM calls WHERE pair=? AND id=?',pair,cid);
  assert(c);
  if(q.action==='connected')await run("UPDATE calls SET connected=? WHERE id=? AND status='active' AND connected IS NULL",t,cid);
  if(q.action==='end'){
   const beforeAnswer=c.caller===id?(t-c.at>=55000?'missed':'cancelled'):'declined';
   await run("UPDATE calls SET status=CASE WHEN status='ringing' THEN ? ELSE 'ended' END,offer=NULL,answer=NULL,updated=? WHERE id=? AND status IN ('active','ringing')",beforeAnswer,t,cid);
  }
  if(q.action==='answer'){
   assert(c.caller!==id&&c.status==='ringing'&&c.at>t-60000&&cipher(q.data,90000));
   const won=await one("UPDATE calls SET status='active',answer=?,updated=? WHERE id=? AND status='ringing' RETURNING id",q.data,t,cid);
   assert(won,'Call answered elsewhere.');
  }
  // Short wait for the caller only. Return no SDP from a stale authorization
  // after waiting. The normal get rechecks the session, block and pair.
  if(q.action==='wait'){
   assert(c.caller===id);
   await limit('wait-call:'+id,24);
   let status=c.status;
   if(env.HUB&&status==='ringing'){
    const query=async()=>(await one('SELECT status FROM calls WHERE id=? AND pair=?',cid,pair))?.status||'ended';
    try{
     const next=await waitForCall(env.HUB,id,req.signal,query);
     if(next)return {status:next==='ringing'&&Date.now()-c.at>=55000?'missed':next};
    }catch{/* Use the bounded legacy wait when the notification service is unavailable. */}
   }
   for(let i=0;i<12&&status==='ringing'&&!req.signal?.aborted&&Date.now()-c.at<55000;i++){
    await new Promise(resolve=>setTimeout(resolve,320));
    status=(await one('SELECT status FROM calls WHERE id=? AND pair=?',cid,pair))?.status||'ended';
   }
   return {status:status==='ringing'&&Date.now()-c.at>=55000?'missed':status};
  }
  if(q.action==='get')return {data:c.caller===id?c.answer:c.offer,status:c.status};
  return {};
 }
 if(op==='hide'){check(Number.isSafeInteger(q.id)&&q.id>0);await limit('hide:'+id,60)}
 const m=await one('SELECT * FROM letters WHERE pair=? AND id=? AND '+hiddenColumn+'=0 AND at>? AND (expires IS NULL OR expires>?)',pair,Number(q.id)||0,rel.cleared||0,t);
 assert(m&&(m.author===id||m.at<=t),'Message unavailable.');
 if(op==='hide'){
  assert(m.at<=t,'Cancel the scheduled message instead.');
  await db.batch([sql('UPDATE letters SET '+hiddenColumn+'=1 WHERE id=? AND pair=?',m.id,pair),
   sql('UPDATE sides SET hidden_revision=hidden_revision+1 WHERE owner=? AND peer=?',id,other)]);
  return {};
 }
 if(op==='file'||op==='ack'){
  assert(m.media&&m.author!==id);
  const ref=await one('SELECT object_key,bytes FROM file_relay WHERE letter=? AND expires>?',m.id,t);
  if(ref){
   if(op==='file'&&Number.isInteger(q.part)&&q.part>0)await limit('get-piece:'+id,240);
   assert(env.BUCKET,'Attachment storage temporarily unavailable.',503);
   const key=ref.object_key;
   if(op==='ack'){
    assert(!m.onceonly);
    await run('UPDATE file_relay SET letter=NULL WHERE object_key=? AND letter=?',key,m.id);
    await reclaim(db,env.BUCKET,key).catch(()=>{});
    return {};
   }
   // Fetch first. Only the winner of the atomic claim may return view-once bytes.
   const payload=await fetchPiece(env.BUCKET,ref,q.part),now=Date.now();
   if(m.onceonly&&(!payload.large||payload.index===Math.ceil(payload.size/pieceBytes)-1)){
    const won=await db.batch([
     sql('UPDATE letters SET viewed=? WHERE id=? AND viewed=0 AND EXISTS (SELECT 1 FROM file_relay WHERE object_key=? AND letter=? AND expires>?)',p.read===false?2:1,m.id,key,m.id,now),
     sql('UPDATE file_relay SET letter=NULL WHERE object_key=? AND letter=? AND expires>? RETURNING object_key',key,m.id,now)
    ]);
    assert(won[1].results.length,'Photo already opened.',410);
    await reclaim(db,env.BUCKET,key).catch(()=>{});
   }else assert(await one('SELECT letter FROM file_relay WHERE object_key=? AND letter=? AND expires>?',key,m.id,now),'File expired or already delivered.',410);
   return payload;
  }
  if(op==='ack'){assert(!m.onceonly);await run('DELETE FROM parcels WHERE letter=?',m.id);return {}}
  const parts=m.onceonly?(await db.batch([
   sql('UPDATE letters SET viewed=? WHERE id=? AND viewed=0 AND EXISTS (SELECT 1 FROM parcels WHERE letter=? AND expires>?)',p.read===false?2:1,m.id,m.id,t),
   sql('DELETE FROM parcels WHERE letter=? AND expires>? RETURNING part,payload',m.id,t)
  ]))[1].results.sort((a,b)=>a.part-b.part):await all('SELECT payload FROM parcels WHERE letter=? AND expires>? ORDER BY part',m.id,t);
  assert(parts.length,'No server copy remains. Check the receiving device.',410);
  return {file:parts.map(x=>x.payload).join('')};
 }
 if(op==='check'){
  check(Number.isInteger(q.bit)&&q.bit>=0&&q.bit<10);
  const bit=1<<q.bit;await run('UPDATE letters SET flags=CASE WHEN (flags & ?)=0 THEN flags+? ELSE flags-? END WHERE id=?',bit,bit,bit,m.id);
 }else if(op==='edit'||op==='delete'){
  assert(m.author===id);
  if(op==='delete'){
   if(m.at>t)scheduled=true;
   assert(await one('DELETE FROM letters WHERE id=? AND author=? AND (delivered_at IS NULL OR delivered_at>?) RETURNING id',m.id,id,t-600000),'The 10-minute deletion window has closed.');
   if(m.media&&env.BUCKET)defer(reclaim(db,env.BUCKET));
  }
  else{check(!m.media&&cipher(q.body,26000));if(m.at>t)scheduled=true;await run('UPDATE letters SET body=?,edited=1 WHERE id=?',q.body,m.id)}
 }else if(op==='react'){
  // Only one emoji sequence, including flags, skin tones and joined families.
  check(typeof q.value==='string'&&q.value.length<=48&&(!q.value||
   /^(?:\p{RGI_Emoji}|\p{Extended_Pictographic}\uFE0F?)$/v.test(q.value)));
  await run('UPDATE letters SET r'+side+'=? WHERE id=?',q.value,m.id);
 }else if(op==='pin'||op==='save')await run('UPDATE letters SET '+(op==='pin'?'pinned':'s'+side)+'=? WHERE id=?',+!!q.value,m.id);
 else check(false);
 return {};
}
}
export default {
 async scheduled(event,env){
  if(env.HESH_UPSTREAM)return;
  await cleanup(env.DB,env.HESH_SITE?connectedFiles(env):env.BUCKET)
 },
 async fetch(req,env,ctx){
  try{
   const u=new URL(req.url);
   if(u.hostname==='orbit-heshverse.minordove32.chatgpt.site'&&u.pathname==='/api'&&!env.HESH_UPSTREAM)return waitForService();
   if(env.HESH_SITE)return await accountApi(req,env,ctx,u);
   if(u.pathname.startsWith('/_objects/'))return await relayObject(req,env,u.pathname);
   if(env.HESH_UPSTREAM&&u.pathname==='/api')return await forwardApi(req,env,u);
   if(legacy&&u.pathname==='/room'&&req.method==='POST')return legacy.fetch(req,env);
   if(u.pathname==='/api'&&env.HUB&&req.headers.get('X-Hesh-Transfer')==='1'&&req.headers.has('Authorization')){
    assert(req.method==='POST'&&(!req.headers.get('Origin')||req.headers.get('Origin')===u.origin));
    return await transferRequest(req,env,{'Content-Type':req.headers.get('Content-Type')||'',Authorization:req.headers.get('Authorization')});
   }
   if(u.pathname==='/api')return result(await api(req,env,ctx,u));
   if(['/google','/callback'].includes(u.pathname))return await google(req,env,u);
   const name=u.pathname==='/'?'/index.html':u.pathname;
   if(!Object.hasOwn(assets,name))return result({error:'Page missing'},404);
   const type={apk:'application/vnd.android.package-archive',json:'application/json',js:'text/javascript',css:'text/css',svg:'image/svg+xml',webmanifest:'application/manifest+json',html:'text/html',png:'image/png',woff2:'font/woff2',txt:'text/plain'}[name.split('.').pop()];
   const binary=type==='image/png'||type==='font/woff2'||name==='/Heshlynk.apk';
   const headers={...security,'Content-Type':type};
   if(name==='/Heshlynk.apk')headers['Content-Disposition']='attachment; filename="Heshlynk.apk"';
   if(assetTags[name]&&['GET','HEAD'].includes(req.method)){
    headers.ETag=assetTags[name];
    headers['Cache-Control']='private, no-cache';
    const tags=(req.headers.get('If-None-Match')||'').split(',').map(s=>s.trim().replace(/^W\//,''));
    if(tags.includes('*')||tags.includes(headers.ETag.slice(2)))return new Response(null,{status:304,headers});
   }
   return new Response(req.method==='HEAD'?null:binary?Uint8Array.from(atob(assets[name]),c=>c.charCodeAt(0)):assets[name],{headers});
  }catch(e){return apiFailure(e)}
 }
};
function apiFailure(e){
 return result({error:e.status?e.message:'Service unavailable. Please retry.',...(e.stepUp?{stepUp:true}:{}),...(e.assistFailure?{reason:e.assistFailure}:{}),...(e.retryMs?{retryMs:e.retryMs}:{})},e.status||503,e.retryMs?{'Retry-After':String(Math.ceil(e.retryMs/1000))}:{});
}


// Support is deliberately separate from personal chat. No transcript or key
// is fetched here. A report can contain only the excerpt submitted by its author.
async function deskApi({op,q,me,id,t,db,sql,run,one,all,limit,owner,staff,env}){
 const ref=()=>check(Number.isSafeInteger(q.id)&&q.id>0);
 const requireStaff=()=>assert(staff,'Owner access required.');
 const message=()=>{
  check(str(q.body,1500)&&!!q.body.trim()&&!q.body.includes('\0'),'Enter a message of up to 1,500 characters.');
  return q.body.trim();
 };
 if(op==='ownerUnlock'){
  assert(owner);
  await limit('owner-unlock:'+id,6,600000);
  const proof=await hash(text(q.key,120));
  assert(same(proof,env.OWNER_KEY_HASH),'Check your owner key.');
  await run('UPDATE devices SET desk_grant=? WHERE id=? AND owner=?',proof,me.device,id);
  return {};
 }
 if(op==='ownerLock'){
  requireStaff();
  await run('UPDATE devices SET desk_grant=NULL WHERE id=? AND owner=?',me.device,id);
  return {};
 }
 if(op==='helpNew'){
  await limit('help-new:'+id,6,3600000);
  check(['account','chat','call','translation','other'].includes(q.topic));
  const body=message();
  const [first]=await db.batch([
   sql('INSERT INTO help_threads(person,topic,updated) VALUES(?,?,?) RETURNING id',id,q.topic,t),
   sql('INSERT INTO help_messages(ticket,staff,created,body) SELECT max(id),0,?,? FROM help_threads WHERE person=?',t,body,id)
  ]);
  return {id:first.results[0].id};
 }
 const mine=q.box==='mine',help=mine||q.box==='help',reports=q.box==='reports';
 if(!mine)requireStaff();
 check(help||reports||q.box==='bans');
 await limit('desk:'+id,120);
 if(op==='deskList'){
  const offset=q.offset??0;
  check(Number.isSafeInteger(offset)&&offset>=0&&offset<=1000000);
  let rows;
  if(help){
   rows=await all(`SELECT h.id,h.topic,h.updated,h.closed,h.${mine?'user':'staff'}_unread unread,m.handle,
    (SELECT substr(body,1,100) FROM help_messages WHERE ticket=h.id ORDER BY id DESC LIMIT 1) preview
    FROM help_threads h JOIN members m ON h.person=m.id ${mine?'WHERE h.person=?':''}
    ORDER BY unread DESC,h.closed,h.updated DESC,h.id DESC LIMIT 21 OFFSET ?`,...(mine?[id]:[]),offset);
  }else if(reports){
   rows=await all(`SELECT r.id,r.created updated,r.closed,r.reviewed=0 unread,r.kind,r.reason,a.handle
    FROM abuse_reports r LEFT JOIN members a ON a.id=CASE WHEN r.kind='user' THEN r.target ELSE r.message_author END
    ORDER BY r.closed,r.reviewed,r.id DESC LIMIT 21 OFFSET ?`,offset);
  }else{
   rows=await all(`SELECT b.person,b.started updated,b.until_ms untilMs,b.source,b.action_id action,m.handle
    FROM account_bans b JOIN members m ON m.id=b.person WHERE b.until_ms=0 OR b.until_ms>? ORDER BY b.started DESC,b.person LIMIT 21 OFFSET ?`,t,offset);
  }
  return {rows:rows.slice(0,20),more:rows.length>20};
 }
 if(op==='deskUnban'){
  requireStaff();check(q.box==='bans'&&str(q.action,50));
  const [,removed]=await db.batch([
   sql('INSERT INTO moderation_log(person,at,source) SELECT person,?,source FROM account_bans WHERE action_id=?',t,q.action),
   sql('DELETE FROM account_bans WHERE action_id=? RETURNING person',q.action)
  ]);
  assert(removed.results.length,'This restriction has changed.',409);
  return {};
 }
 ref();
 if(op==='deskRead'){
  if(help){
   const ticket=await one(`UPDATE help_threads SET ${mine?'user':'staff'}_unread=0 WHERE id=? ${mine?'AND person=?':''} RETURNING id,topic,closed,(SELECT handle FROM members WHERE id=help_threads.person) handle`,q.id,...(mine?[id]:[]));
   assert(ticket,'Request unavailable.');
   return {...ticket,messages:await all('SELECT created,staff,body FROM help_messages WHERE ticket=? ORDER BY id',q.id)};
  }
  check(reports);
  const entry=await one('UPDATE abuse_reports SET reviewed=1 WHERE id=? RETURNING *',q.id);
  assert(entry,'Report unavailable.');
  const subject=entry.kind==='user'?entry.target:entry.message_author;
  const account=subject&&await one('SELECT id,handle FROM members WHERE id=?',subject);
  const reporter=await one('SELECT handle FROM members WHERE id=?',entry.reporter);
  return {...entry,by:reporter?.handle,account,canBan:!!account&&account.id!==id&&account.id!==entry.reporter};
 }
 if(op==='helpReply'){
  check(help);
  await limit('help-reply:'+id,staff?120:20,600000);
  const body=message(),receipt=random(20);
  const [added]=await db.batch([
   sql(`INSERT INTO help_messages(receipt,ticket,staff,created,body) SELECT ?,id,?,?,? FROM help_threads
    WHERE id=? AND closed=0 ${mine?'AND person=?':''} AND (SELECT count(*) FROM help_messages WHERE ticket=?)<60 RETURNING id`,
    receipt,+!mine,t,body,q.id,...(mine?[id]:[]),q.id),
   sql(`UPDATE help_threads SET updated=?,${mine?'staff':'user'}_unread=1 WHERE id=? AND EXISTS(SELECT 1 FROM help_messages WHERE receipt=?)`,t,q.id,receipt)
  ]);
  assert(added.results.length,'Request unavailable or closed. Open a new request.');
  return {};
 }
 requireStaff();
 if(op==='deskResolve'){
  check(typeof q.closed==='boolean'&&(reports||help));
  const row=reports?await one('UPDATE abuse_reports SET closed=?,reviewed=1 WHERE id=? RETURNING id',+q.closed,q.id):
   await one('UPDATE help_threads SET updated=?,closed=?,staff_unread=0,user_unread=1 WHERE id=? RETURNING id',t,+q.closed,q.id);
  assert(row,'Request unavailable.');return {};
 }
 if(op==='deskBan'){
  check(reports&&str(q.person,32)&&(q.days==='permanent'||Number.isInteger(q.days)&&q.days>=1&&q.days<=365));
  await limit('desk-ban:'+id,30);
  const until=q.days==='permanent'?0:t+q.days*day;
  const action=random(20),person=q.person;
  // Re-resolve the reported identity at write time. Never treat a group
  // owner or reporter as the author of someone else's reported message.
  const guard='EXISTS(SELECT 1 FROM account_bans WHERE action_id=?)';
  const [created]=await db.batch([
   sql(`INSERT INTO account_bans(person,started,until_ms,source,action_id)
    SELECT m.id,?,?,r.id,? FROM abuse_reports r JOIN members m ON m.id=CASE WHEN r.kind='user' THEN r.target ELSE r.message_author END
    WHERE r.id=? AND m.id=? AND m.id<>? AND m.id<>r.reporter
    ON CONFLICT(person) DO UPDATE SET started=excluded.started,until_ms=excluded.until_ms,source=excluded.source,action_id=excluded.action_id RETURNING person`,t,until,action,q.id,person,id),
   sql('INSERT INTO moderation_log(person,at,source,until_ms) SELECT person,started,source,until_ms FROM account_bans WHERE action_id=?',action),
   sql('DELETE FROM devices WHERE owner=? AND '+guard,person,action),
   sql("UPDATE calls SET status='ended',offer=NULL,answer=NULL,updated=? WHERE status IN ('ringing','active') AND pair IN (SELECT pair FROM links WHERE src=? OR dst=?) AND "+guard,t,person,person,action),
   sql('UPDATE abuse_reports SET closed=1,reviewed=1 WHERE id=? AND '+guard,q.id,action)
  ]);
  assert(created.results.length,'This account cannot be restricted.');
  return {untilMs:until};
 }
 check(false);
}

async function sendGoogleCode(env,email,code,purpose){
 const key=await crypto.subtle.importKey('raw',enc.encode(env.GOOGLE_MAIL_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const payload=JSON.stringify({email,code,purpose,time:Date.now(),nonce:random(16)});
 const signature=pack(await crypto.subtle.sign('HMAC',key,enc.encode(payload)));
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);
 const options={redirect:'manual',signal:controller.signal};
 let ok=false;
 try{
  let r=await fetch(env.GOOGLE_MAIL_URL,{...options,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payload,signature})});
  // ContentService replies through a one-use URL. Only GET the result.
  if(r.status===302||r.status===303){
   const url=new URL(r.headers.get('location'));
   if(url.origin==='https://script.googleusercontent.com')r=await fetch(url.href,options);
  }
  ok=r.ok&&(await r.json()).ok===true;
 }catch{}finally{clearTimeout(timer)}
 assert(ok,'Unable to send verification email.',503);
}
