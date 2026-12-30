import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {photoTickets,sharedPhoto} from './heshlynk/android.js';
import {warmThread,readMarkers} from './heshlynk/inbox.js';
import {verifyComponents} from './android/fcm/verify-apk.mjs';

test('read state ignores late direct and group snapshots without swallowing new arrivals',()=>{
 const r=readMarkers();
 r.mark('a',42);r.mark('a',38);r.mark('group/a',12);
 const rows=[{id:'a',unread:1,latest:42},{id:'b',unread:2,latest:40}];
 r.reconcile(rows);assert.deepEqual(rows.map(p=>p.unread),[0,2]);
 const next=[{id:'a',unread:1,latest:43}];r.reconcile(next);assert.equal(next[0].unread,1);
 const rooms=[{id:'a',unread:3,latest:12}];r.reconcile(rooms,'group/');assert.equal(rooms[0].unread,0);
 r.undo('a',38);rows[0].unread=1;r.reconcile(rows);assert.equal(rows[0].unread,0);
 r.undo('a',42);rows[0].unread=1;r.reconcile(rows);assert.equal(rows[0].unread,1);
});

test('quick return is scoped to the unchanged chat and excludes sensitive or disappearing items',()=>{
 const cache=warmThread(),p={id:'p',pub:'p-key',latest:8,revision:3,hiddenRevision:2};
 const row={id:8};
 cache.remember(p,[row],1);assert.deepEqual(cache.take(p,100),[row]);assert.equal(cache.take(p,101),null);
 for(const change of [{id:'b'},{latest:9},{revision:4},{hiddenRevision:3},{pub:'new'},{unread:1}]){
  cache.remember(p,[row],1);assert.equal(cache.take({...p,...change},200),null);
 }
 for(const special of ['onceonly','expires','media','caller','unreadable']){
  cache.remember(p,[row,{[special]:1}],1);assert.equal(cache.take(p,200),null);
 }
 cache.remember(p,[row],5);assert.equal(cache.take(p,30005),null);
 cache.remember(p,[row],6);cache.clear();assert.equal(cache.take(p,102),null);
});

test('Gallery accepts bounded unique tickets only, preserves bytes and never performs a send',async()=>{
 const id=crypto.randomUUID(),second=crypto.randomUUID();
 assert.deepEqual(photoTickets('photos:'+id+','+second),[id,second]);
 for(const x of ['file:///a','content://a','../api',id+','+id,Array.from({length:11},()=>crypto.randomUUID()).join(',')])assert.deepEqual(photoTickets('photos:'+x),[]);
 let reads=0;
 const bytes=new Uint8Array([255,216,255,27]);
 const load=async(path,init)=>{
  assert.equal(path,'/_photo/'+id);assert.equal(init.credentials,'omit');assert.equal(init.cache,'no-store');
  assert.equal(init.redirect,'error');assert.equal(init.body,undefined);reads++;
  return new Response(bytes,{headers:{'content-type':'image/jpeg'}});
 };
 const photo=await sharedPhoto(id,4,load);
 assert.equal(photo.type,'image/jpeg');assert.deepEqual(new Uint8Array(await photo.arrayBuffer()),bytes);
 await assert.rejects(sharedPhoto(id,3,load),/too large/);
 await assert.rejects(sharedPhoto('not-a-ticket',4,load));assert.equal(reads,2);
 await assert.rejects(sharedPhoto(id,4,async()=>new Response('html',{headers:{'Content-Type':'image/svg+xml'}})));
});

test('release cannot pass without the separate share receiver and local Android client',()=>{
 const existing=['Launcher','GroupPushApp','GroupPush','AnswerActivity','UpdateActivity','UpdateActivity$Result','MessageService','MessageService$Restart','CallService'];
 const xml=names=>'<package name="app.heshlynk.messenger">'+names.map(name=>'<class name="'+name+'"/>').join('');
 const extra=['ShareActivity','BundledClient'];
 assert.throws(()=>verifyComponents([xml(existing)],extra),/ShareActivity, BundledClient/);
 verifyComponents([xml([...existing,...extra])],extra);
 const manifest=readFileSync('android/fcm/src/push.xml','utf8');
 assert.match(manifest,/\.ShareActivity/);assert.match(manifest,/android.intent.action.SEND_MULTIPLE/);
});
