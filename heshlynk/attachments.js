// Attachment metadata travels inside the encrypted message. A sender never
// chooses an Android directory or supplies a MIME type to the native writer.
const images={'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','image/avif':'avif','image/bmp':'bmp'};
const videos={'video/mp4':'mp4','video/webm':'webm'};
const documents=new Set(['pdf','txt','docx','xlsx','pptx','zip']);
export function attachmentInfo(meta){
 const type=String(meta.type||'').split(';')[0].toLowerCase();
 const name=String(meta.name||'Attachment').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,180);
 const ext=name.match(/\.([a-z0-9]{1,8})$/i)?.[1].toLowerCase()||'';
 const photo=Object.hasOwn(images,type),video=Object.hasOwn(videos,type);
 const format=photo?images[type]:video?videos[type]:ext;
 const auto=photo||video||documents.has(ext)?format:'';
 return {type,name,format,auto,photo,video,visual:photo||video};
}
export function fileSize(n){
 if(!Number.isSafeInteger(n)||n<1)return '';
 if(n<1024)return n+' B';
 if(n<1048576)return Math.ceil(n/1024)+' KB';
 return +(n/1048576).toFixed(1)+' MB';
}
export function canExport(info,policy,{own,once,expires,protectedChat,at}){
 const since=policy?.[info.visual?'media':'files'];
 return !!(info.auto&&Number.isFinite(since)&&since>0&&Number.isFinite(at)&&at>=since&&!own&&!once&&!expires&&!protectedChat);
}
export function autoExports(store){
 const running=new Map();
 return function save(id,info,blob,writer,allowed){
  if(!writer||!allowed())return Promise.resolve('off');
  if(running.has(id))return running.get(id);
  const key=id.split('/')[0]+'/exported/'+id;
  const task=(async()=>{
   if(await store('get',key))return 'done';
   if(!allowed())return 'off';
   const result=await writer(info.name,blob,info.auto,allowed);
   if(result==='done')await store('put',key,true);
   return result;
  })().finally(()=>running.delete(id));
  running.set(id,task);return task;
 };
}

// Share a download across repaints. Restrict background work to visible rows.
const pending=new Map(),jobs=new WeakMap();
let observer;
export function attachmentCard({slot,meta,id,load,view,save,auto,exportCopy,el,button,icon,t,log}){
 const info=attachmentInfo(meta);
 const {visual,video,name,photo,format}=info;
 let busy=false,dead=false,url,blob,manual=false;
 const shell=el('div',visual?'mediaFrame':'fileTile');
 const main=button('',()=>activate(false),visual?'openMedia':'openFile');
 const action=button('',()=>activate(true),'saveMedia');
 const title=el('strong','fileName',name),size=el('span','fileStats');
 title.dir='auto';title.title=name;
 const badge=el('span','fileBadge',format.slice(0,4).toUpperCase()||'FILE');
 badge.dataset.format=format;
 const labels=el('span','fileLabels');labels.append(title,size);
 const line=()=>[fileSize(blob?.size||meta.size),format.toUpperCase()||t('File')].filter(Boolean).join(' · ');
 size.textContent=line();
 if(visual){
  main.append(el('span','mediaHint',[t(photo?'Photo':'Video'),fileSize(meta.size)].filter(Boolean).join(' · ')));
  main.setAttribute('aria-label',t(photo?'Open photo':'Open video'));
 }else main.append(badge,labels);
 function state(kind,label){
  action.replaceChildren();icon(action,kind);
  action.title=t(label);action.setAttribute('aria-label',t(label));
 }
 state('saveMedia','Save to device');
 shell.append(main,action);slot.replaceChildren(shell);
 const live=()=>!dead&&slot.isConnected;
 function nearBottom(){return log.scrollHeight-log.scrollTop-log.clientHeight<90}
 function display(){
  size.textContent=line();
  if(!visual)return;
  const img=el(video?'video':'img');
  if(video){img.muted=true;img.playsInline=true;img.preload='metadata'}
  else{img.alt=name;img.decoding='async';img.draggable=false}
  const near=nearBottom();
  const ready=()=>{
   if(!live())return;
   const follow=nearBottom()||near&&log.scrollHeight-log.scrollTop-log.clientHeight<main.offsetHeight+90;
   main.replaceChildren(img);shell.classList.add('hasMedia');
   if(video){
    const play=el('span','moviePlay','▶');play.setAttribute('aria-hidden','true');main.append(play);
    main.append(el('span','movieSize',fileSize(blob.size)));
   }
   if(follow)requestAnimationFrame(()=>{if(live())log.scrollTop=log.scrollHeight});
  };
  img.onerror=()=>{if(live())main.textContent=t('Open original')};
  if(video)img.onloadedmetadata=ready;else img.onload=ready;
  url=URL.createObjectURL(blob);
  img.src=url;
 }
 async function fetchFile(){
  if(dead||busy||blob)return;
  busy=true;shell.classList.add('transferring');shell.setAttribute('aria-busy','true');
  if(!visual)size.textContent=t('Opening…');
  try{
   if(!pending.has(id))pending.set(id,load().finally(()=>pending.delete(id)));
   blob=await pending.get(id);
   if(!live())return;
   display();
   if(auto(info)&&!manual){
    const saved=await exportCopy(info,blob).catch(()=>'error');
    if(live()&&saved==='done')state('savedMedia','Saved to your device');
    if(live()&&saved==='error')state('saveMedia','Save to device');
   }
  }catch(error){
   if(!live())return;
   const message=error.status===410?'File expired':error.message==='Available on sending device'?'On sending device':'Retry attachment';
   if(visual)main.textContent=t(message);else size.textContent=t(message);
   state('restore','Retry attachment');
  }finally{busy=false;shell.classList.remove('transferring');shell.removeAttribute('aria-busy')}
 }
 async function activate(download){
  if(!blob){
   if(busy)return;
   manual=download;
   await fetchFile();
   if(!blob||!live())return;
  }
  if(download)save(name,blob);else view(blob);
 }
 if(photo||video&&(!meta.size||meta.size<=15*1024*1024)||auto(info)){
  if(globalThis.IntersectionObserver){
   observer??=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);jobs.get(e.target)?.()}
   },{rootMargin:'120px'});
   jobs.set(slot,fetchFile);observer.observe(slot);
  }else setTimeout(fetchFile,0);
 }
 return ()=>{dead=true;observer?.unobserve(slot);jobs.delete(slot);if(url)URL.revokeObjectURL(url)};
}
