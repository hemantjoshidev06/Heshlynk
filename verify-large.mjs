// Run after assembly. Synthetic accounts and a temporary private disk relay only.
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {database} from './preview.mjs';
import {diskBucket} from './personal.mjs';
import worker from './dist/server/index.js';
import {credentials,createKeys,read,channel,seal} from './heshlynk/crypto.js';
import {transfer,sealUpload,readUpload} from './heshlynk/transfers.js';
import {sealGroupUpload,readAttachment} from './heshlynk/classroom.js';
import {createCircle,unlockRoom,postBox,postContent} from './heshlynk/groups.js';

const dir=mkdtempSync(join(tmpdir(),'heshlynk-check-')),DB=database(':memory:'),env={DB,BUCKET:diskBucket(dir)};
const jobs=[],ctx={waitUntil:job=>jobs.push(job)};
const api=person=>async(op,args={})=>{
 const request=new Request('http://localhost/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:person?.token||''},body:JSON.stringify({op,...args})});
 const response=await worker.fetch(request,env,ctx),value=await response.json();
 assert.equal(response.status,200,op+' '+(args.uploadPart??args.part??'')+' '+(value.error||''));
 return value;
};
async function account(handle){
 const email=handle+'@example.test',{key,proof}=await credentials(email,crypto.randomUUID()),keys=await createKeys(key);
 const {me,token}=await api()('register',{email,proof,handle,...keys});
 return {...me,token,privateKey:await read(key,me.pub,keys.wrapped)};
}
async function digest(file){
 const hash=createHash('sha256');
 for await(const bytes of file.stream())hash.update(bytes);
 return hash.digest('hex');
}
async function check(group){
 const a=await account('alpha'+group),b=await account('beta'+group),c=group&&await account('gamma');
 for(const peer of c?[b,c]:[b]){
  await api(a)('request',{peer:peer.id});await api(peer)('respond',{peer:a.id,accept:true});
 }
 const block=new Uint8Array(1024*1024);
 for(let i=0;i<block.length;i++)block[i]=i*19+(i>>>15);
 const unit=new Blob([block]),file=new Blob(Array(500).fill(unit),{type:'video/mp4'});
 const sha=await digest(file),nonce=crypto.randomUUID(),name='test.mp4',key=(await channel(a,b)).key;
 let room,payload,ref;
 if(group){
  const plan=await createCircle('Test',[a,b,c],p=>channel(a,p));room=plan.room;
  await api(a)('circleCreate',plan);
  for(const p of [b,c])await api(p)('circleJoin',{room});
  const sender=await unlockRoom((await api(a)('circles')).rooms[0],a,p=>channel(a,p));
  payload=await postBox(sender,a,{text:name,file:{name,type:file.type,size:file.size}},nonce);
  payload.file=await sealGroupUpload(sender,a.id,nonce,file);
 }else{
  ref=crypto.randomUUID();
  payload={peer:b.id,nonce,body:await seal(key,'letter/'+a.id,{ref,name,type:file.type}),file:await sealUpload(key,'file/'+ref,file)};
 }
 const {id,seq}=await transfer(api(a),group?'circleSend':'send',payload);
 payload=null;
 const storage=await api(a)('storage');
 assert.equal(storage.limit,2*1024**3);assert.equal(storage.pending,1);assert.ok(storage.used>file.size);
 assert.equal(readdirSync(dir).length,167);
 const args=group?{room,seq}:{peer:a.id,id};
 const {file:box}=await transfer(api(b),group?'circleFile':'file',args);
 let received;
 if(group){
  const recipient=await unlockRoom((await api(b)('circles')).rooms[0],b,p=>channel(b,p));
  const post=(await api(b)('circleHistory',{room})).data[0];
  received=await readAttachment(recipient,post,box,(await postContent(recipient,post)).file);
 }else{
  const receiver=(await channel(b,a)).key;
  received=await readUpload((ctx,v)=>read(receiver,ctx,v),'file/'+ref,box);
 }
 assert.equal(received.size,500*1024*1024);assert.equal(await digest(received),sha);
 if(group){
  await api(b)('circleAck',args);
  assert.equal((await api(a)('storage')).pending,1);
  await api(c)('circleAck',args);
 }else await api(b)('ack',args);
 await Promise.all(jobs);
 assert.equal((await api(a)('storage')).used,0);
 assert.equal(readdirSync(dir).length,0);
 console.log(group?'Group':'Direct','500 MiB, 167 pieces, matching SHA-256, zero pending bytes',sha);
}
try{await check(false);await check(true)}
finally{DB.close();rmSync(dir,{recursive:true,force:true})}
