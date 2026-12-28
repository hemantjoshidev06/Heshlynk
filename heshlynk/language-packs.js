import {packages} from './model-index.js';
export const library='offline-languages-v1';
const path=hash=>'/languages/'+hash+'.bin';
export function directions({from,to}){
 if(from===to)return [];
 const list=from==='en'||to==='en'?[from+to]:[from+'en','en'+to];
 return list.every(id=>Object.hasOwn(packages,id))?list:[];
}
function files(pair){
 const routes=[...directions(pair),...directions({from:pair.to,to:pair.from})];
 return new Map(routes.flatMap(id=>packages[id]));
}
export async function verify(bytes,hash,size){
 if(!bytes||bytes.byteLength!==size)return false;
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===hash;
}
async function cached(cache,hash,size){
 const response=await cache.match(path(hash));
 if(!response)return;
 const bytes=await response.arrayBuffer();
 if(await verify(bytes,hash,size))return bytes;
 await cache.delete(path(hash));
}
export async function readPack(id){
 const cache=await caches.open(library),arrays=[];
 for(const [hash,size] of packages[id]){
  const bytes=await cached(cache,hash,size);
  if(!bytes)throw Error('Missing language pack');
  arrays.push(bytes);
 }
 return arrays;
}
export async function downloadSize(pair){
 if(!globalThis.caches||!globalThis.Worker)return null;
 const all=files(pair);
 if(!all.size)return null;
 const cache=await caches.open(library);
 const ready=new Set((await cache.keys()).map(item=>new URL(item.url).pathname));
 let bytes=0;
 for(const [hash,size] of all)if(!ready.has(path(hash)))bytes+=size;
 return bytes;
}
// Installation is the only network path. It accepts a language pair and never
// receives a message, user ID, contact, or chat identifier.
export async function install(pair,progress,signal){
 const cache=await caches.open(library),all=files(pair);
 if(!all.size)throw Error('Unsupported');
 const total=[...all.values()].reduce((a,b)=>a+b,0);
 let complete=0;
 for(const [hash,size] of [...all].sort((a,b)=>a[1]-b[1])){
  signal.throwIfAborted();
  if(!await cached(cache,hash,size)){
   const response=await fetch(path(hash),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal});
   if(!response.ok)throw Error('Download failed');
   const reader=response.body.getReader(),bytes=new Uint8Array(size);
   let offset=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes.set(value,offset);offset+=value.length;
    progress(Math.floor(100*(complete+offset)/total));
   }
   if(offset!==size||!await verify(bytes,hash,size))throw Error('Incomplete download');
   await cache.put(path(hash),new Response(bytes));
  }
  complete+=size;progress(Math.floor(100*complete/total));
 }
}

let worker,idle,pending;
export function stopModel(){
 clearTimeout(idle);worker?.terminate();worker=null;
 if(pending){clearTimeout(pending.timer);pending.reject(Error('Stopped'));pending=null}
}
function translate(route,text){
 return new Promise((resolve,reject)=>{
  if(pending)return reject(Error('Busy'));
  clearTimeout(idle);
  if(!worker){
   worker=new Worker('/translation-worker.js',{type:'module'});
   worker.onerror=stopModel;
   worker.onmessage=({data})=>{
    const job=pending;if(!job)return;
    clearTimeout(job.timer);pending=null;
    idle=setTimeout(stopModel,90000);
    if(data?.text)job.resolve(data.text);else job.reject(Error('Unavailable'));
   };
  }
  pending={resolve,reject,timer:setTimeout(stopModel,19500)};
  try{worker.postMessage({route,text})}catch{stopModel()}
 });
}
export async function installed(pair){
 const route=directions(pair);
 if(!route.length||await downloadSize(pair)!==0)return null;
 return {local:true,translate:text=>translate(route,text)};
}
