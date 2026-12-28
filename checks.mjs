import './personal-checks.mjs';
import {pollDelay,refreshThread} from './heshlynk/inbox.js';
import './storage-checks.mjs';
import './assist-checks.mjs';
import {unlockRoom,createCircle,postBox,messageText} from './heshlynk/groups.js';
import {makeNote,openNote,matrix,parseContact,contactCode} from './heshlynk/nearby.js';
import decodeQR from './heshlynk/qr-read.js';
import {activeLook,saveLook} from './heshlynk/motion.js';
import {callTime,callDetails} from './heshlynk/calls.js';
import {anniversaries,capsuleDate,outbox} from './heshlynk/delivery.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {includesChat,toggleMember,updateList,previewIdentity,contactContext,cleanName,resolveNames} from './heshlynk/inbox.js';
test('profile previews distinguish contacts and public lookups without exposing account fields',()=>{
 const me={name:'A',handle:'abc',email:'sample@example.test',photo:'test',bio:'hello',prefs:{mood:'Away',online:'nobody',last:'contacts'}};
 const contact=previewIdentity(me,true),outside=previewIdentity(me,false);
 assert.deepEqual(contact,{name:'A',handle:'abc',photo:'test',bio:'hello',mood:'Away',sharesOnline:false,sharesLast:true});
 assert.deepEqual(outside,{name:'A',handle:'abc',photo:'',bio:'',mood:'',sharesOnline:false,sharesLast:false});
 me.prefs.bio='everyone';me.prefs.photo='nobody';
 assert.equal(previewIdentity(me,true).photo,'');
 assert.equal(previewIdentity(me,false).bio,'hello');
});
test('inbox views isolate archives, requests, unread counts, follow-ups and drafts',()=>{
 const p={id:'a',state:'friend',favorite:true,unread:2,muted:true};
 const book=updateList({later:['a'],lists:[]},'college','College',['a']);
 for(const view of [0,1,2,4,5,6,'college']){
  assert.equal(includesChat(p,view,book,()=>true),true);
  assert.equal(includesChat({...p,archived:true},view,book,()=>true),false);
  assert.equal(includesChat({...p,state:'received'},view,book,()=>true),false);
 }
 assert.equal(includesChat(p,5,book,()=>false),false);
 assert.equal(includesChat(p,3,book),false);
 assert.equal(includesChat({...p,archived:true},3,book),true);
 assert.equal(includesChat({...p,unread:0},1,book),false);
 assert.equal(includesChat({...p,id:'b'},'college',book),false);
});
test('private lists support editing, unique names, membership and clearing reply flags',()=>{
 const start={later:['a'],lists:[]};
 const first=updateList(start,'id',' College   friends ',['a','a','b']);
 assert.equal(first.lists[0].name,'College friends');
 assert.deepEqual(first.lists[0].members,['a','b']);
 for(const label of ['  ','college friends','Reply later','a'.repeat(29)])
  assert.throws(()=>updateList(first,'another',label,[]));
 const updated=updateList(first,'id','Study',['b']);
 assert.equal(updated.lists.length,1);
 assert.deepEqual(updated.lists[0],{id:'id',name:'Study',members:['b']});
 assert.deepEqual(toggleMember(toggleMember(updated.later,'a'),'b'),['b']);
 assert.deepEqual(start,{later:['a'],lists:[]});
});
import {database} from './preview.mjs';
import worker from './dist/server/index.js';
import {fitFrame,zoomAt,dimensions,paletteFor,arrivals,rotateCover} from './heshlynk/composition.js';
import {limits,encode} from './heshlynk/studio.js';
import {privateRecord,credentials,createKeys,seal,read,channel} from './heshlynk/crypto.js';
let DB;
test.beforeEach(()=>{DB=database()});
const origin='https://example.com';
const req=async(op,x={},user,expected=200,env={})=>{
 const r=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:user?.token||'',Origin:origin},body:JSON.stringify({op,...x})}),{DB,...env});
 const o=await r.json();assert.equal(r.status,expected,op+': '+(o.error||r.status));return o;
};
async function account(name){
 const email=name+'@example.test',pwd='a test password for '+name;
 const {key,proof}=await credentials(email,pwd);
 const keys=await createKeys(key);
 const r=await req('register',{email,handle:name,proof,...keys});
 return {...r.me,token:r.token,privateKey:await read(key,r.me.pub,r.wrapped),proof};
}
test('public asset allowlist and app shell',async()=>{
 for(const file of ['/','/mark.svg','/app.js','/studio.js','/media.js','/desk.js','/ink.js','/match.js','/relay.css','/interactions.css','/delivery.js','/composition.js','/refresh.css','/calls.js','/crypto.js','/192.png','/512.png','/sw.js','/manifest.webmanifest']){
  const r=await worker.fetch(new Request(origin+file),{DB});assert.equal(r.status,200);assert.ok((await r.arrayBuffer()).byteLength>100);
 }
 for(const path of ['/heshverse.code.html','/drizzle/0001_heshlynk.sql','/worker/heshlynk.js','/client/sky.js']){
  assert.equal((await worker.fetch(new Request(origin+path),{DB})).status,404);
 }
});
test('inbox header keeps Assist and Add before More, with direct group creation',async()=>{
 const html=await (await worker.fetch(new Request(origin+'/'),{DB})).text();
 const head=html.match(/<header id="inboxHead">([\s\S]*?)<\/header>/)[1];
 assert.deepEqual([...head.matchAll(/<button id="(\w+)"|<button class="primary" id="(\w+)"/g)].map(m=>m[1]||m[2]),['lock','helper','add','inboxMore']);
 const shortcuts=html.match(/<dialog id="shortcuts"[^>]*>([\s\S]*?)<\/dialog>/)[1];
 for(const id of ['settings','newGroup','scanContact','shareCode','archivedChats','flaggedChats','updateApp'])assert.ok(shortcuts.includes('id="'+id+'"'));
 const {groups}=await import('./heshlynk/groups.js');
 let shown;
 const stub=()=>({value:'',setAttribute(){},append(){}});
 groups({contacts:[],el:stub,button:stub,open:title=>shown=title,api:()=>assert.fail('Unexpected network request')},'create');
 assert.equal(shown,'Create group');
});
test('Byte keeps the shared brand and separates incoming and outgoing bubbles',async()=>{
 const file=async path=>(await worker.fetch(new Request(origin+path),{DB})).text();
 const [html,css,theme,app]=await Promise.all(['/','/byte.css','/byte.js','/app.js'].map(file));
 assert.match(html,/<div class="brand"><img alt="" src="\/mark.svg"><span id="inboxTitle">Heshlynk<\/span><\/div>/);
 assert.match(html,/data-i="phone">Calls<\/button><button id="profileTab" data-i="profile">Profile/);
 assert.ok(app.includes("$('tabs').after(search)"));
 for(const file of ['/inbox.js','/inbox.css']){
  const asset=await worker.fetch(new Request(origin+file),{DB});
  assert.equal(asset.status,200);
  assert.ok((await asset.text()).length>500);
 }
 assert.match(app,/page&&\$\('byteHeading'\)\.hidden\?\$\('page'\)\.textContent:'Heshlynk'/);
 assert.doesNotMatch(theme,/wordmark\(|\.brand\b|textContent='Byte mode'/i);
 assert.doesNotMatch(css,/\.brand\b|content:\s*['"]byte/i);
 assert.match(app,/mine\?' mine':''/);
 assert.match(css,/\.bubble\{[^}]*align-self:flex-start;[^}]*width:fit-content;[^}]*max-width:min\(76%,32rem\)/);
 assert.match(css,/\.bubble\.mine\{[^}]*align-self:flex-end/);
});
test('Byte assets are first-party and the animation setting persists alongside other preferences',async()=>{
 for(const file of ['byte.css','byte.js','gestures.js','anton.woff2','kaushan-script.woff2','archivo-black.woff2','space-mono.woff2']){
  const res=await worker.fetch(new Request(origin+'/'+file),{DB});
  assert.equal(res.status,200);
  if(file.endsWith('.woff2')){
   assert.equal(res.headers.get('content-type'),'font/woff2');
   assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0,4).toString(),'wOF2');
  }
 }
 const u=await account('byteuser');
 const prefs={mode:'byte',byteScene:'plum',byteMotion:false,accent:'jade',read:false,font:'large'};
 await req('profile',{name:u.name,photo:'',bio:'',prefs},u);
 const other=await req('login',{email:u.email,proof:u.proof});
 assert.deepEqual(other.me.prefs,prefs);
});
test('registration, contact authorization, private profile, encryption, offline recipient, pagination and another device',async()=>{
 const a=await account('alex'),b=await account('sam'),c=await account('third');
 const ab={peer:b.id},ba={peer:a.id};
 await req('send',ab,a,403);
 await req('request',ab,a);await req('respond',{...ab,accept:true},a,403);
 assert.equal((await req('sync',{},b)).contacts[0].state,'received');
 await req('respond',{...ba,accept:true},b);
 await req('profile',{name:'Alex',photo:'',bio:'Friends only',prefs:{bio:'contacts',read:false}},a);
 assert.equal((await req('find',{handle:'alex'},c)).person.bio,'');
 assert.equal((await req('find',{handle:'alex'},b)).person.bio,'Friends only');
 const key=(await channel(a,b)).key;
 const body=await seal(key,'letter/'+a.id,{text:'Hello, world!'});
 for(let i=0;i<38;i++)await req('send',{...ab,body},a);
 await req('history',ba,c,403);
 const s=await req('sync',{},b);assert.equal(s.contacts[0].unread,38);
 await req('side',{...ba,key:'opened'},b);assert.equal((await req('sync',{},b)).contacts[0].unread,0);
 const data=(await req('history',ba,b)).data;assert.equal(data.length,36);
 const last=data.at(-1);assert.equal((await req('history',{...ba,before:last.at,prev:last.id},b)).data.length,2);
 const second=await req('login',{email:b.email,proof:b.proof});
 const k=await credentials(b.email,'a test password for sam');
 const secondKey=await read(k.key,b.pub,second.wrapped);
 const key2=await channel({pub:b.pub,privateKey:secondKey},a);
 const m=(await req('history',ba,second)).data[0];
 assert.equal((await read(key2.key,'letter/'+a.id,m.body)).text,'Hello, world!');
 await req('edit',{...ba,id:m.id,body},b,403);
 await req('save',{...ba,id:m.id,value:true},b);
 assert.equal((await req('history',{...ba,mode:'saved'},b)).data.length,1);
 assert.equal((await req('history',{...ab,mode:'saved'},a)).data.length,0);
 await req('check',{...ba,id:m.id,bit:2},b);
 assert.equal((await req('history',ab,a)).data[0].flags,4);
 await req('send',{...ab,body,at:Date.now()+3600000},a);
 assert.equal((await req('history',{...ab,mode:'planned'},a)).data.length,1);
 assert.equal((await req('history',{...ba,mode:'planned'},b)).data.length,0);
 const file='Y'.repeat(910000),v=await req('send',{...ab,body,file},a);
 const download={...ba,id:v.id};
 assert.equal((await req('file',download,b)).file,file);
 await req('ack',download,b);
 await req('file',download,second,410);
 const once=await req('send',{...ab,body,file,once:true},a);
 assert.equal((await req('file',{...ba,id:once.id},b)).file,file);
 await req('file',{...ba,id:once.id},b,410);
 assert.ok((await req('history',ba,second)).data.find(x=>x.id===once.id).viewed);
 assert.equal((await req('history',ab,a)).data.find(x=>x.id===once.id).viewed,0);
 await req('profile',{patch:true,prefs:{read:true}},b);
 assert.equal((await req('history',ab,a)).data.find(x=>x.id===once.id).viewed,0);
 const call=await req('call',{...ab,data:body},a);
 await req('signal',{...ba,call:call.id,action:'answer',data:body},b);
 assert.equal((await req('signal',{...ab,call:call.id,action:'get'},a)).data,body);
 await req('block',{...ba,on:true},b);await req('send',{...ab,body},a,403);
 assert.equal((await req('sync',{},a)).contacts.length,0);
 await req('block',{...ba,on:false},b);
 await req('revoke',{all:true},b);await req('sync',{},second,401);
 await req('erase',{proof:a.proof},a);await req('sync',{},a,401);
 assert.equal((await DB.prepare('SELECT count(*) n FROM letters').first()).n,0);
});
test('crop stays inside the image at every orientation, zoom and extreme pan',()=>{
 const img={width:4032,height:3024};
 for(const angle of [0,1,2,3])for(const ratio of [0,1,.8,16/9,9/16])for(const zoom of [1,2,6]){
  const f=fitFrame(img,angle,ratio,zoom,{x:-5000,y:8900});
  assert.equal(f.w,angle%2?img.height:img.width);
  assert.equal(f.x,f.width/2);assert.equal(f.y,f.h-f.height/2);
  assert.ok(f.width<=f.w+1e-6&&f.height<=f.h+1e-6);
  if(ratio)assert.ok(Math.abs(f.width/f.height-ratio)<1e-6);
  for(const [side] of Object.values(limits))assert.ok(Math.max(...dimensions(f,side))<=side);
 }
 assert.ok(4*Math.ceil(limits.profile[1]/3)+23<190000);
 assert.deepEqual(dimensions({width:120,height:80},320),[120,80]);
});
test('pinch zoom keeps the anchored pixel, drag moves the crop, zoom is bounded',()=>{
 const img={width:4800,height:3600};
 const f=fitFrame(img,0,1,1,{x:2400,y:1800}),a={x:.22,y:-.15};
 const z=zoomAt(f,2,a),after=fitFrame(img,0,1,z.zoom,z);
 assert.equal(f.x+a.x*f.width,after.x+a.x*after.width);
 assert.equal(f.y+a.y*f.height,after.y+a.y*after.height);
 assert.equal(zoomAt(after,1,{x:0,y:0},{x:.1,y:0}).x,after.x-after.width*.1);
 assert.equal(zoomAt(after,.01,a).zoom,1);assert.equal(zoomAt(after,35,a).zoom,6);
});
test('account-local wallpaper overwrites a single encrypted record and leaves notes intact',async()=>{
 const owner=await account('wallowner'),{key}=await channel(owner,owner);
 const data=new Map(),store=(op,k,value)=>op==='put'?data.set(k,value):data[op](k);
 const wallpaper=owner.id+'/wallpaper',notes=owner.id+'/notes/test';
 const save=(k,v)=>privateRecord(key,k,v,store);
 await save(wallpaper,{photo:'first-image'});await save(wallpaper,{photo:'replacement-image',dim:47});
 assert.equal(data.size,1);assert.doesNotMatch(data.get(wallpaper),/image/);
 assert.deepEqual(await save(wallpaper),{photo:'replacement-image',dim:47});
 await save(notes,'just for me');await save(wallpaper,null);
 assert.equal(await save(wallpaper),null);assert.equal(await save(notes),'just for me');assert.equal(data.size,1);
 await save(notes,null);assert.equal(data.size,0);
});
test('photo hues map to the four themes',()=>{
 assert.deepEqual([[40,140,205],[29,180,70],[150,70,190],[254,145,63]].map(paletteFor),['tide','grove','iris','apricot']);
});
test('cover boxes stay on the same pixels through image rotation in either drag direction',()=>{
 for(const original of [{x:20,y:12,w:15,h:42},{x:35,y:54,w:-15,h:-42}]){
  let box=original;
  for(const h of [90,120,90,120])box=rotateCover(box,h);
  assert.deepEqual(box,original);
 }
});
test('avatar encoder retries quality and downsizes when the JPEG would exceed the limit',async()=>{
 const paints=[],quality=[];
 const canvas={toBlob(done,mime,q){
  assert.equal(mime,'image/jpeg');quality.push(q);done({size:this.width===640?155000:41000});
 }};
 const blob=await encode({width:1000,height:1000},'profile',c=>paints.push(c.width),canvas);
 assert.equal(blob.size,41000);assert.deepEqual(paints,[640,473]);assert.equal(quality.length,5);
});
test('only fresh messages animate, including the first one sent to an empty chat',()=>{
 const m={id:'b',at:3};
 assert.deepEqual([...arrivals([],[m])],['b']);
 assert.deepEqual([...arrivals([m],[{id:'c',at:4},{...m,saved:true},{id:'a',at:1}])],['c']);
 assert.equal(arrivals([m],[{...m,body:'edited'}]).size,0);
});
test('queue survives offline reload, lost reply and retry without duplicate letters or file chunks',async()=>{
 const a=await account('river'),b=await account('reed'),peer=b.id;
 await req('request',{peer},a);await req('respond',{peer:a.id,accept:true},b);
 const {key}=await channel(a,b),body=await seal(key,'letter/'+a.id,{text:'Hello again'});
 const first={peer,body,nonce:crypto.randomUUID(),file:'X'.repeat(720000)},second={peer,body,nonce:crypto.randomUUID()};
 const local=new Map(),events=[];
 let online=false,dropped=false;
 const setup=()=>outbox({owner:a.id,store:async(op,k,v)=>op==='getAllKeys'?[...local.keys()]:op==='put'?local.set(k,v):local[op](k),
  finish:async(id,dest,data)=>{local.delete(id);if(dest)local.set(dest,data)},
  post:async packet=>{
   const result=await req('send',packet,a);
   events.push(result.id);
   if(!dropped){dropped=true;throw Error('Connection lost after accept')}
   return result;
  },changed:()=>{},online:()=>online});
 let q=setup();await q.add(first);await q.add(second);await q.flush();assert.equal(events.length,0);
 q=setup();await q.restore();online=true;await q.flush();
 assert.equal(q.ordered().length,2);assert.equal(events.length,1);
 await q.retry();assert.equal(events.length,3);assert.equal(events[0],events[1]);assert.equal(q.ordered().length,0);
 const rows=(await req('history',{peer:a.id},b)).data;
 assert.deepEqual(rows.map(r=>r.nonce),[second.nonce,first.nonce]);
 assert.equal(local.size,1);
 assert.equal((await req('file',{peer:a.id,id:events[0]},b)).file,first.file);
 assert.equal((await req('send',first,a)).id,events[0]);
 await req('ack',{peer:a.id,id:events[0]},b);
 await req('file',{peer:a.id,id:events[0]},b,410);
});
test('per-contact timer, sealed capsule, encrypted shared space and conflict detection',async()=>{
 const a=await account('willow'),b=await account('marsh'),c=await account('creek'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 const {key}=await channel(a,b),ctx='space/'+[a.id,b.id].sort().join('.');
 const board={note:'meet at noon',tasks:[{done:false,text:'pack lunch'}]};
 const body=await seal(key,ctx,board);
 await req('space',ab,c,403);
 assert.equal((await req('space',{...ab,body,revision:0},a)).revision,1);
 const space=await req('space',ba,b);
 assert.deepEqual(await read((await channel(b,a)).key,ctx,space.body),board);
 await req('space',{...ba,revision:0,body:null},b,409);
 assert.equal((await req('space',ba,b)).body,body);
 await req('space',{...ba,revision:1,body:null},b);
 assert.equal((await req('space',ab,a)).body,null);
 await req('timer',{...ab,value:3600000},a);
 const sync=await req('sync',{},b);assert.equal(sync.contacts[0].ttl,3600000);
 const at=+capsuleDate(new Date(),'year');
 await req('send',{...ab,body,at},a);
 const capsule=(await req('history',{...ab,mode:'planned'},a)).data[0];
 assert.equal(capsule.expires,at+3600000);
 assert.equal((await req('history',ba,b)).data.length,0);
 await req('edit',{...ba,id:capsule.id,body},b,403);
 await req('send',{...ba,body,ttl:0},b);
 const msg=(await req('history',ab,a)).data[0];assert.equal(msg.expires-msg.at,3600000);
 await req('timer',{...ba,value:0},b);await req('send',{...ab,body,ttl:3600000},a);
 assert.equal((await req('history',ba,b)).data[0].expires,null);
 await req('timer',{...ab,value:42},a,400);
 await req('timer',{...ab,value:null},a);
 await req('profile',{name:'Willow',photo:'',bio:'',prefs:{mood:'In class'}},a);
 assert.equal((await req('sync',{},b)).contacts[0].mood,'In class');
 assert.equal((await req('find',{handle:'willow'},c)).person.mood,'');
});
test('Memory Lane filters by local date and excludes temporary, view-once and cleared history',async()=>{
 const a=await account('moss'),b=await account('fern'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 const old=new Date(2024,1,29,13),ranges=anniversaries(new Date(2028,1,29,9));
 assert.ok(ranges[0][0]<=+old&&ranges[0][1]>+old);
 const body='a'.repeat(42);
 const ids=[];
 for(const opts of [{},{file:body},{file:body,once:true},{ttl:3600000},{}]){
  const r=await req('send',{...ab,body,...opts},a);ids.push(r.id);
  await DB.prepare('UPDATE letters SET at=? WHERE id=?').bind(+old+(ids.length===5?86400000:0),r.id).run();
 }
 const query={...ba,mode:'memories',ranges};
 assert.deepEqual((await req('history',query,b)).data.map(m=>m.id),[ids[1],ids[0]]);
 await req('side',{...ba,key:'cleared'},b);
 assert.equal((await req('history',query,b)).data.length,0);
 assert.equal(capsuleDate(new Date(2024,0,31),'month').getDate(),29);
 assert.equal(capsuleDate(old,'year').getDate(),28);
 assert.equal(capsuleDate(old,'week').getDate(),7);
});
test('quiet windows back off without slowing active calls or skipping unsynced edits indefinitely',()=>{
 assert.equal(pollDelay(true,true,60000),900);
 assert.equal(pollDelay(false,true,0),1350);
 assert.equal(pollDelay(false,true,60000),5000);
 assert.equal(pollDelay(false,false,60000),8000);
 assert.equal(refreshThread(true,'ok',1500,false),false);
 for(const args of [[true,'ok',4100,false],[false,'ok',0,false],[true,'',0,false],[true,'ok',0,true]])assert.equal(refreshThread(...args),true);
});
test('unchanged polls stay small and edits invalidate the history response',async()=>{
 const a=await account('pool'),b=await account('shore'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 const contact=await req('sync',{stamp:''},b);
 assert.ok(contact.stamp);
 const delta=await req('sync',{stamp:contact.stamp},b);
 assert.equal(delta.unchanged,true);assert.equal(delta.contacts,undefined);
 const initial=await req('history',{...ba,stamp:''},b);
 const m=await req('send',{...ab,body:'a'.repeat(64)},a);
 const updated=await req('history',{...ba,stamp:initial.stamp},b);
 assert.equal(updated.data.length,1);
 assert.deepEqual(await req('history',{...ba,stamp:updated.stamp},b),{unchanged:true});
 await req('edit',{...ab,id:m.id,body:'b'.repeat(64)},a);
 const latest=await req('history',{...ba,stamp:updated.stamp},b);
 assert.equal(latest.data[0].edited,1);assert.notEqual(latest.stamp,updated.stamp);
 await req('delete',{...ab,id:m.id},a);
 assert.equal((await req('history',{...ba,stamp:latest.stamp},b)).data.length,0);
});
test('file-part failure rolls back the entire send and allows retry',async()=>{
 const a=await account('rain'),b=await account('mist'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 const payload={...ab,nonce:crypto.randomUUID(),body:'f'.repeat(90),file:'x'.repeat(720000)};
 DB.prepare("CREATE TEMP TRIGGER stop_upload BEFORE INSERT ON parcels WHEN NEW.part=1 BEGIN SELECT RAISE(ABORT,'simulated interruption'); END").run();
 try{
  await req('send',payload,a,503);
  assert.equal((await req('history',ba,b)).data.length,0);
  assert.equal((await DB.prepare('SELECT count(*) n FROM parcels WHERE owner=?').bind(a.id).first()).n,0);
 }finally{DB.prepare('DROP TRIGGER stop_upload').run()}
 const {id}=await req('send',payload,a);
 assert.equal((await req('file',{...ba,id},b)).file,payload.file);
});
test('a blocked queue entry does not prevent another conversation from sending',async()=>{
 const db=new Map(),sent=[];
 const queue=outbox({owner:'lee',online:()=>true,changed:()=>{},
  store:async(op,k,v)=>op==='put'?db.set(k,v):db[op](k),
  finish:async id=>db.delete(id),
  post:async r=>{if(r.peer==='blocked')throw Object.assign(Error('Unavailable'),{status:403});sent.push(r.peer);return {id:1}}
 });
 await queue.add({nonce:crypto.randomUUID(),peer:'blocked'});
 await queue.add({nonce:crypto.randomUUID(),peer:'available'});
 await queue.flush();
 assert.deepEqual(sent,['available']);
 const [held]=queue.ordered();assert.ok(held.failed);
 await queue.cancel(held.id);assert.equal(db.size,0);
});
test('original wireframe Byte coexists with chat themes without the later scenes or app sizing control',async()=>{
 const file=async path=>(await worker.fetch(new Request(origin+path),{DB})).text();
 const [html,css,byte,theme,app,cache]=await Promise.all(['/','/refresh.css','/byte.css','/byte.js','/app.js','/sw.js'].map(file));
 assert.doesNotMatch([html,css,byte,theme,app,cache].join(' '),/App size|data-size|dataset\.size|horizon\.js|lake\.svg|paintScene|byteArt|Pixel landscapes/);
 assert.match(byte,/--ink:#f6ebb4/);
 assert.match(byte,/#workspace>\.terrain/);
 assert.match(byte,/\.pad \.terrain/);
 assert.match(byte,/aside>\.terrain/);
 assert.match(theme,/function landscape\(c\)/);
 assert.match(theme,/rail\.append\(clock\)/);
 assert.match(theme,/preview\.append\(title,pixelHeart\(\)\)/);
 assert.match(theme,/byteParticle/);
 assert.match(app,/decorateEmpty\(e\)/);
 assert.match(byte,/border-right:3px solid var\(--hot\)/);
 for(const color of ['Ember','Tide','Bloom','Moss'])assert.ok(app.includes(color));
 for(const name of ['Lagoon','Fern','Lilac','Clay'])assert.ok(app.includes(name));
 assert.match(app,/function themeSettings\(/);
 assert.match(app,/function showCall\(/);
 assert.match(app,/Close moment/);
 assert.match(app,/View moment/);
 assert.match(html,/id="latest"/);
 assert.match(html,/id="callPortrait"/);
 assert.doesNotMatch(html,/id="(?:moment|together)"/);
 const offline=cache.split('addAll([')[1].split(']')[0].replaceAll("'","").split(',');
 for(const path of offline){
  const res=await worker.fetch(new Request(origin+path),{DB});
  assert.equal(res.status,200,path);
 }
 for(const path of ['/horizon.js','/lake.svg']){
  assert.equal((await worker.fetch(new Request(origin+path),{DB})).status,404);
 }
});
test('Swipe replies in all modes inward on both sides and ignores scrolling, cancellations and buttons',async()=>{
 const handlers={},replies=[];
 const root={dataset:{mode:'byte'},hasAttribute:()=>false};
 const log={addEventListener:(type,fn)=>{handlers[type]=fn}};
 const originals=new Map(['document','matchMedia','ResizeObserver'].map(k=>[k,globalThis[k]]));
 try{
  globalThis.document={documentElement:root,getElementById:()=>log};
  globalThis.matchMedia=()=>({matches:false});
  globalThis.ResizeObserver=class {};
  const {installSwipe}=await import('./heshlynk/gestures.js');
  installSwipe(id=>replies.push(id));
  function swipe(id,mine,dx,dy=0,end='pointerup',button=false){
   const target={dataset:{letter:String(id)},isConnected:true,
    classList:{contains:()=>mine,toggle(){},remove(){}},style:{removeProperty(){}},
    closest:sel=>sel.startsWith('.bubble')?target:button?target:null};
   const event={pointerType:'touch',isPrimary:true,pointerId:id,clientX:100,clientY:20,target};
   handlers.pointerdown(event);handlers.pointermove({...event,clientX:100+dx,clientY:20+dy});
   handlers[end]({...event,type:end});
  }
  swipe(1,false,66);swipe(2,true,-66);swipe(3,true,70);swipe(4,false,80,28);
  swipe(5,false,74,0,'pointercancel');swipe(6,false,70,0,'pointerup',true);swipe(7,false,24);
  root.dataset.mode='dark';swipe(8,false,80);
  root.dataset.mode='light';swipe(9,true,-65);root.hasAttribute=k=>k==='data-covered';swipe(10,false,80);
  assert.deepEqual(replies,[1,2,8,9]);
 }finally{for(const [k,v] of originals)if(v===undefined)delete globalThis[k];else globalThis[k]=v}
});
test('voice and video events appear in both timelines and never expose signaling data',async()=>{
 const a=await account('opal'),b=await account('slate'),c=await account('sky'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 const body='m'.repeat(60);
 const call=await req('call',{...ab,data:body,video:true},a);
 const query={...ba,stamp:'',timeline:true};
 const initial=await req('history',query,b);
 assert.equal(initial.data[0].id,'call:'+call.id);assert.equal(initial.data[0].video,1);
 assert.equal(initial.data[0].status,'ringing');
 assert.equal((await req('history',ba,b)).data.length,0);
 assert.equal((await req('history',query,c,403)).data,undefined);
 await req('signal',{...ba,call:call.id,action:'answer',data:body},b);
 await req('signal',{...ab,call:call.id,action:'connected'},a);
 const connected=(await req('history',{...ab,timeline:true},a)).data[0];
 assert.ok(connected.connected>=connected.at);
 assert.ok(!('offer' in connected)&&!('answer' in connected));
 await req('signal',{...ba,call:call.id,action:'end'},b);
 const ended=await req('history',{...query,stamp:initial.stamp},b);
 assert.equal(ended.data[0].status,'ended');assert.equal(ended.data.length,1);
 assert.equal(ended.data[0].connected,connected.connected);
 assert.equal((await req('sync',{},b)).contacts[0].recentCall,ended.data[0].at);
 const missed=await req('call',{...ba,data:body},b);
 await req('signal',{...ba,call:missed.id,action:'end'},b);
 const other=await req('call',{...ab,data:body},a);
 await req('signal',{...ba,call:other.id,action:'end'},b);
 const history=(await req('history',query,b)).data;
 assert.equal(history.find(x=>x.id==='call:'+other.id).status,'declined');
 assert.equal(history.find(x=>x.id==='call:'+missed.id).status,'cancelled');
 assert.equal((await req('history',{...query,mode:'saved'},b)).data.length,0);
 await req('side',{...ba,key:'cleared'},b);
 assert.equal((await req('history',query,b)).data.length,0);
 assert.equal((await req('history',{...ab,timeline:true},a)).data.length,3);
 assert.equal((await req('sync',{},b)).calls.length,3);
});
test('mixed history paginates tied calls and messages without skipping or repeating items',async()=>{
 const a=await account('lune'),b=await account('sol'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 const pair=[a.id,b.id].sort().join('.'),at=Date.now()-10000;
 for(let i=0;i<55;i++){
  await DB.prepare("INSERT INTO calls(id,pair,caller,video,at,status,updated) VALUES(?,?,?,?,?,'ended',?)").bind('log'+i,pair,a.id,0,at,at).run();
 }
 for(let i=0;i<40;i++){
  await DB.prepare('INSERT INTO letters(pair,author,body,at) VALUES(?,?,?,?)').bind(pair,b.id,'i'.repeat(40),at).run();
 }
 const all=[];
 for(let i=0;i<3;i++){
  const last=all.at(-1);
  all.push(...(await req('history',{...ab,timeline:true,before:last?.at,prev:last?.id},a)).data);
 }
 assert.equal(all.length,95);assert.equal(new Set(all.map(x=>x.id)).size,95);
 assert.equal(all.filter(x=>x.caller).length,55);
 assert.ok(all.slice(0,40).every(x=>!x.caller));
});
test('moment browsing is scoped to visible shared moments and excludes other chats and future entries',async()=>{
 const a=await account('birch'),b=await account('alder'),ab={peer:b.id},ba={peer:a.id},body='x'.repeat(48);
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);
 await req('send',{...ab,body},a);
 const visible=await req('send',{...ab,body,moment:true},a);
 await req('send',{...ab,body,moment:true,at:Date.now()+86400000},a);
 const moments=await req('history',{...ba,mode:'moments'},b);
 assert.deepEqual(moments.data.map(m=>m.id),[visible.id]);
 await req('delete',{...ab,id:visible.id},a);
 assert.equal((await req('history',{...ba,mode:'moments'},b)).data.length,0);
});
test('call labels distinguish incoming misses, outgoing cancellations and measured duration',()=>{
 const row={caller:'a',status:'cancelled',at:1};
 assert.ok(callDetails(row,'b').missed);assert.equal(callDetails(row,'a').status,'Cancelled');
 assert.equal(callDetails({...row,status:'ringing'},'a',65000).status,'No answer');
 assert.equal(callDetails({...row,status:'ended',video:1,connected:1000,updated:126000},'b').status,'02:05');
 assert.equal(callTime(3678000),'1:01:18');
});

import {parts,peaks} from './heshlynk/media.js';

import {safeLines} from './heshlynk/ink.js';
import {draftBook} from './heshlynk/delivery.js';
test('links preserve punctuation, reject unsafe schemes and never inject HTML',()=>{
 const msg='Test (<tag> https://a.test/word_(new)). www.example.org/a?b=1&v=2! example.com user@test.net javascript:alert(1) data:text/plain';
 const out=parts(msg);assert.equal(out.map(x=>x.text).join(''),msg);
 assert.deepEqual(out.filter(x=>x.href).map(x=>x.href),['https://a.test/word_(new)','https://www.example.org/a?b=1&v=2','https://example.com/']);
 assert.equal(parts('https://fake.test@real.test/').some(x=>x.href),false);
 assert.deepEqual(peaks([0,0,1,-1],2),[10,100]);
});

test('encrypted drafts survive restoration, coalesce edits, clear only the sent draft',async()=>{
 const map=new Map(),key=(await credentials('draft','not a password')).key;
 const store=(op,id,x)=>op==='put'?map.set(id,x):op==='delete'?map.delete(id):map.get(id);
 const factory=()=>draftBook((k,x)=>privateRecord(key,k,x,store),assert.fail);
 const d=factory();d.set('one','first');d.set('one','my thought');d.set('two','separate');await d.flush();
 assert.equal(map.size,2);assert.ok(!map.get('draft/one').includes('my thought'));
 const next=factory();await next.restore(['one','two']);assert.equal(next.get('one'),'my thought');
 next.set('one','');await next.flush();assert.equal(map.size,1);assert.equal(next.get('two'),'separate');
});
async function pairUp(){
 const a=await account('olive'),b=await account('fern'),ab={peer:b.id},ba={peer:a.id};
 await req('request',ab,a);await req('respond',{...ba,accept:true},b);return {a,b,ab,ba};
}
test('private contact names sync only to the owner and reset to the latest profile',async()=>{
 const {a,b,ab,ba}=await pairUp(),label='College friend';
 const original=await req('sync',{stamp:''},a);
 const ownerKey=(await channel(a,a)).key,context=contactContext(a.id,b.id);
 const box=await seal(ownerKey,context,label);
 await req('contactName',{...ab,box:'plaintext',previous:''},a,400);
 await req('contactName',{...ab,box,previous:''},a);
 const second=await req('login',{email:a.email,proof:a.proof});
 const after=await req('sync',{stamp:original.stamp},second);
 assert.equal(after.contacts[0].savedName,box);
 assert.ok(!JSON.stringify(after).includes(label));
 const other=await req('sync',{},b);
 assert.equal(other.contacts[0].savedName,undefined);
 assert.equal(other.me.name,b.name);
 assert.ok(!JSON.stringify(other).includes(box));
 await assert.rejects(read((await channel(b,a)).key,context,box));
 await assert.rejects(read(ownerKey,contactContext(a.id,'other'),box));
 const unlock=(id,data)=>read(ownerKey,contactContext(a.id,id),data);
 await resolveNames(after.contacts,[],unlock);
 assert.equal(after.contacts[0].name,label);
 await req('profile',{patch:true,name:'Fern Jones'},b);
 const changed=await req('sync',{},a);
 await resolveNames(changed.contacts,after.contacts,()=>assert.fail('unchanged name must reuse its decoded value'));
 assert.equal(changed.contacts[0].name,label);
 assert.equal(changed.contacts[0].profileName,'Fern Jones');
 await req('contactName',{...ab,box:'',previous:''},second,409);
 await req('contactName',{...ab,box:'',previous:box},second);
 const cleared=await req('sync',{},a);
 assert.equal(cleared.contacts[0].name,'Fern Jones');
 assert.equal(cleared.contacts[0].savedName,undefined);
 assert.equal((await req('history',ab,a)).data.length,0);
 await req('block',{...ba,on:true},b);
 await req('contactName',{...ab,box,previous:''},a,403);
});
test('names tolerate unavailable saved labels and the chat header shows only the name',async()=>{
 assert.equal(cleanName('   Study    pal  '),'Study pal');
 const items=[{state:'friend',id:'1',name:'Taylor',savedName:'bad'},{state:'friend',id:'2',name:'Ari',savedName:'ok'}];
 await resolveNames(items,[],async id=>{if(id==='1')throw Error();return 'Friend'});
 assert.deepEqual(items.map(p=>p.name),['Taylor','Friend']);
 const src=readFileSync('heshlynk/app.js','utf8');
 const header=src.slice(src.indexOf('function refreshPeer()'),src.indexOf('let syncing='));
 assert.match(header,/nameBox\(peer\)/);
 assert.doesNotMatch(header,/\.handle|presence\(peer\)/);
});
test('safe defaults, patch preservation, read consent, reset scope and authorization',async()=>{
 const {a,b,ab,ba}=await pairUp();
 assert.equal(a.prefs.read,false);assert.equal(a.prefs.online,'nobody');
 const photo='data:image/jpeg;base64,'+'a'.repeat(90000);
 await req('profile',{patch:true,name:'Olive',photo,prefs:{mood:'Coffee',mode:'byte'}},a);
 await req('profile',{patch:true,prefs:{sound:false}},a);
 const first=await req('sync',{stamp:''},b);assert.equal(first.contacts[0].photo,photo);
 const cached=await req('sync',{stamp:first.stamp,photos:{[a.id]:first.contacts[0].photoRev}},b);assert.equal(cached.unchanged,true);
 await req('send',{...ba,body:'f'.repeat(60)},b);
 await req('side',{...ab,key:'opened'},a);
 await req('profile',{patch:true,prefs:{read:true,typing:true}},a);
 assert.equal((await req('sync',{},b)).contacts[0].read,0);
 await req('side',{...ab,key:'opened'},a);assert.ok((await req('sync',{},b)).contacts[0].read>0);
 await req('timer',{...ab,value:3600000},a);
 for(const key of ['archived','favorite','muted','theme','typing'])await req('side',{...ab,key,value:key==='theme'?'blue':true},a);
 await req('side',{...ba,key:'muted',value:true},b);
 await req('restoreDefaults',{},a,400);await req('restoreDefaults',{confirm:true},null,401);
 const {me}=await req('restoreDefaults',{confirm:true},a);assert.equal(me.prefs.mood,'Coffee');assert.equal(me.prefs.mode,undefined);
 assert.equal(me.photo,photo);assert.equal(me.name,'Olive');assert.equal(me.prefs.read,false);
 const c=(await req('sync',{},a)).contacts[0];assert.equal(c.theme,'');assert.equal(c.muted,0);assert.equal(c.favorite,1);assert.equal(c.archived,1);assert.equal(c.ttl,3600000);
 assert.equal((await req('history',ab,a)).data.length,1);
 const other=(await req('sync',{},b)).contacts[0];assert.equal(other.muted,1);assert.equal(other.typing,false);assert.equal(other.read,0);
});
test('recovery key and username login preserve original keys, revoke sessions, prevent reuse',async()=>{
 const a=await account('sunrise'),email=a.email,handle=a.handle;
 const alias=(await credentials('@'+handle,'a test password for '+handle)).proof;
 await req('enableAlias',{proof:a.proof,alias},a);
 const second=await req('login',{handle,proof:alias});assert.equal(second.me.email,email);
 await req('login',{handle,proof:'z'.repeat(43)},undefined,401);
 const rescue=await credentials('rescue/'+email,'example recovery key');
 await req('recoveryKey',{proof:a.proof,rescue:rescue.proof,wrapped:await seal(rescue.key,a.pub,a.privateKey)},a);
 await req('recover',{email,proof:'x'.repeat(43)},null,403);
 const info=await req('recover',{email,proof:rescue.proof});
 const next=await credentials(email,'new long password'),original=await read(rescue.key,a.pub,info.wrapped);
 const newAlias=(await credentials('@'+handle,'new long password')).proof;
 await req('recoverFinish',{email,proof:rescue.proof,next:next.proof,alias:newAlias,wrapped:await seal(next.key,a.pub,original)});
 await req('sync',{},second,401);await req('recover',{email,proof:rescue.proof},null,403);
 await req('login',{email,proof:a.proof},null,401);
 const logged=await req('login',{handle,proof:newAlias});assert.deepEqual(await read(next.key,a.pub,logged.wrapped),a.privateKey);
});
test('Ink Relay restricts each role, expires and respects blocks',async()=>{
 const {a,b,ab,ba}=await pairUp(),game=crypto.randomUUID(),board='z'.repeat(100),guess='x'.repeat(70);
 await req('ink',{...ab,game,board,start:true},a);
 await req('ink',{...ba,game,board},b,410);
 assert.equal((await req('ink',{...ba,game},b)).board,board);
 await req('ink',{...ba,game,guess},b);
 const frame=await req('ink',{...ab,game},a);
 assert.equal(frame.guess,guess);assert.equal((await req('ink',{...ab,game,revision:frame.revision},a)).board,null);
 DB.prepare('UPDATE ink SET expires=0').run();await req('ink',{...ba,game},b,410);
 await req('call',{...ab,data:board},a);await req('block',{...ab,on:true},a);
 assert.deepEqual(await req('find',{handle:b.handle},a),{});assert.equal((await req('sync',{},b)).calls.length,0);
 await req('ink',{...ab,game,board,start:true},a,403);
 assert.deepEqual(safeLines([[0,25,34],[99,1,4],[2,Infinity,3],[3,1]]),[[0,25,34]]);
});

test('discovery applies to strangers and requests, preserves friends and survives a legacy full profile write',async()=>{
 const {a,b}=await pairUp(),c=await account('outsider'),handle=a.handle;
 assert.equal((await req('find',{handle},c)).person.pub,undefined);
 await req('profile',{patch:true,prefs:{discoverable:false}},a);
 await req('profile',{name:a.name,bio:'',photo:'',prefs:{read:false}},a);
 assert.deepEqual(await req('find',{handle},c),{});
 await req('request',{peer:a.id},c,403);
 assert.equal((await req('find',{handle},b)).person.pub,a.pub);
 await req('send',{peer:a.id,body:'a'.repeat(60)},b);
 assert.equal((await req('history',{peer:b.id},a)).data.length,1);
 for(const patch of [true,false]){
  for(const prefs of [{extra:1},{discoverable:1},{push:true}])await req('profile',{patch,prefs,photo:'',bio:'',name:a.name},a,400);
 }
 await req('profile',{patch:true,prefs:{discoverable:true}},a);
 assert.equal((await req('find',{handle},c)).person.id,a.id);
});
test('successful logins do not consume the failure budget, consecutive failures back off',async()=>{
 const {email,proof}=await account('logintest');
 const failures=()=>DB.prepare("SELECT count(*) n FROM quotas WHERE bucket LIKE 'fail:%' OR bucket LIKE 'retry:%'").first().n;
 for(let i=0;i<13;i++)await req('login',{email,proof});
 assert.equal(failures(),0);
 const wrong=()=>req('login',{email,proof:'w'.repeat(43)},null,401);
 await wrong();assert.equal(failures(),2);
 await req('login',{email,proof});assert.equal(failures(),0);
 for(let i=0;i<4;i++)await wrong();
 const delayed=await req('login',{email,proof},null,429);
 assert.ok(delayed.retryMs>0&&delayed.retryMs<=1000);
});
test('optional email verification rejects wrong codes and survives a mail provider key rotation',async()=>{
 const env={DB,RESEND_API_KEY:'local-test-only',MAIL_FROM:'test@example.test',OTP_SECRET:'test-only-'.repeat(4)};
 const email='test@example.test';
 async function call(op,fields={},status=200){
  const res=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({op,email,...fields})}),env);
  const x=await res.json();assert.equal(res.status,status,JSON.stringify(x.error));return x;
 }
 const before=globalThis.fetch;let otp;
 try{
  globalThis.fetch=async(url,init)=>{assert.equal(url,'https://api.resend.com/emails');otp=JSON.parse(init.body).text.match(/\d{8}/)[0];return Response.json({id:'offline'})};
  await call('mailCode',{signup:true});
  env.RESEND_API_KEY='rotated-test-only';
  const {key,proof}=await credentials(email,'a password only for testing'),registration={handle:'localuser',proof,...await createKeys(key)};
  await call('register',{...registration,otp:otp==='00000000'?'00000001':'00000000'},403);
  const account=await call('register',{...registration,otp});
  assert.equal(account.me.verified,true);
  assert.equal(DB.prepare("SELECT count(*) n FROM service_keys WHERE id LIKE 'grant:otp:%'").first().n,0);
 }finally{globalThis.fetch=before}
});
test('message open receipts on both devices when enabled',async()=>{
 const {a,b,ab,ba}=await pairUp();
 await req('profile',{patch:true,prefs:{read:true}},b);
 const m=await req('send',{...ab,body:'y'.repeat(100),file:'f'.repeat(120),once:true},a);
 await req('ack',{...ba,id:m.id},b,403);
 await req('file',{...ba,id:m.id},b);
 for(const [peer,u] of [[ab,a],[ba,b]])assert.equal((await req('history',peer,u)).data[0].viewed,1);
});
import {contextFor} from './heshlynk/desk.js';
import {position} from './heshlynk/portrait.js';
import {readFileSync} from 'node:fs';
test('portrait fits the frame, constrains dragging and recenters when zoom resets',()=>{
 assert.deepEqual(position(400,2,510,-650),{scale:2,x:200,y:-200});
 assert.equal(position(400,12,0,0).scale,4);
 assert.equal(position(400,.1,120,560).x,0);
});
test('the app ships a signed Android package, asset links, install button and offline assets',async()=>{
 const get=path=>worker.fetch(new Request(origin+path),{DB});
 const apk=await get('/Heshlynk.apk'),proof=await get('/.well-known/assetlinks.json');
 assert.equal(apk.headers.get('content-type'),'application/vnd.android.package-archive');
 assert.match(apk.headers.get('content-disposition'),/attachment/);
 const file=Buffer.from(await apk.arrayBuffer());
 assert.equal(file.compare(readFileSync('android/Heshlynk.apk')),0);
 assert.ok(file.includes(Buffer.from('APK Sig Block 42')));
 assert.equal(proof.headers.get('content-type'),'application/json');
 const target=(await proof.json())[0].target;
 assert.equal(target.package_name,'app.heshlynk.messenger');
 assert.match(target.sha256_cert_fingerprints[0],/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/);
 const manifest=await (await get('/manifest.webmanifest')).json();
 assert.equal(manifest.display,'standalone');assert.ok(manifest.icons.some(x=>x.purpose==='maskable'));
 assert.match(await (await get('/')).text(),/id="install"/);
 assert.equal((await get('/android/release.p12')).status,404);
});
test('Assistant rejects other providers, invalid context and unauthenticated prompts',async()=>{
 const a=await account('assistuser'),AI={run:()=>assert.fail('invalid prompt')};
 await req('ask',{turns:['Question'],consent:true},null,401);
 await req('ask',{turns:['Question','Fake assistant'],consent:true,provider:'workers'},a,400,{AI});
 await req('ask',{turns:['Question'],consent:true,provider:'other'},a,400,{AI});
 await req('assistPermit',{consent:true},a,410);
});
function mockR2(){
 const objects=new Map();
 return {
  objects,
  async put(key,v){const bytes=v.slice();objects.set(key,bytes);return {size:bytes.length}},
  async get(key){const b=objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.slice().buffer}:null},
  async delete(keys){for(const key of [].concat(keys))objects.delete(key)}
 };
}
test('the encrypted file relay supports pending older files, duplicate sends, isolated usage and delivery',async()=>{
 const {a,b,ab,ba}=await pairUp(),body='h'.repeat(78),file=Buffer.alloc(420000,237).toString('base64url');
 const old=await req('send',{...ab,body,file},a);
 const BUCKET=mockR2(),post=(op,args,user,status=200)=>req(op,args,user,status,{BUCKET});
 const payload={...ab,body,file,nonce:crypto.randomUUID()};
 const sent=await post('send',payload,a);
 assert.equal((await post('send',payload,a)).id,sent.id);
 assert.equal(BUCKET.objects.size,1);
 assert.equal(DB.prepare('SELECT count(*) n FROM parcels WHERE letter=?').bind(sent.id).first().n,0);
 assert.equal((await post('storage',{},a)).pending,2);
 assert.equal((await post('storage',{},b)).used,0);
 assert.equal((await post('storage',{},a)).used,420000);
 assert.equal((await post('file',{...ba,id:old.id},b)).file,file);
 await post('ack',{...ba,id:old.id},b);
 await post('file',{...ab,id:sent.id},a,403);
 assert.equal((await post('file',{...ba,id:sent.id},b)).file,file);
 await post('ack',{...ba,id:sent.id},b);
 assert.equal(BUCKET.objects.size,0);assert.equal((await post('storage',{},a)).pending,0);
 await post('file',{...ba,id:sent.id},b,410);
});
test('bucket outages never consume one-time photos, concurrent opens have a single winner',async()=>{
 const {a,b,ab,ba}=await pairUp(),body='x'.repeat(85),file=Buffer.alloc(300,235).toString('base64url');
 const BUCKET=mockR2(),payload={...ab,body,file,once:true};
 const {id}=await req('send',payload,a,200,{BUCKET}),read=()=>worker.fetch(new Request(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:b.token,Origin:origin},body:JSON.stringify({op:'file',...ba,id})}),{DB,BUCKET});
 const get=BUCKET.get;BUCKET.get=()=>{throw Error('offline')};
 assert.equal((await read()).status,503);BUCKET.get=get;
 assert.equal((await req('history',ba,b)).data[0].viewed,0);
 const results=await Promise.all([read(),read()]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,410]);
 assert.equal((await results.find(r=>r.status===200).json()).file,file);
 assert.equal(BUCKET.objects.size,0);assert.ok((await req('history',ba,b)).data[0].viewed);
});
test('relay upload and SQL failure roll back cleanly, expiry and delete reclaim objects',async()=>{
 const {a,b,ab,ba}=await pairUp(),BUCKET=mockR2(),payload={...ab,body:'x'.repeat(70),file:'a'.repeat(120),nonce:crypto.randomUUID()};
 const put=BUCKET.put;BUCKET.put=()=>{throw Error('quota')};
 await req('send',payload,a,503,{BUCKET});BUCKET.put=put;
 assert.equal((await req('history',ba,b)).data.length,0);
 DB.prepare("CREATE TRIGGER fail_message BEFORE INSERT ON letters BEGIN SELECT RAISE(ABORT,'injected'); END").run();
 await req('send',payload,a,503,{BUCKET});
 assert.equal(BUCKET.objects.size,0);DB.prepare('DROP TRIGGER fail_message').run();
 const sent=await req('send',payload,a,200,{BUCKET});
 await req('delete',{...ab,id:sent.id},a,200,{BUCKET});await worker.scheduled(null,{DB,BUCKET});assert.equal(BUCKET.objects.size,0);
 await req('send',{...payload,nonce:crypto.randomUUID()},a,200,{BUCKET});
 DB.prepare('UPDATE file_relay SET expires=1').run();
 await worker.scheduled(null,{DB,BUCKET});assert.equal(BUCKET.objects.size,0);
 assert.equal(DB.prepare('SELECT count(*) n FROM file_relay').first().n,0);
});

import {androidFiles,barHex} from './heshlynk/android.js';
test('Android starts only the built-in WebView and never hands startup or errors to a browser',async()=>{
 const src=readFileSync('android/Launcher.java','utf8');
 const manifest=readFileSync('android/AndroidManifest.xml','utf8');
 assert.match(manifest,/android:versionCode="29"/);
 assert.match(manifest,/android.permission.INTERNET/);
 assert.match(manifest,/android:usesCleartextTraffic="false"/);
 assert.doesNotMatch(manifest,/CustomTabs|asset_statements|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/);
 assert.match(src,/web=new WebView\(this\)/);
 assert.match(src,/web\.loadUrl\(HOME\)/);
 assert.doesNotMatch(src,/CustomTabs|bindService\(|getIntent\(|addJavascriptInterface|setAllowFileAccess\(true\)|\.proceed\(\)/);
 const nav=src.slice(src.indexOf('boolean shouldOverrideUrlLoading'),src.indexOf('void onPageStarted'));
 assert.equal((src.match(/startActivity\(/g)||[]).length,1);
 assert.match(nav,/!request\.hasGesture\(\).*request\.isRedirect\(\)/);
 assert.ok(nav.indexOf('startActivity(')>nav.indexOf('request.isRedirect()'));
 assert.match(src,/if\(req\.isForMainFrame\(\)\)failed\(\)/);
 assert.match(src,/!trusted\(request.getOrigin\(\)\)/);
 assert.match(src,/window\.heshlynkBack/);
 const app=await (await worker.fetch(new Request(origin+'/app.js'),{DB})).text();
 assert.match(app,/if\(nativeAndroid\)window\.heshlynkBack=/);
 const file=await worker.fetch(new Request(origin+'/Heshlynk.apk?v=21'),{DB});
 assert.equal(Buffer.compare(Buffer.from(await file.arrayBuffer()),readFileSync('android/Heshlynk.apk')),0);
});
test('Android document export waits for the picker, transfers exact bytes across chunks and handles cancellation',async()=>{
 let receive;const old=globalThis.window,notices=[],sent=[];
 try{
  globalThis.window={addEventListener:(type,fn)=>{assert.equal(type,'message');receive=fn}};
  const save=androidFiles(m=>notices.push(m));
  const port={postMessage:m=>sent.push(m)};
  receive({data:'heshlynk-files',ports:[port]});
  const bytes=Buffer.alloc(150010);
  for(let i=0;i<bytes.length;i++)bytes[i]=i%253;
  save('test.json',new Blob([bytes]));
  assert.deepEqual(sent,['save:test.json']);
  await port.onmessage({data:'cancel'});
  save('again.json',new Blob([bytes]));
  for(let i=0;i<5;i++)await port.onmessage({data:'next'});
  assert.equal(sent.at(-1),'finish');
  const saved=Buffer.concat(sent.filter(s=>s.startsWith('chunk:')).map(s=>Buffer.from(s.slice(6),'base64')));
  assert.equal(bytes.compare(saved),0);
  await port.onmessage({data:'done'});assert.equal(notices.at(-1),'Saved to your device');
 }finally{if(old===undefined)delete globalThis.window;else globalThis.window=old}
});
import {visibleReceipt} from './heshlynk/composition.js';
import {calling} from './heshlynk/calls.js';
test('Assistant stays on one route on empty, unavailable and quota errors',async()=>{
 const u=await account('assistanttest'),fields={consent:true,provider:'workers',turns:['Plan a day']};
 let tries=0;
 const ask=(expected,run)=>req('ask',fields,u,expected,{AI:{run:async(model)=>{
  tries++;assert.equal(model,'@cf/mistralai/mistral-small-3.1-24b-instruct');return run();
 }}});
 await ask(503,()=>({response:''}));
 await ask(503,()=>{throw Error('network')});
 const wait=await ask(429,()=>{throw Object.assign(Error(),{status:429})});
 assert.equal(wait.reason,'workers-limit');assert.equal(tries,3);
 assert.equal((await ask(200,()=>({choices:[{message:{content:'Ready'}}]}))).reply,'Ready');
});
test('read cursor stays put while another screen covers a chat, while scrolling, or during search',()=>{
 const rows=[{caller:'them',at:500},{author:'me',at:400},{author:'them',at:300}];
 const view={height:500,bottom:0,filtered:false,covered:false};
 assert.equal(visibleReceipt(rows,'me',view),300);
 for(const change of [{height:0},{bottom:70},{covered:true},{filtered:true}])assert.equal(visibleReceipt(rows,'me',{...view,...change}),null);
 assert.equal(visibleReceipt(rows.slice(0,2),'me',view),null);
});
test('blocking a person ends a call even if the server has already hidden its row',async()=>{
 const original=globalThis.document;
 const nodes=new Map();
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}},replaceChildren(){},showModal(){this.open=true},close(){this.open=false}});
  return nodes.get(id);
 };
 try{
  globalThis.document={getElementById:get};
  const phone=calling({me:()=>({id:'me'}),avatar:()=>null,quiet:()=>true});
  await phone.update([{id:'call',at:Date.now(),status:'ringing',caller:'other',peer:'other'}],[{id:'other',name:'Other',state:'friend'}]);
  assert.ok(phone.active);
  await phone.update([],[]);
  assert.equal(phone.active,false);assert.equal(get('call').open,false);
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original}
});
import {requestAnswer, waitText} from './heshlynk/desk.js';
import {searchLabel,chatAccess} from './heshlynk/inbox.js';
import {autoUpdates,mayApply} from './heshlynk/updates.js';
test('search labels describe the selected inbox view and custom lists',()=>{
 const b={lists:[{id:'class',name:'Class'}]};
 for(const [view,label] of [[0,'Search chats'],[1,'Search unread chats'],[3,'Search archived chats'],['groups','Search group chats'],['class','Search Class']])assert.equal(searchLabel(0,view,b),label);
 assert.equal(searchLabel(1,0,b),'Search contacts');assert.equal(searchLabel(2,0,b),'Search calls');
});
test('Assistant has one identity and a clear privacy notice',async()=>{
 const asset=await (await worker.fetch(new Request(origin+'/desk.js'),{DB})).text();
 assert.match(asset,/Heshlynk Assistant/);assert.match(asset,/Cloudflare/);
 assert.doesNotMatch(asset,/Mistral|GrexLabs|assistConsent|assistRoute/i);
 assert.equal(waitText(62000),'1m 2s');
});
test('static assets validate separately and sensitive or update endpoints stay uncached',async()=>{
 const get=(path,tag)=>worker.fetch(new Request(origin+path,{headers:tag?{'If-None-Match':tag}:{}}),{DB});
 const res=await get('/qr-read.js'),tag=res.headers.get('etag');
 assert.ok(tag&&res.headers.get('cache-control').includes('no-cache'));
 const hit=await get('/qr-read.js',tag);
 assert.equal(hit.status,304);assert.equal(await hit.text(),'');
 assert.equal((await get('/app.js',tag)).status,200);
 for(const path of ['/','/release.json','/sw.js','/Heshlynk.apk','/api']){
  const r=await get(path,tag);
  assert.equal(r.headers.get('cache-control'),'no-store');
  assert.equal(r.headers.get('etag'),null);
 }
});
test('build fingerprint matches the served page, worker cache and version endpoint',async()=>{
 const get=path=>worker.fetch(new Request(origin+path),{DB});
 const meta=await get('/release.json'),{build}=await meta.json();
 assert.equal(meta.headers.get('cache-control'),'no-store');assert.match(build,/^[0-9a-f]{16}$/);
 const page=await get('/');
 assert.match(page.headers.get('content-security-policy'),/connect-src 'self';/);
 assert.ok((await page.text()).includes('name="hesh-build" content="'+build+'"'));
 const script=await (await get('/sw.js')).text();
 assert.ok(script.includes('heshlynk-'+build)&&script.includes("u.pathname!=='/release.json'"));
 const view={ready:true,online:true,hidden:false,idle:9000,busy:false};
 assert.ok(mayApply(view));
 for(const change of [{ready:false},{idle:100},{busy:true},{hidden:true},{online:false}])assert.equal(mayApply({...view,...change}),false);
});
test('automatic refresh only runs after a matching online shell and a second idle check',async()=>{
 const original=new Map(['window','location','document','fetch','setTimeout','clearTimeout','setInterval','sessionStorage'].map(k=>[k,globalThis[k]]));
 const now=Date.now;let clock=now(),timer,reloaded=0,saved=0,block=false,match=false;
 try{
  const build='a'.repeat(16);
  Date.now=()=>clock;
  Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
  globalThis.window={addEventListener(){}};
  globalThis.sessionStorage={getItem(){return null},setItem(){},removeItem(){}};
  globalThis.document={querySelector:()=>({content:'b'.repeat(16)}),hidden:false,addEventListener(){}};
  globalThis.location={reload(){reloaded++}};
  globalThis.setTimeout=(fn)=>{timer=fn;return 1};globalThis.clearTimeout=globalThis.setInterval=()=>{};
  globalThis.fetch=async path=>path==='/release.json'?Response.json({build}):new Response(match?'<meta name="hesh-build" content="'+build+'">':'login page');
  autoUpdates({state:()=>({ready:true,busy:block}),flush:async()=>{saved++;block=saved===1},announce(){}});
  await new Promise(resolve=>setImmediate(resolve));clock+=12000;
  await timer();assert.equal(saved,0);assert.equal(reloaded,0);
  match=true;await timer();assert.equal(saved,1);assert.equal(reloaded,0);
  block=false;await timer();assert.equal(reloaded,1);
 }finally{
  Date.now=now;delete navigator.onLine;
  for(const [key,value] of original)if(value===undefined)delete globalThis[key];else globalThis[key]=value;
 }
});
import {clockLabel,phase,makeDeck,importSeed,guessTag,sketchBook} from './heshlynk/match.js';
test('Ink Relay board supports partial erase, undo, full clear and recovery',()=>{
 const b=sketchBook(),line=b.begin(2,14,17);
 assert.ok(b.move(line,79,140));assert.equal(b.move(line,79,140),false);
 b.begin(5,23,34);assert.equal(b.lines[1][0],5);
 b.undo();assert.deepEqual(b.lines,[[2,14,17,79,140]]);
 b.clear();assert.equal(b.lines.length,0);assert.ok(b.canUndo);
 b.begin(2,1,3);b.undo();b.undo();assert.deepEqual(b.lines,[[2,14,17,79,140]]);
 b.set([]);assert.equal(b.canUndo,false);
 for(let i=0;i<180;i++)b.begin(1,3,4);
 assert.ok(b.full);b.clear();assert.ok(!b.full);
 assert.deepEqual([90000,100000,120000,-1].map(clockLabel),['1:30','1:40','2:00','0:00']);
});
test('Ink Relay validates timing, rounds, encrypted deck and blocked contacts',async()=>{
 const {a,b,ab,ba}=await pairUp(),{key}=await channel(a,b),game=crypto.randomUUID();
 const pack=await makeDeck(game,10,key,seal);
 const create={...ab,game,action:'create',seconds:90,rounds:10,...pack};
 assert.equal(pack.deck.length,20);
 const prompts=await Promise.all(pack.deck.map((x,i)=>read(key,'ink2/'+game+'/'+i+'/word',x.word)));
 assert.equal(new Set(prompts).size,20);
 for(const seconds of [14,301,99.5,'90'])await req('inkMatch',{...create,seconds},a,400);
 for(const rounds of [0,11,3.5,5])await req('inkMatch',{...create,rounds},a,400);
 await req('inkMatch',create,a);
 await req('ink',{...ab,game,board:'z'.repeat(80)},a,410);
 const frame=await req('inkMatch',{...ba,game,action:'join'},b);
 assert.equal(frame.word,null);assert.equal(frame.cards,undefined);assert.equal(frame.seconds,90);
 await req('block',{...ab,on:true},a);
 await req('inkMatch',{...ba,game},b,403);
});
test('Ink Relay synchronizes both players, swaps after correct guesses and timeouts and rejects stale writes',async()=>{
 const {a,b,ab,ba}=await pairUp(),{key}=await channel(a,b),game=crypto.randomUUID();
 const pack=await makeDeck(game,2,key,seal),ctx='ink2/'+game+'/';
 const host=(x={},status)=>req('inkMatch',{...ab,game,...x},a,status);
 const friend=(x={},status)=>req('inkMatch',{...ba,game,...x},b,status);
 const real=Date.now;let t=real();Date.now=()=>t;
 try{
  await host({action:'create',seconds:100,rounds:2,...pack});
  let f=await host({action:'join'});assert.equal(phase(f,t),'waiting');
  t+=90000;assert.equal((await friend({action:'join'})).start,0);
  f=await host({revision:f.revision});assert.equal(phase(f,t),'between');
  assert.equal(f.start,t+3000);assert.equal(f.artist,a.id);assert.equal(f.until-f.start,100000);
  const board=await seal(key,ctx+'0/board',[[0,40,40]]);
  const draw={turn:0,action:'draw',board};
  await host(draw,409);
  t=f.start;assert.equal(phase(f,t),'live');
  await friend(draw,403);await host(draw);
  const g=await friend();assert.equal(g.board,board);assert.equal(g.word,null);
  assert.equal((await friend({revision:g.revision})).same,true);
  const secret=await importSeed(await read(key,ctx+'seed',g.seed));
  const answer=await read(key,ctx+'0/word',f.word);
  const guess={turn:0,action:'guess',guess:await seal(key,ctx+'0/guess',answer),tag:await guessTag(secret,0,' '+answer.toUpperCase()+' ')};
  await host(guess,403);
  const wrong=await friend({...guess,guess:await seal(key,ctx+'0/guess','no'),tag:await guessTag(secret,0,'no'),revision:g.revision});
  assert.equal(wrong.turn,0);assert.equal((await host()).board,board);
  f=await friend(guess);
  assert.equal(f.turn,1);assert.equal(f.artist,b.id);assert.deepEqual(f.points,[0,1]);assert.equal(f.solved,true);
  assert.equal(await read(key,ctx+'0/word',f.reveal),answer);assert.equal(f.board,'');
  assert.deepEqual((await friend(guess)).points,[0,1]);assert.equal((await host(draw)).board,'');
  assert.equal((await host()).word,null);assert.ok(f.word);
  t=f.until;assert.equal(phase(f,t),'sync');
  f=await host();assert.equal(f.turn,2);assert.equal(f.artist,a.id);assert.equal(f.solved,false);
  assert.deepEqual(f.points,[0,1]);
  t=f.until+5000;f=await friend({action:'join'});assert.equal(f.turn,3);assert.equal(f.artist,b.id);
  const last=await host({...guess,turn:3,tag:pack.deck[3].tag});
  assert.equal(phase(last,t),'done');assert.deepEqual(last.points,[1,1]);assert.equal(last.word,null);
  assert.deepEqual((await friend()).points,[1,1]);
  t+=900001;await host({},410);
 }finally{Date.now=real}
});
test('Ink Relay catches up after both devices disconnect for several turns',async()=>{
 const {a,b,ab,ba}=await pairUp(),{key}=await channel(a,b),game=crypto.randomUUID();
 const pack=await makeDeck(game,3,key,seal);
 await req('inkMatch',{...ab,game,action:'create',seconds:120,rounds:3,...pack},a);
 await req('inkMatch',{...ba,game,action:'join'},b);
 const start=await req('inkMatch',{...ab,game},a);
 const real=Date.now;Date.now=()=>start.start+6*123000;
 try{
  const end=await req('inkMatch',{...ba,game},b);
  assert.equal(end.done,true);assert.equal(end.turn,6);assert.deepEqual(end.points,[0,0]);
 }finally{Date.now=real}
});
test('Ink Relay controls, fullscreen Back and a complete role swap with two simulated screens',async()=>{
 const {match,configure}=await import('./heshlynk/match.js');
 const {a,b}=await pairUp(),{key}=await channel(a,b);
 const el=(tag,cls,textContent='')=>{
  const classes=new Set(),context=new Proxy({},{get:()=>()=>{}});
  return {tag,cls,textContent,children:[],isConnected:true,clientWidth:320,clientHeight:200,
   append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},setAttribute(k,v){this[k]=String(v)},
   get valueAsNumber(){return Number(this.value)},checkValidity(){return this.valueAsNumber>=15&&this.valueAsNumber<=300},
   reportValidity(){return this.checkValidity()},style:{setProperty(){},removeProperty(){}},
   classList:{add(k){classes.add(k)},remove(...keys){for(const k of keys)classes.delete(k)},
    toggle(k,v){if(v)classes.add(k);else classes.delete(k)},contains:k=>classes.has(k)},
   focus(){},blur(){},getContext:()=>context,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:320,height:200})};
 };
 const button=(label,onclick,cls)=>Object.assign(el('button',cls,label),{onclick});
 let setup,opts;
 configure({el,button,name:'Fern',open:(title,node)=>setup=node,start:x=>opts=x,report:e=>{throw e}});
 setup.children[2].children[3].onclick();setup.children[4].children[3].onclick();
 await setup.children[7].onclick();assert.deepEqual(opts,{rounds:4,seconds:100});
 const real=Date.now;let t=real(),invite;
 const env={window:new EventTarget(),document:Object.assign(new EventTarget(),{documentElement:{}}),
  navigator:{onLine:true},requestAnimationFrame:fn=>{fn();return 0},cancelAnimationFrame:()=>{},
  ResizeObserver:class{observe(){}disconnect(){}},performance:{now:()=>t}};
 const prev=Object.getOwnPropertyDescriptors(globalThis),clients=[];
 function client(user,other){
  const modal=el('dialog'),screen={modal};clients.push(screen);
  screen.run=(game,options)=>match({el,button,key,read,seal,id:user.id,peer:other.id,name:other.handle,game,options,
   root:setup,valid:()=>true,modal,api:(op,args)=>req(op,args,user),send:data=>{invite=data;modal.open=false},
   open:(title,card)=>{modal.open=true;screen.card=card},cleanup:fn=>screen.stop=fn});
  return screen;
 }
 const refresh=async()=>{window.dispatchEvent(new Event('online'));await new Promise(r=>setTimeout(r,35))};
 try{
  for(const [k,v] of Object.entries(env))Object.defineProperty(globalThis,k,{value:v,configurable:true});
  Date.now=()=>t;
  const one=client(a,b),two=client(b,a);one.modal.open=true;
  await one.run(null,opts);assert.equal(invite.relay,2);
  await two.run(invite.game);
  const [top,info,stage,,tools,form]=one.card.children;
  await top.children[2].onclick();assert.ok(one.modal.classList.contains('relayWide'));
  assert.ok(one.modal.exitRelay());assert.ok(one.modal.open);assert.equal(one.modal.exitRelay(),false);
  await refresh();t+=3500;await refresh();await refresh();
  const picker=stage.children[1].children[3],guestPicker=two.card.children[2].children[1].children[3];
  assert.equal(picker.hidden,false);assert.equal(guestPicker.hidden,true);
  assert.equal(picker.children.length,4);assert.equal(guestPicker.children.length,0);
  const selected=picker.children[2].textContent;
  picker.children[2].onclick();await refresh();await refresh();
  assert.equal(info.children[0].textContent,'Draw '+selected);
  assert.equal(tools.hidden,false);assert.equal(form.hidden,true);
  const canvas=stage.children[0],event={button:0,pointerId:3,clientX:23,clientY:56};
  canvas.onpointerdown(event);canvas.onpointerup(event);
  const [erase,undo,clear]=tools.children[1].children;
  erase.onclick();assert.equal(erase['aria-pressed'],'true');
  clear.onclick();assert.equal(clear.disabled,true);undo.onclick();assert.equal(clear.disabled,false);
  await refresh();
  const guestForm=two.card.children[5];assert.equal(guestForm.hidden,false);
  guestForm.children[0].value=info.children[0].textContent.slice(5);
  guestForm.onsubmit({preventDefault(){}});await new Promise(r=>setTimeout(r,40));
  t+=3500;await refresh();await refresh();
  assert.equal(guestPicker.hidden,false);assert.equal(guestPicker.children.length,4);
  assert.equal(picker.children.length,0);assert.equal(form.hidden,true);
  guestPicker.children[0].onclick();await refresh();await refresh();
  assert.equal(form.hidden,false);assert.equal(guestForm.hidden,true);
  assert.equal(two.card.children[4].hidden,false);
  assert.match(info.children[1].textContent,/0 – 1/);
 }finally{
  for(const x of clients)x.stop?.();
  Date.now=real;
  for(const k of Object.keys(env))if(prev[k])Object.defineProperty(globalThis,k,prev[k]);else delete globalThis[k];
 }
});
test('Ink Relay offers four private choices per turn and locks the first valid selection',async()=>{
 const {a,b,ab,ba}=await pairUp(),{key}=await channel(a,b),game=crypto.randomUUID();
 const pack=await makeDeck(game,10,key,seal,4),ctx='ink2/'+game+'/';
 const host=(x={},status)=>req('inkMatch',{...ab,game,...x},a,status);
 const friend=(x={},status)=>req('inkMatch',{...ba,game,...x},b,status);
 const names=await Promise.all(pack.deck.flatMap((group,i)=>group.map(c=>read(key,ctx+i+'/word',c.word))));
 assert.equal(new Set(names).size,80);
 const real=Date.now;let t=real();Date.now=()=>t;
 try{
  const create={action:'create',seconds:90,rounds:10,...pack};
  for(const bad of [pack.deck[0].slice(0,3),Array(4).fill(pack.deck[0][1])]){
   await host({...create,deck:[bad,...pack.deck.slice(1)]},400);
  }
  await host(create);
  const pick={action:'pick',turn:0,index:3};
  await host(pick,409);
  await friend({action:'join'});
  const first=await host();assert.equal(phase(first,t),'pick');assert.equal(first.options.length,4);
  const waiting=await friend();assert.equal(waiting.word,null);assert.equal(waiting.options,null);
  assert.equal(waiting.length,0);assert.equal(waiting.until,0);
  await friend(pick,403);
  await host({...pick,index:4},400);
  const guess={action:'guess',turn:0,guess:await seal(key,ctx+'0/guess',names[3]),tag:pack.deck[0][3].tag};
  await friend(guess,409);
  t+=130000;
  assert.deepEqual((await host({action:'join'})).options,first.options);
  const active=await host(pick);
  assert.equal(active.word,first.options[3]);assert.equal(active.until,t+90000);
  assert.equal(active.options,null);assert.equal(active.picking,false);
  t+=2000;
  const twice=await host({...pick,index:0});
  assert.equal(twice.word,active.word);assert.equal(twice.until,active.until);
  assert.equal((await friend({...guess,tag:pack.deck[0][0].tag})).turn,0);
  const swap=await friend(guess);
  assert.equal(swap.turn,1);assert.equal(swap.reveal,active.word);assert.equal(swap.options.length,4);
  assert.deepEqual(swap.points,[0,1]);assert.equal((await host(pick)).options,null);
  const next={...pick,turn:1,index:0};await friend(next,409);
  t+=3000;
  const drawing=await friend(next);
  t=drawing.until+1000;
  const timeout=await host();
  assert.equal(timeout.turn,2);assert.equal(timeout.options.length,4);assert.equal(timeout.solved,false);
  t+=2000;assert.equal(phase(timeout,t),'pick');
  assert.equal((await friend()).options,null);
 }finally{Date.now=real}
});
import {wordMenu} from './heshlynk/match.js';
import {appAnswer,guideTopics} from './heshlynk/help.js';

test('Ink Relay mixes geography, food, everyday prompts and multi-word answers without repeats',async()=>{
 const all=new Set();
 for(let i=0;i<40;i++){
  const menu=wordMenu(20),pool=menu.flat();
  assert.equal(pool.length,80);assert.equal(new Set(pool.map(x=>x.toLowerCase().replaceAll(' ',''))).size,80);
  for(const x of pool){
   assert.ok(typeof x==='string'&&x.length<=30&&x.length>=2);
   all.add(x);
  }
 }
 assert.ok(all.size>200);
 const {importSeed,guessTag}=await import('./heshlynk/match.js');
 const seed=await importSeed('a'.repeat(43));
 assert.equal(await guessTag(seed,0,'Taj Mahal'),await guessTag(seed,0,'taj-mahal'));
});
test('all guide buttons resolve locally without online consent, quota or network requests',async()=>{
 const replies=new Set();
 const ask=question=>requestAnswer({api:()=>assert.fail('network'),turns:[question],consent:false,direct:true,signal:new AbortController().signal});
 for(const topic of guideTopics){
  const answer=await ask('Heshlynk '+topic);
  assert.equal(answer.local,true);assert.ok(answer.reply.length>60);replies.add(answer.reply);
 }
 assert.equal(replies.size,guideTopics.length);
 assert.match((await ask('where is ink relay?')).reply,/four words/);
 assert.match(appAnswer('Heshlynk me dost kaise add kare?'),/username/);
 assert.match(appAnswer('What can I do in this app?'),/Messaging app/i);
 assert.equal(appAnswer('How do I make a video call on WhatsApp?'),'');
 assert.equal(appAnswer('Explain the time complexity of heap sort'),'');
 for(const path of ['/help.js','/desk.js','/sw.js']){
  const r=await worker.fetch(new Request(origin+path),{DB});
  assert.equal(r.status,200);assert.match(await r.text(),path==='/help.js'?/appAnswer/:/help\.js/);
 }
});
test('Assistant reports missing Workers AI without an external fallback',async()=>{
 const a=await account('nothingonline');
 await req('ask',{consent:true,provider:'workers',turns:['Example']},a,503);
});
test('Android 1.8 keeps the WebView full height and applies measured system bar insets once',()=>{
 const src=readFileSync('android/Launcher.java','utf8'),css=readFileSync('heshlynk/extras.css','utf8');
 assert.match(src,/setDecorFitsSystemWindows\(false\)/);
 assert.match(src,/setPadding\(i.left,0,i.right,keyboard\)/);assert.doesNotMatch(src,/setPadding\(i.left,i.top/);
 assert.match(src,/Math.max\(0,i.bottom-keyboard\)/);
 assert.match(src,/HeshlynkAndroid\//);assert.match(src,/HeshlynkBuild\//);assert.match(src,/setNavigationBarContrastEnforced\(false\)/);
 assert.match(css,/header\{padding-top:calc\(9px \+ var\(--phone-top\)/);
 assert.match(css,/#nav,#composer,#recording\).*var\(--phone-bottom\)/);
});
import {runInNewContext} from 'node:vm';
test('full-page headers keep native and browser insets on the sticky area',()=>{
 const css=readFileSync('heshlynk/polish.css','utf8');
 assert.ok(css.includes('--page-top:max(var(--phone-top,0px),env(safe-area-inset-top,0px))'));
 const header=css.match(/#modal\.fullPage:not\(\.assistantPanel\)>header\{([^}]+)\}/)[1];
 assert.match(header,/position:sticky;top:0;flex:none/);
 assert.ok(header.includes('padding:calc(var(--page-top) + 14px)'));
 assert.ok(css.includes('padding-bottom:calc(8px + var(--page-bottom))'));
});
test('Android bar contrast follows the active page and returns to the inbox on close',()=>{
 assert.equal(barHex('color(srgb 0.5 0.75 1)'),'80bfff');
 assert.equal(barHex('rgba(0, 0, 0, 0)'),undefined);
 assert.equal(barHex('color(srgb 1 1 1 / 0.1)'),undefined);
 const src=readFileSync('heshlynk/android.js','utf8').replace(/^export /gm,'');
 let refresh;
 const messages=[],nodes={'aside header':{bg:'color(srgb 0.8 1 1)'},'#nav':{bg:'rgb(244, 247, 245)'}};
 const header={bg:'rgb(246, 248, 247)'};
 const panel={bg:'rgb(226, 238, 235)',querySelector:()=>header};
 nodes['#modal.fullPage[open]']=panel;
 runInNewContext(src+'\nwatchBars(port)',{
  port:{postMessage:m=>messages.push(m)},document:{querySelector:s=>nodes[s],querySelectorAll:()=>[]},
  getComputedStyle:node=>({backgroundColor:node.bg}),requestAnimationFrame:fn=>fn(),
  MutationObserver:class{constructor(fn){refresh=fn}},window:{addEventListener(){}},
  matchMedia:()=>({addEventListener(){}})
 });
 header.bg='rgb(7, 8, 15)';panel.bg=header.bg;refresh();
 delete nodes['#modal.fullPage[open]'];refresh();
 assert.deepEqual(messages,['bars:f6f8f7:e2eeeb','bars:07080f:07080f','bars:ccffff:f4f7f5']);
});
async function backgroundRequest(op,data,user,expected=200){
 const pending=[];
 const r=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:user?.token||'',Origin:origin},body:JSON.stringify({op,...data})}),{DB},{waitUntil:p=>pending.push(p)});
 const answer=await r.json();await Promise.all(pending);
 assert.equal(r.status,expected,op+': '+(answer.error||r.status));return answer;
}
test('closed Android app gets a generic alert and delivery ticks only after the browser receives ciphertext',async()=>{
 const {a,b,ab}=await pairUp(),original=globalThis.fetch;
 const endpoint='https://fcm.googleapis.com/fcm/send/testing-only',notices=[],events={},requests=[],signals=[];
 const auth=crypto.getRandomValues(new Uint8Array(16)),sub={endpoint,getKey:()=>auth.buffer};
 const src=readFileSync('heshlynk/sw.js','utf8'),helper=readFileSync('heshlynk/alerts.js','utf8');
 const self={addEventListener:(type,fn)=>events[type]=fn,registration:{
  pushManager:{getSubscription:async()=>sub},showNotification:async(title,opts)=>notices.push({title,...opts})}};
 const context={self,crypto,URL,TextEncoder,btoa,AbortSignal,importScripts:path=>assert.equal(path,'/alerts.js'),fetch:async(path,init)=>{
  assert.equal(path,'/api');assert.equal(init.credentials,'omit');
  const {op,...payload}=JSON.parse(init.body);requests.push(op);
  return Response.json(await backgroundRequest(op,payload));
 }};
 runInNewContext(helper,context);runInNewContext(src,context);
 const proof=await self.heshAlerts.pushIdentity(sub);
 const {ticket,pub}=await req('startAlerts',{},b);
 assert.equal(pub.length,87);assert.equal(ticket.length,43);
 await req('linkAlerts',{ticket,endpoint,proof});
 await req('linkAlerts',{ticket,endpoint,proof},null,410);
 await req('alertInbox',{proof:'x'.repeat(43)},null,410);
 await req('sync',{}, {token:proof},401);
 const oldSeen=DB.prepare('SELECT seen FROM members WHERE id=?').bind(b.id).first().seen;
 const {key}=await channel(a,b),body=await seal(key,'letter/'+a.id,{text:'Private message'});
 const state=()=>DB.prepare('SELECT got,opened,receipt FROM sides WHERE owner=? AND peer=?').bind(b.id,a.id).first();
 try{
  globalThis.fetch=async(url,init)=>{signals.push({url,init});return new Response(null,{status:201})};
  const sent=await backgroundRequest('send',{...ab,body},a);
  assert.equal(signals.length,1);assert.equal(signals[0].url,endpoint);
  assert.equal(signals[0].init.body,undefined);
  assert.match(signals[0].init.headers.Authorization,/^vapid t=/);
  assert.equal(signals[0].init.headers.TTL,'86400');
  assert.equal(state().got,0);
  const inbox=await req('alertInbox',{proof});
  assert.deepEqual(inbox.packets,[{id:sent.id,body}]);
  await req('alertAck',{proof,ids:[sent.id+1]});assert.equal(state().got,0);
  const visible=[],hidden=[];
  self.clients={matchAll:async()=>[{visibilityState:'visible',postMessage:x=>visible.push(x)},{visibilityState:'hidden',postMessage:x=>hidden.push(x)}]};
  let done;events.push({waitUntil:p=>done=p});await done;
  assert.deepEqual(visible,['heshlynk:activity']);assert.deepEqual(hidden,[]);
  assert.deepEqual(requests,['alertInbox','alertAck']);
  assert.equal(notices[0].body,'New message');assert.equal(notices[0].data.android,true);
  for(const hidden of [a.id,b.id,a.name,b.name,'Private message',body,proof])assert.ok(!JSON.stringify(notices).includes(hidden));
  const at=DB.prepare('SELECT at FROM letters WHERE id=?').bind(sent.id).first().at;
  assert.equal(state().got,at);assert.equal(state().opened,0);assert.ok(!state().receipt);
  const sender=await req('sync',{},a);assert.equal(sender.contacts[0].got,at);assert.equal(sender.contacts[0].read,0);
  assert.equal(DB.prepare('SELECT seen FROM members WHERE id=?').bind(b.id).first().seen,oldSeen);
  assert.equal((await req('alertInbox',{proof})).packets.length,0);
  await req('testAlert',{},b);assert.equal(signals.length,2);
  await req('subscribe',{endpoint:null},b);await req('alertInbox',{proof},null,410);
 }finally{globalThis.fetch=original}
});
test('notifications honor chat mutes, quiet sends, quiet hours, revocation and expired push endpoints',async()=>{
 const {a,b,ab,ba}=await pairUp(),old=globalThis.fetch;
 const endpoint='https://updates.push.services.mozilla.com/wpush/v2/fixture',proof='t'.repeat(43);
 const send=options=>backgroundRequest('send',{...ab,body:'x'.repeat(90),...options},a);
 let sent=0,status=201;
 try{
  globalThis.fetch=async()=>{sent++;return new Response(null,{status})};
  await req('subscribe',{endpoint:'https://example.invalid',proof},b,400);
  await req('subscribe',{endpoint,proof},b);
  await req('side',{...ba,key:'muted',value:true},b);
  await send();await req('side',{...ba,key:'muted',value:false},b);
  await send({silent:true});await send({at:Date.now()+120000});
  await req('profile',{patch:true,prefs:{start:'07:00',end:'07:00',offset:0}},b);await send();
  assert.equal(sent,0);
  await req('profile',{patch:true,prefs:{start:'',end:''}},b);
  await send();assert.equal(sent,1);
  await req('block',{...ba,on:true},b);
  assert.equal((await req('alertInbox',{proof})).packets.length,0);
  status=410;await req('testAlert',{},b,503);
  await req('alertInbox',{proof},null,410);
  const {ticket}=await req('startAlerts',{},b);
  await req('logout',{},b);
  await req('linkAlerts',{ticket,endpoint,proof},null,410);
  assert.equal(DB.prepare('SELECT count(*) n FROM alert_queue').first().n,0);
 }finally{globalThis.fetch=old}
});
test('phone notification setup uses permission, one-use pairing and no browser login',async()=>{
 const {b}=await pairUp(),{ticket,pub}=await req('startAlerts',{},b);
 const endpoint='https://fcm.googleapis.com/fcm/send/phone-fixture',secret=crypto.getRandomValues(new Uint8Array(16));
 const elements={},location={hash:'#'+ticket+'.'+pub,pathname:'/alerts.html'};
 let permission=0,form,cleared=false;
 const sub={endpoint,getKey:()=>secret.buffer};
 const reg={pushManager:{getSubscription:async()=>null,subscribe:async params=>{
  assert.equal(params.applicationServerKey.byteLength,65);assert.equal(params.userVisibleOnly,true);return sub;
 }}};
 const self={Notification:{requestPermission:async()=>{permission++;return 'granted'}},PushManager:{}};
 const context={self,Notification:self.Notification,navigator:{serviceWorker:{register:async()=>reg,ready:Promise.resolve(reg)}},
  crypto,AbortSignal,atob,btoa,TextEncoder,location,setTimeout:()=>0,history:{replaceState:(_,__,url)=>{assert.equal(url,'/alerts.html');cleared=true}},
  document:{getElementById:id=>elements[id]??={hidden:true}},fetch:async(url,init)=>{
   assert.equal(url,'/api');assert.equal(init.credentials,'omit');assert.equal(init.headers.Authorization,undefined);
   form=JSON.parse(init.body);const {op,...payload}=form;
   return Response.json(await req(op,payload));
  }};
 for(const name of ['alerts.html','alerts.js','enable-alerts.js']){
  const page=await worker.fetch(new Request(origin+'/'+name),{DB});
  assert.equal(page.status,200);
  if(name.endsWith('.js'))runInNewContext(await page.text(),context);
 }
 assert.ok(cleared);assert.equal(permission,0);
 await elements.enable.onclick();
 assert.equal(permission,1);assert.equal(form.op,'linkAlerts');assert.equal(elements.launch.hidden,false);
 assert.ok(!JSON.stringify(form).includes(b.token));
 assert.equal((await req('sync',{},b)).me.subscribed,true);
 const linked=await req('alertInbox',{proof:form.proof});assert.equal(linked.android,true);
 await req('restoreDefaults',{confirm:true},b);
 await req('alertInbox',{proof:form.proof},undefined,410);
});
test('Android replaces the Chrome link with one native inbox and receives encrypted packets in the background',async()=>{
 const {a,b,ab,ba}=await pairUp();
 const {ticket}=await req('startAlerts',{},b),proof='n'.repeat(43),old='p'.repeat(43);
 await req('linkAlerts',{endpoint:'https://fcm.googleapis.com/fcm/send/previous',ticket,proof:old});
 await req('enableNative',{proof},null,401);await req('enableNative',{proof:'bad'},b,400);
 await req('enableNative',{proof},b);
 await req('alertInbox',{proof:old},null,410);
 const profile=(await req('sync',{},b)).me;
 assert.equal(profile.nativeAlerts,true);assert.equal(profile.subscribed,true);
 const requests=[],previous=globalThis.fetch;
 globalThis.fetch=async(...args)=>{requests.push(args);return new Response(null,{status:201})};
 try{
  const start=await req('alertInbox',{proof,since:'initial',wait:true});
  assert.equal(start.native,true);assert.deepEqual(start.packets,[]);
  const inbox=req('alertInbox',{proof,wait:true,since:start.marker});
  await new Promise(resolve=>setTimeout(resolve,80));
  const {key}=await channel(a,b),body=await seal(key,'letter/'+a.id,{text:'Only inside Heshlynk'});
  const sent=await backgroundRequest('send',{...ab,body},a);
  const first=await inbox;
  assert.notEqual(first.marker,start.marker);
  assert.deepEqual(first.packets,[{id:sent.id,body}]);assert.equal(first.call,false);
  assert.equal((await req('sync',{},a)).contacts[0].got,0);
  await req('alertAck',{proof,ids:[sent.id]});
  const contact=(await req('sync',{},a)).contacts[0];
  assert.ok(contact.got>0);assert.equal(contact.read,0);
  const prior=first.marker;
  await backgroundRequest('send',{...ab,body,silent:true},a);
  await req('side',{...ba,key:'muted',value:true},b);
  await backgroundRequest('send',{...ab,body},a);
  const muted=await req('alertInbox',{proof});assert.equal(muted.marker,prior);assert.equal(muted.packets.length,0);
  await req('side',{...ba,key:'muted',value:false},b);
  const test=await req('testAlert',{},b);assert.equal(test.native,true);
  const notice=await req('alertInbox',{proof,since:prior});assert.equal(notice.test,true);
  assert.equal((await req('alertInbox',{proof,since:notice.marker})).test,false);
  await backgroundRequest('call',{...ab,data:'a'.repeat(100)},a);
  const call=await req('alertInbox',{proof,since:notice.marker});
  assert.equal(call.call,true);
  assert.equal((await req('alertInbox',{proof,since:call.marker})).call,false);
  assert.equal(requests.length,0);
  await req('subscribe',{endpoint:null},b);
  await req('alertInbox',{proof},null,410);
 }finally{globalThis.fetch=previous}
});
test('the Android permission response and file transfers stay on separate message paths',async()=>{
 const win=globalThis.window,posted=[];let connect;
 try{
  globalThis.window={addEventListener:(name,cb)=>connect=cb};
  const save=androidFiles(()=>{});
  const port={postMessage:value=>posted.push(value)};
  connect({data:'heshlynk-files',ports:[port]});
  const denied=save.alerts('allow');await port.onmessage({data:'alerts:denied'});
  await assert.rejects(denied,/Allow notifications/);
  const request=save.alerts('allow');await port.onmessage({data:'alerts:ok'});await request;
  const stop=save.alerts('stop');await port.onmessage({data:'alerts:ok'});await stop;
  assert.deepEqual(posted,['alerts:allow','alerts:allow','alerts:stop']);
  const manifest=readFileSync('android/AndroidManifest.xml','utf8'),service=readFileSync('android/MessageService.java','utf8');
  assert.match(manifest,/POST_NOTIFICATIONS/);assert.match(manifest,/foregroundServiceType="remoteMessaging" android:exported="false"/);
  assert.match(service,/PendingIntent.getActivity/);assert.match(service,/new Intent\(this,Launcher.class\)/);
  assert.doesNotMatch(service,/ACTION_VIEW|android.webkit|\.setContentText\(packet/);
 }finally{if(win===undefined)delete globalThis.window;else globalThis.window=win}
});
import {androidUpdate} from './heshlynk/updates.js';
import {createHash} from 'node:crypto';
test('Android release metadata matches the exact signed bytes and distinguishes web and native upgrades',async()=>{
 const get=path=>worker.fetch(new Request(origin+path),{DB});
 const {android}=await (await get('/release.json')).json();
 const apk=Buffer.from(await (await get('/Heshlynk.apk?v='+android.code)).arrayBuffer());
 assert.deepEqual(android,{code:29,version:'2.9',bytes:apk.length,sha256:createHash('sha256').update(apk).digest('hex')});
 const ua='Mozilla/5.0 (Android) HeshlynkAndroid/2.1 HeshlynkBuild/21';
 assert.equal(androidUpdate('HeshlynkAndroid/1.8 HeshlynkBuild/18',android).inApp,true);
 assert.equal(androidUpdate(ua,android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.2 HeshlynkBuild/22',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.3 HeshlynkBuild/23',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.4 HeshlynkBuild/24',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.5 HeshlynkBuild/25',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.6 HeshlynkBuild/26',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.7 HeshlynkBuild/27',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.8 HeshlynkBuild/28',android).available,true);
 assert.equal(androidUpdate('HeshlynkAndroid/2.9 HeshlynkBuild/29',android).available,false);
 assert.equal(androidUpdate(ua,{code:17,version:'1.7'}).available,false);
 const future=androidUpdate(ua,{code:22,version:'2.2'});
 assert.ok(future.available&&future.inApp);assert.equal(future.latest,'2.2');
 const older=androidUpdate('HeshlynkAndroid/1.7',android);
 assert.equal(older.available,true);assert.equal(older.inApp,false);
 assert.equal(androidUpdate('Chrome',android).available,false);
 assert.equal(androidUpdate(ua,null).available,false);
 assert.equal(androidUpdate(ua,{code:99,version:'bad'}).available,false);
});
test('in-app updater accepts only a fixed command, with no arbitrary file or URL',()=>{
 const old=globalThis.window;let connect;const posted=[];
 try{
  globalThis.window={addEventListener:(_,cb)=>connect=cb};
  const bridge=androidFiles(()=>{});
  assert.throws(()=>bridge.installUpdate(),/connecting/);
  connect({data:'heshlynk-files',ports:[{postMessage:x=>posted.push(x)}]});
  bridge.installUpdate('https://example.invalid/file.apk');
  assert.deepEqual(posted,['update:install']);
  bridge('test.txt',new Blob(['example']));
  assert.throws(()=>bridge.installUpdate(),/Finish/);
 }finally{if(old===undefined)delete globalThis.window;else globalThis.window=old}
 const manifest=readFileSync('android/AndroidManifest.xml','utf8');
 const source=readFileSync('android/UpdateActivity.java','utf8');
 assert.match(manifest,/android.permission.REQUEST_INSTALL_PACKAGES/);
 assert.doesNotMatch(manifest,/UPDATE_PACKAGES_WITHOUT_USER_ACTION|MANAGE_EXTERNAL_STORAGE/);
 assert.match(manifest,/name="\.UpdateActivity"[^>]*exported="false"/);
 assert.match(manifest,/name="\.UpdateActivity\$Result" android:exported="false"/);
 assert.match(source,/setInstanceFollowRedirects\(false\)/);
 for(const guard of ['next<=code(installed)','!getPackageName().equals(archive.packageName)','next!=code(archive)','!Arrays.equals(signers(installed),signers(archive))','USER_ACTION_REQUIRED','STATUS_PENDING_USER_ACTION','canRequestPackageInstalls()','ReleaseFile.copy'])assert.ok(source.includes(guard));
 assert.ok(source.indexOf('!Arrays.equals')<source.indexOf('installer().createSession'));
});
test('members only, encrypted group history, invitations, retry, incremental fetch and leave',async()=>{
 const {a,b}=await pairUp(),c=await account('mint'),d=await account('snow');
 const plan=await createCircle('Study group',[a,b,c],p=>channel(a,p));
 await req('circleCreate',plan,a,403);
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 await req('circleCreate',plan,a);
 const {room}=plan;
 const invitation=(await req('circles',{},b)).rooms[0];assert.equal(invitation.joined,0);
 assert.equal((await req('sync',{groups:true},b)).groupNews,true);
 await req('circleJoin',{room},d,403);await req('circleHistory',{room},c,403);
 const opened=await unlockRoom(invitation,b,p=>channel(b,p));assert.equal(opened.name,'Study group');
 const msg=await postBox(opened,b,'Encrypted test');
 await req('circleSend',msg,b,403);await req('circleJoin',{room},b);
 const first=await req('circleSend',msg,b);
 assert.equal(first.seq,(await req('circleSend',msg,b)).seq);
 const view=await req('circleHistory',{room},a);assert.equal(view.data.length,1);
 const owner=await unlockRoom((await req('circles',{},a)).rooms[0],a,p=>channel(a,p));
 assert.equal(await messageText(owner,view.data[0]),'Encrypted test');
 assert.equal((await req('circleHistory',{room,after:first.seq},a)).data.length,0);
 await req('circleLeave',{room},b);await req('circleHistory',{room},b,403);
 await req('circleJoin',{room},c);await req('block',{peer:c.id,on:true},a);
 await req('circleHistory',{room},a,403);await req('circleSend',msg,c,403);
});
test('QR images decode offline and private nearby notes bind both contacts and direction',async()=>{
 const {a,b}=await pairUp(),ka=(await channel(a,b)).key,kb=(await channel(b,a)).key;
 const code=await makeNote(ka,a.id,b.id,'Meet near the library');
 for(const value of [contactCode(a.handle),code]){
  const q=matrix(value),n=q.getModuleCount(),w=(n+8)*5,rgba=new Uint8ClampedArray(w*w*4).fill(255);
  for(let y=0;y<n*5;y++)for(let x=0;x<n*5;x++)if(q.isDark(Math.floor(y/5),Math.floor(x/5))){
   const i=((y+20)*w+x+20)*4;rgba.fill(0,i,i+3);
  }
  assert.equal(decodeQR(rgba,w,w).data,value);
 }
 assert.equal(parseContact(contactCode('user_42')),'user_42');assert.throws(()=>parseContact('https://example.com'));
 assert.equal((await openNote(kb,a.id,b.id,code)).text,'Meet near the library');
 await assert.rejects(openNote(kb,b.id,a.id,code));
});
test('per-chat paint does not duplicate a wallpaper',()=>{
 const base={photo:'saved',palette:'tide'},draft={palette:'denim'};
 const look=saveLook(base,draft,'a',false,{});
 assert.equal(activeLook(look,'a').photo,'');assert.equal(activeLook(look,'b').photo,'saved');
 assert.deepEqual(saveLook(look,draft,'a',true,{}),base);
});
test('Assist has only a brief app burst limit, no daily lockout',async()=>{
 const a=await account('dash'),old=Date.now;let t=old();
 try{
  Date.now=()=>t;
  const ask=(status=200)=>req('ask',{consent:true,provider:'workers',turns:['Please help']},a,status,{AI:{run:async()=>({response:'Yes'})}});
  for(let i=0;i<65;i++){await ask();t+=10000}
  for(let i=0;i<6;i++)await ask();
  const err=await ask(429);
  assert.equal(err.reason,'app-quota');assert.ok(err.retryMs>0&&err.retryMs<=10000);
 }finally{Date.now=old}
});
test('Workers AI requires explicit consent and only receives the selected Assist turns',async()=>{
 const user=await account('workerassist'),turns=['Plan a study break'];
 const calls=[],AI={run:async(model,opts)=>{calls.push({model,opts});return {response:'First, stretch.'}}};
 await req('ask',{turns,provider:'workers',consent:false},user,400,{AI});assert.equal(calls.length,0);
 await req('ask',{turns,provider:'workers',consent:true},undefined,401,{AI});assert.equal(calls.length,0);
 const response=await req('ask',{turns,provider:'workers',consent:true},user,200,{AI});
 assert.equal(response.reply,'First, stretch.');assert.equal(calls.length,1);
 assert.equal(calls[0].opts.messages.at(-1).content,turns[0]);
 for(const value of [user.token,user.email,user.id,user.proof])assert.ok(!JSON.stringify(calls).includes(value));
});
test('Cloudflare route sends only after consent, with an explicit provider choice',async()=>{
 const opts={cloud:true,account:'sample',turns:['Help me prepare for a lecture'],signal:new AbortController().signal,
  api:async(op,payload)=>{assert.equal(op,'ask');assert.equal(payload.provider,'workers');assert.equal(payload.consent,true);return {reply:'Make a list.'}}};
 await assert.rejects(requestAnswer({...opts,consent:false}),/allow online/i);
 assert.equal((await requestAnswer({...opts,consent:true})).reply,'Make a list.');
});

test('hiding gates entry, restoring preserves earlier locks and missing lock data fails closed',()=>{
 const markers=new Set(['hide:a','hide:b','b']);
 const access=id=>chatAccess(id,true,false,markers);
 assert.deepEqual(access('a'),{hidden:true,locked:true});
 assert.deepEqual(access('c'),{hidden:false,locked:false});
 markers.delete('hide:a');markers.delete('hide:b');
 assert.deepEqual(access('a'),{hidden:false,locked:false});
 assert.deepEqual(access('b'),{hidden:false,locked:true});
 assert.deepEqual(chatAccess('c',true,true,markers),{hidden:true,locked:true});
 assert.deepEqual(chatAccess('b',false,false,markers),{hidden:false,locked:false});
});
test('inline Groups filters decrypted titles without opening a dialog or repeating a request',async()=>{
 const {groups}=await import('./heshlynk/groups.js');
 const a=await account('inlineone'),b=await account('inlinetwo'),c=await account('inlinethree');
 const crypt=p=>channel(a,p);
 const rooms=await Promise.all(['Weekend plans','Project group'].map(async name=>{
  const group=await createCircle(name,[a,b,c],crypt);
  return {id:group.room,joined:1,total:3,title:group.title,pub:a.pub,envelope:group.boxes[0].box};
 }));
 let calls=0;
 const el=(tag,cls,text)=>({text,children:[],isConnected:true,append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes}});
 const ui=groups({me:a,crypt,el,button:()=>el('button'),open:()=>assert.fail('Unexpected dialog'),api:async op=>{assert.equal(op,'circles');calls++;return {rooms}}},'inline');
 ui.search('');await ui.refresh(true);
 const results=ui.root.children[1];
 assert.equal(results.children.length,2);
 ui.search('WEEK');assert.equal(results.children.length,1);
 assert.equal(results.children[0].children[1].children[0].text,'Weekend plans');
 ui.search('');assert.equal(results.children.length,2);assert.equal(calls,1);
});

test('video expands at dial or acceptance, releases fullscreen on hangup and leaves voice calls compact',async()=>{
 const savedDoc=globalThis.document,savedWindow=globalThis.window;
 const originalMedia=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
 const nodes=new Map(),flags=new Set(),calls=[];
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{classList:{
   toggle:(key,on)=>on?flags.add(key):flags.delete(key),contains:key=>flags.has(key)
  },replaceChildren(){},showModal(){this.open=true},close(){this.open=false}});
  return nodes.get(id);
 };
 let phone,resolveCapture;
 const friend={id:'contact',name:'Friend',state:'friend'};
 try{
  globalThis.document={getElementById:get,fullscreenEnabled:true,fullscreenElement:null,
   async exitFullscreen(){document.fullscreenElement=null;calls.push('exit')}};
  globalThis.window={RTCPeerConnection:true};
  get('callStage').requestFullscreen=async function(){document.fullscreenElement=this;calls.push('fullscreen')};
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
   getUserMedia:()=>new Promise(resolve=>{calls.push('media');resolveCapture=resolve})
  }});
  phone=calling({me:()=>({id:'self'}),avatar:()=>null,quiet:()=>true,api:async()=>({}),toast:assert.fail});
  const finish=async()=>{
   phone.stop(false);assert.equal(document.fullscreenElement,null);assert.ok(!flags.has('videoCall'));
   resolveCapture({getTracks:()=>[{stop:()=>calls.push('discard')}]});
   await Promise.resolve();assert.equal(calls.at(-1),'discard');
  };
  phone.start(friend,true);
  assert.deepEqual(calls,['fullscreen','media']);assert.ok(flags.has('videoCall'));
  await finish();assert.equal(calls[2],'exit');calls.length=0;
  await phone.update([{peer:friend.id,caller:friend.id,at:Date.now(),id:'ring',video:1,status:'ringing'}],[friend]);
  assert.ok(flags.has('videoCall'));assert.deepEqual(calls,[]);
  get('answer').onclick();assert.deepEqual(calls,['fullscreen','media']);await finish();calls.length=0;
  document.fullscreenEnabled=false;
  phone.start(friend,true);assert.ok(flags.has('videoCall'));assert.deepEqual(calls,['media']);await finish();calls.length=0;
  document.fullscreenEnabled=true;
  phone.start(friend,false);assert.ok(!flags.has('videoCall'));assert.deepEqual(calls,['media']);await finish();
 }finally{
  phone?.stop(false);
  if(savedDoc===undefined)delete globalThis.document;else globalThis.document=savedDoc;
  if(savedWindow===undefined)delete globalThis.window;else globalThis.window=savedWindow;
  if(originalMedia)Object.defineProperty(navigator,'mediaDevices',originalMedia);else delete navigator.mediaDevices;
 }
});

import {chatSnippet} from './heshlynk/inbox.js';
test('inbox decrypts only the latest visible message, updates edits and drops deletions',async()=>{
 const {a,b,ab}=await pairUp(),{key}=await channel(a,b);
 const box=text=>seal(key,'letter/'+a.id,{text});
 const inbox=(previews={},stamp='')=>req('sync',{previews,stamp},b);
 const body=await box('See you tomorrow');
 const {id}=await req('send',{...ab,body},a);
 const initial=await inbox(),first=initial.contacts[0].preview;
 assert.equal(first.body,body);
 assert.equal(chatSnippet(await read(key,'letter/'+first.author,first.body),false),'See you tomorrow');
 const cache={[a.id]:first.key};
 assert.equal((await inbox(cache)).contacts[0].preview.body,undefined);
 assert.equal((await inbox(cache,initial.stamp)).unchanged,true);
 const changed=await box('New plan');
 await req('edit',{...ab,id,body:changed},a);
 assert.equal((await inbox(cache,initial.stamp)).contacts[0].preview.body,changed);
 await req('send',{...ab,body:await box('Later'),at:Date.now()+3600000},a);
 assert.equal((await inbox()).contacts[0].preview.body,changed);
 await req('delete',{...ab,id},a);
 assert.equal((await inbox()).contacts[0].preview,undefined);
 assert.equal(chatSnippet({type:'audio/webm',name:'note.webm'},true),'You · Voice message');
 assert.equal(chatSnippet({text:'Hi\nthere'},false),'Hi there');
});

import {callServers} from './heshlynk/calls.js';
test('TURN requires authentication, keeps the key private and falls back to STUN',async()=>{
 const u=await account('turncase'),old=globalThis.fetch;
 const env={TURN_KEY_ID:'testid',TURN_API_TOKEN:'fake-key'};
 await req('turn',{},null,401,env);
 const base=(await req('turn',{},u)).iceServers;
 assert.equal(base.length,2);assert.ok(base.every(x=>x.urls.startsWith('stun:')));
 try{
  globalThis.fetch=async(path,options)=>{
   assert.equal(path,'https://rtc.live.cloudflare.com/v1/turn/keys/testid/credentials/generate-ice-servers');
   assert.equal(options.headers.Authorization,'Bearer fake-key');assert.equal(JSON.parse(options.body).ttl,3600);
   return Response.json({iceServers:[{urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:53'],username:'short',credential:'temporary'}]});
  };
  const list=await callServers(()=>req('turn',{},u,200,env));
  assert.equal(list.length,3);assert.equal(list[2].urls.length,1);assert.ok(!JSON.stringify(list).includes(env.TURN_API_TOKEN));
  globalThis.fetch=async()=>{throw Error('Unavailable')};
  assert.deepEqual((await req('turn',{},u,200,env)).iceServers,base);
  assert.deepEqual(await callServers(async()=>{throw Error()}),base);
  for(let i=3;i<10;i++)await req('turn',{},u);
  await req('turn',{},u,429);
 }finally{globalThis.fetch=old}
});

import {rotateRoom,rotatePending,oldKeys} from './heshlynk/groups.js';
test('group policy, expiry, author deletion, roster changes and encrypted epochs survive upgrades',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar'),d=await account('spruce');
 const connect=async p=>{await req('request',{peer:p.id},a);await req('respond',{peer:a.id,accept:true},p)};
 await connect(c);
 const plan=await createCircle('Lab',[a,b,c],p=>channel(a,p)),{room}=plan;
 await req('circleCreate',plan,a);
 for(const u of [b,c])await req('circleJoin',{room},u);
 const ctx=u=>({me:u,crypt:p=>channel(u,p),api:(op,data)=>req(op,data,u)});
 const open=async u=>unlockRoom((await req('circles',{},u)).rooms[0],u,ctx(u).crypt);
 const owner=await open(a),member=await open(b);
 const original=await postBox(member,b,'keep');delete original.version;
 await req('circleSend',original,b);
 await req('circleTimer',{room,ttl:3600},b,403);await req('circleTimer',{room,ttl:20},a,400);
 for(const ttl of [3600,86400,604800,0]){
  await req('circleTimer',{room,ttl},a);
  const {seq}=await req('circleSend',await postBox(owner,a,'temporary'),a);
  const {data}=await req('circleHistory',{room},b);
  assert.equal(data[0].expires,ttl?data[0].created+1000*ttl:null);assert.equal(data.at(-1).expires,null);
  await req('circleDelete',{room,seq},b,403);
  if(ttl===3600){
   DB.prepare('UPDATE circle_posts SET expires=1 WHERE seq=?').bind(seq).run();
   assert.equal((await req('circleHistory',{room},a)).data.length,1);
   await worker.scheduled(null,{DB});assert.equal(DB.prepare('SELECT count(*) n FROM circle_posts').first().n,1);
  }else await req('circleDelete',{room,seq},a);
  assert.equal((await req('circleHistory',{room},b)).data.length,1);
 }
 const roster=async()=> (await req('circleRoster',{room},a)).people;
 const change=async opts=>rotateRoom(await open(a),await roster(),ctx(a).crypt,opts);
 await req('circleRotate',await change({remove:c.id}),a,400);
 const add=await change({add:d});
 await req('circleRotate',add,b,403);await req('circleRotate',add,a,403);await connect(d);
 await req('circleRotate',{...add,boxes:add.boxes.slice(1)},a,400);
 await req('circleRotate',add,a);await req('circleRotate',add,a,409);
 await req('circleJoin',{room},d);assert.equal((await req('circleHistory',{room},d)).data.length,0);
 const prior=await open(d);assert.equal(prior.version,2);
 await req('circleSend',await postBox(prior,d,'second'),d);
 await req('circleRotate',await change({remove:d.id}),a);
 await req('circleHistory',{room},d,403);await req('circleSend',await postBox(prior,d,'late'),d,403);
 assert.equal(DB.prepare('SELECT count(*) n FROM circle_keys WHERE person=?').bind(d.id).first().n,0);
 await req('circleSend',await postBox(member,b,'stale'),b,409);
 await req('circleSend',await postBox(await open(b),b,'third'),b);
 await req('circleLeave',{room},c);
 await req('circleSend',await postBox(await open(a),a,'paused'),a,409);
 const sync=await req('sync',{groups:true},a);assert.deepEqual(sync.rotations,[room]);
 await rotatePending(sync.rotations,ctx(a));
 const current=await open(b);assert.equal(current.version,4);
 await req('circleSend',await postBox(current,b,'fourth'),b);
 const page=await req('circleHistory',{room},b);
 await oldKeys(current,page.keys,b,ctx(b).crypt);
 assert.deepEqual(await Promise.all(page.data.map(p=>messageText(current,p))),['fourth','third','second','keep']);
 await assert.rejects(messageText(prior,page.data[0]));
 await req('circleLeave',{room},a);
 await rotatePending([room],ctx(b));const next=await open(b);
 assert.equal(next.creator,b.id);assert.equal(next.version,5);
 const past=await req('circleHistory',{room},b);await oldKeys(next,past.keys,b,ctx(b).crypt);
 assert.equal(await messageText(next,past.data.at(-1)),'keep');
});
test('portable backup verifies SQLite, rejects wrong passwords, altered headers, bad tags and invalid databases',async()=>{
 const {mkdtempSync,rmSync,readdirSync,writeFileSync}=await import('node:fs');
 const {tmpdir}=await import('node:os'),{join}=await import('node:path');
 const {spawnSync}=await import('node:child_process');
 const dir=mkdtempSync(join(tmpdir(),'hesh-test-')),db=join(dir,'archive.sqlite'),out=join(dir,'copy');
 const secret=crypto.randomUUID();
 const command=(mode,path,input,destination)=>spawnSync(process.execPath,['portable-backup.mjs',mode,path,...(destination?[destination]:[])],
  {env:{...process.env,HESHLYNK_BACKUP_COPY_DIR:out},input,encoding:'utf8',timeout:18000});
 try{
  const source=database(db);
  source.prepare("INSERT INTO members(id,email,handle,name,verifier,pub,wrapped) VALUES('a','a@example.test','tester','A','test','test','test')").run();source.close();
  const create=command('create',db,secret+'\n'+secret+'\n');
  assert.equal(create.status,0,create.stderr);assert.ok(!(create.stdout+create.stderr).includes(secret));
  const file=join(out,readdirSync(out)[0]),bytes=readFileSync(file),header=JSON.parse(bytes.subarray(0,bytes.indexOf(10)));
  assert.equal(header.cipher,'aes-256-gcm');assert.equal(header.kdf,'scrypt');
  assert.ok(!bytes.includes(secret)&&!bytes.includes('a@example.test'));
  const restored=join(dir,'restored.sqlite');
  assert.equal(command('check',file,secret+'\n',restored).status,0);
  assert.deepEqual(readFileSync(db),readFileSync(restored));
  assert.equal(command('check',file,secret+'\n',restored).status,1);
  assert.equal(command('check',file,'wrong\n').status,1);
  const bad=join(dir,'bad.hlb');
  for(const index of [bytes.indexOf('131072'),bytes.length-1]){
   const changed=Buffer.from(bytes);changed[index]^=1;writeFileSync(bad,changed);
   assert.equal(command('check',bad,secret+'\n').status,1);
  }
  assert.equal(command('create',bad,secret+'\n'+secret+'\n').status,1);
  assert.equal(readdirSync(out).length,1);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('v35 groups keep ciphertext and recover a departed creator before the first rotation',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),db=new DatabaseSync(':memory:');
 const migrate=name=>db.exec(readFileSync('drizzle/'+name+'.sql','utf8'));
 try{
  migrate('0001_heshlynk');migrate('0010_groups');
  for(const id of ['a','b','c'])db.prepare("INSERT INTO members(id,email,handle,name,verifier,pub,wrapped) VALUES(?,?,?,?,'test',?,'test')").run(id,id,id,id,id);
  db.exec("INSERT INTO circles VALUES('r','a','old-public','old-title',1);INSERT INTO circle_members VALUES('r','b','box',1,0),('r','c','other',0,0);INSERT INTO circle_posts(room,author,nonce,body,created) VALUES('r','b','n','old-post',1)");
  migrate('0013_group_expiry');migrate('0014_group_keys');
  const row=db.prepare('SELECT * FROM circles').get();
  assert.equal(row.creator,'b');assert.equal(row.creator_pub,'old-public');assert.equal(row.pending,1);assert.equal(row.version,1);
  const post=db.prepare('SELECT * FROM circle_posts').get();
  assert.equal(post.version,1);assert.equal(post.body,'old-post');assert.equal(post.expires,null);
  db.exec("DELETE FROM members WHERE id='b'");
  assert.equal(db.prepare('SELECT creator FROM circles').get().creator,'c');
 }finally{db.close()}
});
import {contactPins,securityCode} from './heshlynk/crypto.js';
import {selectedRoute} from './heshlynk/calls.js';
import {rotationBanner} from './heshlynk/groups.js';

function pinStorage(){
 const records=new Map(),warnings=[];
 return {records,warnings,store:async(action,key)=>{assert.equal(action,'get');return records.get(key)},
  swap:async(key,before,value)=>{
   if(records.get(key)!==before)return false;
   records.set(key,value);return true;
  },warn:issue=>warnings.push(issue.message)};
}
test('encrypted pins survive restart, block a changed peer and reject stale approvals',async()=>{
 const {a,b}=await pairUp(),storage=pinStorage(),person={...b,state:'friend'};
 const pins=await contactPins(a,storage);
 await pins.observe(person);
 const trusted=await pins.crypt(person),body=await seal(trusted.key,'letter/'+b.id,{text:'first'});
 assert.equal(trusted.code,await securityCode(b.pub,a.pub));
 const [box]=storage.records.values();assert.ok(!box.includes(b.pub)&&!box.includes(b.handle));
 const next=await contactPins(a,storage);
 const changed={...person,pub:(await createKeys(trusted.key)).pub};
 const issue=await next.observe(changed);
 assert.equal(issue.message,'Security code changed for @'+b.handle);
 assert.equal([...storage.records.values()][0],box);
 await assert.rejects(next.crypt(changed),/Security code changed/);
 await assert.rejects(next.crypt(person),/Security code changed/);
 const fresh={...person,pub:(await createKeys(trusted.key)).pub};
 const latest=await next.observe(fresh);
 await assert.rejects(next.accept(issue),/changed again/);
 await next.accept(latest);
 const restarted=await contactPins(a,storage);
 assert.equal((await restarted.crypt(fresh)).code,await securityCode(a.pub,fresh.pub));
 assert.equal((await restarted.openLetter(fresh,'letter/'+b.id,body)).text,'first');
 await assert.rejects(pins.crypt(person),/Security code changed/);
 assert.equal((await restarted.crypt(a)).code,(await channel(a,a)).code);
 await assert.rejects(restarted.crypt({...a,pub:b.pub}),/Security code changed/);
});
test('group seals, history and automatic rotation reject substituted or unpinned identities before upload',async()=>{
 const {a,b}=await pairUp(),c=await account('maple'),storage=pinStorage(),pins=await contactPins(a,storage);
 const wrong={...b,pub:c.pub};
 await pins.observe({...b,state:'friend'});
 await assert.rejects(createCircle('Lab',[a,b,c],pins.crypt),/Verify security code/);
 assert.equal(storage.records.size,1);
 await pins.observe({...c,state:'friend'});
 const plan=await createCircle('Lab',[a,b,c],pins.crypt);
 const room={id:plan.room,creator:a.id,pub:a.pub,handle:a.handle,title:plan.title,envelope:plan.boxes[0].box,version:1,roster:1,pending:1,joined:1,issuer:a.id};
 const calls=[];
 await assert.rejects(rotatePending([room.id],{me:a,crypt:pins.crypt,api:async op=>{
  calls.push(op);
  if(op==='circles')return {rooms:[room]};
  if(op==='circleRoster')return {people:[a,wrong,c],version:1,roster:1};
  assert.fail('Sent a group key after a mismatch');
 }}),/Security code changed for @fern/);
 assert.deepEqual(calls,['circles','circleRoster']);
 await assert.rejects(createCircle('Lab',[a,wrong,c],pins.crypt),/Security code changed/);
 const receiver=await contactPins(b,pinStorage());
 await receiver.observe({...a,state:'friend'});
 const invite={...room,pending:0,envelope:plan.boxes[1].box};
 const opened=await unlockRoom(invite,b,receiver.crypt);
 assert.equal(opened.name,'Lab');
 await assert.rejects(unlockRoom({...invite,pub:c.pub},b,receiver.crypt),/Security code changed for @olive/);
 await assert.rejects(oldKeys(opened,[{issuer:a.id,version:1,pub:c.pub,envelope:invite.envelope}],b,receiver.crypt),/Security code changed for @olive/);
});
test('TURN diagnostics contain only bounded reason codes including provider errors and malformed responses',async()=>{
 const u=await account('diagnostic'),prior=globalThis.fetch,log=console.warn,lines=[];
 const env={TURN_KEY_ID:'sensitive-id',TURN_API_TOKEN:'sensitive-token'};
 try{
  console.warn=(...args)=>lines.push(args.join(' '));
  for(const [reason,reply] of [
   ['auth',()=>new Response('sensitive-token',{status:403})],['http',()=>new Response('private',{status:503})],
   ['rate_limit',()=>new Response(null,{status:429})],['invalid_json',()=>new Response('private')],
   ['invalid_shape',()=>Response.json({iceServers:[{credential:'private'}]})],
   ['invalid_shape',()=>Response.json({iceServers:{unexpected:true}})],
   ['network',()=>{throw Error('sensitive-token')}],['timeout',()=>{throw new DOMException('sensitive-id','TimeoutError')}]
  ]){
   globalThis.fetch=async()=>reply();
   assert.equal((await req('turn',{},u,200,env)).iceServers.length,2);
   assert.deepEqual(lines.splice(0),['turn:'+reason]);
  }
  await req('turn',{},u);assert.equal(lines.length,0);
 }finally{globalThis.fetch=prior;console.warn=log}
});
test('call route uses the active candidate pair on either side and never guesses a direct path',()=>{
 const stats=new Map([['transport',{type:'transport',selectedCandidatePairId:'pair'}],
  ['pair',{type:'candidate-pair',localCandidateId:'local',remoteCandidateId:'remote'}],
  ['local',{candidateType:'host'}],['remote',{candidateType:'srflx'}],['unused',{candidateType:'relay'}]]);
 assert.equal(selectedRoute(stats),'direct');
 stats.get('remote').candidateType='relay';assert.equal(selectedRoute(stats),'relay');
 stats.get('local').candidateType='relay';stats.delete('remote');assert.equal(selectedRoute(stats),'relay');
 stats.get('local').candidateType='host';assert.equal(selectedRoute(stats),'');
 stats.delete('transport');stats.set('remote',{candidateType:'host'});assert.equal(selectedRoute(stats),'');
 stats.get('pair').selected=true;assert.equal(selectedRoute(stats),'direct');
});
test('frozen group shows an owner instruction and reenables sending only after rotation and in-flight sends finish',()=>{
 const banner={},send={};
 rotationBanner(banner,send,true);
 assert.equal(send.disabled,true);assert.equal(banner.hidden,false);
 assert.match(banner.textContent,/owner must open Heshlynk/);
 rotationBanner(banner,send,false,true);assert.equal(send.disabled,true);
 rotationBanner(banner,send,false);assert.equal(send.disabled,false);assert.equal(banner.hidden,true);assert.equal(banner.textContent,'');
});
test('pinned envelope identities survive an owner handoff and a device restart',async()=>{
 const {a,b}=await pairUp(),c=await account('poplar');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const saveA=pinStorage(),saveB=pinStorage(),owner=await contactPins(a,saveA),member=await contactPins(b,saveB);
 for(const p of [b,c])await owner.observe({...p,state:'friend'});
 await member.observe({...a,state:'friend'});
 const plan=await createCircle('Seminar',[a,b,c],owner.crypt),{room}=plan;
 await req('circleCreate',plan,a);await req('circleJoin',{room},b);
 const first=await unlockRoom((await req('circles',{},b)).rooms[0],b,member.crypt);
 await req('circleSend',await postBox(first,b,'before handoff'),b);
 await req('circleLeave',{room},a);
 const entry=(await req('circles',{},b)).rooms[0];
 assert.equal(entry.creator,b.id);assert.equal(entry.issuer,a.id);
 const ctx={me:b,crypt:member.crypt,api:(op,data)=>req(op,data,b)};
 await assert.rejects(rotatePending([room],ctx),/Verify security code for @poplar/);
 assert.equal((await req('circleRoster',{room},b)).pending,1);
 await member.accept(member.issue(c.id));
 await rotatePending([room],ctx);
 const restarted=await contactPins(b,saveB);
 const current=await unlockRoom((await req('circles',{},b)).rooms[0],b,restarted.crypt);
 assert.equal(current.pending,0);assert.equal(current.version,2);
 const history=await req('circleHistory',{room},b);assert.equal(history.keys[0].issuer,a.id);
 await oldKeys(current,history.keys,b,restarted.crypt);
 assert.equal(await messageText(current,history.data[0]),'before handoff');
});
import {keepComposerFocus} from './heshlynk/gestures.js';
import {ringtone} from './heshlynk/calls.js';
test('jump to latest keeps the active composer focused without stealing keyboard navigation',()=>{
 const button=new EventTarget(),draft={ownerDocument:{}};
 keepComposerFocus(button,draft);
 const press=(type,index=0)=>button.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{button:index}));
 assert.equal(press('pointerdown'),true);
 draft.ownerDocument.activeElement=draft;
 assert.equal(press('pointerdown'),false);assert.equal(press('mousedown'),false);
 assert.equal(press('pointerdown',2),true);assert.equal(press('click'),true);
});
test('incoming ringtone repeats, honors mute changes and cancels both timer and playing sound',()=>{
 let tick,cancelled=false,playing=0,enabled=true;
 const stop=ringtone(call=>{assert.equal(call,true);playing++;return ()=>playing--},()=>enabled,cb=>{tick=cb;return 123},id=>{assert.equal(id,123);cancelled=true});
 assert.equal(playing,1);tick();assert.equal(playing,1);
 enabled=false;tick();assert.equal(playing,0);
 enabled=true;tick();assert.equal(playing,1);stop();tick();
 assert.equal(cancelled,true);assert.equal(playing,0);
});
test('Android follows an incoming call across messages, cancellation, muted contacts and answering on another device',async()=>{
 const {a,b,ab,ba}=await pairUp(),proof='q'.repeat(43);
 await req('enableNative',{proof},b);
 const frame=since=>req('alertInbox',{proof,ringState:true,since});
 const start=await frame('initial');
 const call=await backgroundRequest('call',{...ab,data:'a'.repeat(100)},a);
 await backgroundRequest('send',{...ab,body:'b'.repeat(100)},a);
 const first=await frame(start.marker);
 assert.equal(first.packets.length,1);assert.equal(first.ring,call.id);
 assert.ok(first.ringMs>0&&first.ringMs<=55000);
 await req('side',{...ba,key:'muted',value:true},b);
 assert.equal((await frame(first.marker)).ring,'');
 await req('side',{...ba,key:'muted',value:false},b);
 await req('signal',{...ab,action:'end',call:call.id},a);
 assert.equal((await frame(first.marker)).ring,'');
 await req('profile',{patch:true,prefs:{sound:false}},b);
 const next=await backgroundRequest('call',{...ab,data:'x'.repeat(100)},a);
 const silent=await frame(first.marker);
 assert.equal(silent.ring,next.id);assert.equal(silent.quiet,true);
 await req('signal',{...ba,action:'answer',call:next.id,data:'a'.repeat(100)},b);
 assert.equal((await frame(silent.marker)).ring,'');
});
import {forwardable,copyText,forwardPacket,messageStatus} from './heshlynk/delivery.js';
test('forward seals fresh text and file copies for the destination, leaving sender and quotes out',async()=>{
 const {a,b}=await pairUp(),c=await account('willow');
 const old=await channel(a,b),next=await channel(b,c);
 const original={author:a.id,at:1,data:{text:'Exam at ten',reply:'Private quote',author:a.id,capsule:10}};
 const request=await forwardPacket(original,b.id,c.id,next.key,0);
 assert.deepEqual(await read((await channel(c,b)).key,'letter/'+b.id,request.body),{forwarded:true,text:original.data.text});
 await assert.rejects(read(old.key,'letter/'+b.id,request.body));
 const media={media:true,at:1,data:{name:'memo.webm',type:'audio/webm',ref:'original',seconds:12}};
 const file=await forwardPacket(media,b.id,c.id,next.key,3600000,'voice');
 const d=await read(next.key,'letter/'+b.id,file.body);
 assert.notEqual(d.ref,'original');assert.equal(d.seconds,12);assert.equal(file.ttl,3600000);
 assert.equal(await read(next.key,'file/'+d.ref,file.file),'voice');
 for(const m of [{...media,onceonly:1},{...original,expires:Date.now()+10000},{...original,unreadable:true},{data:{game:'abc'}}]){
  assert.equal(forwardable(m),false);await assert.rejects(forwardPacket(m,b.id,c.id,next.key,0,'voice'));
 }
 assert.equal(copyText(original),'Exam at ten');assert.equal(copyText({...original,onceonly:1}),'');
 assert.equal(messageStatus(original,{read:0,got:2},true),'Delivered');
 assert.equal(messageStatus(original,{read:2,got:2},true),'Read');
 assert.equal(messageStatus(original,{read:2},false),'Received');
});
test('delete for me hides both directions across sync, preview, saved, pinned and history without removing the other copy',async()=>{
 const {a,b,ab,ba}=await pairUp();
 for(const [sender,receiver,send,receive] of [[a,b,ab,ba],[b,a,ba,ab]]){
  const prior=await req('send',{...send,body:'p'.repeat(60)},sender);
  const {id}=await req('send',{...send,body:'q'.repeat(60)},sender);
  await req('save',{...receive,id,value:true},receiver);
  await req('pin',{...receive,id,value:true},receiver);
  await req('delete',{...receive,id},receiver,403);
  await req('hide',{...receive,id},receiver);
  for(const mode of ['','pinned','saved','search']){
   const history=await req('history',{...receive,mode},receiver);
   assert.ok(!history.data.some(row=>row.id===id));
  }
  const inbox=(await req('sync',{previews:{}},receiver)).contacts[0];
  assert.equal(inbox.preview.body,'p'.repeat(60));assert.equal(inbox.unread,1);
  assert.equal((await req('history',send,sender)).data[0].id,id);
  await req('pin',{...receive,id,value:false},receiver,403);
  await req('hide',{...send,id:prior.id},sender);
  assert.ok((await req('history',receive,receiver)).data.some(row=>row.id===prior.id));
  await req('delete',{...send,id},sender);
  assert.equal(DB.prepare('SELECT count(*) n FROM letters WHERE id=?').bind(id).first().n,0);
 }
});
test('long hold selects once and cancels on scroll, movement, release or pointer cancellation',async()=>{
 const saved=globalThis.document,match=globalThis.matchMedia;
 const handlers={},log={addEventListener:(type,fn)=>handlers[type]=fn};
 const target={dataset:{letter:'33'},isConnected:true,style:{removeProperty(){}},classList:{contains:()=>false,remove(){}},closest:s=>s.startsWith('.bubble')?target:null};
 const input={isPrimary:true,pointerType:'touch',target,button:0,clientX:3,clientY:10,pointerId:7};
 const held=[];
 try{
  globalThis.document={documentElement:{hasAttribute:()=>false},getElementById:()=>log};
  globalThis.matchMedia=()=>({matches:false});
  const {installSwipe}=await import('./heshlynk/gestures.js');
  installSwipe(assert.fail,id=>held.push(id));
  for(const type of ['pointerup','pointercancel','scroll','pointermove']){
   handlers.pointerdown(input);handlers[type]({...input,type,clientY:30});
  }
  handlers.pointerdown(input);
  await new Promise(resolve=>setTimeout(resolve,520));
  handlers.pointerup({...input,type:'pointerup'});
  assert.deepEqual(held,[33]);
 }finally{globalThis.document=saved;globalThis.matchMedia=match}
});
import {postContent,editBox} from './heshlynk/groups.js';
test('hide enforces access, validation and rate limits and stays private across logins and memory ranges',async()=>{
 const {a,b,ab,ba}=await pairUp(),c=await account('juniper');
 const {id}=await req('send',{...ab,body:'z'.repeat(55)},a);
 const payload={...ba,id},now=Date.now(),memory={mode:'memories',ranges:[[now-60000,now+60000]]};
 await req('hide',payload,undefined,401);
 for(const bad of [0,-1,1.5,String(id),null])await req('hide',{...ba,id:bad},b,400);
 await req('hide',payload,c,403);
 await req('hide',{...ba,id:id+1},b,403);
 const second=await req('login',{email:b.email,proof:b.proof});
 const before=await req('sync',{stamp:''},second);
 assert.equal((await req('history',{...ba,...memory},second)).data.length,1);
 await req('hide',payload,b);
 const after=await req('sync',{stamp:before.stamp},second);
 assert.equal(after.contacts[0].unread,0);assert.ok(!after.contacts[0].preview);
 assert.ok(after.contacts[0].hiddenRevision>before.contacts[0].hiddenRevision);
 assert.deepEqual((await req('history',{...ba,...memory},second)).data,[]);
 assert.equal((await req('history',{...ab,...memory},a)).data[0].id,id);
 await req('hide',payload,second,403);
 const clock=Date.now;
 try{
  Date.now=()=>now+120000;
  for(let i=0;i<60;i++)await req('hide',payload,b,403);
  await req('hide',payload,b,429);
 }finally{Date.now=clock}
});
test('circleHide filters group history, latest, unread and sync across sessions, with member and post cascade',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar'),d=await account('spruce');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const plan=await createCircle('Study',[a,b,c],p=>channel(a,p)),{room}=plan;
 await req('circleCreate',plan,a);await req('circleJoin',{room},b);
 const list=async u=>(await req('circles',{},u)).rooms[0];
 const owner=await unlockRoom(await list(a),a,p=>channel(a,p));
 const first=await req('circleSend',await postBox(owner,a,'first'),a);
 const {seq}=await req('circleSend',await postBox(owner,a,'last'),a);
 const payload={room,seq};
 await req('circleHide',payload,undefined,401);
 await req('circleHide',{room,seq:0},b,400);
 await req('circleHide',{room:'bad',seq},b,400);
 for(const who of [c,d])await req('circleHide',payload,who,403);
 await req('circleHide',{room,seq:seq+100},b,403);
 const second=await req('login',{email:b.email,proof:b.proof});
 assert.equal((await list(second)).unread,2);
 await req('circleHide',payload,b);
 assert.equal((await list(second)).latest,first.seq);
 assert.equal((await list(second)).unread,1);
 assert.equal((await req('sync',{groups:true},second)).groupNews,true);
 await req('circleHide',{room,seq:first.seq},b);
 assert.equal((await list(second)).latest,null);assert.equal((await list(second)).unread,0);
 assert.equal((await req('sync',{groups:true},second)).groupNews,false);
 const page=await req('circleHistory',{room},second);
 assert.deepEqual(page.data,[]);assert.equal(page.revision,2);
 assert.equal((await req('circleHistory',{room},a)).data.length,2);
 const count=()=>DB.prepare('SELECT count(*) n FROM circle_hidden').first().n;
 assert.equal(count(),2);await req('circleDelete',payload,a);assert.equal(count(),1);
 await req('circleLeave',{room},b);assert.equal(count(),0);
});
test('circleEdit preserves encrypted quotes, author, nonce, expiry and original key version across rotation',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar'),d=await account('spruce');
 for(const member of [c,d]){
  await req('request',{peer:member.id},a);await req('respond',{peer:a.id,accept:true},member);
 }
 const plan=await createCircle('Study',[a,b,c],p=>channel(a,p)),{room}=plan;
 await req('circleCreate',plan,a);
 for(const member of [b,c])await req('circleJoin',{room},member);
 const open=async u=>unlockRoom((await req('circles',{},u)).rooms[0],u,p=>channel(u,p));
 const owner=await open(a),writer=await open(b);
 await req('circleTimer',{room,ttl:3600},a);
 await req('circleSend',await postBox(owner,a,'old format'),a);
 const reply={handle:a.handle,text:'old format'},box=await postBox(writer,b,{text:'draft',reply});
 assert.ok(!JSON.stringify(box).includes(reply.text));
 const {seq}=await req('circleSend',box,b);
 const original=(await req('circleHistory',{room},a)).data[0];
 const edit=await editBox(writer,b,original,'revised');
 await req('circleEdit',edit,undefined,401);
 for(const bad of [{room:'no'},{body:'not a box'},{version:0},{seq:-1},{seq:String(seq)}])await req('circleEdit',{...edit,...bad},b,400);
 for(const user of [a,c,d])await req('circleEdit',edit,user,403);
 await req('circleEdit',{...edit,version:2},b,403);
 await assert.rejects(editBox(owner,a,original,'wrong'));
 const roster=(await req('circleRoster',{room},a)).people;
 await req('circleRotate',await rotateRoom(owner,roster,p=>channel(a,p),{add:d}),a);
 const next=await open(b),old=await req('circleHistory',{room},b);
 await oldKeys(next,old.keys,b,p=>channel(b,p));
 const update=await editBox(next,b,old.data[0],'final text');
 assert.equal(update.version,1);assert.equal(next.version,2);
 await req('circleEdit',update,b);
 const current=await open(a),page=await req('circleHistory',{room},a);
 assert.ok(page.revision>old.revision);
 const post=page.data[0];assert.ok(post.edited);
 for(const field of ['seq','created','expires','version','nonce','author'])assert.equal(post[field],original[field]);
 assert.notEqual(post.body,box.body);
 await oldKeys(current,page.keys,a,p=>channel(a,p));
 assert.deepEqual(await postContent(current,post),{text:'final text',reply});
 assert.equal(await messageText(current,page.data[1]),'old format');
 await req('circleJoin',{room},d);
 assert.deepEqual((await req('circleHistory',{room},d)).data,[]);
 await req('circleHide',{room,seq},b);await req('circleEdit',update,b,403);
 DB.prepare('UPDATE circle_posts SET expires=1 WHERE seq=?').bind(seq).run();
 await req('circleHide',{room,seq},a,403);
});
test('group bubble context menu, keyboard menu and swipe share the same message identity',async()=>{
 const saved=globalThis.document,match=globalThis.matchMedia;
 const handlers={},log={addEventListener:(type,fn)=>handlers[type]=fn};
 const target={dataset:{letter:'55'},isConnected:true,style:{removeProperty(){}},classList:{contains:()=>false,remove(){},toggle(){}},closest:s=>s.startsWith('.bubble')?target:null};
 const actions=[],event={isPrimary:true,pointerType:'touch',target,button:0,clientX:0,clientY:0,pointerId:1,preventDefault(){}};
 try{
  globalThis.document={documentElement:{hasAttribute:()=>false}};
  globalThis.matchMedia=()=>({matches:false});
  const {installSwipe}=await import('./heshlynk/gestures.js');
  installSwipe(id=>actions.push(['reply',id]),(id,k)=>actions.push(['menu',id,k]),log);
  handlers.contextmenu({...event,pointerType:'mouse'});
  handlers.keydown({...event,key:'F10',shiftKey:true});
  handlers.keydown({...event,key:'ContextMenu'});
  handlers.pointerdown(event);handlers.pointermove({...event,clientX:60});
  handlers.contextmenu(event);handlers.pointerup({...event,type:'pointerup'});
  assert.deepEqual(actions,[['menu',55,false],['menu',55,true],['menu',55,true],['reply',55]]);
 }finally{globalThis.document=saved;globalThis.matchMedia=match}
});
import {packTone,loopTone,importTone} from './heshlynk/calls.js';
test('local ringtone uses a limited mono clip, encrypted per account, and stops on mute or cancel',async()=>{
 const track=new Float32Array(22050*28).fill(.35);
 const tone=packTone({numberOfChannels:2,length:track.length,sampleRate:22050,getChannelData:()=>track},'Device sound.wav');
 const {un64}=await import('./heshlynk/crypto.js');
 assert.equal(un64(tone.clip).length,22050*25*2);
 const storage=new Map(),store=async(method,id,data)=>method==='get'?storage.get(id):method==='put'?storage.set(id,data):storage.delete(id);
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 await privateRecord(key,'me/call-tone',tone,store);
 assert.ok(!storage.get('me/call-tone').includes(tone.name));
 assert.deepEqual(await privateRecord(key,'me/call-tone',undefined,store),tone);
 await privateRecord(key,'me/call-tone',null,store);
 assert.equal(storage.size,0);
 await assert.rejects(importTone({size:9*1024*1024}),/8 MB/);
 let allowed=true,repeat,starts=0,stops=0;
 const context={
  createBuffer(channels,length,rate){
   assert.deepEqual([channels,length,rate],[1,22050*25,22050]);
   return {getChannelData:()=>new Float32Array(length)};
  },
  createBufferSource(){return {connect(){},disconnect(){},start(){assert.ok(this.loop);starts++},stop(){stops++}}},
  createGain(){return {gain:{},connect(){},disconnect(){}}}
 };
 const end=ringtone(()=>loopTone(context,tone),()=>allowed,fn=>{repeat=fn},()=>{});
 repeat();repeat();assert.equal(starts,1);assert.equal(stops,0);
 allowed=false;repeat();assert.equal(stops,1);
 allowed=true;repeat();end();repeat();
 assert.equal(starts,2);assert.equal(stops,2);
});
test('Android ringtone controls send only fixed commands and use existing alert acknowledgement',async()=>{
 const old=globalThis.window,posted=[];let attach;
 try{
  globalThis.window={addEventListener:(_,cb)=>attach=cb};
  const bridge=androidFiles(()=>{}),port={postMessage:s=>posted.push(s)};
  assert.equal(bridge.ring(true),false);
  attach({data:'heshlynk-files',ports:[port]});
  const done=bridge.alerts('ringtone');
  await port.onmessage({data:'alerts:ok'});await done;
  assert.ok(bridge.ring(true));assert.ok(bridge.ring(false));
  assert.deepEqual(posted,['alerts:ringtone','ring:play','ring:stop']);
 }finally{globalThis.window=old}
});
import {sealNotice,notificationKey} from './heshlynk/crypto.js';
test('only an opted-in native receiver gets a short, separately encrypted message preview',async()=>{
 const {a,b,ab}=await pairUp(),proof='n'.repeat(43);
 await req('enableNative',{proof},b);
 const from=await channel(a,b),to=await channel(b,a);
 const body=await seal(from.key,'letter/'+a.id,{text:'Private exam plan'});
 const letter={...ab,body,nonce:crypto.randomUUID()};
 for(const flag of [{once:true},{silent:true},{ttl:3600000},{at:Date.now()+50000}]){
  assert.equal(await sealNotice(from,a.id,{...letter,...flag},'Do not show'),undefined);
 }
 letter.preview=await sealNotice(from,a.id,letter,'Private exam plan');
 const sent=await backgroundRequest('send',letter,a);
 const normal=await req('alertInbox',{proof,ringState:true});
 assert.deepEqual(normal.packets,[{id:sent.id,body}]);
 const query={proof,previews:true,ringState:true};
 const frame=await req('alertInbox',query);
 const packet=frame.packets[0],key=await notificationKey(to);
 assert.equal(frame.owner,b.id);assert.equal(packet.author,a.id);
 assert.ok(!JSON.stringify(frame).includes('Private exam plan'));
 const context=['notice',packet.author,frame.owner,packet.nonce,packet.body].join('/');
 assert.equal(await read(key,context,packet.preview),'Private exam plan');
 await assert.rejects(read(to.key,context,packet.preview));
 await assert.rejects(read(key,context+'x',packet.preview));
 await assert.rejects(read(key,'letter/'+a.id,body));
 await req('edit',{...ab,id:sent.id,body:await seal(from.key,'letter/'+a.id,{text:'New plan'})},a);
 assert.equal((await req('alertInbox',query)).packets[0].preview,null);
 await req('alertAck',{proof,ids:[sent.id]});
 assert.equal(DB.prepare('SELECT count(*) n FROM alert_queue').first().n,0);
 await backgroundRequest('send',{...letter,nonce:crypto.randomUUID(),ttl:3600000},a);
 assert.equal((await req('alertInbox',query)).packets[0].preview,null);
});
test('native ringing recovers with an unchanged marker and decline only affects this recipient’s live call',async()=>{
 const {a,b,ab,ba}=await pairUp(),proof='n'.repeat(43),other='y'.repeat(43);
 await req('enableNative',{proof},b);await req('enableNative',{proof:other},a);
 const {id}=await backgroundRequest('call',{...ab,video:true,data:'a'.repeat(100)},a);
 const ask={proof,ringState:true,previews:true,since:'call:'+id,wait:true};
 const ringing=await req('alertInbox',ask);
 assert.equal(ringing.ring,id);assert.equal(ringing.caller,a.id);assert.equal(ringing.video,true);
 const action={ring:id,proof};
 await req('alertDecline',{...action,ring:'bad'},null,400);
 await req('alertDecline',{...action,proof:other},null,403);
 await req('alertDecline',{...action,proof:'b'.repeat(43)},null,410);
 await req('alertDecline',action);
 assert.equal((await req('signal',{...ab,call:id,action:'get'},a)).status,'declined');
 await req('alertDecline',action,null,403);
 const second=await backgroundRequest('call',{...ab,data:'b'.repeat(100)},a);
 await req('signal',{...ba,call:second.id,action:'answer',data:'a'.repeat(45)},b);
 await req('alertDecline',{proof,ring:second.id},null,403);
 assert.equal((await req('alertInbox',{...ask,wait:false})).ring,'');
});
import {reveal,arrive,revealThread,settleSwipe} from './heshlynk/motion.js';
test('motion interrupts prior transitions, respects hidden and still views and never restarts confirmed bubbles',()=>{
 const original=globalThis.document,events=[];
 let still=false;
 const node=()=>({
  classList:{add(){}},matches:()=>true,
  animate(frames,opts){
   const a={frames,opts,cancel(){this.cancelled=true;this.oncancel?.()}};
   events.push(a);return a;
  }
 });
 try{
  globalThis.document={hidden:false,documentElement:{hasAttribute:k=>k==='data-still'&&still}};
  const view=node();
  reveal(view,'chat',1);reveal(view,'chat',-1);
  assert.equal(events[0].cancelled,true);
  assert.match(events[1].frames[0].transform,/translateX\(-/);
  const message=node();
  arrive(message,true,performance.now()-100);
  assert.ok(events.at(-1).opts.delay<=-100);
  arrive(message,true,performance.now()-500);
  assert.equal(events.length,3);
  settleSwipe(message,-48);
  assert.equal(events.at(-1).frames[0].translate,'-48px 0');
  assert.equal(events.at(-1).frames.at(-1).translate,'0px 0');
  let lastElementChild;
  for(let i=0;i<50;i++)lastElementChild={...node(),previousElementSibling:lastElementChild};
  revealThread({lastElementChild});
  assert.equal(events.length,7);
  assert.deepEqual(events.slice(-3).map(x=>x.opts.delay),[0,18,36]);
  for(const a of events)a.onfinish?.();
  still=true;reveal(view);settleSwipe(message,42);arrive(message,false);revealThread({lastElementChild});
  still=false;document.hidden=true;reveal(view,'tab');
  assert.equal(events.length,7);
 }finally{globalThis.document=original}
});
import {quietHours} from './heshlynk/composition.js';
import {quoteLoader,directRef,directQuote,legacyQuote,unavailable,paintQuote} from './heshlynk/quotes.js';
import {groupQuote} from './heshlynk/groups.js';
import {bounds,position as floatPosition,edgeSwipe,callWindow} from './heshlynk/call-window.js';
import {captureOptions,videoBudget,callQuality,audioRoutes} from './heshlynk/calls.js';
test('quiet hours cross midnight, end exclusively and gate native ringing without disabling previews',async()=>{
 const at=(hour,min=0)=>new Date(2026,0,1,hour,min);
 const night={start:'22:30',end:'06:00'};
 assert.equal(quietHours(night,at(22,29)),false);
 assert.equal(quietHours(night,at(22,30)),true);
 assert.equal(quietHours(night,at(3)),true);
 assert.equal(quietHours(night,at(6)),false);
 assert.equal(quietHours({start:'08:00',end:'09:00'},at(8,30)),true);
 assert.equal(quietHours({},at(9)),false);
 const {a,b,ab}=await pairUp(),proof='J'.repeat(43);
 await req('enableNative',{proof},b);
 const {id}=await backgroundRequest('call',{...ab,data:'a'.repeat(100)},a);
 const frame=()=>req('alertInbox',{proof,ringState:true,previews:true});
 assert.equal((await frame()).ring,id);
 await req('profile',{patch:true,prefs:{start:'01:00',end:'01:00',offset:-330}},b);
 assert.equal((await frame()).quiet,true);
 assert.equal((await frame()).ring,'');
 assert.equal((await req('sync',{},b)).me.prefs.offset,-330);
 await req('profile',{patch:true,prefs:{start:'',end:''}},b);
 assert.equal((await frame()).ring,id);
});
test('0017 preserves existing quiet times during upgrade',async()=>{
 const {readFileSync}=await import('node:fs');
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE members(prefs TEXT); CREATE TABLE alert_queue(id); CREATE TABLE calls(at,status)');
  const prefs=JSON.stringify({start:'23:30',end:'08:15',offset:-330});
  db.prepare('INSERT INTO members VALUES(?)').run(prefs);
  db.exec(readFileSync('drizzle/0017_alert_previews.sql','utf8'));
  assert.equal(db.prepare('SELECT prefs FROM members').get().prefs,prefs);
 }finally{db.close()}
});
test('a private reply resolves the reader’s own scoped copy, including edits and hidden originals',async()=>{
 const {a,b,ab,ba}=await pairUp(),{key}=await channel(a,b),receiver=await channel(b,a);
 const encrypt=text=>seal(key,'letter/'+a.id,{text});
 await req('send',{...ab,body:await encrypt('first version')},a);
 const first=(await req('history',ba,b)).data[0];
 const payload={text:'OK',...directRef(first)};
 assert.equal(JSON.stringify(payload).includes('first version'),false);
 await req('send',{...ab,body:await seal(key,'letter/'+a.id,payload)},a);
 const reply=(await req('history',ba,b)).data[0];
 reply.data=await read(receiver.key,'letter/'+a.id,reply.body);
 reply.data.reply='forged quote';
 const load=async(id,at)=>{
  const row=(await req('history',{...ba,before:at,prev:id+1},b)).data[0];
  if(row)row.data=await read(receiver.key,'letter/'+row.author,row.body);
  return row;
 };
 const resolve=()=>directQuote(reply,new Map(),load,b,{...a,name:'Local name'},m=>m.data.text);
 assert.equal((await resolve()).name,'Local name');
 assert.equal((await resolve()).text,'first version');
 await req('edit',{...ab,id:first.id,body:await encrypt('corrected version')},a);
 assert.equal((await resolve()).text,'corrected version');
 await req('hide',{...ba,id:first.id},b);
 assert.equal(await resolve(),null);
 assert.match(legacyQuote('old').name,/unverified/);
 const node={};paintQuote(node,null);assert.equal(node.textContent,unavailable);
});
test('encrypted group replies ignore supplied names and text, preserve seq on edit and respect member visibility',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const plan=await createCircle('Study',[a,b,c],p=>channel(a,p)),{room}=plan;
 await req('circleCreate',plan,a);await req('circleJoin',{room},b);
 const open=async u=>unlockRoom((await req('circles',{},u)).rooms[0],u,p=>channel(u,p));
 const owner=await open(a),writer=await open(b);
 const {seq}=await req('circleSend',await postBox(owner,a,'Real original'),a);
 const reply=await postBox(writer,b,{text:'OK',reply:{seq,handle:'fake',text:'spoofed'}});
 const sent=await req('circleSend',reply,b);
 const row=(await req('circleHistory',{room},b)).data[0];
 await req('circleEdit',await editBox(writer,b,row,'updated'),b);
 const current=(await req('circleHistory',{room},b)).data[0],content=await postContent(writer,current);
 assert.deepEqual(content,{text:'updated',reply:{seq}});
 const load=async id=>{
  const post=(await req('circleHistory',{room,before:id+1},b)).data[0];
  if(post)return {post,content:await postContent(writer,post)};
 };
 const resolve=()=>groupQuote(content.reply,sent.seq,new Map(),load,p=>p.handle);
 assert.equal((await resolve()).name,a.handle);assert.equal((await resolve()).text,'Real original');
 await req('circleHide',{room,seq},b);
 assert.equal(await resolve(),null);
 assert.match((await groupQuote({handle:'old',text:'legacy'},4)).name,/unverified/);
 assert.equal(await groupQuote({seq:4},4),null);
});
test('quote lookups coalesce duplicates and fail closed when offline',async()=>{
 let calls=0;
 const load=quoteLoader(async id=>{calls++;if(id===2)throw Error();return id});
 assert.deepEqual(await Promise.all([load(1),load(1),load(2)]),[1,1,null]);assert.equal(calls,2);
});
test('floating calls snap inside safe edges above the keyboard and send controls',()=>{
 const area=bounds({x:0,y:15,width:360,height:380},{top:27,bottom:8,left:0,right:5},[{left:300,right:352,top:290,width:52,height:46}]);
 assert.deepEqual(area,{left:8,top:50,right:347,bottom:282});
 assert.deepEqual(floatPosition(area,124,150,999,999,true),{x:223,y:132,east:true,south:true});
 assert.deepEqual(floatPosition(area,124,150,-40,-50,false),{x:8,y:50,east:false,south:false});
 assert.equal(edgeSwipe(-65,8,0,200),true);
 assert.equal(edgeSwipe(65,2,200,0),true);
 assert.equal(edgeSwipe(-10,1,0,200),false);
 assert.equal(edgeSwipe(-65,100,0,200),false);
});
test('low-data constraints and sender caps are reversible, quality uses the selected route',async()=>{
 const opts=captureOptions('environment',true);
 assert.equal(opts.height.max,240);assert.equal(opts.frameRate.max,15);
 const params={encodings:[{active:true}]};
 const sender={getParameters:()=>params,setParameters:async p=>assert.equal(p,params)};
 await videoBudget(sender,true);
 assert.deepEqual(params.encodings[0],{active:true,maxBitrate:150000,maxFramerate:15});
 await videoBudget(sender,false);assert.deepEqual(params.encodings,[{active:true}]);
 const pair={id:'current',type:'candidate-pair',currentRoundTripTime:.05};
 const stats=new Map([['t',{type:'transport',selectedCandidatePairId:'current'}],['current',pair],['old',{...pair,id:'old',currentRoundTripTime:2}]]);
 assert.equal(callQuality(stats),'Good');pair.currentRoundTripTime=.22;assert.equal(callQuality(stats),'Fair');
 stats.set('loss',{type:'remote-inbound-rtp',fractionLost:.1});assert.equal(callQuality(stats),'Weak');
 assert.equal(callQuality(new Map()),'');
 assert.deepEqual(await audioRoutes({listRoutes:()=>'["Speaker",{"id":3,"label":"Headset"},null]'}),[{id:'Speaker',label:'Speaker'},{id:3,label:'Headset'}]);
});

test('mini keeps the same layer, starts private each time and clears a Peek on dismissal',()=>{
 const previousDoc=globalThis.document,previousWindow=globalThis.window;
 const nodes=new Map(),events=[],classes=new Set();
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{hidden:true});
  return nodes.get(id);
 };
 const layer={style:{setProperty(){}},offsetWidth:124,offsetHeight:150,
  classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)}};
 const prior=globalThis.getComputedStyle;
 try{
  globalThis.getComputedStyle=()=>({getPropertyValue:()=>'0px'});
  globalThis.document={querySelectorAll:()=>[]};
  globalThis.window={visualViewport:{offsetLeft:0,offsetTop:0,width:360,height:620}};
  const view=callWindow(layer,get,mini=>events.push(mini));
  view.show();get('minimize').onclick();
  assert.ok(layer.open&&view.mini&&!classes.has('peeking'));
  get('peek').onclick();assert.ok(classes.has('peeking'));
  get('expandCall').onclick({detail:0});assert.ok(!view.mini);
  view.minimize();assert.equal(classes.has('peeking'),false);
  assert.deepEqual(events,[true,false,true]);
  view.close();assert.equal(layer.open,false);assert.ok(layer.hidden&&!view.mini);
 }finally{
  for(const [name,value] of [['window',previousWindow],['document',previousDoc],['getComputedStyle',prior]]){
   if(value===undefined)delete globalThis[name];else globalThis[name]=value;
  }
 }
});
import {audioBridge} from './heshlynk/android.js';
test('native sound API keeps origin checks, request isolation and explicit failures',async()=>{
 let trusted=true;
 const requests=[],bridge=audioBridge(x=>requests.push(x),()=>trusted);
 assert.deepEqual(Object.keys(bridge.api),['listRoutes','setRoute','reset']);
 const list=bridge.api.listRoutes(),select=bridge.api.setRoute(32);
 assert.deepEqual(requests,['audio:1:list','audio:2:32']);
 bridge.receive('audio:2:error');await assert.rejects(select);
 const items='[{"id":"32","label":"Speaker"}]';
 bridge.receive('audio:1:'+items);assert.equal(await list,items);
 const selected=bridge.api.setRoute('32');
 bridge.receive('audio:3:ok');assert.equal(await selected,'ok');
 await assert.rejects(bridge.api.setRoute('32:other'));
 const stale=bridge.api.listRoutes();trusted=false;
 bridge.receive('audio:4:'+items);await assert.rejects(stale);
 await assert.rejects(bridge.api.listRoutes());await assert.rejects(bridge.api.setRoute(1));
 assert.equal(requests.length,4);
});
test('active call service stays private and independent from message delivery',()=>{
 const xml=readFileSync('android/AndroidManifest.xml','utf8');
 assert.match(xml,/CallService" android:foregroundServiceType="microphone\|camera" android:exported="false"/);
 assert.match(xml,/android:supportsPictureInPicture="true"/);
 for(const type of ['CAMERA','MICROPHONE','REMOTE_MESSAGING'])assert.ok(xml.includes('FOREGROUND_SERVICE_'+type));
});
import {audioOrigin} from './heshlynk/android.js';
test('Android 2.3 uses one fixed Cloudflare origin for the page, alerts, updates and call bridge',()=>{
 const host='heshlynk.heshlynk.workers.dev',url='https://'+host,old='https://orbit-heshverse.minordove32.chatgpt.site';
 const launcher=readFileSync('android/Launcher.java','utf8');
 assert.ok(launcher.includes('HOST="'+host+'"'));
 assert.ok(!launcher.includes('chatgpt.site'));
 for(const name of ['MessageService','UpdateActivity'])assert.ok(readFileSync('android/'+name+'.java','utf8').includes('Launcher.HOME+'));
 assert.equal(audioOrigin(23,url,'/'),true);
 assert.equal(audioOrigin(22,old,'/'),true);
 assert.equal(audioOrigin(22,url,'/'),false);
 for(const other of [old,'http://'+host,url+'.example.org',url+':8080'])assert.equal(audioOrigin(23,other,'/'),false);
 assert.equal(audioOrigin(23,url,'/api'),false);
 assert.equal(audioOrigin(NaN,url,'/'),false);
});

import {inviteHandle,inviteLink,searchPages,firstUnread,searchMatch} from './heshlynk/inbox.js';
test('contact links put only a valid username into a fragment',()=>{
 const base='https://heshlynk.heshlynk.workers.dev';
 const link=new URL(inviteLink('jay_10',base));
 assert.equal(link.origin,base);assert.equal(link.pathname,'/');assert.equal(link.search,'');
 assert.equal(inviteHandle(link.hash),'jay_10');
 for(const bad of ['x','bad?peer=me','name#more','UPPER','_123','john/s','a'.repeat(25)]){
  assert.equal(inviteHandle('#add='+bad),'');
  assert.throws(()=>inviteLink(bad,base));
 }
});
test('in-chat filters combine type, local text, file names and checklist items',()=>{
 const check=(kind,data,query='',extra={})=>searchMatch({data,media:!!data.type,...extra},kind,query,m=>m.data.text||'File');
 assert.ok(check('links',{text:'See https://example.test'},'example'));
 assert.ok(check('photos',{type:'image/jpeg',name:'Trip.jpg'},'trip'));
 assert.ok(!check('photos',{type:'image/jpeg'},'',{onceonly:1}));
 assert.ok(check('files',{type:'application/pdf',name:'Class.pdf'},'class'));
 assert.ok(!check('files',{type:'audio/webm'}));
 assert.ok(check('voice',{type:'audio/webm'}));
 assert.ok(check('saved',{tasks:['Bring milk']},'milk',{saved:1}));
 assert.ok(!check('all',{name:'secret.jpg'},'secret',{onceonly:1}));
});
test('recent search results arrive first and stale chat pages cannot paint',async()=>{
 const recent=Array.from({length:36},(_,i)=>({id:42-i,at:100}));
 let current=true,shown=[];
 await searchPages(async cursor=>cursor?[{id:6}]:recent,()=>current,(page,more)=>shown.push([page[0].id,more]));
 assert.deepEqual(shown,[[42,true],[6,false]]);
 await searchPages(async()=>{current=false;return recent},()=>current,assert.fail);
 await assert.rejects(searchPages(async()=>recent,()=>true,()=>{}),/did not advance/);
});
test('new message break ignores calls, sent messages and unknown older boundaries',()=>{
 const list=[{id:5,author:'b'},{id:4,caller:'b'},{id:3,author:'a'},{id:2,author:'b'}];
 assert.equal(firstUnread(list,'a',2),2);
 assert.equal(firstUnread(list,'a',0),undefined);
 assert.equal(firstUnread(list,'a',3),undefined);
});

import {portraitPosition} from './heshlynk/portrait.js';
test('profile zoom keeps the entire circular window inside the photo',()=>{
 for(const size of [226,360,835]){
  for(const scale of [1,1.35,2.25,4,6]){
   for(const [dx,dy] of [[0,0],[900,-900],[-1600,800],[0,-2000]]){
    const p=portraitPosition(size,scale,dx,dy);
    assert.ok(Math.hypot(p.x,p.y)+size/2<=size*p.scale/2+1e-8);
   }
  }
 }
 assert.deepEqual(portraitPosition(400,2,80,-60),{scale:2,x:80,y:-60});
});

import {originalPhoto,photoType} from './heshlynk/media.js';
test('photo review keeps original bytes up to the upload cap and excludes active formats',()=>{
 for(const type of ['image/jpeg','image/png','image/webp','image/gif','image/avif','image/bmp']){
  assert.ok(originalPhoto({type,size:5242880}));
  assert.ok(!originalPhoto({type,size:5242881}));
 }
 for(const type of ['image/svg+xml','text/html','application/pdf','image/jpeg;evil'])assert.ok(!photoType(type));
});
test('single emoji reactions persist on each side and reject text or multiple emoji',async()=>{
 const {a,b,ab,ba}=await pairUp();
 const {id}=await req('send',{...ab,body:'A'.repeat(64)},a);
 const side=a.id<b.id?'ra':'rb',other=side==='ra'?'rb':'ra';
 await req('react',{...ba,id,value:'🇮🇳'},b);
 for(const value of ['🔥','👩🏽‍💻','👨‍👩‍👧‍👦','1️⃣','❤️‍🔥','🫶🏿','']){
  await req('react',{...ab,id,value},a);
  const row=(await req('history',ba,b)).data.find(r=>r.id===id);
  assert.equal(row[side],value);assert.equal(row[other],'🇮🇳');
 }
 for(const value of ['hello','🔥🔥','1','🚀 abc',null,{}])await req('react',{...ab,id,value},a,400);
});

test('Android route reset cancels pending work and ignores late callbacks',async()=>{
 const sent=[];
 let trusted=true;
 const bridge=audioBridge(s=>sent.push(s),()=>trusted,24);
 const pending=bridge.api.setRoute('3');
 const reset=bridge.api.reset();
 await assert.rejects(pending,/ended/);
 assert.deepEqual(sent,['audio:1:3','audio:2:reset']);
 bridge.receive('audio:1:ok');bridge.receive('audio:2:ok');
 assert.equal(await reset,'ok');
 trusted=false;await assert.rejects(bridge.api.reset(),/Unavailable/);
 assert.equal(sent.length,2);
 await audioBridge(()=>assert.fail('Legacy shell received reset'),()=>true,23).api.reset();
});
test('Android 2.4 isolates routing, foreground service, PiP and proximity cleanup',()=>{
 const java=name=>readFileSync('android/'+name+'.java','utf8');
 const launcher=java('Launcher'),audio=java('CallAudio'),service=java('CallService');
 assert.doesNotMatch(launcher,/addJavascriptInterface/);
 assert.match(launcher,/port!=channel\|\|!inside\(\)/);
 assert.match(launcher,/waitingVideoConnected&&live&&videoCall/);
 assert.match(launcher,/waitingVideoConnected=false;\s*if\(connectedVideo\)autoPip\(false\)/);
 assert.ok(launcher.includes('stopService(new Intent(this,CallService.class))'));
 assert.match(service,/FOREGROUND_SERVICE_TYPE_MICROPHONE\|\(video\?ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA:0\)/);
 assert.match(audio,/if\(ear&&!sco\)/);
 assert.match(audio,/clearCommunicationDevice\(\)/);
 assert.equal(audioOrigin(24,'https://heshlynk.heshlynk.workers.dev','/'),true);
});

test('Android 12+ confirms the actual route and cleans up its listener on reset',()=>{
 const src=readFileSync('android/CallAudio.java','utf8');
 assert.ok(src.includes('audio.addOnCommunicationDeviceChangedListener'));
 assert.ok(src.includes('device.getId()==wanted'));
 assert.ok(src.includes('audio.removeOnCommunicationDeviceChangedListener'));
 assert.ok(src.includes('if(cancelSelection!=null)cancelSelection.run()'));
 const calls=readFileSync('heshlynk/calls.js','utf8');
 assert.match(calls,/HeshlynkAudio\?\.reset[\s\S]{0,80}nativeCall\?\.\('end'\)/);
});

import {fingerprint} from './heshlynk/crypto.js';
import {reportPayload} from './heshlynk/inbox.js';
test('contact invites bind both lookups and requests without exposing stranger keys',async()=>{
 const a=await account('north'),b=await account('south'),handle=b.handle,fp=await fingerprint(b.pub);
 const link=new URL(inviteLink(handle,origin,fp));
 assert.equal(inviteHandle(link.hash),handle);
 assert.equal(new URLSearchParams(link.hash.slice(1)).get('fp'),fp);
 assert.equal(parseContact(contactCode(handle,fp)),handle);
 const value=contactCode(handle,fp),q=matrix(value),n=q.getModuleCount(),w=(n+8)*5,rgba=new Uint8ClampedArray(w*w*4).fill(255);
 for(let y=0;y<n*5;y++)for(let x=0;x<n*5;x++)if(q.isDark(Math.floor(y/5),Math.floor(x/5))){
  const i=((y+20)*w+x+20)*4;rgba.fill(0,i,i+3);
 }
 assert.equal(decodeQR(rgba,w,w).data,value);
 assert.equal((await req('find',{handle},a)).person.pub,undefined);
 const wrong=await fingerprint(a.pub);
 assert.equal((await req('find',{handle,fingerprint:wrong},a,409)).error,'Security code does not match');
 await req('request',{peer:b.id,fingerprint:wrong},a,409);
 const p=(await req('find',{handle,fingerprint:fp},a)).person;
 assert.equal(p.pub,b.pub);
 const storage=pinStorage(),pins=await contactPins(a,storage);
 await assert.rejects(pins.bindInvite(p,wrong,true,true),/Security code does not match/);
 for(const flags of [[false,false],[false,true],[true,false]])assert.equal(await pins.bindInvite(p,fp,...flags),false);
 assert.equal(await pins.bindInvite(p,fp,true,true),true);
 const reopened=await contactPins(a,storage);
 assert.equal(await reopened.verified(p),true);
 assert.equal(await reopened.verified({...p,pub:a.pub}),false);
 const replacement=await account('replacement');
 await reopened.observe({...p,state:'friend',pub:replacement.pub});
 await reopened.accept(reopened.issue(p.id));
 assert.equal(await reopened.verified({...p,pub:replacement.pub}),false);
 await req('request',{peer:b.id,fingerprint:fp},a);
});
test('user reports require authentication, opt-in and an eligible text, and can block',async()=>{
 const {a,b,ba}=await pairUp();
 const {id}=await req('send',{...ba,body:'t'.repeat(90)},b);
 const message={id,text:'single example',extra:'excluded'};
 const payload=reportPayload('user',b.id,'spam','',false,message,false);
 assert.ok(!JSON.stringify(payload).includes(message.text));
 await req('report',payload,undefined,401);
 await req('report',{...payload,note:'x'.repeat(501)},a,400);
 await req('report',{...payload,reason:'unknown'},a,400);
 await req('report',{...payload,attachment:message},a,400);
 await req('report',{...payload,attachment:{...message,id:id+1,consent:true}},a,403);
 await req('report',payload,a);
 assert.equal((await DB.prepare('SELECT message_text FROM abuse_reports').first()).message_text,null);
 const send=reportPayload('user',b.id,'scam','x'.repeat(500),true,message,true);
 assert.equal(send.attachment.extra,undefined);
 await req('report',send,a);
 const row=await DB.prepare('SELECT * FROM abuse_reports ORDER BY id DESC').first();
 assert.equal(row.message_author,b.id);assert.equal(row.message_text,message.text);
 await req('send',{...ba,body:'t'.repeat(90)},b,403);
});
test('report quota belongs to the authenticated reporter',async()=>{
 const {a,b}=await pairUp(),payload={kind:'user',target:b.id,reason:'other'};
 for(let i=0;i<10;i++)await req('report',payload,a);
 await req('report',payload,a,429);
 await req('report',{...payload,target:a.id},b);
});
test('group reports respect membership, join status, hidden posts and author',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar'),d=await account('spruce');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const plan=await createCircle('Study',[a,b,c],p=>channel(a,p)),{room}=plan;
 await req('circleCreate',plan,a);await req('circleJoin',{room},b);
 const owner=await unlockRoom((await req('circles',{},a)).rooms[0],a,p=>channel(a,p));
 const {seq}=await req('circleSend',await postBox(owner,a,'example'),a);
 const data=reportPayload('group',room,'harassment','',false,{id:seq,text:'example'},true);
 await req('report',data,d,403);await req('report',data,c,403);await req('report',data,a,403);
 await req('report',{...data,block:true},b,400);
 await DB.prepare('UPDATE circle_posts SET version=42 WHERE seq=?').bind(seq).run();
 await req('report',data,b,403);
 await DB.prepare('UPDATE circle_posts SET version=1 WHERE seq=?').bind(seq).run();
 await req('report',data,b);
 assert.equal((await DB.prepare('SELECT message_author FROM abuse_reports').first()).message_author,a.id);
 await req('circleHide',{room,seq},b);await req('report',data,b,403);
});
test('draft notice ships as static HTML with a stylesheet and no scripts',async()=>{
 const get=path=>worker.fetch(new Request(origin+path),{DB});
 const page=await get('/privacy.html');assert.equal(page.status,200);
 const html=await page.text();
 for(const phrase of ['Draft','notification tokens','Assistant questions are not end-to-end encrypted','Delete account and data'])assert.ok(html.includes(phrase));
 assert.doesNotMatch(html,/<script|<style| style=/i);
 assert.equal((await get('/privacy.css')).status,200);
});

import {parseInvite} from './heshlynk/inbox.js';
test('contact invitation retains its fingerprint when navigation clears the fragment',()=>{
 const fp='Z'.repeat(43),url=new URL(inviteLink('jules',origin,fp));
 const saved=parseInvite(url.hash);
 url.hash='';
 assert.deepEqual(saved,{handle:'jules',fp});
 assert.deepEqual(parseInvite('#add=jules'),{handle:'jules',fp:''});
 for(const tail of ['','short',fp+'&fp='+fp,fp+'!'])assert.equal(parseInvite('#add=jules&fp='+tail),null);
});

test('a text marker cannot put a ringing phone back into a 20 second wait',async()=>{
 const {a,b,ab}=await pairUp(),proof='j'.repeat(43);
 await req('enableNative',{proof},b);
 const call=await backgroundRequest('call',{...ab,data:'a'.repeat(100)},a);
 await backgroundRequest('send',{...ab,body:'b'.repeat(100)},a);
 const {marker}=await req('alertInbox',{proof,ringState:true});
 assert.match(marker,/^message:/);
 const start=Date.now();
 const frame=await req('alertInbox',{proof,ringState:true,since:marker,wait:true,previews:true});
 assert.equal(frame.ring,call.id);assert.equal(frame.quiet,false);
 assert.ok(Date.now()-start<3900);
});
test('deferred group reads acknowledge only the rendered page while legacy clients still mark reads',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const plan=await createCircle('Study',[a,b,c],p=>channel(a,p)),{room}=plan;
 await req('circleCreate',plan,a);await req('circleJoin',{room},b);
 const list=async u=>(await req('circles',{},u)).rooms[0];
 const owner=await unlockRoom(await list(a),a,p=>channel(a,p));
 const send=async text=>(await req('circleSend',await postBox(owner,a,text),a)).seq;
 const poll=(params={})=>req('circleHistory',{room,deferSeen:true,...params},b);
 const first=await send('first');
 assert.equal((await poll()).data[0].seq,first);
 assert.equal((await list(b)).unread,1);
 const next=await send('while scrolled up');
 assert.equal((await poll({after:first,seenThrough:first})).data[0].seq,next);
 assert.equal((await list(b)).seen,first);
 assert.equal((await list(b)).unread,1);
 await poll({before:next+1});
 assert.equal((await req('sync',{groups:true},b)).groupNews,true);
 await poll({after:next,seenThrough:next});
 await poll({seenThrough:first});
 assert.equal((await list(b)).seen,next);
 assert.equal((await req('sync',{groups:true},b)).groupNews,false);
 const latest=await send('legacy');
 await req('circleHistory',{room},b);
 assert.equal((await list(b)).seen,latest);
});
test('group read receipts reject bad values and cannot advance past unavailable posts',async()=>{
 const {a,b}=await pairUp(),c=await account('cedar'),d=await account('spruce');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const create=async title=>{
  const plan=await createCircle(title,[a,b,c],p=>channel(a,p)),{room}=plan;
  await req('circleCreate',plan,a);await req('circleJoin',{room},b);
  return unlockRoom((await req('circles',{},a)).rooms.find(x=>x.id===room),a,p=>channel(a,p));
 };
 const one=await create('Study'),two=await create('Friends'),room=one.id;
 const send=async owner=>(await req('circleSend',await postBox(owner,a,'example'),a)).seq;
 const first=await send(one),hidden=await send(one),expired=await send(one),missingKey=await send(one),different=await send(two);
 const params={room,deferSeen:true,seenThrough:first};
 await req('circleHistory',params,undefined,401);
 for(const person of [c,d])await req('circleHistory',params,person,403);
 for(const bad of [{deferSeen:'true'},{deferSeen:false},{seenThrough:0},{seenThrough:1.5},{seenThrough:String(first)}])
  await req('circleHistory',{...params,...bad},b,400);
 await req('circleHide',{room,seq:hidden},b);
 await DB.prepare('UPDATE circle_posts SET expires=1 WHERE seq=?').bind(expired).run();
 await DB.prepare('UPDATE circle_posts SET version=42 WHERE seq=?').bind(missingKey).run();
 for(const seenThrough of [hidden,expired,missingKey,different,different+500])
  await req('circleHistory',{...params,seenThrough},b);
 const row=(await req('circles',{},b)).rooms.find(x=>x.id===room);
 assert.equal(row.seen,0);assert.equal(row.unread,1);
});

import {gatherRoutes} from './heshlynk/calls.js';
test('native inbox wakes a parked request for a message and a call within one short check',async()=>{
 const {a,b,ab}=await pairUp(),proof='5'.repeat(43);
 await req('enableNative',{proof},b);
 let {marker}=await req('alertInbox',{proof,ringState:true});
 for(const op of ['send','call']){
  const start=Date.now(),waiting=req('alertInbox',{proof,ringState:true,wait:true,since:marker});
  await new Promise(resolve=>setTimeout(resolve,85));
  const posted=await backgroundRequest(op,{...ab,body:'m'.repeat(100),data:'c'.repeat(100)},a);
  const frame=await waiting;
  assert.ok(Date.now()-start<2900);
  assert.notEqual(frame.marker,marker);marker=frame.marker;
  if(op==='call')assert.equal(frame.ring,posted.id);
  else assert.equal(frame.packets[0].id,posted.id);
 }
});
test('only the caller can wait for an answer and no SDP travels over the wake-up path',async()=>{
 const {a,b,ab,ba}=await pairUp();
 const {id:call}=await backgroundRequest('call',{...ab,data:'a'.repeat(100)},a);
 await req('signal',{...ba,call,action:'wait'},b,403);
 const waiting=req('signal',{...ab,call,action:'wait'},a);
 await new Promise(resolve=>setTimeout(resolve,50));
 await req('signal',{...ba,call,action:'answer',data:'b'.repeat(100)},b);
 assert.deepEqual(await waiting,{status:'active'});
 await req('signal',{...ba,call,action:'end'},b);
 assert.deepEqual(await req('signal',{...ab,call,action:'wait'},a),{status:'ended'});
});
test('pooled routes start promptly and a configured relay gets time to arrive',async()=>{
 const direct={localDescription:{sdp:'a=candidate:1 1 udp 123 192.0.2.1 3478 typ srflx'}};
 const start=Date.now();
 await gatherRoutes(direct,[{urls:'stun:example.org'}]);
 assert.ok(Date.now()-start<1500);
 let done=false;
 const pc={...direct};
 const pending=gatherRoutes(pc,[{urls:['turn:example.org']}]).then(()=>done=true);
 await new Promise(resolve=>setTimeout(resolve,260));
 assert.equal(done,false);
 pc.onicecandidate({candidate:{type:'relay'}});
 await pending;assert.equal(pc.onicecandidate,null);
});
test('background call delivery uses a bounded ringtone player, boot opt-in and a private wake-up',()=>{
 const service=readFileSync('android/MessageService.java','utf8'),launcher=readFileSync('android/Launcher.java','utf8');
 for(const value of ['tone=incomingTone(this)','if(!tone.isPlaying())tone.play()','tone.stop()','getCurrentInterruptionFilter','timer.postDelayed(expireRing','ACTION_MY_PACKAGE_REPLACED','ACTION_BOOT_COMPLETED','s.timer.post(s::stopRing)','player.quitSafely()'])assert.ok(service.includes(value),value);
 assert.match(launcher,/a\.inside\(\)\)a\.notifyPage\(a\.channel,"inbox:changed"\)/);
});

test('a background ring test is one-shot, silent during quiet settings and never creates a call',async()=>{
 const b=await account('testring'),proof='Z'.repeat(43);
 await req('enableNative',{proof},b);
 const inbox=since=>req('alertInbox',{proof,since,ringState:true});
 const {marker}=await inbox('initial');
 await req('profile',{patch:true,prefs:{sound:false}},b);
 await req('testAlert',{ringTest:true},b,400);
 await req('profile',{patch:true,prefs:{sound:true}},b);
 const result=await backgroundRequest('testAlert',{ringTest:true},b);
 assert.equal(result.ringTest,true);
 const frame=await inbox(marker);
 assert.equal(frame.testRing,true);assert.equal(frame.call,false);assert.equal(frame.ring,'');
 assert.equal((await inbox(frame.marker)).testRing,undefined);
 assert.deepEqual((await req('sync',{},b)).calls,[]);
});

test('distributed failures require both proof and a linked login code without revealing account existence',async()=>{
 const a=await account('stepowner'),before=globalThis.fetch;
 const env={DB,MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-key',OTP_SECRET:'test-only-'.repeat(5)};
 let otp;
 const attempt=async(email,ip,proof,code)=>{
  const r=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.'+ip},body:JSON.stringify({op:'login',email,proof,otp:code})}),env);
  return [r.status,await r.json()];
 };
 try{
  globalThis.fetch=async(url,init)=>{otp=JSON.parse(init.body).text.match(/\d{8}/)[0];return Response.json({})};
  const absent='nobody@example.test',wrong='a'.repeat(43);
  for(let n=1;n<=12;n++){
   const real=await attempt(a.email,n,wrong);
   assert.equal(real[0],401);assert.deepEqual(real,await attempt(absent,n,wrong));
  }
  await req('login',{email:a.email,proof:a.proof},null,429);
  const check=await attempt(a.email,80,a.proof);
  assert.equal(check[1].stepUp,true);assert.deepEqual(check,await attempt(absent,81,wrong));
  await req('mailCode',{email:a.email,login:true},null,200,env);
  assert.deepEqual(await attempt(a.email,82,wrong,otp),check);
  assert.deepEqual(await attempt(a.email,83,a.proof,otp),check);
  await req('mailCode',{email:a.email,login:true},null,200,env);
  assert.equal((await attempt(a.email,84,a.proof,otp))[1].me.id,a.id);
 }finally{globalThis.fetch=before}
});
test('sign-up verifies mailbox before disclosure, preserves a code on handle collision and separates campus quotas',async()=>{
 const a=await account('taken'),before=globalThis.fetch;
 const env={DB,MAIL_SIGNUP_IP_DAY:'60',MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-key',OTP_SECRET:'test-only-'.repeat(5)};
 let otp;
 try{
  globalThis.fetch=async(url,init)=>{otp=JSON.parse(init.body).text.match(/\d{8}/)[0];return Response.json({})};
  const email='newstudent@example.test';
  const payload={email,handle:a.handle,proof:a.proof,pub:a.pub,wrapped:'a'.repeat(100)};
  const first=await req('register',{...payload,email:a.email},null,400,env);
  assert.deepEqual(first,await req('register',payload,null,400,env));
  await req('mailCode',{email,signup:true},null,200,env);
  assert.match((await req('register',{...payload,otp},null,400,env)).error,/username/);
  assert.equal((await req('register',{...payload,handle:'newstudent',otp},null,200,env)).me.verified,true);
  for(let n=1;n<60;n++)await req('mailCode',{email:'campus'+n+'@example.test',signup:true},null,200,env);
  await req('mailCode',{email:'other@example.test',signup:true},null,429,env);
 }finally{globalThis.fetch=before}
});

import {protect,revealValue,sortBoard,sealAttachment,readAttachment} from './heshlynk/classroom.js';
import {avoidControls} from './heshlynk/call-window.js';
import {guardRelease} from './heshlynk/gestures.js';
test('mini moves clear of top buttons, side controls and composer at narrow widths',()=>{
 const area={left:8,top:32,right:382,bottom:640};
 const blocks=[{left:0,top:28,right:390,bottom:90,width:390,height:62},{left:244,right:380,top:98,bottom:150,width:136,height:52}];
 const result=avoidControls(area,120,138,{x:262,y:32},blocks);
 assert.ok(result.y>90&&result.y+138<=640&&(result.y>150||result.x+120<244));
});
test('a held pointer cannot click the new sheet on release but a new touch works',()=>{
 const handlers={},doc={addEventListener:(type,fn)=>handlers[type]=fn,removeEventListener:type=>delete handlers[type]};
 guardRelease(doc);
 let stopped=false;
 handlers.click({detail:1,preventDefault(){},stopImmediatePropagation(){stopped=true}});
 assert.equal(stopped,true);guardRelease(doc);handlers.pointerdown();assert.equal(handlers.click,undefined);
});
async function classroomFixture(){
 const {a,b}=await pairUp(),c=await account('dev'),outsider=await account('outsider');
 await req('request',{peer:c.id},a);await req('respond',{peer:a.id,accept:true},c);
 const plan=await createCircle('Seminar',[a,b,c],p=>channel(a,p)),room=plan.room;
 await req('circleCreate',plan,a);
 for(const person of [b,c])await req('circleJoin',{room},person);
 const group=await unlockRoom((await req('circles',{},a)).rooms[0],a,p=>channel(a,p));
 return {a,b,c,outsider,room,group};
}
test('Class Board keeps confidential dates and text, author/owner controls, deletion, expiry and membership boundaries',async()=>{
 const {a,b,c,outsider,room,group}=await classroomFixture();
 const {seq}=await req('circleSend',await postBox(group,a,'semester project'),a);
 const entry={kind:'Deadline',text:'semester project',date:'2030-01-01'};
 const box=await protect(group,seq,b.id,'board',entry);
 await req('boardList',{room},outsider,403);
 await req('boardAdd',{...box,seq:0},b,400);
 await req('boardPolicy',{room,ownerOnly:true},c,403);
 await req('boardPolicy',{room,ownerOnly:true},a);
 await req('boardAdd',box,b,403);
 await req('boardPolicy',{room,ownerOnly:false},a);
 await req('boardAdd',box,b);
 const list=await req('boardList',{room},c);
 assert.equal(list.entries.length,1);
 assert.ok(!JSON.stringify(list).includes('semester project')&&!JSON.stringify(list).includes(entry.date));
 assert.deepEqual(await revealValue(group,list.entries[0],'board'),entry);
 await assert.rejects(revealValue(group,{...list.entries[0],author:a.id},'board'));
 await req('boardRemove',{room,seq},c,403);
 await req('boardRemove',{room,seq},a);
 await req('boardAdd',box,b);await req('boardRemove',{room,seq},b);
 await req('boardAdd',box,b);
 await req('circleHide',{room,seq},c);
 assert.equal((await req('boardList',{room},c)).entries.length,0);
 assert.equal((await req('boardList',{room},b)).entries.length,1);
 await req('circleDelete',{room,seq},a);
 assert.equal((await req('boardList',{room},b)).entries.length,0);
 const next=await req('circleSend',await postBox(group,a,'test expiry'),a);
 await req('boardAdd',await protect(group,next.seq,a.id,'board',entry),a);
 DB.prepare('UPDATE circle_posts SET expires=1 WHERE seq=?').bind(next.seq).run();
 assert.equal((await req('boardList',{room},b)).entries.length,0);
 const items=[{kind:'Notes',created:7},{kind:'Deadline',date:'2025-01-01',created:4},entry,{...entry,date:'2028-02-01'}];
 assert.deepEqual(sortBoard(items,'2027-01-01').slice(0,2).map(e=>e.date),['2028-02-01','2030-01-01']);
});
test('encrypted group files and reactions survive retries, exclude outsiders and keep bytes until the final recipient',async()=>{
 const {a,b,c,outsider,room,group}=await classroomFixture();
 const file=new Blob(['confidential bytes'],{type:'image/png'}),nonce=crypto.randomUUID();
 const meta={name:'notes.png',type:file.type,size:file.size};
 const data=await postBox(group,a,{text:'handout',file:meta},nonce);
 data.file=await sealAttachment(group,a.id,nonce,file);
 const sent=await req('circleSend',data,a),seq=sent.seq;
 assert.deepEqual(sent,await req('circleSend',data,a));
 await req('circleFile',{room,seq},outsider,403);
 const reaction=await protect(group,seq,b.id,'reaction','👍');
 await req('circleReact',reaction,b);
 await req('circleReact',reaction,outsider,403);
 await req('circleReact',{...reaction,body:'bad'},b,400);
 const history=await req('circleHistory',{room,reactions:[]},c);
 assert.equal(await revealValue(group,history.reactions[0],'reaction'),'👍');
 assert.ok(!JSON.stringify(history).includes('handout')&&!JSON.stringify(history).includes('👍'));
 await req('circleEdit',{room,seq,version:1,body:data.body},a,403);
 await req('circleReact',{...reaction,body:null},b);
 assert.deepEqual((await req('circleHistory',{room,reactions:[seq]},c)).reactions,[]);
 for(const receiver of [b,c]){
  const {file:wire}=await req('circleFile',{room,seq},receiver);
  const blob=await readAttachment(group,history.data[0],wire,meta);
  assert.equal(await blob.text(),'confidential bytes');
  await req('circleAck',{room,seq},receiver);
 }
 await req('circleFile',{room,seq},b,410);
 await req('circleHide',{room,seq},c);
 await req('circleReact',reaction,c,403);
 await req('circleFile',{room,seq},c,403);
 await req('circleDelete',{room,seq},a);
 assert.equal(DB.prepare('SELECT count(*) n FROM circle_parts').first().n,0);
 await assert.rejects(sealAttachment(group,a.id,nonce,{size:5242881}),/5 MiB/);
});


test('group object relay retains one encrypted copy, including at the 5 MiB boundary, and releases after acknowledgments',async()=>{
 const {a,b,c,room,group}=await classroomFixture();
 const objects=new Map();
 const env={BUCKET:{
  async put(key,bytes){objects.set(key,bytes);return {size:bytes.length}},
  async get(key){const data=objects.get(key);return data&&{size:data.length,arrayBuffer:async()=>data.buffer}},
  async delete(keys){for(const key of keys)objects.delete(key)}
 }};
 const file=new Blob([new Uint8Array(5242880)],{type:'audio/webm'}),nonce=crypto.randomUUID();
 const meta={name:'Voice message',type:file.type,size:file.size,voice:true};
 const data=await postBox(group,a,{text:'Voice message',file:meta},nonce);
 data.file=await sealAttachment(group,a.id,nonce,file);
 const {seq}=await req('circleSend',data,a,200,env);
 assert.equal(objects.size,1);
 const history=await req('circleHistory',{room},b);
 const {file:wire}=await req('circleFile',{room,seq},b,200,env);
 assert.equal((await readAttachment(group,history.data[0],wire,meta)).size,5242880);
 await req('circleAck',{room,seq},b,200,env);
 assert.equal(objects.size,1);
 await req('circleAck',{room,seq},c,200,env);
 assert.equal(DB.prepare('SELECT count(*) n FROM file_relay WHERE post IS NOT NULL').first().n,0);
});
test('shared network permits 100 registration attempts and daily email cap applies across networks',async()=>{
 for(let n=0;n<100;n++)await req('register',{email:'student@example.test',handle:'?'},null,400);
 await req('register',{email:'student@example.test',handle:'?'},null,429);
 const before=globalThis.fetch,env={DB,MAIL_SIGNUP_IP_DAY:'60',MAIL_SIGNUP_DAY:'90',MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-key',OTP_SECRET:'test-only-'.repeat(5)};
 try{
  globalThis.fetch=async()=>Response.json({});
  for(let i=0;i<91;i++){
   const r=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.'+(i%2)},body:JSON.stringify({op:'mailCode',email:'s'+i+'@example.test',signup:true})}),env);
   assert.equal(r.status,i===90?429:200);
  }
 }finally{globalThis.fetch=before}
});

import {inboxRows} from './heshlynk/inbox.js';
import {inboxGroups} from './heshlynk/groups.js';
import {translator,languages,translationToggle,originalText} from './heshlynk/translation.js';
import {t as translateUI} from './heshlynk/i18n.js';

test('sign-up exhaustion does not block reset or login and unknown accounts never consume their budget',async()=>{
 const a=await account('mailuser'),before=globalThis.fetch,sent=[];
 const env={MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-key',OTP_SECRET:'fake-only-'.repeat(5),MAIL_SIGNUP_DAY:'1',MAIL_ACCOUNT_DAY:'2'};
 try{
  globalThis.fetch=async(url,init)=>{sent.push(JSON.parse(init.body));return Response.json({})};
  await req('mailCode',{signup:true,email:'one@example.test'},null,200,env);
  await req('mailCode',{signup:true,email:'two@example.test'},null,429,env);
  for(const login of [true,false]){
   const missing=await req('mailCode',{email:'unknown@example.test',login},null,200,env);
   const known=await req('mailCode',{email:a.email,login},null,200,env);
   assert.deepEqual(known,missing);
  }
  assert.deepEqual(sent.map(m=>m.to[0]),['one@example.test',a.email,a.email]);
  assert.match(sent[1].subject,/login/);assert.match(sent[2].subject,/reset/);
  assert.deepEqual(await req('mailCode',{email:a.email},null,200,env),await req('mailCode',{email:'unknown@example.test'},null,200,env));
  assert.equal(sent.length,3);
 }finally{globalThis.fetch=before}
});
test('default daily signup IP cap stops at 40 and does not consume a second network’s allowance',async()=>{
 const env={DB,MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-key',OTP_SECRET:'fake-only-'.repeat(5)},before=globalThis.fetch;
 let sent=0;
 try{
  globalThis.fetch=async()=>{sent++;return Response.json({})};
  for(let i=0;i<41;i++)await req('mailCode',{email:'u'+i+'@example.test',signup:true},null,i===40?429:200,env);
  const r=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.15'},body:JSON.stringify({op:'mailCode',email:'another@example.test',signup:true})}),env);
  assert.equal(r.status,200);assert.equal(sent,41);
 }finally{globalThis.fetch=before}
});
test('mixed inbox decrypts joined group names, orders by activity, and reflects per-member hidden and unread state',async()=>{
 const {a,b,room,group}=await classroomFixture();
 const sync=async person=>(await req('sync',{groups:true,groupRows:true},person)).rooms;
 const {seq}=await req('circleSend',await postBox(group,a,'class update'),a);
 const entries=await sync(b);
 const rows=await inboxGroups([...entries,{...entries[0],joined:0}],[],b,p=>channel(b,p));
 assert.equal(rows.length,1);assert.equal(rows[0].name,'Seminar');assert.equal(rows[0].unread,1);
 const now=rows[0].activity;
 assert.ok(now>1000000000000);
 const dm=[{id:'late',latest:now-1,unread:2},{id:'call',recentCall:now+1,unread:1}];
 for(const view of [0,1])assert.deepEqual(inboxRows(dm,rows,view).map(p=>p.id),['call',room,'late']);
 assert.equal(inboxRows([],rows,0,'semin').length,1);
 assert.equal(inboxRows([],rows,0,'missing').length,0);
 assert.equal(inboxRows([],rows,3).length,0);
 await req('circleHide',{room,seq},b);
 const after=await inboxGroups(await sync(b),rows,b,p=>channel(b,p));
 assert.equal(after[0].unread,0);assert.equal(after[0].latest,null);
 assert.equal(inboxRows([],after,1).length,0);assert.equal((await sync(a))[0].latest,seq);
});
test('on-device translation preserves links, original and quotes inside the encrypted group body',async()=>{
 assert.deepEqual(Object.keys(languages).sort(),['de','en','es','hi','id','ne']);
 const pair={from:'en',to:'id'},inputs=[];
 const engine=translator({browser:()=>({availability:async()=> 'available',create:async opts=>{
  assert.deepEqual(opts,{sourceLanguage:'en',targetLanguage:'id'});
  return {translate:async s=>{inputs.push(s);return 'Selamat pagi'}};
 }})});
 await engine.check(pair);
 const original='Good morning @alex\nhttps://example.test/a';
 const value=await engine.convert({text:original,reply:{seq:1}},pair);
 assert.equal(value.text,'Selamat pagi @alex\nhttps://example.test/a');
 assert.deepEqual(inputs,['Good morning']);assert.equal(originalText(value),original);
 const {a,b,room,group}=await classroomFixture();
 const sealed=await postBox(group,a,value);
 assert.ok(!JSON.stringify(sealed).includes('Good morning'));
 await req('circleSend',sealed,a);
 const post=(await req('circleHistory',{room},b)).data[0];
 assert.deepEqual(await postContent(group,post),value);
 const body={after(x){this.action=x}},button=(_,onclick)=>({onclick,setAttribute(){}});
 translationToggle(value,body,button);
 body.action.onclick();assert.equal(body.textContent,original);
 body.action.onclick();assert.equal(body.textContent,value.text);
 assert.deepEqual(await engine.convert(value,null),{text:value.text,reply:value.reply});
 await assert.rejects(translator({browser:()=>null}).convert(value,pair));
 const native=translator({native:()=>async(from,to,text)=>from+to+text});
 assert.equal((await native.convert({text:'test'},pair)).text,'enidtest');
});
test('Indonesian and English interface labels do not alter unknown content',()=>{
 assert.equal(translateUI('Settings','id'),'Pengaturan');
 assert.equal(translateUI('Settings','en'),'Settings');
 assert.equal(translateUI('Class Board','id'),'Papan kelas');
 assert.equal(translateUI('Personal text','id'),'Personal text');
 assert.equal(translateUI('constructor','id'),'constructor');
});

test('translation in a direct chat encrypts both texts and only the repaired pair is used after a device failure',async()=>{
 const {a,b}=await pairUp();
 const offers=[];
 const pair={from:'en',to:'de'};
 const engine=translator({browser:()=>({
  availability:async options=>options.targetLanguage==='ne'?'unavailable':'available',
  create:async options=>{
   offers.push(options.targetLanguage);
   return {translate:async text=>text==='Good evening'?'Guten Abend':''};
  }
 })});
 await assert.rejects(engine.check({...pair,to:'ne'}));
 await assert.rejects(engine.check({from:'de',to:'de'}));
 const draft={text:'Good evening'};
 await assert.rejects(engine.convert({text:'No result'},pair));
 const value=await engine.convert(draft,pair);
 assert.deepEqual(offers,['de']);
 assert.deepEqual(draft,{text:'Good evening'});
 const context='letter/'+a.id,body=await seal((await channel(a,b)).key,context,value);
 await req('send',{peer:b.id,body},a);
 const history=await req('history',{peer:a.id},b);
 for(const text of ['Good evening','Guten Abend'])assert.equal(JSON.stringify(history).includes(text),false);
 const received=await read((await channel(b,a)).key,context,history.data[0].body);
 assert.deepEqual(received,{text:'Guten Abend',original:'Good evening',...pair});
});
test('mail code limits respect worker overrides and deferred account delivery hides errors',async()=>{
 const a=await account('recovery'),before=globalThis.fetch,queue=[],seen=[];
 const env={DB,MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-key',OTP_SECRET:'fake-only-'.repeat(5),MAIL_ADDRESS_10MIN:'1',MAIL_SIGNUP_IP_DAY:'0'};
 const submit=async email=>{
  const res=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({op:'mailCode',email})}),env,{waitUntil:p=>queue.push(p)});
  return [res.status,await res.json()];
 };
 try{
  globalThis.fetch=async(url,init)=>{seen.push(JSON.parse(init.body).to[0]);throw Error('Provider offline')};
  await req('mailCode',{email:'new@example.test',signup:true},null,429,env);
  const missing='unknown@example.test';
  assert.deepEqual(await submit(a.email),await submit(missing));
  await Promise.all(queue);assert.deepEqual(seen,[a.email]);
  const limited=await submit(a.email);assert.equal(limited[0],429);
  assert.equal((await submit(missing))[0],429);
 }finally{globalThis.fetch=before}
});

test('background notification language is local, origin-checked and falls back to English',async()=>{
 const events={},notices=[],prefs=new Map(),self={location:{origin},addEventListener:(name,fn)=>events[name]=fn,
  registration:{pushManager:{getSubscription:async()=>null},showNotification:(title,n)=>notices.push(n.body)}};
 const caches={open:async()=>({put:(k,v)=>prefs.set(k,v),match:async k=>prefs.get(k)?.clone()})};
 runInNewContext(readFileSync('heshlynk/sw.js','utf8'),{self,caches,Response,importScripts:()=>{}});
 let pending;
 const waitUntil=p=>pending=p;
 const notify=async()=>{events.push({waitUntil});await pending};
 events.message({origin:'https://other.example',data:'ui:id',waitUntil});await notify();
 events.message({origin,data:'ui:id',waitUntil});await pending;await notify();
 events.message({origin,data:'ui:en',waitUntil});await pending;await notify();
 assert.deepEqual(notices,['New activity in Heshlynk','Aktivitas baru di Heshlynk','New activity in Heshlynk']);
});

import {fileLimit,sealUpload,readUpload,transfer} from './heshlynk/transfers.js';
import {sealGroupUpload} from './heshlynk/classroom.js';
test('50 MiB direct and group transfers preserve every byte and release the relay after delivery',async()=>{
 const {a,b,c,outsider,group,room}=await classroomFixture(),BUCKET=mockR2();
 const sendAs=user=>(op,args)=>req(op,args,user,200,{BUCKET});
 const bytes=new Uint8Array(50*1024*1024);
 for(let i=0;i<bytes.length;i++)bytes[i]=(i*173+(i>>>19))%256;
 const file=new Blob([bytes],{type:'image/png'}),ctx='file/'+crypto.randomUUID();
 const {key}=await channel(a,b),other=await channel(b,a);
 const packet={peer:b.id,nonce:crypto.randomUUID(),body:'x'.repeat(78),file:await sealUpload(key,ctx,file)};
 const posted=await transfer(sendAs(a),'send',packet);
 assert.equal(BUCKET.objects.size,17);
 assert.equal((await transfer(sendAs(a),'send',packet)).id,posted.id);
 const request={peer:a.id,id:posted.id};
 await req('file',{...request,part:17},b,400,{BUCKET});
 const result=await transfer(sendAs(b),'file',request);
 const received=await readUpload((name,body)=>read(other.key,name,body),ctx,result.file,file.type);
 assert.equal(received.type,file.type);
 assert.ok(Buffer.from(await received.arrayBuffer()).equals(bytes));
 await sendAs(b)('ack',request);
 assert.equal(BUCKET.objects.size,0);
 const nonce=crypto.randomUUID(),meta={name:'Photo.png',type:file.type,size:file.size};
 const post=await postBox(group,a,{text:'Photo',file:meta},nonce);
 post.file=await sealGroupUpload(group,a.id,nonce,file);
 const {seq}=await transfer(sendAs(a),'circleSend',post);
 const history=await req('circleHistory',{room},b);
 await req('circleFile',{room,seq,part:0},outsider,403,{BUCKET});
 const wire=await transfer(sendAs(b),'circleFile',{room,seq});
 const decrypted=await readAttachment(group,history.data[0],wire.file,meta);
 assert.ok(Buffer.from(await decrypted.arrayBuffer()).equals(bytes));
 await sendAs(b)('circleAck',{room,seq});
 assert.equal(BUCKET.objects.size,17);
 await sendAs(c)('circleAck',{room,seq});
 await worker.scheduled(null,{DB,BUCKET});
 assert.equal(BUCKET.objects.size,0);
 assert.equal(fileLimit,500*1024*1024);
 await assert.rejects(sealUpload(key,ctx,{size:fileLimit+1}),/500 MiB/);
 await assert.rejects(sealGroupUpload(group,a.id,nonce,{size:fileLimit+1}),/500 MiB/);
});
test('large photo retry, unclaimed part ownership, limits, authentication and view-once final claim',async()=>{
 const {a,b,ab,ba}=await pairUp(),BUCKET=mockR2(),env={BUCKET};
 const {key}=await channel(a,b),ctx='photo',file=new Blob([new Uint8Array(5242881)]);
 const box=await sealUpload(key,ctx,file),body='q'.repeat(80),nonce=crypto.randomUUID();
 const data={...ab,body,nonce,file:box,once:true};
 await req('send',{...ab,body,nonce,file:'q'.repeat(100),uploadSize:fileLimit+1,uploadPart:0},a,400,env);
 let first=0,fail=true;
 const send=async(op,q)=>{
  if(q.uploadPart===0)first++;
  if(q.uploadPart===1&&fail){fail=false;throw Error('Interrupted')}
  if(q.file.keys){
   await req(op,{...q,...ba},b,409,env);
   await req(op,{...q,file:{size:file.size,keys:q.file.keys.toReversed()}},a,409,env);
   await req(op,{...q,file:{size:file.size,keys:Array(2).fill(q.file.keys[0])}},a,400,env);
  }
  return req(op,q,a,200,env);
 };
 await assert.rejects(transfer(send,'send',data),/Interrupted/);
 assert.equal((await req('history',ba,b)).data.length,0);
 const {id}=await transfer(send,'send',data);
 assert.equal(first,1);
 const get=(op,x)=>req(op,x,b,200,env);
 await get('file',{...ba,id,part:0});
 assert.equal(BUCKET.objects.size,2);
 const result=await transfer(get,'file',{...ba,id});
 assert.equal(BUCKET.objects.size,0);
 const decrypt=(name,value)=>read(key,name,value);
 assert.equal((await readUpload(decrypt,ctx,result.file)).size,file.size);
 await assert.rejects(readUpload(decrypt,'other',result.file));
 result.file.parts[0]=new Blob([new Uint8Array(box.parts[0].size)]);
 await assert.rejects(readUpload(decrypt,ctx,result.file));
 await req('file',{...ba,id,part:1},b,410,env);
});

test('public sign-up fails closed without mail while old accounts still work, and unverified login requires password then code',async()=>{
 const a=await account('legacylogin'),{email,proof}=a,env={requireMail:true};
 const login={email,proof},registration={email:'new@example.test',handle:'newuser',proof,pub:a.pub,wrapped:'x'.repeat(100)};
 await req('register',registration,null,503,env);
 assert.equal((await req('login',login,null,200,env)).me.verified,false);
 const before=globalThis.fetch;let otp;
 Object.assign(env,{RESEND_API_KEY:'test-only',MAIL_FROM:'test@example.test'});
 await req('register',registration,null,503,env);
 env.OTP_SECRET='test-only-'.repeat(5);
 const devices=()=>DB.prepare('SELECT count(*) n FROM devices WHERE owner=?').bind(a.id).first().n;
 const initial=devices();
 try{
  globalThis.fetch=async(url,init)=>{otp=JSON.parse(init.body).text.match(/\d{8}/)[0];return Response.json({id:'simulated'})};
  assert.equal((await req('login',{email,proof:'x'.repeat(43)},null,401,env)).stepUp,undefined);
  assert.equal((await req('login',login,null,401,env)).stepUp,true);
  assert.equal(otp,undefined);
  await req('mailCode',{email,signup:true},null,200,env);
  await req('login',{...login,otp},null,401,env);
  await req('mailCode',{email,login:true},null,200,env);
  assert.equal((await req('login',{...login,otp:otp==='00000000'?'11111111':'00000000'},null,401,env)).stepUp,true);
  assert.equal(devices(),initial);
  assert.ok((await req('login',{...login,otp},null,200,env)).me.verified);
  assert.ok((await req('login',login,null,200,env)).me.verified);
  assert.equal(devices(),initial+2);
  assert.equal(DB.prepare("SELECT count(*) n FROM service_keys WHERE id LIKE 'grant:otp:%'").first().n,1);
 }finally{globalThis.fetch=before}
});
test('username verification cannot consume another mailbox code',async()=>{
 const a=await account('olderone'),b=await account('oldertwo'),env={MAIL_FROM:'test@example.test',RESEND_API_KEY:'test-only',OTP_SECRET:'test-only-'.repeat(5)};
 const alias='b'.repeat(43),before=globalThis.fetch;
 await req('enableAlias',{proof:a.proof,alias},a);
 const login={handle:a.handle,proof:alias};
 let otp;
 try{
  globalThis.fetch=async(url,init)=>{otp=JSON.parse(init.body).text.match(/\d{8}/)[0];return Response.json({})};
  assert.equal((await req('login',login,null,401,env)).stepUp,true);
  await req('mailCode',{email:b.email,login:true},null,200,env);
  await req('login',{...login,challengeEmail:b.email,otp},null,401,env);
  assert.ok((await req('login',{email:b.email,proof:b.proof,otp},null,200,env)).me.verified);
  await req('mailCode',{email:a.email,login:true},null,200,env);
  assert.ok((await req('login',{...login,challengeEmail:a.email,otp},null,200,env)).me.verified);
 }finally{globalThis.fetch=before}
});
test('2 GiB sender cap includes staged pieces, preserves the shared ceiling and releases space on expiry',async()=>{
 const {a,b,ab}=await pairUp(),env={BUCKET:mockR2()},cap=2*1024**3;
 const put=(id,n)=>DB.prepare('INSERT INTO file_relay(object_key,owner,bytes,expires) VALUES(?,?,?,?)').bind('relay/'+crypto.randomUUID(),id,n,Date.now()+60000).run();
 put(a.id,cap-64);
 const data={...ab,body:'a'.repeat(66),file:'a'.repeat(100),nonce:crypto.randomUUID()};
 await req('send',data,a,429,env);
 const usage=await req('storage',{},a,200,env);
 assert.equal(usage.limit,cap);assert.equal(usage.used,cap-64);
 DB.prepare('DELETE FROM file_relay').run();
 put(b.id,cap);put('another',cap);
 await req('send',data,a,429,env);
 DB.prepare('UPDATE file_relay SET expires=1').run();
 const {id}=await req('send',data,a,200,env);
 await req('ack',{peer:a.id,id},b,200,env);
 assert.equal((await req('storage',{},a,200,env)).used,0);
});

import {appendBackupFile,backupBlob,backupIndex,backupFile} from './heshlynk/transfers.js';
test('binary chat backups preserve large attachments, authenticate each part and still read old JSON',async()=>{
 const make=()=>crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const chat=await make(),key=await make(),stream={parts:[],length:0},ctx='file/'+crypto.randomUUID();
 const file=new Blob([new Uint8Array(5242881),Uint8Array.of(32,99,53)]);
 const box=await sealUpload(chat,ctx,file);
 const meta=await appendBackupFile(stream,box,ctx,(name,data)=>read(chat,name,data),key);
 const second=await appendBackupFile(stream,box,ctx,(name,data)=>read(chat,name,data),key);
 const index={box:await seal(key,'backup',{meta,second})},out=backupBlob(index,stream);
 const parsed=await backupIndex(out),data=await read(key,'backup',parsed.index.box);
 assert.equal(data.second.offset,stream.length/2);
 const restore=(src,desc,k)=>readUpload((name,data)=>read(k,name,data),ctx,backupFile(src,desc));
 const copy=await restore(parsed.stream,data.second,key);
 assert.ok(Buffer.from(await copy.arrayBuffer()).equals(Buffer.from(await file.arrayBuffer())));
 await assert.rejects(restore(parsed.stream,data.meta,chat));
 const head=new Uint8Array(await parsed.stream.slice(0,1).arrayBuffer());head[0]^=1;
 const damaged=new Blob([head,parsed.stream.slice(1)]);
 await assert.rejects(restore(damaged,data.meta,key));
 assert.throws(()=>backupFile(parsed.stream.slice(0,-1),data.second));
 assert.deepEqual((await backupIndex(new Blob([JSON.stringify(index)]))).index,index);
});
