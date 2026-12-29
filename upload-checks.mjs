import {test} from 'node:test';
import assert from 'node:assert/strict';
import {uploadMeter,fileSize} from './heshlynk/attachments.js';
import {sealUpload,transfer,uploadRequest} from './heshlynk/transfers.js';

test('inline direct and group files wait for a message receipt before completing',async()=>{
 for(const [op,reply] of [['send',{id:1}],['circleSend',{seq:2}]]){
  const values=[],args={file:'encrypted'};
  const response=await transfer(async(action,data,report)=>{
   assert.equal(action,op);
   assert.equal(data,args);
   report(.4);report(1);
   assert.deepEqual(values,[0,.4,.99]);
   return reply;
  },op,args,n=>values.push(n));
  assert.equal(response,reply);
  assert.deepEqual(values,[0,.4,.99,1]);
  await assert.rejects(transfer(async(action,data,report)=>{
   report(1);throw Error('disconnected');
  },op,args,n=>values.push(n)),/disconnected/);
  assert.equal(values.at(-1),.99);
 }
});

test('multipart progress accounts for an uneven last piece and resumes from the acknowledged prefix',async()=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt']);
 const prepared=[],values=[],seen=[];
 const blob=new Blob([new Uint8Array(7*1024*1024)]);
 const file=await sealUpload(key,'file/fixture',blob,n=>prepared.push(n));
 assert.deepEqual(prepared,[3/7,6/7,1]);
 let fail=true;
 async function post(op,data,report){
  const i=data.uploadPart;
  if(i===undefined){
   assert.deepEqual(data.file.keys,['p0','p1','p2']);
   assert.equal(values.at(-1),.99);
   return {seq:42};
  }
  seen.push(i);report(.5);
  assert.ok(Math.abs(values.at(-1)-[1.5/7,4.5/7,6.5/7][i])<1e-8);
  if(i===1&&fail){fail=false;throw Error('offline')}
  report(1);return {object:'p'+i};
 }
 const send=()=>transfer(post,'circleSend',{file},n=>values.push(n));
 await assert.rejects(send(),/offline/);
 assert.ok(!values.includes(1));
 values.length=0;
 assert.deepEqual(await send(),{seq:42});
 assert.deepEqual(seen,[0,1,1,2]);
 assert.equal(values[0],3/7);
 assert.deepEqual(values,[...values].sort((a,b)=>a-b));
 assert.equal(values.at(-1),1);
});

test('same-origin upload reports browser bytes, preserves the response and honours cancellation',async t=>{
 let xhr;
 const before=globalThis.XMLHttpRequest;
 t.after(()=>{if(before)globalThis.XMLHttpRequest=before;else delete globalThis.XMLHttpRequest});
 globalThis.XMLHttpRequest=class{
  constructor(){xhr=this;this.upload={};this.headers={}}
  open(method,url){assert.equal(method,'POST');assert.equal(url,'/api')}
  setRequestHeader(name,value){this.headers[name]=value}
  send(body){this.body=body}
  abort(){this.cancelled=true;this.onabort?.();this.onloadend?.()}
 };
 const controller=new AbortController(),values=[];
 const options={body:'encrypted',headers:{Authorization:'fixture'},signal:controller.signal};
 const pending=uploadRequest(options,n=>values.push(n));
 assert.deepEqual(xhr.headers,options.headers);assert.equal(xhr.body,options.body);
 xhr.upload.onprogress({lengthComputable:false,total:0,loaded:4});
 xhr.upload.onprogress({lengthComputable:true,total:40,loaded:4});
 assert.deepEqual(values,[.1]);
 xhr.status=429;xhr.responseText='{"error":"retry"}';xhr.onload();xhr.onloadend();
 const response=await pending;
 assert.equal(response.ok,false);assert.equal(response.status,429);
 assert.deepEqual(await response.json(),{error:'retry'});
 const second=uploadRequest(options,()=>{});
 controller.abort();
 await assert.rejects(second);assert.ok(xhr.cancelled);
});

test('file, photo and voice meters expose size, progress, retry and confirmation without a running spinner at rest',()=>{
 function el(tag,cls,textContent){
  const classes=new Set();
  return {textContent,classes,classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)},
   append(...nodes){this.children=nodes},style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this[k]=v}};
 }
 for(const [type,label] of [['image/png','Photo'],['audio/webm','Voice message'],['video/mp4','Video'],['application/pdf','Notes.pdf']]){
  const meter=uploadMeter({size:524288,name:'Notes.pdf',type},el,s=>s);
  const [ring,details]=meter.node.children;
  assert.equal(details.children[0].textContent,label);
  assert.equal(details.children[1].textContent,'512 KB');
  assert.ok(ring.hidden);
  meter.prepare(.5);assert.equal(ring['aria-valuenow'],'5');
  meter.upload(.5);meter.state('Sending…');
  assert.equal(ring.style['--filled'],'55%');
  assert.ok(ring.classes.has('spinning'));
  meter.state('Waiting to retry');assert.ok(!ring.classes.has('spinning'));
  meter.upload(.99);assert.equal(ring['aria-valuenow'],'99');
  meter.upload(1);meter.state('Sending…');
  assert.equal(ring['aria-valuenow'],'100');
  assert.ok(!ring.classes.has('spinning'));
  assert.equal(details.children[1].textContent,'512 KB · Sent');
 }
 assert.equal(fileSize(500*1024*1024),'500 MB');
 assert.equal(fileSize(27),'27 B');
});
