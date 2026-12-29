const api=crypto.subtle,enc=new TextEncoder(),dec=new TextDecoder();
export function b64(bytes){
 let s='';const v=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(typeof v.toBase64==='function')return v.toBase64({alphabet:'base64url',omitPadding:true});
 for(let i=0;i<v.length;i+=16384)s+=String.fromCharCode(...v.subarray(i,i+16384));
 return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function un64(s){
 if(typeof Uint8Array.fromBase64==='function'&&!/[+/]/.test(s))return Uint8Array.fromBase64(s,{alphabet:'base64url'});
 // Older WebViews need atob. Avoid a temporary character array for large files.
 const raw=atob(s.replaceAll('-','+').replaceAll('_','/')),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
const curve={name:'ECDH',namedCurve:'P-256'};
export async function credentials(email,password){
 const raw=await api.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=await api.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:enc.encode('Heshlynk/v1/'+email)},raw,512);
 return {proof:b64(bytes.slice(0,32)),key:await api.importKey('raw',bytes.slice(32),'AES-GCM',false,['encrypt','decrypt'])};
}
export async function seal(key,context,obj){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await api.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(context)},key,enc.encode(JSON.stringify(obj)));
 return b64(iv)+b64(data);
}
export async function read(key,context,box){
 // The original text and the compact device record both hold a 12-byte IV
 // followed by ciphertext and tag. The wire format is unchanged.
 const data=box instanceof Uint8Array?box:un64(box);
 const bytes=await api.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:enc.encode(context)},key,data.subarray(12));
 return JSON.parse(dec.decode(bytes));
}
export async function createKeys(key){
 const k=await api.generateKey(curve,true,['deriveBits']);
 const pub=b64(await api.exportKey('raw',k.publicKey));
 return {pub,wrapped:await seal(key,pub,await api.exportKey('jwk',k.privateKey))};
}
export async function channel(user,peer){
 const secret=await api.importKey('jwk',user.privateKey,curve,false,['deriveBits']);
 const other=await api.importKey('raw',un64(peer.pub),curve,false,[]);
 const shared=await api.deriveBits({name:'ECDH',public:other},secret,256);
 const material=await api.importKey('raw',shared,'HKDF',false,['deriveKey','deriveBits']);
 const pair=[user.pub,peer.pub].sort().join('.');
 const key=await api.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(pair),info:enc.encode('Heshlynk/v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const code=await securityCode(user.pub,peer.pub);
 const notice=()=>api.deriveBits({name:'HKDF',hash:'SHA-256',salt:enc.encode(pair),info:enc.encode('Heshlynk/notification/v1')},material,256);
 return {key,code,notice};
}
// Separate notification-only key. Neither session nor message keys leave the WebView.
export async function notificationKey(channel){
 const raw=await channel.notice();
 return api.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
export async function sealNotice(channel,owner,request,text){
 if(!request.nonce||request.once||request.silent||request.ttl||request.at>Date.now()||!text)return;
 const context=['notice',owner,request.peer,request.nonce,request.body].join('/');
 return seal(await notificationKey(channel),context,Array.from(text).slice(0,110).join(''));
}
const db=new Promise((resolve,reject)=>{
 if(!globalThis.indexedDB)return resolve(null);
 const req=indexedDB.open('Heshlynk',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('local');
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
export async function local(action,key,value){
 const store=await db;
 return new Promise((resolve,reject)=>{
  const tx=store.transaction('local',action==='get'||action==='getKey'?'readonly':'readwrite'),obj=tx.objectStore('local');
  const op=action==='put'?obj.put(value,key):obj[action](key);
  tx.oncomplete=()=>resolve(op.result);tx.onabort=()=>reject(tx.error);
 });
}

// First use is the accepted contact directory, never a group roster or envelope.
// A single IndexedDB transaction guards against a second tab replacing a pin.
async function swapPin(id,before,after){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('local','readwrite'),s=tx.objectStore('local'),get=s.get(id);
  let wrote=false;
  get.onsuccess=()=>{if(get.result===before){s.put(after,id);wrote=true}};
  tx.oncomplete=()=>resolve(wrote);tx.onabort=()=>reject(tx.error);
 });
}
export async function fingerprint(pub){
 if(typeof pub!=='string'||!/^[\w-]{87}$/.test(pub))throw Error('Invalid public key.');
 return b64(await api.digest('SHA-256',enc.encode(pub)));
}
export async function securityCode(mine,theirs){
 const pair=[mine,theirs].sort().join('.');
 return b64(await api.digest('SHA-256',enc.encode(pair))).slice(0,20).match(/.{4}/g).join(' ');
}
export async function contactPins(user,{store=local,swap=swapPin,warn=()=>{}}={}){
 const self=await channel(user,user),opened=new Map(),blocked=new Map(),derived=new Map();
 const path=id=>user.id+'/contact-key/'+id;
 const valid=async pub=>{
  if(typeof pub!=='string'||pub.length!==87)throw Error('Invalid public key.');
  await api.importKey('raw',un64(pub),curve,false,[]);
 };
 async function load(id){
  const name=path(id),box=await store('get',name);
  if(box===undefined)return {box};
  const cached=opened.get(id);
  if(cached?.box===box)return cached;
  const record={box,pin:await read(self.key,name,box)};
  if(!record.pin?.pub)throw Error('Cannot open the saved security code.');
  opened.set(id,record);return record;
 }
 function flag(p,record){
  const handle=record.pin?.handle||p.handle||'contact';
  const message=record.pin?'Security code changed for @'+handle:'Verify security code for @'+handle;
  const old=blocked.get(p.id);
  if(old&&old.pub===p.pub&&old.before===record.box)return old;
  const issue=Object.freeze({id:p.id,pub:p.pub,handle,message,before:record.box,previous:record.pin?.pub});
  blocked.set(p.id,issue);warn(issue);return issue;
 }
 function stop(issue){throw Object.assign(Error(issue.message),{issue,status:409})}
 async function save(p,record,verified=false){
  await valid(p.pub);
  const name=path(p.id),previous=record.pin?[record.pin.pub,...(record.pin.previous||[])]:[];
  const box=await seal(self.key,name,{pub:p.pub,handle:p.handle,verified,previous:[...new Set(previous)].filter(k=>k!==p.pub)});
  if(!await swap(name,record.box,box))return false;
  opened.delete(p.id);return true;
 }
 async function observe(p){
  if(p.state!=='friend'||!p.id||p.id===user.id)return;
  let record=await load(p.id);
  if(!record.pin){
   try{await save(p,record)}catch(e){
    if(e.name==='DataError'||e.message==='Invalid public key.')return flag(p,record);
    throw e;
   }
   record=await load(p.id);
  }
  if(record.pin?.pub!==p.pub)return flag(p,record);
  blocked.delete(p.id);
 }
 async function accept(issue){
  const record=await load(issue.id);
  if(issue.id===user.id||blocked.get(issue.id)!==issue||record.box!==issue.before||!await save(issue,record))
   throw Error('Security code changed again. Review the latest code.');
  if(blocked.get(issue.id)===issue)blocked.delete(issue.id);
 }
 const derive=pub=>{
  if(!derived.has(pub))derived.set(pub,channel(user,{pub}));
  return derived.get(pub);
 };
 async function crypt(p){
  if(!p?.id)throw Error('Missing contact identity. Refresh Heshlynk.');
  if(p.id===user.id){
   if(p.pub!==user.pub)throw Error('Security code changed for @'+(p.handle||'you'));
   return self;
  }
  const record=await load(p.id);
  if(!record.pin||record.pin.pub!==p.pub)stop(flag(p,record));
  if(blocked.has(p.id))stop(blocked.get(p.id));
  return derive(record.pin.pub);
 }
 async function reader(person){
  const active=await crypt(person);
  return async(context,body)=>{
   try{return await read(active.key,context,body)}catch(error){
    const {pin}=await load(person.id);
    for(const pub of pin.previous||[]){
     try{return await read((await derive(pub)).key,context,body)}catch{}
    }
    throw error;
   }
  };
 }
 const openLetter=async(person,context,body)=>(await reader(person))(context,body);
 async function verified(p){
  const {pin}=await load(p.id);
  return !!(pin?.verified&&pin.pub===p.pub&&!blocked.has(p.id));
 }
 async function bindInvite(p,expected,camera=false,inPerson=false){
  if(!expected||!p?.pub||await fingerprint(p.pub)!==expected)throw Error('Security code does not match');
  const record=await load(p.id);
  if(record.pin&&record.pin.pub!==p.pub)stop(flag(p,record));
  if(blocked.has(p.id))stop(blocked.get(p.id));
  const mark=camera===true&&inPerson===true;
  if(!record.pin||mark&&!record.pin.verified){
   if(!await save(p,record,mark))throw Error('Security code does not match');
  }
  return verified(p);
 }
 return {observe,accept,crypt,reader,openLetter,verified,bindInvite,issue:id=>blocked.get(id),self};
}

// One authenticated record per account and purpose. Replacement is a single IDB write.
export async function privateRecord(key,id,value,store=local){
 if(value===null)return store('delete',id);
 if(value!==undefined)return store('put',id,await seal(key,id,value));
 const box=await store('get',id);
 return box?read(key,id,box):null;
}
export async function finishDelivery(id,destination,file,expires){
 const database=await db;
 // Convert before starting the transaction. A failed conversion must leave
 // the original outbox record available for retry.
 const packed=destination&&typeof file==='string'?un64(file):file;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('local','readwrite'),s=tx.objectStore('local');
  if(id)s.delete(id);
  if(destination&&(!expires||expires>Date.now())){
   s.put(packed,destination);
   if(expires){
    const slash=destination.indexOf('/');
    s.put(1,destination.slice(0,slash)+'/expires/'+expires+destination.slice(slash));
   }
  }
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
 });
}
export const storeMedia=(dest,file,expires)=>finishDelivery(null,dest,file,expires);
// Estimates cover the entire origin, independently of the file relay.
function storageManager(){
 try{return globalThis.navigator?.storage}catch{return null}
}
export async function deviceStorage(manager=storageManager()){
 const [estimate,state]=await Promise.allSettled([
  Promise.resolve().then(()=>manager?.estimate?.()),
  Promise.resolve().then(()=>manager?.persisted?.())
 ]);
 const amount=x=>Number.isFinite(x)&&x>=0?x:null;
 return {usage:amount(estimate.value?.usage),quota:amount(estimate.value?.quota)||null,
  persisted:typeof state.value==='boolean'?state.value:null,canPersist:typeof manager?.persist==='function'};
}
export async function protectStorage(manager=storageManager()){
 try{return await manager?.persist?.()===true}catch{return false}
}
export async function purgeMedia(owner){
 const database=await db,prefix=owner+'/expires/';
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('local','readwrite'),s=tx.objectStore('local');
  const keys=s.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'));
  keys.onsuccess=()=>{
   for(const key of keys.result){
    const [time,peer,id]=key.slice(prefix.length).split('/');
    if(Number(time)<=Date.now()){s.delete(owner+'/'+peer+'/'+id);s.delete(key)}
   }
  };
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
 });
}
