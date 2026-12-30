// The browser build keeps ordinary blob downloads. Only Android's dedicated
// WebView gets the origin-bound port for the system Save As picker.
export function audioBridge(send,trusted,build=24){
 let serial=0;
 const pending=new Map();
 function request(action){
  if(!trusted())return Promise.reject(Error('Unavailable outside Heshlynk.'));
  return new Promise((resolve,reject)=>{
   const id=String(++serial);
   const timer=setTimeout(()=>{pending.delete(id);reject(Error('Audio route timed out.'))},30000);
   pending.set(id,{resolve,reject,timer});
   try{send('audio:'+id+':'+action)}catch(e){clearTimeout(timer);pending.delete(id);reject(e)}
  });
 }
 const api=Object.freeze({
  listRoutes:()=>request('list'),
  setRoute:id=>/^[0-9]{1,10}$/.test(String(id))?request(String(id)):Promise.reject(Error('Invalid route.')),
  reset(){
   if(!trusted())return Promise.reject(Error('Unavailable outside Heshlynk.'));
   for(const job of pending.values()){
    clearTimeout(job.timer);job.reject(Error('Call ended.'));
   }
   pending.clear();
   // Legacy shells release their route as part of call:end.
   return build>=24?request('reset'):Promise.resolve();
  }
 });
 return {api,receive:data=>{
  const match=/^audio:(\d+):(.+)$/.exec(data),job=pending.get(match?.[1]);
  if(!job)return;
  clearTimeout(job.timer);pending.delete(match[1]);
  if(!trusted()||match[2]==='error')job.reject(Error('Audio route unavailable.'));
  else job.resolve(match[2]);
 }};
}
// Older signed shells can still receive their upgrade from their original host.
// Never extend a build's audio authority to both origins.
export function audioOrigin(build,origin,path){
 if(!Number.isSafeInteger(build)||build<22||path!=='/')return false;
 return origin===(build===22?'https://orbit-heshverse.minordove32.chatgpt.site':'https://heshlynk.heshlynk.workers.dev');
}
export function androidFiles(notice){
 let port,active,request,directory,answer,inbox,photos,translation,serial=0;
 const queue=[];
 function nextSave(){
  if(active||!queue.length)return;
  const job=active=queue.shift();
  if(job.album&&(!job.allowed()||!job.trusted())){finish('cancel');return}
  try{port.postMessage(job.command)}catch{finish('error')}
 }
 function finish(result){
  const job=active;
  active=null;
  if(job?.album)job.resolve(result);
  else if(result==='done')notice('Saved to your device');
  else if(result!=='cancel')notice('Could not save this file.');
  nextSave();
 }
 const attach=event=>{
  if(event.data!=='heshlynk-files'||event.ports?.length!==1||port)return;
  port=event.ports[0];
  const build=typeof navigator!=='undefined'&&Number(navigator.userAgent.match(/HeshlynkBuild\/(\d+)/)?.[1]);
  const trusted=()=>window===window.top&&audioOrigin(build,location.origin,location.pathname);
  let audio;
  if(build>=22&&trusted()){
   audio=audioBridge(data=>port.postMessage(data),trusted,build);
   window.HeshlynkAudio=audio.api;
   if(build>=26){
    port.postMessage('ui:'+(document.documentElement.lang==='id'?'id':'en'));
    save.translate=(from,to,text)=>new Promise((resolve,reject)=>{
     if(!trusted()||translation||typeof text!=='string'||text.length>10000)return reject(Error('Unavailable'));
     const id=++serial;
     const timer=setTimeout(()=>{translation=null;reject(Error('Timeout'))},21000);
     translation={id,resolve,reject,timer};
     try{port.postMessage('translate:'+id+':'+JSON.stringify({from,to,text}))}
     catch(e){clearTimeout(timer);translation=null;reject(e)}
    });
   }
   if(build>=29)save.fullscreen=active=>{if(trusted())port.postMessage(active?'relay:full':'relay:exit')};
   save.call=state=>{if(trusted())port.postMessage('call:'+state)};
  }
  if(typeof document!=='undefined'&&parseFloat(navigator.userAgent.match(/HeshlynkAndroid\/([\d.]+)/)?.[1])>=1.5)watchBars(port);
  port.onmessage=async({data})=>{
   if(typeof data!=='string')return;
   if(data==='album:ready'&&build>=28&&trusted()){
    save.album=(name,file,ext,allowed)=>new Promise(resolve=>{
     if(!trusted()||!file?.size||file.size>500*1024*1024||!(/^[a-z0-9]{2,5}$/).test(ext))return resolve('error');
     queue.push({file,offset:0,album:true,resolve,allowed,trusted,command:'album:'+ext+':'+file.size+':'+name.slice(0,180)});
     nextSave();
    });
    return;
   }
   if(data.startsWith('translated:')){
    const prefix='translated:'+translation?.id+':';
    if(!translation||!data.startsWith(prefix))return;
    const job=translation;translation=null;clearTimeout(job.timer);
    const result=data.slice(prefix.length);
    if(!trusted()||!result.trim())job.reject(Error('Unavailable'));
    else job.resolve(result);
    return;
   }
   if(data==='inbox:changed'){if(build>=25&&trusted())inbox?.();return}
   if(build>=32&&trusted()&&typeof data==='string'&&data.startsWith('photos:')){
    const ids=photoTickets(data);
    if(ids.length)photos?.(ids);
    return;
   }
   if(data.startsWith('audio:')){audio?.receive(data);return}
   if(data.startsWith('pip:')){
    if(audio&&trusted())document.documentElement.toggleAttribute('data-pip',data==='pip:on');
    return;
   }
   if(typeof data==='string'&&/^answer:[A-Za-z0-9_-]{22}$/.test(data)){
    answer?.(data.slice(7));return;
   }
   if(typeof data==='string'&&data.startsWith('alerts:')){
    const job=request;if(!job)return;
    clearTimeout(job.timer);request=null;
    if(data==='alerts:missing')job.resolve(false);
    else if(data==='alerts:ok')job.resolve(job.check?true:undefined);
    else job.reject(Error(data==='alerts:denied'?'Allow notifications for Heshlynk in Android settings.':'Keep Heshlynk open and try again.'));
    return;
   }
   const job=active;if(!job)return;
   if(data==='next'){
    try{
     const file=job.file;
     if(active!==job)return;
     if(job.album&&(!trusted()||!job.allowed())){port.postMessage('abort');return}
     if(job.offset>=file.size){port.postMessage('finish');return}
     const next=file.slice(job.offset,job.offset+49152);
     const bytes=new Uint8Array(await next.arrayBuffer());
     if(active!==job)return;
     let chunk='';
     for(let i=0;i<bytes.length;i+=8192)chunk+=String.fromCharCode(...bytes.subarray(i,i+8192));
     job.offset+=bytes.length;port.postMessage('chunk:'+btoa(chunk));
    }catch{try{port.postMessage('abort')}catch{finish('error')}}
   }else if(['done','cancel','error'].includes(data))finish(data);
  };
 };
 window.addEventListener('message',event=>{
  const hadPort=!!port;attach(event);
  if(!hadPort&&port&&directory){port.postMessage(directory);directory=null}
 });
 save.onAnswer=fn=>answer=fn;
 save.onInbox=fn=>inbox=fn;
 save.onPhotos=fn=>photos=fn;
 save.directory=record=>{
  const payload='directory:'+JSON.stringify(record);
  if(!port)directory=payload;
  else try{port.postMessage(payload)}catch{return false}
  return true;
 };
 save.message=()=>{if(!port)return false;port.postMessage('ring:message');return true};
 function save(name,file){
  if(!port){notice('Still connecting to Android. Try again in a moment.');return}
  if(active&&!active.album||queue.some(job=>!job.album)){notice('Finish saving the current file first.');return}
  queue.unshift({file,offset:0,command:'save:'+name});
  nextSave();
 }
 save.ring=on=>{
  if(!port)return false;
  try{port.postMessage(on?'ring:play':'ring:stop');return true}catch{return false}
 };
 save.installUpdate=()=>{
  if(!port)throw Error('Still connecting to Android. Try again in a moment.');
  if(active||request)throw Error('Finish the current Android action before updating.');
  port.postMessage('update:install');
 };
 save.alerts=command=>new Promise((resolve,reject)=>{
  if(!port||request){reject(Error('Wait a moment for Android and try again.'));return}
  const timer=setTimeout(()=>{request=null;reject(Error('Android did not respond. Reopen Heshlynk and retry.'))},60000);
  request={resolve,reject,timer,check:command==='check'};
  try{port.postMessage('alerts:'+command)}catch(e){clearTimeout(timer);request=null;reject(e)}
 });
 return save;
}
// CSS color-mix() can serialize as normalized sRGB instead of 0–255 RGB.
export function barHex(css){
 const normalized=css.startsWith('color(srgb ');
 if(!normalized&&!/^rgba?\(/.test(css))return;
 const c=css.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number);
 if(!c||c.length<3||c[3]<=.65)return;
 return c.slice(0,3).map(n=>Math.round(Math.max(0,Math.min(255,n*(normalized?255:1)))).toString(16).padStart(2,'0')).join('');
}
// Only theme colors go over the same origin-bound native channel.
function watchBars(port){
 let last='',scheduled=false;
 const q=s=>document.querySelector(s);
 function color(node,fallback){
  for(let el=node;el;el=el.parentElement){
   const hex=barHex(getComputedStyle(el).backgroundColor);
   if(hex)return hex;
  }
  return fallback;
 }
 const sync=()=>{
  scheduled=false;
  const room=q('#room')?.getClientRects().length,login=q('#gate')?.getClientRects().length;
  const panel=q('dialog.assistantPanel[open],dialog.relayWide[open],#chatPhoto[open],dialog.portrait[open],#call[open]');
  let top=login?'063d39':color(q(room?'#room header':'aside header'),'063d39');
  let bottom=color(q(login?'.entryForm':room?'#composer':'#nav'),'f4f7f4');
  const page=q('#modal.fullPage[open]');
  if(panel)top=bottom=color(panel,'111419');
  else if(page){
   top=color(page.querySelector('header'),top);
   bottom=color(page,bottom);
  }else if(q('dialog[open]:not(#shortcuts)')){top='172026';bottom=color(q('dialog[open]'),bottom)}
  const message='bars:'+top+':'+bottom;
  if(last!==message){port.postMessage(message);last=message}
 };
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(sync)}};
 const observer=new MutationObserver(schedule);
 for(const node of document.querySelectorAll('html,body,main,#room,#gate,dialog,#composer'))
  observer.observe(node,{attributes:true,attributeFilter:['class','hidden','open','data-mode','data-accent','data-byte-color']});
 window.addEventListener('resize',schedule);
 matchMedia('(prefers-color-scheme:dark)').addEventListener('change',schedule);
 schedule();
}

export function photoTickets(data){
 if(!data.startsWith('photos:')||data.length>376)return [];
 const ids=data.slice(7).split(',');
 return ids.length<=10&&new Set(ids).size===ids.length&&ids.every(id=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))?ids:[];
}
export async function sharedPhoto(id,limit,request=fetch){
 if(photoTickets('photos:'+id).length!==1)throw Error('Invalid photo');
 const response=await request('/_photo/'+id,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000)});
 const mime=response.headers.get('content-type')?.split(';')[0];
 if(!response.ok||!/^image\/(png|webp|jpeg|gif)$/.test(mime))throw Error('Choose a JPEG, PNG, GIF or WebP.');
 const reader=response.body.getReader(),parts=[];
 let size=0;
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>limit)throw Error('Photo too large.');
   parts.push(value);
  }
 }finally{await reader.cancel().catch(()=>{})}
 if(!size)throw Error('Photo unavailable.');
 return new File(parts,'Photo-'+Date.now()+'.'+mime.slice(6),{type:mime});
}
