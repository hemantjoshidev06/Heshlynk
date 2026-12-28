import {sealUpload} from './transfers.js';
import {seal} from './crypto.js';
export function forwardable(message){
 const d=message.data;
 return !!(d&&!message.onceonly&&!message.expires&&!d.game&&!message.unreadable&&
  (message.media?d.ref&&d.name:d.text));
}
export function copyText(message){
 const d=message.data;
 if(!d||message.onceonly||message.unreadable||d.game)return '';
 if(d.tasks)return d.tasks.map((t,i)=>(message.flags&(1<<i)?'☑ ':'☐ ')+t).join('\n');
 return d.text||'';
}
// Forward just the content, without identities, source IDs, quotes or room keys.
export async function forwardPacket(message,owner,destination,key,ttl,file){
 if(!forwardable(message)||message.at>Date.now())throw Error('This message cannot be forwarded.');
 const d=message.data,content={forwarded:true},request={peer:destination,nonce:crypto.randomUUID(),ttl};
 if(message.media){
  if(!(file instanceof Blob)&&(typeof file!=='string'||!file))throw Error('The attachment is unavailable on this device.');
  content.ref=crypto.randomUUID();content.name=d.name;content.type=d.type;
  if(Number.isSafeInteger(d.size))content.size=d.size;
  content.seconds=d.seconds;
  request.file=file instanceof Blob?await sealUpload(key,'file/'+content.ref,file):await seal(key,'file/'+content.ref,file);
 }else{
  content.text=d.text;
  if(d.tasks)content.tasks=d.tasks.slice(0,10);
 }
 request.body=await seal(key,'letter/'+owner,content);
 return request;
}
export function messageStatus(m,p,mine,now=Date.now()){
 if(m.at>now)return 'Scheduled';
 if(!mine)return 'Received';
 if(p.read>=m.at)return 'Read';
 if(p.got>=m.at)return 'Delivered';
 return 'Sent';
}

// The body and any file have already been sealed with the chat key.
// Acknowledged files move to the media cache in the same transaction as queue removal.
export function outbox({owner,store,finish,post,changed,online,now=Date.now}){
 const prefix=owner+'/outbox/',items=new Map();
 let running=false,stamp=0;
 const ordered=()=>[...items.values()].sort((a,b)=>a.id.localeCompare(b.id));
 async function restore(keys){
  for(const id of (keys||await store('getAllKeys')).filter(k=>k.startsWith(prefix))){
   const request=await store('get',id);
   if(request){items.set(id,{id,request});stamp=Math.max(stamp,Number(id.slice(prefix.length,prefix.length+13)))}
  }
 }
 async function add(request){
  stamp=Math.max(now(),stamp+1);
  const id=prefix+stamp+'-'+request.nonce;
  await store('put',id,request);
  items.set(id,{id,request});changed();
 }
 async function cancel(id){
  const item=items.get(id);if(!item||item.sending)return;
  await store('delete',id);items.delete(id);changed();
 }
 async function flush(){
  if(running||!online()||!items.size)return;
  running=true;
  const stalled=new Set();
  try{
   while(online()){
    const item=ordered().find(i=>{
     const peer=i.request.peer;
     if(i.failed||stalled.has(peer))return false;
     if(i.next>now()){stalled.add(peer);return false}
     return true;
    });
    if(!item)break;
    const {id,request}=item;
    item.sending=true;changed();
    try{
     if(!(await store('get',id))){items.delete(id);continue}
     const result=await post(request);
     const dest=request.file&&!request.once?owner+'/'+request.peer+'/'+result.id:null;
     await finish(id,dest,request.file,result.expires);
     items.delete(id);changed(request,result);
    }catch(error){
     item.error=error.message;
     if(error.status>=400&&error.status<500&&![401,408,429].includes(error.status))item.failed=true;
     item.attempts=(item.attempts||0)+1;
     item.next=now()+(error.status===429?60000:Math.min(60000,1000*2**Math.min(6,item.attempts)));
     stalled.add(request.peer);
    }finally{item.sending=false;changed()}
   }
  }finally{running=false}
 }
 function retry(id){
  for(const item of items.values())if(id?item.id===id:!item.failed){item.next=0;item.failed=false;item.error=''}
  return flush();
 }
 return {restore,add,flush,retry,cancel,ordered};
}
export function capsuleDate(from,period){
 const d=new Date(from);
 if(period==='week')d.setDate(d.getDate()+7);
 else{
  const n=d.getDate();
  d.setDate(1);d.setMonth(d.getMonth()+(period==='month'?1:12));
  const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  d.setDate(Math.min(n,last));
 }
 return d;
}
export function anniversaries(date){
 const m=date.getMonth(),d=date.getDate(),ranges=[];
 for(let i=1;i<=30;i++){
  const y=date.getFullYear()-i,start=new Date(y,m,d);
  if(start.getMonth()===m)ranges.push([+start,+new Date(y,m,d+1)]);
 }
 return ranges;
}

// Save only non-empty drafts. Coalesce input for a chat and serialize its writes.
export function draftBook(record,onError){
 const values=new Map(),delays=new Map(),writes=new Map();
 const save=id=>{
  clearTimeout(delays.get(id));delays.delete(id);
  const value=values.get(id)||null;
  const pending=(writes.get(id)||Promise.resolve()).then(()=>record('draft/'+id,value)).catch(onError);
  writes.set(id,pending);
  pending.finally(()=>{if(writes.get(id)===pending)writes.delete(id)});
  return pending;
 };
 return {
  async restore(ids){
   await Promise.all(ids.map(async id=>{
    const value=await record('draft/'+id);
    if(typeof value==='string'&&value&&!values.has(id))values.set(id,value);
   }));
  },
  get:id=>values.get(id)||'',
  set(id,value){
   if(!id||value===(values.get(id)||''))return;
   clearTimeout(delays.get(id));
   if(value){values.set(id,value);delays.set(id,setTimeout(()=>save(id),250))}
   else{values.delete(id);return save(id)}
  },
  flush(){
   for(const id of [...delays.keys()])save(id);
   return Promise.all([...writes.values()]);
  }
 };
}
