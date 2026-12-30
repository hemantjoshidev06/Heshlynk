importScripts('/alerts.js');
const v='heshlynk-__HESH_BUILD__';
self.addEventListener('install',e=>e.waitUntil(caches.open(v).then(c=>c.addAll(['/','/mark.svg','/alerts.js','/alerts.html','/privacy.html','/privacy.css','/enable-alerts.js','/app.css','/refresh.css','/default.css','/interactions.css','/extras.css','/portrait.js','/android.js','/media.js','/desk.js','/help.js','/provider.js','/updates.js','/ink.js','/match.js','/relay.css','/finish.css','/polish.css','/inbox.css','/launch.css','/ribbon.svg','/composer-emoji.css','/composer-emoji.js','/pixels.js','/phrases.js','/agreement.js','/group-search.css','/overview.js','/inbox.js','/motion.js','/quotes.js','/groups.js','/group-settings.js','/support.js','/live.js','/classroom.js','/translation.js','/chat-translation.js','/language-packs.js','/model-index.js','/translation-worker.js','/local-model.js','/i18n.js','/indonesian.js','/language.css','/privacy-id.html','/classroom.css','/nearby.js','/qr-code.js','/qr-read.js','/studio.js','/composition.js','/delivery.js','/transfers.js','/attachments.js','/attachments.css','/app.js','/byte.js','/gestures.js','/byte.css','/anton.woff2','/archivo-black.woff2','/space-mono.woff2','/crypto.js','/calls.js','/call-window.js','/192.png','/512.png','/maskable.png','/manifest.webmanifest'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('heshlynk-')&&k!==v).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(u.pathname.startsWith('/languages/'))return;
 if(e.request.method==='GET'&&u.origin===self.location.origin&&!u.search&&u.pathname!=='/release.json'&&u.pathname!=='/Heshlynk.apk'&&u.pathname!=='/google'&&u.pathname!=='/callback')
  e.respondWith(shellResponse(e.request,u.pathname));
});
async function shellResponse(request,path){
 // Only installed, build-specific client assets are eligible. The document,
 // release check and API always retain their online update path.
 if(request.cache!=='no-store'&&request.cache!=='reload'&&/\.(?:js|css|png|svg|woff2)$/.test(path)&&path!=='/sw.js'){
  const hit=await caches.match(request,{cacheName:v}).catch(()=>null);
  if(hit)return hit;
 }
 return fetch(request).catch(()=>caches.match(request,{cacheName:v}));
}
async function noticeRequest(op,proof,ids,groups=false){
 const r=await fetch('/api',{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({op,proof,ids,ringState:true,groups}),signal:AbortSignal.timeout(6500)});
 if(r.status===410&&groups)return {groups:0};
 if(!r.ok)throw Error('Background delivery unavailable');
 return r.json();
}
// This cache holds only a device preference, independent of the versioned app shell.
const uiCache='local-ui-v1',languagePath='/preferences/language';
self.addEventListener('message',event=>{
 if(event.origin!==self.location.origin||!['ui:en','ui:id'].includes(event.data))return;
 event.waitUntil(caches.open(uiCache).then(cache=>cache.put(languagePath,new Response(event.data.slice(3)))).catch(()=>{}));
});
async function alertLanguage(){
 try{
  const cache=await caches.open(uiCache),choice=await cache.match(languagePath);
  return (await choice?.text())==='id';
 }catch{return false}
}
async function receive(){
 let info,proof;
 try{
  const sub=await self.registration.pushManager.getSubscription();
  if(sub){
   proof=await self.heshAlerts.pushIdentity(sub);
   info=await noticeRequest('alertInbox',proof,undefined,true);
  }
 }catch{/* Keep generic alerts working for older subscriptions and transient failures. */}
 const count=info?.packets?.length||0;
 const indonesian=await alertLanguage();
 const notices=[];
 if(info?.groups>0){
  notices.push(self.registration.showNotification('Heshlynk',{
   body:indonesian?'Pesan grup baru':info.groups===1?'New group message':'New group messages',
   icon:'/192.png',tag:'heshlynk-groups',silent:!!info.quiet,renotify:!info.quiet,data:{android:!!info.android}
  }));
 }
 if(info?.call||count||info?.groups===undefined)notices.push(self.registration.showNotification('Heshlynk',{
  body:indonesian?(info?.call?(info.video?'Panggilan video masuk':'Panggilan suara masuk'):count===1?'Pesan baru':count>1?'Anda memiliki pesan baru':'Aktivitas baru di Heshlynk'):
   info?.call?(info.video?'Incoming video call':'Incoming voice call'):count===1?'New message':count>1?'You have new messages':'New activity in Heshlynk',
  icon:'/192.png',tag:info?.call?'heshlynk-call':'heshlynk',renotify:!info?.quiet,silent:!!info?.quiet,data:{android:!!info?.android}
 }));
 // A successful push POST is not proof of receipt. Acknowledge only ciphertext
 // actually downloaded by this worker, without changing read status or presence.
 const ack=async()=>{
  for(let i=0;i<5&&info?.packets?.length;i++){
   const ids=info.packets.filter(x=>Number.isSafeInteger(x.id)&&typeof x.body==='string'&&x.body.length>36).map(x=>x.id);
   if(!ids.length)break;
   await noticeRequest('alertAck',proof,ids);
   if(ids.length<12||i===4)break;
   info=await noticeRequest('alertInbox',proof);
  }
 };
 await Promise.all([...notices,ack().catch(()=>{})]);
}
async function wakeClients(){
 const windows=await self.clients.matchAll({type:'window'});
 for(const client of windows)if(client.visibilityState==='visible')client.postMessage('heshlynk:activity');
}
self.addEventListener('push',e=>e.waitUntil(Promise.all([receive(),wakeClients().catch(()=>{})])));
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 if(e.notification.data?.android){e.waitUntil(clients.openWindow('/alerts.html'));return}
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(all=>{
  const inbox=all.find(c=>new URL(c.url).pathname==='/');
  return inbox?inbox.focus():clients.openWindow('/');
 }));
});
