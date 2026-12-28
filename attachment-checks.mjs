import test from 'node:test';
import assert from 'node:assert/strict';
import {attachmentInfo,canExport,autoExports,fileSize} from './heshlynk/attachments.js';
import {androidFiles} from './heshlynk/android.js';

test('file cards support legacy metadata and preserve names and actual file sizes',()=>{
 assert.equal(fileSize(500*1024*1024),'500 MB');
 assert.equal(fileSize(250000),'245 KB');
 assert.equal(fileSize(undefined),'');
 const info=attachmentInfo({name:'नोट्स 2.PDF',type:'application/octet-stream'});
 assert.equal(info.name,'नोट्स 2.PDF');
 assert.equal(info.auto,'pdf');
 assert.equal(info.visual,false);
 assert.equal(attachmentInfo({name:'image.jpg.exe'}).auto,'');
 assert.equal(attachmentInfo({type:'image/svg+xml',name:'picture.svg'}).auto,'');
 assert.equal(attachmentInfo({type:'text/html',name:'app.html'}).auto,'');
 assert.equal(attachmentInfo({type:'image/jpeg',name:'photo.jpg'}).photo,true);
 assert.equal(attachmentInfo({type:'video/mp4; codecs=h264'}).video,true);
});
test('auto-save is scoped to new incoming media with separate photo and document choices',()=>{
 const media=attachmentInfo({type:'image/png'}),file=attachmentInfo({name:'notes.pdf'});
 for(const [kind,info] of [['media',media],['files',file]]){
  const policy={[kind]:100};
  assert.equal(canExport(info,{}, {at:120}),false);
  assert.equal(canExport(info,policy,{at:120}),true);
  assert.equal(canExport(info===media?file:media,policy,{at:120}),false);
  for(const flags of [{at:99},{own:true},{once:true},{expires:450},{protectedChat:true},{at:undefined}]){
   assert.equal(canExport(info,policy,{at:120,...flags}),false);
  }
 }
});
test('saving is idempotent across rerenders and restarts, and a failed write can retry',async()=>{
 const db=new Map(),store=async(op,k,v)=>op==='get'?db.get(k):db.set(k,v);
 let copies=0,save=autoExports(store);
 const info=attachmentInfo({name:'notes.pdf'}),file=new Blob(['%PDF-1.4']);
 const write=async(name,bytes,type)=>{
  assert.equal(name,info.name);assert.equal(bytes,file);assert.equal(type,'pdf');copies++;
  return copies===1?'error':'done';
 };
 const run=()=>save('a/peer/1',info,file,write,()=>true);
 assert.equal(await run(),'error');assert.equal(db.size,0);
 await Promise.all([run(),run(),run()]);assert.equal(copies,2);
 save=autoExports(store);
 assert.equal(await run(),'done');assert.equal(copies,2);
 assert.equal(await save('a/peer/2',info,file,write,()=>false),'off');
 assert.equal(copies,2);
});
test('Android 2.8 queues saves, sends exact bytes and respects origin and revoked consent',async t=>{
 const stub=(key,value)=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
 };
 let receive;
 const win={addEventListener:(type,fn)=>{receive=fn}};win.top=win;
 stub('window',win);stub('location',{origin:'https://heshlynk.heshlynk.workers.dev',pathname:'/'});
 stub('document',{documentElement:{lang:'en'}});stub('navigator',{userAgent:'HeshlynkBuild/28'});
 const sent=[],port={postMessage:m=>sent.push(m)},save=androidFiles(()=>assert.fail('unexpected automatic save notification'));
 receive({data:'heshlynk-files',ports:[port]});
 const event=data=>port.onmessage({data});
 assert.equal(save.album,undefined);
 await event('album:ready');
 let enabled=true;
 const bytes=Buffer.alloc(120009,7),blob=new Blob([bytes]);
 const first=save.album('image.png',blob,'png',()=>enabled);
 const second=save.album('notes.pdf',blob,'pdf',()=>enabled);
 assert.equal(sent.at(-1),'album:png:120009:image.png');
 for(let i=0;i<4;i++)await event('next');
 const actual=Buffer.concat(sent.filter(s=>s.startsWith('chunk:')).map(s=>Buffer.from(s.slice(6),'base64')));
 assert.ok(bytes.equals(actual));assert.equal(sent.at(-1),'finish');
 await event('done');assert.equal(await first,'done');
 assert.equal(sent.at(-1),'album:pdf:120009:notes.pdf');
 enabled=false;await event('next');assert.equal(sent.at(-1),'abort');
 await event('error');assert.equal(await second,'error');
 location.origin='https://example.com';
 assert.equal(await save.album('image.png',blob,'png',()=>true),'error');
});
