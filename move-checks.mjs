import {test} from 'node:test';
import assert from 'node:assert/strict';
import {database} from './preview.mjs';
import worker from './dist/server/index.js';


test('private gateway authenticates callers, preserves file bytes and does not expose migration controls',async()=>{
 const old=database(':memory:'),target=database(':memory:'),priorFetch=globalThis.fetch,clock=Date.now;
 const origin='https://example.org',upstream='https://private.example.org';
 const shared={HESH_GATE:'x'.repeat(48),HESH_FILES:'y'.repeat(48),HESH_TRANSFER:'m'.repeat(48)};
 const bin=new Map();
 const a={...shared,HESH_UPSTREAM:upstream,DB:old,BUCKET:{
  async get(key){const data=bin.get(key);return data?{arrayBuffer:async()=>data}:null},
  async put(key,val){bin.set(key,val);return {size:val.byteLength}},
  async delete(keys){keys.forEach(k=>bin.delete(k))}
 }};
 const b={...shared,HESH_SITE:origin,DB:target};
 const post=async(url,q,headers={})=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(q)});
 const mover=async path=>(await post(origin+'/_move/'+path,{}, {'X-Heshlynk-Service':shared.HESH_TRANSFER})).json();
 globalThis.fetch=async(url,opts)=>{
  const req=new Request(url,opts);return worker.fetch(req,new URL(url).origin===origin?a:b);
 };
 try{
  assert.equal((await post(upstream+'/api',{op:'config'})).status,404);
  assert.equal((await post(origin+'/_move/status',{})).status,404);
  assert.equal((await post(origin+'/_objects/remove',{})).status,404);
  const id='t'.repeat(32);
  const db=target;
  db.prepare("INSERT INTO members(id,email,handle,name,verifier,pub,wrapped,photo) VALUES(?,?,?,?,?,?,?,?)").bind(id,'a@example.test','testing','Test','hash','pub','opaque','a'.repeat(185000)).run();
  const token='test-session';
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(token))).toString('base64url');
  db.prepare("INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)").bind(hash,'device',id,'Test',0,Date.now()+600000).run();
  const sessions=async()=>post(origin+'/api',{op:'devices'},{Authorization:token,Origin:origin});
  assert.equal((await mover('status')).error,'Page missing');
  const result=await sessions();
  assert.equal(result.status,200);assert.equal((await result.json()).current,'device');
  const other='r'.repeat(32);
  target.prepare("INSERT INTO members(id,email,handle,name,verifier,pub,wrapped) VALUES(?,?,?,?,?,?,?)").bind(other,'b@example.test','other','Other','hash','pub2','opaque').run();
  const token2='second-session';
  const secondHash=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(token2))).toString('base64url');
  target.prepare("INSERT INTO devices(token,id,owner,label,active,expires) VALUES(?,?,?,?,?,?)").bind(secondHash,'second',other,'Test',0,Date.now()+600000).run();
  const act=async (op,args,reverse=false)=>{
   const r=await post(origin+'/api',{op,...args,peer:reverse?id:other},{Origin:origin,Authorization:reverse?token2:token});
   const x=await r.json();assert.equal(r.status,200,op+' '+x.error);return x;
  };
  await act('request',{});await act('respond',{accept:true},true);
  const payload=Buffer.alloc(70000,9).toString('base64url');
  const msg=await act('send',{body:'m'.repeat(90),nonce:crypto.randomUUID(),file:payload});
  assert.equal((await act('history',{},true)).data[0].id,msg.id);
  assert.equal((await act('file',{id:msg.id},true)).file,payload);
  await act('ack',{id:msg.id},true);
  assert.equal(bin.size,0);
  assert.equal(old.prepare('SELECT count(*) n FROM letters').first().n,0);
  const key='relay/'+crypto.randomUUID(),route=origin+'/_objects/'+key,headers={'X-Heshlynk-Service':shared.HESH_FILES};
  assert.equal((await fetch(route,{method:'PUT',headers,body:new Uint8Array([4,5,6])})).status,200);
  assert.equal((await fetch(route)).status,404);
  assert.deepEqual([...new Uint8Array(await (await fetch(route,{headers})).arrayBuffer())],[4,5,6]);
  assert.equal((await post(origin+'/_objects/remove',[key],headers)).status,200);
  assert.equal((await fetch(route,{headers})).status,410);
 }finally{Date.now=clock;globalThis.fetch=priorFetch;old.close();target.close()}
});
