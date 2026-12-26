// Tie delivery receipts to this browser's subscription without handing the
// service worker any sign-in credentials or message decryption keys.
async function pushIdentity(sub){
 const key=sub.getKey('auth');
 if(!key)throw Error('This browser does not support background delivery.');
 const encoded=new TextEncoder().encode('heshlynk-notices/v1/'+sub.endpoint+'/'+btoa(String.fromCharCode(...new Uint8Array(key))));
 const digest=await crypto.subtle.digest('SHA-256',encoded);
 return btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
async function registerAlerts(pub){
 if(!('Notification' in self)||!('PushManager' in self)||!navigator.serviceWorker)
  throw Error('Open setup in a browser that supports notifications, such as Chrome on Android.');
 if(await Notification.requestPermission()!=='granted')
  throw Error('Allow notifications for this site in your browser and for the browser in Android Settings. Then try again.');
 const reg=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
 await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Could not start alerts. Check your connection and retry.')),20000))]);
 const key=Uint8Array.from(atob(pub.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 let sub=await reg.pushManager.getSubscription();
 if(sub?.options?.applicationServerKey){
  const current=new Uint8Array(sub.options.applicationServerKey);
  if(current.length!==key.length||current.some((x,i)=>x!==key[i])){await sub.unsubscribe();sub=null}
 }
 sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 return {endpoint:sub.endpoint,proof:await pushIdentity(sub)};
}
self.heshAlerts={registerAlerts,pushIdentity};
