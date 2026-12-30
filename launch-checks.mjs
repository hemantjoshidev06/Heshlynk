import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {database} from './preview.mjs';
import worker,{HeshHub} from './dist/server/index.js';
import {credentials,createKeys,read,seal} from './heshlynk/crypto.js';
import {liveUpdates} from './heshlynk/live.js';
const rand=n=>randomBytes(n).toString('base64url');
const digest=s=>createHash('sha256').update(s).digest('base64url');
function setup(t){
 const DB=database(':memory:'),channels=new Map(),tasks=[];
 t.after(()=>DB.close());
 const object=new HeshHub({getWebSockets:tag=>[...channels.get(tag)||[]]});
 const HUB={idFromName:n=>n,get:()=>({async fetch(url,opts){
  if(!url.endsWith('/listen'))return object.fetch(new Request(url,opts));
  const tag=opts.headers['X-Channel'],set=channels.get(tag)||new Set(),socket=new EventTarget();
  channels.set(tag,set);set.add(socket);
  socket.accept=()=>{};
  socket.send=data=>socket.dispatchEvent(new MessageEvent('message',{data}));
  socket.close=()=>{if(set.delete(socket))socket.dispatchEvent(new Event('close'))};
  return {webSocket:socket};
 }})};
 const env={DB,HUB,LOGIN_REQUIRE_CODE:'0'};
 const raw=(op,x={},token='')=>worker.fetch(new Request('https://example.test/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:token},body:JSON.stringify({op,...x})}),env,{waitUntil:p=>tasks.push(p)});
 async function req(op,x,token,status=200){
  const r=await raw(op,x,token),o=await r.json();
  assert.equal(r.status,status,op+' '+o.error);
  await Promise.all(tasks.splice(0));
  return o;
 }
 return {DB,env,raw,req,channels};
}

test('verified signup, both password logins, signed-in email reset and opt-in key-only recovery preserve the same private key',async t=>{
 const {req,env}=setup(t);
 Object.assign(env,{OTP_SECRET:rand(32),GOOGLE_MAIL_SECRET:rand(32),GOOGLE_MAIL_URL:'https://script.google.com/macros/s/test/exec'});
 let otp='',sent=0;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(url,env.GOOGLE_MAIL_URL);
  otp=JSON.parse(JSON.parse(opts.body).payload).code;sent++;
  return Response.json({ok:true});
 });
 const email='fresh@example.test',handle='fresh';
 const {key,proof}=await credentials(email,rand(20)),alias=rand(32);
 const {pub,wrapped}=await createKeys(key),secret=await read(key,pub,wrapped);
 const registration={email,handle,alias,proof,pub,wrapped};
 await req('register',registration,'',400);
 await req('mailCode',{email,signup:true});
 const a=await req('register',{...registration,otp});
 assert.ok(a.me.verified);
 await req('login',{email,proof});
 const b=await req('login',{handle,proof:alias});
 assert.equal(sent,1);
 const next=await credentials(email,rand(20)),changed={next:next.proof,alias:rand(32),wrapped:await seal(next.key,pub,secret)};
 await req('mailCode',{email});
 await req('deviceReset',{...changed,otp},'',401);
 await req('deviceReset',{...changed,otp:otp==='12345678'?'87654321':'12345678'},a.token,403);
 await req('deviceReset',{...changed,otp},a.token);
 await req('deviceReset',{...changed,otp},a.token,403);
 await req('sync',{},b.token,401);
 await req('login',{email,proof},'',401);
 const c=await req('login',{handle,proof:changed.alias});
 assert.deepEqual(await read(next.key,pub,c.wrapped),secret);
 const rescue=await credentials('rescue/'+email,rand(24)),query={email,proof:rescue.proof};
 for(const independent of [false,true]){
  await req('recoveryKey',{proof:next.proof,rescue:rescue.proof,wrapped:await seal(rescue.key,pub,secret),independent},c.token);
  const info=await req('recover',query);
  assert.equal(info.mail,!independent);
  assert.deepEqual(await read(rescue.key,pub,info.wrapped),secret);
  await req('recoverFinish',{...query,next:proof,alias,wrapped},'',independent?200:400);
 }
 await req('sync',{},c.token,401);
 await req('recover',query,'',403);
 const logged=await req('login',{email,proof});
 assert.deepEqual(await read(key,pub,logged.wrapped),secret);
 assert.equal(sent,2);
});

const line=async reader=>new TextDecoder().decode((await reader.read()).value);
test('500 simultaneous authenticated streams, 250 independent sends and exact recipient isolation (SQLite and simulated socket transport)',{timeout:30000},async t=>{
 const {DB,raw,req,channels}=setup(t);
 const people=Array.from({length:500},(_,i)=>({id:rand(15),token:rand(32),handle:'test'+i}));
 const sql=(statement,...args)=>DB.prepare(statement).bind(...args);
 const now=Date.now();
 await DB.batch(people.flatMap(({id,token,handle})=>[
  sql('INSERT INTO members(id,email,handle,name,verifier,pub,wrapped,verified) VALUES(?,?,?,?,?,?,?,1)',id,handle+'@example.test',handle,handle,rand(32),rand(65),rand(70)),
  sql('INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)',digest(token),rand(12),id,'Test',now,now+60000)
 ]));
 const pairs=people.filter((_,i)=>i%2===0).map((a,i)=>[a,people[2*i+1]]);
 await DB.batch(pairs.flatMap(([a,b])=>[
  sql('INSERT INTO links(pair,src,dst,accepted) VALUES(?,?,?,1)',[a.id,b.id].sort().join('.'),a.id,b.id),
  sql('INSERT INTO sides(owner,peer) VALUES(?,?)',a.id,b.id),
  sql('INSERT INTO sides(owner,peer) VALUES(?,?)',b.id,a.id)
 ]));
 await req('watch',{},'',401);
 await Promise.all(people.map(async user=>{
  const r=await raw('watch',{},user.token);
  assert.equal(r.status,200);user.reader=r.body.getReader();
  assert.equal(await line(user.reader),'ready\n');
 }));
 t.after(()=>Promise.all(people.map(p=>p.reader.cancel())));
 assert.equal(channels.size,500);
 await Promise.all(pairs.map(async([a,b])=>{
  b.body=rand(90);
  await req('send',{peer:b.id,body:b.body},a.token);
 }));
 await Promise.all(people.map(async p=>assert.equal(await line(p.reader),'w\n')));
 await Promise.all(pairs.map(async([a,b])=>{
  const {data}=await req('history',{peer:a.id},b.token);
  assert.deepEqual(data.map(m=>m.body),[b.body]);
 }));
 await Promise.all(people.map(p=>p.reader.cancel()));
 assert.ok([...channels.values()].every(set=>!set.size));
});

test('native wait delivers a full frame on wake, ordinary sessions cannot use notification tokens',async t=>{
 const {req,raw}=setup(t),proof=rand(32);
 const {token}=await req('register',{email:'test@example.test',handle:'test',proof:rand(32),pub:rand(65),wrapped:rand(90)});
 await req('enableNative',{proof},token);
 await req('watch',{},proof,401);
 const {marker:since}=await req('alertInbox',{proof,ringState:true});
 const r=await raw('alertInbox',{proof,since,wait:true,ringState:true}),reader=r.body.getReader();
 const first=await line(reader);
 assert.equal(first,' \n');
 await req('testAlert',{},token);
 const frame=JSON.parse(first+await line(reader));
 assert.ok(frame.native&&frame.test);
 assert.equal((await reader.read()).done,true);
});

test('web stream catches up on connect, coalesces bursts and restores polling on disconnect',async()=>{
 let socket,calls=0,wakes=0;
 const stream=liveUpdates({enabled:()=>true,token:()=> 'example',wake:()=>wakes++,request:async(url,opts)=>{
  calls++;assert.equal(url,'/api');assert.equal(opts.headers.Authorization,'example');
  return new Response(new ReadableStream({start(c){socket=c}}));
 }});
 try{
  stream.start(true);stream.start(true);
  const feed=s=>socket.enqueue(new TextEncoder().encode(s));
  feed('rea');feed('dy\nw\nw\n.\n');
  await new Promise(r=>setTimeout(r,130));
  assert.equal(calls,1);assert.equal(wakes,1);assert.ok(stream.healthy());
  socket.close();await new Promise(r=>setTimeout(r,30));
  assert.equal(stream.healthy(),false);
 }finally{stream.stop()}
});

async function launchPair(t){
 const context=setup(t),{req}=context;
 const account=handle=>req('register',{handle,email:handle+'@example.test',proof:rand(32),pub:rand(65),wrapped:rand(90)});
 const a=await account('first'),b=await account('second');
 const ab={peer:b.me.id},ba={peer:a.me.id};
 await req('request',ab,a.token);await req('respond',{...ba,accept:true},b.token);
 return {...context,a,b,ab,ba};
}

test('the delayed ring test wakes an already waiting Android only after its marker is committed',{timeout:12000},async t=>{
 const {raw,req,b}=await launchPair(t),proof=rand(32);
 await req('enableNative',{proof},b.token);
 const {marker:since}=await req('alertInbox',{proof,ringState:true});
 const r=await raw('alertInbox',{proof,since,wait:true,ringState:true}),reader=r.body.getReader();
 t.after(()=>reader.cancel());
 assert.equal(await line(reader),' \n');
 const pending=line(reader);
 await req('testAlert',{ringTest:true},b.token);
 const frame=JSON.parse(await pending);
 assert.equal(frame.testRing,true);assert.equal(frame.call,false);
 assert.equal((await req('alertInbox',{proof,ringState:true,since:frame.marker})).testRing,undefined);
});

test('call status waiter observes answers, notification declines and changes before subscription', {timeout:10000},async t=>{
 const {raw,req,channels,a,b,ab,ba}=await launchPair(t),proof=rand(32);
 await req('enableNative',{proof},b.token);
 for(const action of ['answer','decline']){
  const {id:call}=await req('call',{...ab,data:rand(80)},a.token);
  const query={...ab,call,action:'wait'};
  const waiting=raw('signal',query,a.token);
  const listener='c:'+a.me.id;
  for(let i=0;i<100&&!channels.get(listener)?.size;i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(channels.get(listener)?.size,1);
  if(action==='answer')await req('signal',{...ba,call,action,data:rand(90)},b.token);
  else await req('alertDecline',{proof,ring:call});
  const status=action==='answer'?'active':'declined';
  assert.equal((await (await waiting).json()).status,status);
  assert.equal(channels.get(listener).size,0);
  assert.equal((await req('signal',query,a.token)).status,status);
  await req('signal',{...ab,call,action:'end'},a.token);
 }
});

test('scheduled delivery wakes at the correct time and respects cancellation, silent send and block',async t=>{
 const {DB,env,req,raw,a,b,ab,ba}=await launchPair(t);
 const {HUB}=env,objects=new Map(),proof=rand(32);
 env.HUB={idFromName:x=>x,get(name){
  if(!name.startsWith('delivery:'))return HUB.get(name);
  const values=new Map(),storage={get:k=>values.get(k),put:(k,v)=>values.set(k,v),delete:k=>values.delete(k),setAlarm:at=>{storage.at=at}};
  const handler=new HeshHub({storage},env);
  objects.set(name,{storage,handler});
  return {fetch:(url,opts)=>handler.fetch(new Request(url,opts))};
 }};
 await req('enableNative',{proof},b.token);
 const reader=(await raw('watch',{},b.token)).body.getReader();
 t.after(()=>reader.cancel());assert.equal(await line(reader),'ready\n');
 const at=Date.now()+60000,scheduled=[];
 for(let i=0;i<4;i++){
  const {id}=await req('send',{...ab,at,body:rand(90),silent:i===1,nonce:crypto.randomUUID()},a.token);
  const job=objects.get('delivery:'+id+':'+at);
  assert.equal(job.storage.at,at);
  await job.handler.alarm();
  assert.equal(job.storage.at,at);
  scheduled.push({id,...job});
 }
 await req('delete',{...ab,id:scheduled[2].id},a.token);
 const initial=await req('alertInbox',{proof,ringState:true});
 assert.equal(initial.packets.length,0);
 const clock=t.mock.method(Date,'now',()=>at+1);
 try{
  for(let i=0;i<4;i++){
   if(i===3)await req('block',{...ba,on:true},b.token);
   const {handler,storage}=scheduled[i];
   await handler.alarm();await handler.alarm();
   assert.equal(storage.get('due'),undefined);
   if(i<2){
    assert.equal(await line(reader),'w\n');
    const frame=await req('alertInbox',{proof,ringState:true});
    assert.deepEqual(frame.packets.map(p=>p.id),[scheduled[0].id]);
   }
  }
  const count=await DB.prepare('SELECT count(*) n FROM alert_queue WHERE letter<>?').bind(scheduled[0].id).first();
  assert.equal(count.n,0);
 }finally{clock.mock.restore()}
});

import {transfer} from './heshlynk/transfers.js';

test('failed download retries only the missing piece, and never retries a revoked or consumed attachment',async()=>{
 const size=5*1024*1024+1,first=3*1024*1024,requests=[];
 const chunks=[Buffer.alloc(first+28,3),Buffer.alloc(size-first+28+73,7)];
 for(const op of ['file','circleFile']){
  requests.length=0;
  const result=await transfer(async(action,{part})=>{
   assert.equal(action,op);requests.push(part);
   if(requests.length===2)throw TypeError('Network interruption');
   return {large:true,size,index:part,file:chunks[part].toString('base64url')};
  },op,{});
  assert.deepEqual(requests,[0,1,1]);
  for(const [i,blob] of result.file.parts.entries())assert.deepEqual(Buffer.from(await blob.arrayBuffer()),chunks[i]);
  for(const status of [401,403,409,410,429]){
   let count=0;
   await assert.rejects(transfer(async()=>{count++;throw Object.assign(Error('Denied'),{status})},op,{}),/Denied/);
   assert.equal(count,1);
  }
 }
});

test('private attachment path checks origin, session, operation and membership before returning bytes',async t=>{
 const {a,b,ab,ba,env}=await launchPair(t);
 const state={getWebSockets:()=>[]},object=new HeshHub(state,env);
 const calls=[];
 env.HUB={idFromName:n=>n,get:()=>({fetch(url,options){calls.push(url);return object.fetch(new Request(url,options))}})};
 const call=async(user,q,status,origin='https://example.test')=>{
  const r=await worker.fetch(new Request('https://example.test/api',{method:'POST',headers:{Origin:origin,Authorization:user.token,'X-Hesh-Transfer':'1','Content-Type':'application/json'},body:JSON.stringify(q)}),env);
  assert.equal(r.status,status);return r.json();
 };
 await call(a,{op:'file'},403,'https://invalid.test');
 assert.equal(calls.length,0);
 await call(a,{op:'config'},400);
 await call({token:rand(32)},{op:'file'},401);
 const file=rand(600),body=rand(128);
 const {id}=await call(a,{op:'send',...ab,body,file,nonce:crypto.randomUUID()},200);
 await call(a,{op:'file',...ab,id},403);
 assert.equal((await call(b,{op:'file',...ba,id},200)).file,file);
 assert.ok(calls.filter(url=>url==='https://hub/transfer').length>=5);
});

test('a failed wake retries with a new hub stub, without repeating the message write',async t=>{
 const {env,req,a,b,ab,ba}=await launchPair(t);
 const original=env.HUB;let tries=0;
 env.HUB={...original,get(name){
  const target=original.get(name);
  return {fetch(url,opts){
   if(url.endsWith('/wake')&&++tries===1)throw Error('temporary disconnect');
   return target.fetch(url,opts);
  }};
 }};
 await req('send',{...ab,body:rand(80)},a.token);
 assert.equal(tries,2);
 assert.equal((await req('history',ba,b.token)).data.length,1);
});

test('Android delivery does not wait for a slow web push on a second device',{timeout:6000},async t=>{
 const {DB,raw,req,a,b,ab}=await launchPair(t);
 const token=rand(32),proof=rand(32),now=Date.now();
 await DB.prepare('INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)')
  .bind(digest(token),rand(12),b.me.id,'Second',now,now+60000).run();
 await req('enableNative',{proof},b.token);
 const endpoint='https://fcm.googleapis.com/fcm/send/fixture';
 await req('subscribe',{endpoint,proof:rand(32)},token);
 let finish,started;
 const pending=new Promise(resolve=>{finish=resolve}),sent=new Promise(resolve=>{started=resolve});
 t.mock.method(globalThis,'fetch',async url=>{
  assert.equal(url,endpoint);started();await pending;return new Response(null,{status:201});
 });
 const {marker:since}=await req('alertInbox',{proof,ringState:true});
 const reader=(await raw('alertInbox',{proof,since,wait:true,ringState:true})).body.getReader();
 t.after(()=>{finish();return reader.cancel()});
 assert.equal(await line(reader),' \n');
 const body=rand(100),sending=req('send',{...ab,body},a.token);
 await sent;
 const frame=JSON.parse(await line(reader));
 assert.equal(frame.packets[0].body,body);
 finish();await sending;
});

test('account Worker behind the service gateway dispatches only private media to a session-scoped object',async t=>{
 const {env,a,b,ab,ba}=await launchPair(t),routes=[],storage=new Map();
 const binding=env.HUB;
 Object.assign(env,{HESH_SITE:'https://relay.example.test',HESH_GATE:rand(40),HESH_FILES:rand(40)});
 env.HUB={...binding,get(name){
  if(!name.startsWith('transfer:'))return binding.get(name);
  routes.push(name);
  const object=new HeshHub({waitUntil:p=>p.catch(()=>{})},env);
  return {fetch:(url,options)=>object.fetch(new Request(url,options))};
 }};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(new URL(url).origin,env.HESH_SITE);
  assert.equal(options.headers['X-Heshlynk-Service'],env.HESH_FILES);
  if(options.method==='PUT'){
   storage.set(url,options.body);
   return Response.json({size:options.body.byteLength});
  }
  assert.equal(options.method,'GET');
  return new Response(storage.get(url));
 });
 async function gateway(q,token,expected,gate=env.HESH_GATE){
  const r=await worker.fetch(new Request('https://internal/api',{method:'POST',headers:{
   'Content-Type':'application/json','X-Heshlynk-Service':gate,'X-Hesh-Transfer':'1',Authorization:token
  },body:JSON.stringify(q)}),env);
  assert.equal(r.status,expected);
  return r.json();
 }
 await gateway({op:'config'},a.token,404,'invalid');
 assert.equal(routes.length,0);
 await gateway({op:'config'},a.token,400);
 await gateway({op:'file',...ba,id:1},rand(32),401);
 const file=rand(1024);
 const {id}=await gateway({op:'send',...ab,file,body:rand(95),nonce:crypto.randomUUID()},a.token,200);
 assert.equal((await gateway({op:'file',...ba,id},b.token,200)).file,file);
 assert.equal(routes.length,4);
 assert.equal(routes[0],routes[2]);assert.notEqual(routes[2],routes[3]);
 assert.ok(routes.every(route=>!route.includes(a.token)&&!route.includes(b.token)));
});

test('100 active users mix encrypted group bursts, direct sends, background delivery and 50 call setups',{timeout:60000},async t=>{
 const {DB,req,raw}=setup(t);
 const now=Date.now(),sql=(s,...values)=>DB.prepare(s).bind(...values);
 const rooms=Array.from({length:10},()=>crypto.randomUUID());
 const people=Array.from({length:100},(_,i)=>({
  id:rand(15),token:rand(32),handle:'launch'+i,device:rand(12),proof:rand(32),room:rooms[Math.floor(i/10)]
 }));
 const keys=await Promise.all(rooms.map(()=>crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])));
 const pairs=people.filter((_,i)=>i%2===0).map((a,i)=>[a,people[2*i+1]]);
 await DB.batch(people.flatMap(p=>[
  sql('INSERT INTO members(id,email,handle,name,verifier,pub,wrapped,verified) VALUES(?,?,?,?,?,?,?,1)',p.id,p.handle+'@example.test',p.handle,p.handle,rand(32),rand(65),rand(70)),
  sql('INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)',digest(p.token),p.device,p.id,'Android',now,now+120000)
 ]));
 await DB.batch(pairs.flatMap(([a,b])=>[
  sql('INSERT INTO links(pair,src,dst,accepted) VALUES(?,?,?,1)',[a.id,b.id].sort().join('.'),a.id,b.id),
  sql('INSERT INTO sides(owner,peer) VALUES(?,?),(?,?)',a.id,b.id,b.id,a.id)
 ]));
 await DB.batch(rooms.map((room,i)=>sql('INSERT INTO circles(id,creator,creator_pub,title,created) VALUES(?,?,?,?,?)',room,people[i*10].id,rand(65),rand(70),now)));
 await DB.batch(people.map(p=>sql('INSERT INTO circle_members(room,person,envelope,joined) VALUES(?,?,?,1)',p.room,p.id,rand(80))));
 const all=fn=>Promise.all(people.map(fn));
 t.after(()=>all(p=>p.reader?.cancel()));
 await all(async(p,i)=>{
  await req('enableNative',{proof:p.proof},p.token);
  p.reader=(await raw('watch',{},p.token)).body.getReader();
  assert.equal(await line(p.reader),'ready\n');
  p.cipher=await seal(keys[Math.floor(i/10)],p.room,{text:p.handle});
  p.note=rand(96);
 });
 await all(async(p,i)=>{
  const message={room:p.room,nonce:crypto.randomUUID(),body:p.cipher};
  const [group]=await Promise.all([req('circleSend',message,p.token),req('send',{peer:people[i^1].id,body:p.note,nonce:crypto.randomUUID()},p.token)]);
  assert.equal((await req('circleSend',message,p.token)).seq,group.seq);
 });
 await all(async(p,i)=>{
  assert.equal(await line(p.reader),'w\n');
  const frame=await req('alertInbox',{proof:p.proof,groups:true,ringState:true});
  assert.equal(frame.groups,9);
  assert.deepEqual(frame.packets.map(x=>x.body),[people[i^1].note]);
  const {rooms}=await req('sync',{groups:true,groupRows:true},p.token);
  assert.equal(rooms.length,1);assert.equal(rooms[0].unread,9);
  const {data}=await req('circleHistory',{room:p.room},p.token);
  const names=await Promise.all(data.map(async r=>(await read(keys[Math.floor(i/10)],p.room,r.body)).text));
  assert.deepEqual(names.sort(),people.filter(x=>x.room===p.room).map(x=>x.handle).sort());
  await req('alertAck',{proof:p.proof,ids:frame.packets.map(x=>x.id)});
 });
 await Promise.all(pairs.map(async([a,b])=>{
  const {id:call}=await req('call',{peer:b.id,data:rand(100),video:true},a.token);
  const frame=await req('alertInbox',{proof:b.proof,ringState:true,groups:true});
  assert.equal(frame.ring,call);assert.equal(frame.packets.length,0);assert.ok(!frame.groups);
  await req('signal',{peer:a.id,call,action:'answer',data:rand(96)},b.token);
  assert.equal((await req('signal',{peer:b.id,call,action:'wait'},a.token)).status,'active');
  await req('signal',{peer:b.id,call,action:'end'},a.token);
 }));
 for(const table of ['circle_alerts','alert_queue'])assert.equal(DB.prepare('SELECT count(*) n FROM '+table).first().n,0);
});
