import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encode} from './heshlynk/studio.js';
import {b64,deviceStorage,protectStorage,read,seal,un64} from './heshlynk/crypto.js';

test('photo and wallpaper encoders compare the edited canvas at full quality before resizing',async()=>{
 for(const mode of ['photo','wallpaper']){
  const attempts=[];
  const canvas={toBlob(done,type,quality){
   attempts.push([type,quality]);done({size:type==='image/webp'?210000:300000,type});
  }};
  const image=await encode({width:2200,height:1100},mode,()=>{},canvas);
  assert.equal(image.type,'image/webp');assert.equal(image.size,210000);
  assert.deepEqual([canvas.width,canvas.height],[1600,800]);
  assert.deepEqual(attempts,[['image/jpeg',.88],['image/webp',.88]]);
 }
});
test('photo encoder keeps smaller JPEG and rejects unsupported WebP fallback formats',async()=>{
 for(const alternative of [null,{type:'image/png',size:20},{type:'image/webp',size:170000},'throws']){
  const jpeg={type:'image/jpeg',size:160000};
  const canvas={toBlob(done,type){
   if(type==='image/jpeg')return done(jpeg);
   if(alternative==='throws')throw Error('Unsupported');
   done(alternative);
  }};
  assert.equal(await encode({width:400,height:200},'photo',()=>{},canvas),jpeg);
 }
});
test('compact attachment records open exactly like earlier text records, including after an IndexedDB clone',async()=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const bytes=new Uint8Array(131073);for(let i=0;i<bytes.length;i++)bytes[i]=i%256;
 const raw=b64(bytes),text=await seal(key,'file/example',raw);
 assert.equal(raw,Buffer.from(bytes).toString('base64url'));
 const packed=structuredClone(un64(text));
 assert.ok(packed.byteLength<=Math.ceil(text.length*.75));
 assert.equal(await read(key,'file/example',text),raw);
 assert.deepEqual(un64(await read(key,'file/example',packed)),bytes);
});
test('storage estimates are independent of persistence and tolerate unsupported or denied requests',async()=>{
 const manager={estimate:async()=>({usage:1024,quota:4096}),persisted:async()=>false,persist:async()=>true};
 assert.deepEqual(await deviceStorage(manager),{usage:1024,quota:4096,persisted:false,canPersist:true});
 assert.equal(await protectStorage(manager),true);
 const denied=()=>{throw Error('Storage blocked')};
 assert.deepEqual(await deviceStorage({estimate:denied,persisted:async()=>true}),{usage:null,quota:null,persisted:true,canPersist:false});
 assert.deepEqual(await deviceStorage(null),{usage:null,quota:null,persisted:null,canPersist:false});
 assert.equal(await protectStorage({persist:denied}),false);
 assert.equal(await protectStorage(null),false);
});
