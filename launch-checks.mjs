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
