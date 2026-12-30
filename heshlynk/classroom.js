import {fileLimit,inlineLimit,sealUpload,readUpload} from './transfers.js';
import {fileSize,uploadMeter} from './attachments.js';
import {t,language} from './i18n.js';
import {seal,read,b64,un64,local,storeMedia} from './crypto.js';
import {photoType,stopVoice,reactionPicker} from './media.js';

const roomKey=(room,v)=>v===room.version?room.key:room.keys.get(v);
const address=(room,seq,version,person,type)=>['circle',room.id,seq,version,person,type].join('/');
const kinds=['Deadline','Notes','Announcement'];
const validDay=s=>!s||/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const dayOf=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function sortBoard(entries,today=dayOf(new Date())){
 const urgent=e=>e.kind==='Deadline'&&e.date>=today;
 return entries.sort((a,b)=>Number(urgent(b))-Number(urgent(a))||
  (urgent(a)?a.date.localeCompare(b.date):0)||b.created-a.created);
}
export async function protect(room,seq,person,type,value){
 const version=room.version;
 return {room:room.id,seq,version,body:value===null?null:await seal(room.key,address(room,seq,version,person,type),value)};
}
export function revealValue(room,row,type){
 return read(roomKey(room,row.version),address(room,row.seq,row.version,row.person||row.author,type),row.body);
}
export function classBoard({room,me,button,el,api,open,toast,cleanup,keys,back,messageSheet,clearSelection}){
 const owner=()=>room.creator===me.id;
 function add(node){
  const category=el('select'),date=el('input'),text=el('textarea');
  category.setAttribute('aria-label','Category');
  for(const kind of kinds)category.append(new Option(t(kind),kind));
  date.type='date';date.setAttribute('aria-label','Date (optional)');
  text.rows=3;text.maxLength=2000;text.value=node.content.text.slice(0,2000);
  text.setAttribute('aria-label','Board entry');
  const box=el('div','boardFields');
  box.append(category,el('small','',t('Date · optional')),date,text);
  const save=button('Add to Board',async()=>{
   if(!text.value.trim()||!date.validity.valid||!validDay(date.value))return toast('Check your text and date.');
   save.disabled=true;
   try{
    const data=await protect(room,node.post.seq,me.id,'board',{kind:category.value,date:date.value,text:text.value.trim()});
    if(!node.isConnected||!save.isConnected)return;
    await api('boardAdd',data);
    if(save.isConnected){clearSelection();toast('Added to Class Board')}
   }catch(e){toast(e.message)}finally{save.disabled=false}
  },'primary wide');
  box.append(save);messageSheet(node,'Class Board',[],[box]);
 }
 function show(){
  const head=el('div','boardHeading'),list=el('section','boardList'),panel=el('div','boardPage');
  const nav=button('Chat',back,'plain boardBack','back');
  const title=el('div','grow');title.append(el('strong','',t('Class Board')),el('small','',room.name));
  const reload=button('',refresh,'plain','refreshBoard');reload.setAttribute('aria-label','Refresh Class Board');
  head.append(nav,title,reload);
  const filters=el('div','boardFilters');
  let filter='All';
  const empty=el('p','boardEmpty');
  function filterCards(){
   let count=0;
   for(const card of list.querySelectorAll('.boardCard')){
    card.hidden=filter!=='All'&&card.dataset.kind!==filter;
    if(!card.hidden)count++;
   }
   for(const item of filters.children)item.setAttribute('aria-pressed',String(item.dataset.kind===filter));
   empty.hidden=!!count;
   empty.textContent=filter!=='All'?t('Nothing here yet.'):room.ownerOnly&&!owner()?t('No entries yet.'):t('Hold a group message and choose Add to Board.');
  }
  for(const kind of ['All',...kinds]){
   const item=button(kind==='Deadline'?'Deadlines':kind==='Announcement'?'Announcements':kind,()=>{filter=kind;filterCards()},'plain');
   item.dataset.kind=kind;filters.append(item);
  }
  const policy=el('div','boardPolicy');
  panel.append(head,filters,list,policy);open('Class Board',panel);
  let stopped=false,loading=false,stamp='',expiry;
  async function refresh(){
   if(loading||stopped)return;
   loading=true;
   try{
    const page=await api('boardList',{room:room.id});
    if(stopped)return;
    if(page.version!==room.version){list.replaceChildren(el('p','',t('Encryption changed. Return to chat and reopen the Board.')));return}
    await keys(page.keys);
    room.ownerOnly=page.ownerOnly;room.creator=page.creator;
    const tag=JSON.stringify([page.ownerOnly,page.creator,dayOf(new Date()),page.entries]);
    if(tag===stamp||stopped)return;
    const decoded=await Promise.all(page.entries.map(async entry=>{
     try{
      const {text,date,kind}=await revealValue(room,entry,'board');
      if(!kinds.includes(kind)||typeof text!=='string'||typeof date!=='string'||!validDay(date))throw Error();
      return {...entry,text,date,kind};
     }catch{return {...entry,text:'Entry unavailable',date:'',kind:'Notes'}}
    }));
    if(stopped)return;
    stamp=tag;policy.replaceChildren(el('small','',page.ownerOnly?t('Only the owner can add'):t('Everyone can add')));
    if(owner())policy.append(button(page.ownerOnly?'Allow everyone':'Owner only',async()=>{
     await api('boardPolicy',{room:room.id,ownerOnly:!room.ownerOnly});refresh();
    },'plain'));
    const cards=sortBoard(decoded).map((entry,i)=>{
     const card=el('article','boardCard'),meta=el('div','boardMeta');
     card.dataset.kind=entry.kind;
        const next=!i&&entry.kind==='Deadline'&&entry.date>=dayOf(new Date());
     if(next)card.classList.add('nextDeadline');
     meta.append(el('strong','',next?t('Next deadline'):t(entry.kind)));
     if(entry.date){
      const d=new Date(entry.date+'T12:00:00');
      meta.append(el('time','',entry.date===dayOf(new Date())?t('Today'):d.toLocaleDateString(language==='id'?'id-ID':undefined,{month:'short',day:'numeric',year:'numeric'})));
     }
     const foot=el('footer');foot.append(el('small','',entry.author===me.id?t('Added by you'):t('Added by @')+entry.handle));
     if(owner()||entry.author===me.id)foot.append(button('Remove',async()=>{
      if(!confirm('Remove this Board entry? The message stays in chat.'))return;
      await api('boardRemove',{room:room.id,seq:entry.seq});stamp='';refresh();
     },'plain'));
     card.append(meta,el('p','',entry.text),foot);return card;
    });
    list.replaceChildren(...cards,empty);filterCards();
    clearTimeout(expiry);
    const first=Math.min(...decoded.map(e=>e.expires||Infinity));
    if(Number.isFinite(first))expiry=setTimeout(()=>{stamp='';list.replaceChildren();refresh()},Math.max(0,first-page.now));
   }catch(e){if(!stopped){stamp='';list.replaceChildren(el('p','detail',e.message))}}
   finally{loading=false}
  }
  const interval=setInterval(()=>{if(!document.hidden)refresh()},8000);
  cleanup(()=>{stopped=true;clearInterval(interval);clearTimeout(expiry)});refresh();
 }
 return {show,add};
}
export function roomReactions({room,me,el,button,api,clearSelection,toast,load}){
 const react=async(node,value)=>{
  clearSelection();
  try{
   await api('circleReact',await protect(room,node.post.seq,me.id,'reaction',value||null));load();
  }catch(e){toast(e.message)}
 };
 const picker=node=>reactionPicker(el,button,node.mineReaction,value=>react(node,value));
 async function paint(node,rows){
  const tag=JSON.stringify(rows);
  if(node.reactionTag===tag)return;
  node.reactionTag=tag;node.mineReaction='';
  node.querySelector('.groupReacts')?.remove();
  const counts=new Map();
  for(const r of rows){
   try{
    const value=await revealValue(room,r,'reaction');
    if(typeof value!=='string'||value.length>48||!/(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3)/u.test(value))continue;
    counts.set(value,(counts.get(value)||0)+1);if(r.person===me.id)node.mineReaction=value;
   }catch{}
  }
  if(!counts.size||node.reactionTag!==tag)return;
  const strip=el('div','groupReacts');
  for(const [value,n] of counts){
   const item=button(value+(n>1?' '+n:''),()=>react(node,node.mineReaction===value?'':value),'plain');
   item.setAttribute('aria-pressed',String(node.mineReaction===value));strip.append(item);
  }
  node.append(strip);
 }
 return {picker,paint};
}
// Only the envelope goes in history. A room/version/author/nonce-bound payload
// is fetched separately and acknowledged after durable local storage.
const fileID=(room,person,nonce,v)=>address(room,nonce,v,person,'media');
// Keep the original single-payload protocol available for older posts.
const limit=inlineLimit;
export async function sealAttachment(room,person,nonce,file){
 if(!file.size||file.size>limit)throw Error('Choose a file up to 5 MiB.');
 const version=room.version,key=room.key;
 return seal(key,fileID(room,person,nonce,version),b64(await file.arrayBuffer()));
}
export async function sealGroupUpload(room,person,nonce,file,prepared){
 if(file.size<=inlineLimit){
  const box=await sealAttachment(room,person,nonce,file);
  prepared?.(1);return box;
 }
 return sealUpload(room.key,fileID(room,person,nonce,room.version),file,prepared);
}
export async function readAttachment(room,post,box,meta){
 const key=roomKey(room,post.version),context=fileID(room,post.author,post.nonce,post.version);
 const type=photoType(meta.type)||/^video\/(mp4|webm)$/i.test(meta.type)||/^audio\/(webm|ogg|mp4|mpeg|wav)(;|$)/i.test(meta.type)?meta.type:'application/octet-stream';
 const data=await readUpload((name,payload)=>read(key,name,payload),context,box,type);
 if(data.size!==meta.size||data.size>fileLimit)throw Error('Invalid attachment.');
 return data;
}
export function groupFiles({room,me,api,el,button,mediaNode,showAttachment,log,messageSheet,toast,sendFile,isReady,translateRoom}){
 const panel=el('section','groupAttachments'),file=el('input'),photo=el('input');
 const cache=seq=>me.id+'/'+room.id+'/'+seq;
 let stopped=false,rec,clock,requesting=false;
 const stop=()=>{
  clearInterval(clock);
  if(rec){rec.onstop=null;if(rec.state==='recording')rec.stop();rec.stream.getTracks().forEach(t=>t.stop());rec=null}
 };
 const options=()=>{
  panel.replaceChildren(button('Photo',()=>photo.click(),'plain','photo'),button('File',()=>file.click(),'plain','file'),
   button('Voice',record,'plain','mic'),
   button('Auto translate',()=>panel.replaceChildren(translateRoom()),'plain groupTranslate','translate'));
 };
 const choose=blob=>{
  if(!blob||stopped)return;
  if(!blob.size||blob.size>fileLimit)return toast('Choose a file up to 500 MiB.');
  const meter=uploadMeter(blob,el,t),cancel=button('Cancel',hide,'plain');
  panel.replaceChildren(meter.node,cancel,button('Send',async e=>{
   const send=e.currentTarget;if(send.disabled)return;
   send.disabled=cancel.disabled=attach.disabled=true;meter.prepare(0);
   try{
    if(await sendFile(blob,meter)){
     await new Promise(done=>setTimeout(done,240));
     if(panel.contains(meter.node))hide();
    }
   }catch(err){toast(err.message)}
   finally{
    send.disabled=cancel.disabled=attach.disabled=false;
    if(panel.contains(meter.node))meter.state('');
   }
  },'primary'));
 };
 function hide(){stop();panel.hidden=true;panel.replaceChildren()}
 const attach=button('',()=>{
  if(!panel.hidden)return hide();
  if(!isReady())return;
  options();panel.hidden=false;
 },'plain groupAttach','plus');
 attach.setAttribute('aria-label',t('Attachments and auto translate'));
 for(const input of [file,photo]){
  input.type='file';input.hidden=true;
  input.onchange=()=>{const blob=input.files[0];input.value='';choose(blob)};
 }
 photo.accept='image/*';
 async function record(){
  if(requesting||rec||!isReady())return;
  requesting=true;let stream;
  try{
   stopVoice();stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(stopped||panel.hidden||!isReady()){stream.getTracks().forEach(t=>t.stop());return}
   rec=new MediaRecorder(stream,{audioBitsPerSecond:48000});
   const chunks=[],start=Date.now(),time=el('span','grow',t('Recording · 0s'));
   rec.ondataavailable=e=>chunks.push(e.data);
   rec.onstop=()=>{
    const blob=new Blob(chunks,{type:rec.mimeType});blob.seconds=(Date.now()-start)/1000;
    stop();choose(blob);
   };
   rec.onerror=()=>{hide();toast('Recording interrupted.')};
   rec.start();
   const finish=()=>{if(rec?.state==='recording')rec.stop()};
   panel.replaceChildren(time,button('Discard',hide,'plain'),button('Stop',finish,'primary'));
   clock=setInterval(()=>{
    const elapsed=Math.floor((Date.now()-start)/1000);time.textContent=t('Recording · ')+elapsed+'s';
    if(elapsed>=120)finish();
   },300);
  }catch{stream?.getTracks().forEach(t=>t.stop());hide();toast('Allow microphone access to record.')}
  finally{requesting=false}
 }
 panel.hidden=true;
 function render(node){
  const {post,content}=node,meta=content.file,ref=cache(post.seq);
  const slot=el('div','groupFile');
  let dead=false,url;
  node.append(slot);
  async function fetchMedia(){
   const cached=await local('get',ref).catch(()=>null);
   const box=cached||(await api('circleFile',{room:room.id,seq:post.seq})).file;
   const blob=await readAttachment(room,post,box,meta);
   if(!stopped&&!cached){
    try{
     await storeMedia(ref,box,post.expires);
     if(post.author!==me.id)api('circleAck',{room:room.id,seq:post.seq}).catch(()=>{});
    }catch{toast('Storage full. Save a copy before it expires.')}
   }
   return blob;
  }
  if(/^audio\/(webm|ogg|mp4|mpeg|wav)/i.test(meta.type)){
   if(meta.voice)slot.classList.add('voiceSlot');
   async function play(){
    slot.textContent=t('Opening…');
    try{
     const blob=await fetchMedia();
     if(dead||stopped)return;
     url=URL.createObjectURL(blob);slot.replaceChildren(mediaNode(blob,meta.name,url,false,meta));
    }catch{if(!dead)slot.replaceChildren(button('Retry attachment',play,'plain'))}
   }
   const observer=globalThis.IntersectionObserver&&new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){observer.disconnect();play()}
   },{rootMargin:'150px'});
   node.dispose=()=>{dead=true;observer?.disconnect();slot.querySelector('.voiceStrip')?.dispose?.();if(url)URL.revokeObjectURL(url)};
   if(meta.voice){if(observer)observer.observe(slot);else play()}
   else{
    slot.append(button('Open attachment',play,'plain'));
    if(post.author!==me.id)local('getKey',ref).then(found=>{
     if(!found&&!dead&&slot.querySelector('button'))slot.append(el('small','mediaBytes',fileSize(meta.size)));
    }).catch(()=>{});
   }
   return;
  }
  const clean=showAttachment(slot,meta,ref,post.author===me.id,post.expires,post.created,null,log,fetchMedia,(blob,onSave)=>{
   if(stopped||dead)return;
   url??=URL.createObjectURL(blob);
   messageSheet(node,'Attachment',[],[mediaNode(blob,meta.name,url,false,{...meta,onSave})]);
  });
  node.dispose=()=>{dead=true;clean();if(url)URL.revokeObjectURL(url)};
 }
 return {attach,panel,file,photo,render,hide,review(blob){
  if(!isReady())return toast('Group unavailable.');
  choose(blob);panel.hidden=false;
  if(blob.type.startsWith('image/')){
   const preview=el('img','sharedThumb');preview.alt=t('Photo');
   const url=URL.createObjectURL(blob);preview.onload=preview.onerror=()=>URL.revokeObjectURL(url);
   preview.src=url;panel.prepend(preview);
  }
 },get recording(){return !!rec||requesting},remember:(seq,box,expires)=>storeMedia(cache(seq),box,expires),
  forget:seq=>local('delete',cache(seq)).catch(()=>{}),close:()=>{stopped=true;hide()}};
}

