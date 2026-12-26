import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {diskBucket,startPersonal} from './personal.mjs';
import {credentials,createKeys} from './heshlynk/crypto.js';

async function temporary(t){
 const dir=await mkdtemp(join(tmpdir(),'heshlynk-personal-test-'));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
 return dir;
}
function status(url,headers){
 return new Promise((resolve,reject)=>{
  const req=request(url,{method:'POST',headers},res=>{res.resume();resolve(res.statusCode)});
  req.on('error',reject);req.end();
 });
}
test('disk bucket only accepts private relay UUIDs, round-trips bytes and refuses overwrites',async t=>{
 const home=await temporary(t),bucket=diskBucket(join(home,'attachments'));
 const key='relay/'+crypto.randomUUID(),bytes=Uint8Array.of(0,1,128,255);
 assert.equal((await bucket.put(key,bytes)).size,4);
 await assert.rejects(bucket.put(key,new Uint8Array(8)),{code:'EEXIST'});
 for(const bad of ['../heshlynk.sqlite','relay/../other','relay/C:other','relay/..\\file',key+'.exe',key+'\n']){
  await assert.rejects(bucket.put(bad,bytes));
  await assert.rejects(bucket.get(bad));
  await assert.rejects(bucket.delete([key,bad]));
 }
 const reloaded=diskBucket(join(home,'attachments'));
 assert.deepEqual(new Uint8Array(await (await reloaded.get(key)).arrayBuffer()),bytes);
 await reloaded.delete([key]);await reloaded.delete(key);assert.equal(await reloaded.get(key),null);
});
test('private server rejects foreign hosts, cross-origin calls and bodies over 10 MiB',async t=>{
 const app=await startPersonal({home:await temporary(t),port:0});
 try{
  assert.match(app.url,/^http:\/\/127\.0\.0\.1:\d+\/$/);
  assert.equal(await status(app.url+'api',{Host:'fake.example'}),403);
  assert.equal(await status(app.url+'api',{Origin:'https://example.test'}),403);
  assert.equal(await status(app.url+'api',{'Content-Length':10485761}),413);
  for(const path of ['heshlynk.sqlite','attachments/file.bin','personal.mjs']){
   const r=await fetch(app.url+path);assert.equal(r.status,404);await r.text();
  }
 }finally{await app.close()}
});
test('personal accounts, messages and attachments survive restart, then the worker reclaims delivered and expired files',async t=>{
 const home=await temporary(t);
 let server=await startPersonal({home,port:0});
 const api=async(op,input={},user)=>{
  const r=await fetch(server.url+'api',{method:'POST',headers:{Origin:new URL(server.url).origin,'Content-Type':'application/json',Authorization:user?.token||''},body:JSON.stringify({op,...input})});
  const value=await r.json();assert.equal(r.status,200,op+' '+(value.error||''));return value;
 };
 const account=async handle=>{
  const email=handle+'@example.test',{key,proof}=await credentials(email,'fixture password');
  const r=await api('register',{handle,email,proof,...await createKeys(key)});
  return {...r.me,token:r.token};
 };
 try{
  const a=await account('hazel'),b=await account('rowan');
  await api('request',{peer:b.id},a);await api('respond',{peer:a.id,accept:true},b);
  const body='B'.repeat(100),file=Buffer.alloc(4097,76).toString('base64url');
  const sent=await api('send',{peer:b.id,body,file},a);
  const key=server.env.DB.prepare('SELECT object_key FROM file_relay WHERE letter=?').bind(sent.id).first().object_key;
  await server.close();
  server=await startPersonal({home,port:0});
  assert.equal(server.env.LOCAL,true);
  assert.equal((await api('history',{peer:a.id},b)).data[0].body,body);
  assert.equal((await api('file',{peer:a.id,id:sent.id},b)).file,file);
  await api('ack',{peer:a.id,id:sent.id},b);
  assert.equal(await server.env.BUCKET.get(key),null);
  const next=await api('send',{peer:b.id,body,file},a);
  const expiring=server.env.DB.prepare('UPDATE file_relay SET expires=0 WHERE letter=? RETURNING object_key').bind(next.id).first();
  await server.cleanup();
  assert.equal(await server.env.BUCKET.get(expiring.object_key),null);
  assert.equal((await api('history',{peer:a.id},b)).data.length,2);
 }finally{await server.close()}
});
