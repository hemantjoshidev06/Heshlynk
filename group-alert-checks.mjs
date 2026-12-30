import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash,generateKeyPairSync,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import worker,{HeshHub} from './dist/server/index.js';
import {database} from './preview.mjs';
import {updateGroupRule} from './heshlynk/group-settings.js';

const random=n=>randomBytes(n).toString('base64url');
const digest=s=>createHash('sha256').update(s).digest('base64url');
async function fixture(t){
 const DB=database(':memory:'),env={DB},tasks=[],sent=[];
 const room=crypto.randomUUID(),sql=(s,...a)=>DB.prepare(s).bind(...a);
 t.after(()=>DB.close());
 const ctx={waitUntil:p=>tasks.push(p)};
 async function req(op,args={},user,status=200){
  const response=await worker.fetch(new Request('https://local.test/api',{method:'POST',
   headers:{'Content-Type':'application/json',Authorization:user?.token||''},body:JSON.stringify({op,...args})}),env,ctx);
  const data=await response.json();
  assert.equal(response.status,status,op+' '+JSON.stringify(data).slice(0,150));
  while(tasks.length)await Promise.all(tasks.splice(0));
  return data;
 }
 const [a,b,c,d]=['one','two','three','four'].map(handle=>({handle,id:random(15),token:random(32),device:random(12),proof:random(32)}));
 for(const u of [a,b,c,d]){
  sql('INSERT INTO members(id,email,handle,name,verifier,pub,wrapped,verified) VALUES(?,?,?,?,?,?,?,1)',
   u.id,u.handle+'@example.test',u.handle,u.handle,random(32),random(65),random(70)).run();
  sql('INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)',digest(u.token),u.device,u.id,'Test',Date.now(),Date.now()+3600000).run();
 }
 for(const u of [b,c]){
  sql('INSERT INTO links(pair,src,dst,accepted) VALUES(?,?,?,1)',[a.id,u.id].sort().join('.'),a.id,u.id).run();
  sql('INSERT INTO sides(owner,peer) VALUES(?,?),(?,?)',a.id,u.id,u.id,a.id).run();
 }
 await req('circleCreate',{room,title:random(70),boxes:[a,b,c].map(u=>({person:u.id,box:random(80)}))},a);
 await req('circleJoin',{room},b);
 const join=()=>req('circleJoin',{room},c);
 const post=()=>({room,nonce:crypto.randomUUID(),body:random(100)});
 const send=(data=post())=>req('circleSend',data,a);
 const native=u=>req('enableNative',{proof:u.proof},u);
 const web=async u=>{
  const endpoint='https://fcm.googleapis.com/fcm/send/'+random(32);
  await req('subscribe',{endpoint,proof:u.proof},u);return endpoint;
 };
 const inbox=u=>req('alertInbox',{proof:u.proof,groups:true,ringState:true});
 const prefs=(u,prefs)=>req('profile',{patch:true,prefs},u);
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  sent.push({url,init});
  if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'fake-test',expires_in:3600});
  if(url.includes('/messages:send')&&env.fail)return Response.json({error:{details:[{errorCode:'UNREGISTERED'}]}},{status:404});
  return new Response(null,{status:201});
 });
 return {DB,env,ctx,sql,req,room,a,b,c,d,join,send,post,web,native,inbox,prefs,sent};
}

test('only joined recipients wake once, browser signals are empty, Android fallback does not open or deliver posts',async t=>{
 const {a,b,c,d,room,req,sql,join,send,post,web,native,inbox,sent}=await fixture(t);
 await web(a);const endpoint=await web(b);await native(c);await native(d);
 const data=post(),first=await send(data);
 assert.deepEqual(first,await send(data));
 assert.deepEqual(sent.map(x=>x.url),[endpoint]);
 assert.equal(sent[0].init.body,undefined);
 assert.equal((await inbox(c)).groups,undefined);
 assert.equal((await inbox(a)).groups,0);
 assert.equal((await inbox(b)).groups,1);
 assert.equal((await inbox(b)).groups,0);
 await join();await send();
 const frame=await inbox(c);
 assert.match(frame.marker,/^group:/);assert.equal(frame.groups,1);assert.deepEqual(frame.packets,[]);
 assert.equal((await inbox(d)).groups,undefined);
 assert.equal(sql('SELECT seen FROM circle_members WHERE room=? AND person=?',room,c.id).first().seen,0);
 assert.equal(sql('SELECT count(*) n FROM circle_posts WHERE delivered_at IS NOT NULL').first().n,0);
 assert.equal((await req('circles',{},b)).rooms[0].unread,2);
 assert.equal(sql('SELECT count(*) n FROM alert_queue').first().n,0);
 assert.ok(!JSON.stringify(frame).includes(room));
});

test('personal group mute persists and does not mute direct messages or another member',async t=>{
 const {a,b,c,d,room,req,join,send,web,native,inbox,sent}=await fixture(t);
 await web(b);await native(c);
 const change={room,muted:true};
 await req('circleMute',change,null,401);
 await req('circleMute',change,c,403);await req('circleMute',change,d,403);
 await req('circleMute',{room,muted:1},b,400);
 await join();
 const model=(await req('circles',{},b)).rooms[0];
 await updateGroupRule((op,args)=>req(op,args,b),model,'muted',1);
 assert.equal(model.muted,1);assert.equal((await req('circles',{},b)).rooms[0].muted,1);
 await send();assert.equal(sent.length,0);assert.equal((await inbox(c)).groups,1);
 const body=random(80),direct=await req('send',{peer:b.id,body},a);
 assert.deepEqual((await inbox(b)).packets,[{id:direct.id,body}]);
 assert.equal(sent.length,1);
 await req('circleMute',{room,muted:false},b);
 await send();assert.equal(sent.length,2);
 await req('circleMute',change,b);assert.equal((await inbox(b)).groups,0);
 await req('circleMute',{room,muted:false},b);
 await req('side',{peer:a.id,key:'muted',value:true},b);
 await send();assert.equal(sent.length,2);
});

test('quiet hours including midnight, opt-out, sound off and delayed delivery are enforced',async t=>{
 const {b,req,send,inbox,web,prefs,sent}=await fixture(t);
 await web(b);
 const now=new Date(),offset=now.getUTCHours()*60+now.getUTCMinutes();
 const quiet={start:'23:00',end:'01:00',offset:offset>720?offset-1440:offset};
 await prefs(b,quiet);await send();assert.equal(sent.length,0);
 await prefs(b,{start:'',end:'',sound:false});await send();
 const first=await inbox(b);assert.equal(first.groups,1);assert.equal(first.quiet,true);
 await send();await prefs(b,quiet);assert.equal((await inbox(b)).groups,0);
 await prefs(b,{start:'',end:''});await req('subscribe',{endpoint:null},b);
 await send();assert.equal(sent.length,2);
 await req('alertInbox',{proof:b.proof,groups:true},null,410);
});

test('removed, hidden, read, expired and deleted group posts cannot be announced or replayed',async t=>{
 const {a,b,req,room,sql,send,native,inbox}=await fixture(t);
 await native(b);
 const {seq}=await send();await req('circleHide',{room,seq},b);assert.equal((await inbox(b)).groups,0);
 const expired=await send();sql('UPDATE circle_posts SET expires=1 WHERE seq=?',expired.seq).run();
 assert.equal((await inbox(b)).groups,0);
 const gone=await send();await req('circleDelete',{room,seq:gone.seq},a);assert.ok(!(await inbox(b)).groups);
 await send();await req('circleHistory',{room},b);assert.equal((await inbox(b)).groups,0);
 await send();await req('circleLeave',{room},b);assert.ok(!(await inbox(b)).groups);
 assert.equal(sql('SELECT count(*) n FROM circle_alerts').first().n,0);
});

function configure(env){
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 env.FCM_SERVICE_ACCOUNT=JSON.stringify({project_id:'sample-chat',private_key_id:random(8),client_email:'device@example.test',
  private_key:privateKey.export({format:'pem',type:'pkcs8'})});
 return publicKey;
}
test('Firebase v1 authenticates server-side, accepts only native proof, sends a content-free hint and consumes once',async t=>{
 const {b,c,native,web,req,send,post,inbox,sent,env,sql}=await fixture(t);
 const key=configure(env),fid=random(16),proof=b.proof;
 await native(b);await web(c);
 await req('groupRegister',{proof:random(32),fid},null,410);
 await req('groupRegister',{proof:c.proof,fid},null,403);
 await req('groupRegister',{proof,fid:'bad'},null,400);
 await req('groupRegister',{proof,fid});
 const data=post();await send(data);
 assert.equal(sent.length,2);
 const [auth,push]=sent;
 assert.equal(auth.url,'https://oauth2.googleapis.com/token');
 const jwt=auth.init.body.get('assertion').split('.');
 assert.ok(verify('RSA-SHA256',Buffer.from(jwt.slice(0,2).join('.')),key,Buffer.from(jwt[2],'base64url')));
 const claim=JSON.parse(Buffer.from(jwt[1],'base64url'));
 assert.equal(claim.scope,'https://www.googleapis.com/auth/firebase.messaging');
 assert.equal(push.url,'https://fcm.googleapis.com/v1/projects/sample-chat/messages:send');
 assert.equal(push.init.headers.Authorization,'Bearer fake-test');
 const payload=JSON.parse(push.init.body).message;
 assert.equal(payload.fid,fid);assert.deepEqual(payload.data,{wake:'group'});
 assert.deepEqual(Object.keys(payload).sort(),['android','data','fid']);
 for(const secret of [proof,data.body,data.room,data.nonce,b.id])assert.ok(!push.init.body.includes(secret));
 const race=await Promise.all([req('groupInbox',{proof}),inbox(b)]);
 assert.equal(race.reduce((n,r)=>n+(r.groups||0),0),1);
 await req('groupInbox',{proof:c.proof},null,403);
 assert.deepEqual(await req('groupInbox',{proof}),{groups:0,quiet:false});
 env.fail=true;await send();
 assert.equal(sql('SELECT group_fid FROM devices WHERE id=?',b.device).first().group_fid,null);
 const fallback=await inbox(b);assert.equal(fallback.groups,1);assert.match(fallback.marker,/^group:/);
 await req('groupRegister',{proof,fid:random(16)});
 await req('subscribe',{endpoint:null},b);
 assert.equal(sql('SELECT group_fid FROM devices WHERE id=?',b.device).first().group_fid,null);
 await req('groupInbox',{proof},null,410);
});

test('browser push shows a private group alert, coexists with direct alerts, ignores stale wakes and preserves test delivery',async t=>{
 const {req,a,b,room,send,prefs}=await fixture(t);
 const events={},notices=[],requests=[];
 const key=randomBytes(16),subscription={endpoint:'https://fcm.googleapis.com/fcm/send/'+random(32),getKey:()=>key};
 const self={addEventListener:(k,f)=>events[k]=f,clients:{matchAll:async()=>[]},registration:{
  pushManager:{getSubscription:async()=>subscription},showNotification:async(title,detail)=>notices.push({title,...detail})}};
 const sandbox={self,crypto,TextEncoder,btoa,AbortSignal,importScripts:()=>{},fetch:async(url,init)=>{
  assert.equal(url,'/api');assert.equal(init.credentials,'omit');
  const {op,...data}=JSON.parse(init.body);requests.push(op);
  return Response.json(await req(op,data));
 }};
 for(const name of ['alerts','sw'])runInNewContext(readFileSync('heshlynk/'+name+'.js','utf8'),sandbox);
 const proof=await self.heshAlerts.pushIdentity(subscription);
 await req('subscribe',{endpoint:subscription.endpoint,proof},b);
 const push=async()=>{let work;events.push({waitUntil:p=>work=p});await work};
 await prefs(b,{sound:false});
 await send();await push();
 assert.deepEqual(requests,['alertInbox']);
 assert.equal(notices[0].body,'New group message');assert.equal(notices[0].silent,true);
 assert.equal(notices[0].renotify,false);assert.ok(!JSON.stringify(notices).includes(room));
 await push();assert.equal(notices.length,1);
 await send();await req('circleMute',{room,muted:true},b);await push();
 assert.equal(notices.length,1);
 await req('circleMute',{room,muted:false},b);
 await send();await req('send',{peer:b.id,body:random(80)},a);await push();
 assert.equal(notices[1].tag,'heshlynk-groups');assert.equal(notices[2].tag,'heshlynk');
 assert.equal(requests.at(-1),'alertAck');
 await req('testAlert',{},b);await push();assert.equal(notices[3].body,'New activity in Heshlynk');
});

test('native transfer handler retains Firebase config for encrypted attachments and defers exactly one alert',async t=>{
 const {a,b,post,req,native,env,ctx,sent}=await fixture(t);
 configure(env);await native(b);
 await req('groupRegister',{proof:b.proof,fid:random(16)});
 const hub=new HeshHub(ctx,env);
 const value={op:'circleSend',...post(),file:random(240)};
 const transfer=()=>hub.fetch(new Request('https://hub/transfer',{method:'POST',headers:{
  'Content-Type':'application/json',Authorization:a.token},body:JSON.stringify(value)}));
 const response=await transfer();assert.equal(response.status,200);
 const message=await response.json();
 assert.deepEqual(await (await transfer()).json(),message);
 const frame=await req('groupInbox',{proof:b.proof});
 assert.equal(frame.groups,1);
 assert.equal(sent.filter(r=>r.url.endsWith('/messages:send')).length,1);
 assert.ok(!JSON.stringify(sent).includes(value.file));
});

test('blocked memberships, revoked proofs and opted-out devices receive no group notifications',async t=>{
 const {a,b,req,sql,send,native,inbox,sent}=await fixture(t);
 await native(b);await send();
 const old=b.proof;b.proof=random(32);await native(b);
 await req('groupInbox',{proof:old},null,410);
 assert.ok(!(await inbox(b)).groups);
 sql("UPDATE members SET prefs=json_set(prefs,'$.push',json('false')) WHERE id=?",b.id).run();
 await send();assert.ok(!(await inbox(b)).groups);
 await native(b);await send();
 sql('UPDATE sides SET blocked=1 WHERE owner=? AND peer=?',b.id,a.id).run();
 assert.equal((await inbox(b)).groups,0);
 assert.equal(sent.length,0);
});
