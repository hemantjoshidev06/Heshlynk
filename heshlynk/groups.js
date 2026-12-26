import {arrive,revealThread,reveal} from './motion.js';
import {validRef,legacyQuote,paintQuote,quoteLoader,quoteText,unavailable} from './quotes.js';
import {installSwipe} from './gestures.js';
import {b64,un64,seal,read} from './crypto.js';
const importKey=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
const context=(room,user)=>'group/'+room+'/'+user;
const epoch=(room,person,v=1)=>context(room,person)+(v===1?'':'/v'+v);
async function wrapKeys(room,version,name,persons,crypt){
 // Resolve every pinned identity before generating or sealing a single envelope.
 const channels=await Promise.all(persons.map(p=>crypt(p)));
 const raw=crypto.getRandomValues(new Uint8Array(32)),key=await importKey(raw);
 try{
  const boxes=await Promise.all(persons.map(async (p,i)=>({person:p.id,box:await seal(channels[i].key,epoch(room,p.id,version),b64(raw))})));
  return {room,boxes,title:await seal(key,'title/'+room,name)};
 }finally{raw.fill(0)}
}
export const createCircle=(name,persons,crypt)=>wrapKeys(crypto.randomUUID(),1,name,persons,crypt);
function signer(room,entry){
 // A successor can own a pending room whose envelope still belongs to the previous owner.
 const id=entry.pending||!entry.creator?(entry.issuer===undefined?entry.creator:entry.issuer):entry.creator;
 return {id:id||'former-'+room+'-'+(entry.version||1),handle:entry.issuerHandle||entry.handle||'former-owner',pub:entry.pub};
}
async function unwrap(id,entry,me,crypt){
 const {key}=await crypt(signer(id,entry));
 const raw=await read(key,epoch(id,me.id,entry.version),entry.envelope);
 return importKey(un64(raw));
}
export async function unlockRoom(room,me,crypt){
 const key=await unwrap(room.id,room,me,crypt);
 return {...room,key,keys:new Map(),name:await read(key,'title/'+room.id,room.title)};
}
export async function oldKeys(room,entries,me,crypt){
 for(const entry of entries||[]){
  if(room.keys.has(entry.version))await crypt(signer(room.id,entry));
  else room.keys.set(entry.version,await unwrap(room.id,entry,me,crypt));
 }
}
export async function postBox(room,me,message,nonce=crypto.randomUUID()){
 const version=room.version||1;
 return {room:room.id,version,nonce,body:await seal(room.key,epoch(room.id,me.id,version)+'/'+nonce,message)};
}
const postKey=(room,version)=>version===(room.version||1)?room.key:room.keys.get(version);
export async function postContent(room,post){
 const version=post.version||1;
 const data=await read(postKey(room,version),epoch(room.id,post.author,version)+'/'+post.nonce,post.body);
 if(typeof data==='string')return {text:data};
 if(typeof data?.text!=='string')throw Error('Invalid message');
 const {text,reply}=data;
 if(reply&&Object.hasOwn(reply,'seq'))return {text,reply:{seq:reply.seq}};
 if(typeof reply?.text==='string'&&typeof reply.handle==='string')
  return {text,reply:{handle:reply.handle.slice(0,32),text:reply.text.slice(0,180)}};
 return {text};
}
export async function groupQuote(reply,seq,known,load,name){
 if(!Object.hasOwn(reply,'seq'))return legacyQuote(reply);
 if(!validRef(reply.seq)||reply.seq>=seq)return null;
 const original=known.get(reply.seq)??await load(reply.seq);
 if(original?.post?.seq!==reply.seq||!original.content)return null;
 return quoteText(original.post,name(original.post),original.content.text);
}
export const messageText=async(room,post)=>(await postContent(room,post)).text;
export async function editBox(room,me,post,text){
 if(me.id!==post.author||!text.trim())throw Error('Only your own text can be edited.');
 const version=post.version||1,{reply}=await postContent(room,post);
 const body=await seal(postKey(room,version),epoch(room.id,me.id,version)+'/'+post.nonce,reply?{text,reply}:text);
 return {room:room.id,seq:post.seq,version,body};
}
async function currentRoom(id,{me,crypt,api}){
 const entry=(await api('circles')).rooms.find(r=>r.id===id);
 if(!entry)throw Error('Group unavailable.');
 return unlockRoom(entry,me,crypt);
}
export async function rotateRoom(room,people,crypt,{add,remove}={}){
 const next=people.filter(p=>p.id!==remove);
 if(add)next.push(add);
 return {...await wrapKeys(room.id,room.version+1,room.name,next,crypt),add:add?.id,remove,version:room.version,roster:room.roster};
}
const rotating=new Set();
export async function rotatePending(ids,ctx){
 for(const id of ids){
  if(rotating.has(id))continue;
  rotating.add(id);
  try{
   const room=await currentRoom(id,ctx);
   if(room.creator!==ctx.me.id||!room.pending||!room.joined)continue;
   const roster=await ctx.api('circleRoster',{room:id});
   if(roster.roster===room.roster&&roster.version===room.version)
    await ctx.api('circleRotate',await rotateRoom(room,roster.people,ctx.crypt));
   ctx.rotationIssues?.delete(id);
  }catch(e){
   if(!e.issue||!ctx.rotationIssues)throw e;
   ctx.rotationIssues.set(id,e.issue);
  }finally{rotating.delete(id)}
 }
}
export function rotationBanner(node,send,pending,sending=false){
 node.hidden=!pending;
 const text=pending?'Sending paused. The group owner must open Heshlynk to finish updating encryption. You can still read earlier messages.':'';
 if(node.textContent!==text)node.textContent=text;
 send.disabled=!!pending||sending;
}
const timers=[[0,'Off'],[3600,'1 hour'],[86400,'1 day'],[604800,'7 days']];
export function groups({reportAbuse,encryptionMark,messageSheet,confirmRemoval,clearSelection,me,contacts,crypt,api,el,open,button,toast,cleanup,showGroups,rotationIssues,reviewKey},start='list'){
 let dirty=false;
 const hint=text=>el('p','detail',text);
 function create(){
  const name=el('input'),selected=new Set(),people=el('section','roster'),title=hint('');
  name.placeholder='Group name';name.maxLength=48;name.setAttribute('aria-label','Group name');
  const send=button('Send invitations',async()=>{
   send.disabled=true;
   try{
    const data=await createCircle(name.value.trim(),[me,...selected],crypt);
    await api('circleCreate',data);
    if(send.isConnected)list(data.room);
   }catch(e){toast(e.message);update()}
  },'primary wide');
  function update(){
   send.disabled=!name.value.trim()||selected.size<2||selected.size>11;
   title.textContent='Select 2–11 contacts · '+selected.size+' selected';
  }
  for(const p of contacts.filter(p=>p.state==='friend')){
   const b=button(p.name+' · @'+p.handle,()=>{
    if(selected.has(p))selected.delete(p);else if(selected.size<11)selected.add(p);
    b.setAttribute('aria-pressed',selected.has(p));update();
   },'line');b.setAttribute('aria-pressed',false);people.append(b);
  }
  name.oninput=update;update();
  open('Create group',name,title,people,hint('People see the member list when they join, including invited usernames. Members can read earlier messages.'),send,button('Back to groups',()=>list(),'plain wide'));
 }
 function list(go){
  if(showGroups)return showGroups(go);
  return inline();
 }
 function inline(){
  const box=el('section','groupResults'),root=el('div','inlineGroups');
  const make=button('New group',create,'line groupCreate','plus');
  root.append(make,box);if(encryptionMark)root.append(encryptionMark());
  let rows=null,error='',query='',generation=0,loading=false,checkedAt=0,stamp='';
  function paint(){
   const q=query.toLowerCase();
   const visible=rows?.filter(r=>(r.name||'').toLowerCase().includes(q));
   const version=JSON.stringify([q,error,visible?.map(r=>[r.id,r.joined,r.name,r.total,r.handle,r.latest,r.unread,r.seen,r.version,r.roster,r.ttl,r.pending,r.issue?.message])]);
   if(version===stamp)return;
   stamp=version;box.replaceChildren();
   if(error)box.append(hint(error),button('Try again',()=>refresh(true),'outline wide'));
   if(!rows){if(!error)box.append(hint('Loading groups…'));return}
   if(!visible.length)box.append(hint(q?'No matching groups.':'Create a group with two or more contacts. Invitations will appear here.'));
   for(const room of visible){
    const invite=!room.joined,unread=!invite&&(room.unread??(room.latest>room.seen));
    const line=button('',()=>room.key&&!invite?chat(room):details(room),'contact groupRow');
    const mark=el('span','avatar',Array.from(room.name||'?')[0].toUpperCase());
    const text=el('span','grow');
    text.append(el('strong','',room.name||room.issue?.message||'Unable to open group'),el('small','',invite?'Invitation from @'+(room.handle||'deleted'):room.total+' people'));
    line.append(mark,text);
    if(unread||invite)line.append(el('small','groupTag',invite?'Invite':room.unread?String(room.unread):'New'));
    box.append(line);
   }
  }
  async function refresh(force=false,go){
   if(loading&&!force||!dirty&&!force&&Date.now()-checkedAt<12000)return;
   dirty=false;
   const ticket=++generation;loading=true;checkedAt=Date.now();
   try{
    const {rooms}=await api('circles');
    if(ticket!==generation||!root.isConnected)return;
    const old=new Map(rows?.map(r=>[r.id,r]));
    const next=await Promise.all(rooms.map(async r=>{
     const prior=old.get(r.id);
     try{
      if(prior?.key&&prior.title===r.title&&prior.envelope===r.envelope&&prior.pub===r.pub&&prior.version===r.version){
       await crypt(signer(r.id,r));return {...prior,...r};
      }
      return await unlockRoom(r,me,crypt);
     }catch(e){return {...r,issue:e.issue}}
    }));
    if(ticket!==generation||!root.isConnected)return;
    rows=next;error='';paint();
    const created=go&&rows.find(r=>r.id===go&&r.key&&r.joined);
    if(created&&!document.querySelector('dialog[open]'))chat(created);
   }catch(e){if(ticket===generation&&root.isConnected){error=e.message;paint()}}
   finally{if(ticket===generation)loading=false}
  }
  return {root,refresh,search(value){query=value;paint()}};
 }
 async function details(room,participants=[]){
  const invite=!room.joined,owner=!invite&&room.creator===me.id;
  const controls=[],ctx={me,crypt,api};
  if(room.issue)controls.push(button(room.issue.message+' · Review',()=>reviewKey(room.issue),'line'));
  function confirmed(b,label){
   if(b.dataset.confirm==='yes')return true;
   const text=b.textContent;b.dataset.confirm='yes';b.textContent=label;
   setTimeout(()=>{b.textContent=text;b.dataset.confirm=''},5000);return false;
  }
  if(owner&&room.key){
   const state=await api('circleRoster',{room:room.id});
   if(state.version!==room.version)return details(await currentRoom(room.id,ctx));
   participants=state.people;Object.assign(room,{ttl:state.ttl,roster:state.roster,total:participants.length});
   const timer=el('select'),line=el('label','line','New messages disappear');
   for(const [seconds,label] of timers){
    const option=el('option','',label);option.value=seconds;timer.append(option);
   }
   timer.value=room.ttl;line.append(timer);controls.push(line);
   timer.onchange=async()=>{
    timer.disabled=true;
    try{room.ttl=(await api('circleTimer',{room:room.id,ttl:Number(timer.value)})).ttl;toast('Timer updated for new messages')}
    catch(e){timer.value=room.ttl;toast(e.message)}finally{timer.disabled=false}
   };
   const change=async(b,options)=>{
    b.disabled=true;
    try{
     await api('circleRotate',await rotateRoom(room,participants,crypt,options));
     if(b.isConnected)await details(await currentRoom(room.id,ctx));
    }catch(e){if(e.issue)reviewKey(e.issue);else toast(e.message);b.disabled=false}
   };
   const available=contacts.filter(p=>p.state==='friend'&&!participants.some(m=>m.id===p.id));
   if(available.length&&participants.length<12)controls.push(button('Add member',()=>{
    open('Add member',hint('New members can read messages from their invitation onward.'),
     ...available.map(p=>button(p.name+' · @'+p.handle,e=>change(e.currentTarget,{add:p}),'line')),
     button('Back',()=>details(room),'plain wide'));
   },'line','plus'));
   for(const p of participants){
    const row=el('div','line');row.append(el('span','grow','@'+p.handle+(p.joined?'':' · Invited')));
    if(p.id!==me.id&&participants.length>3)row.append(button('Remove',e=>{
     const b=e.currentTarget;if(confirmed(b,'Confirm removal'))change(b,{remove:p.id});
    },'danger plain'));
    controls.push(row);
   }
  }else if(!invite){
   controls.push(hint('New message timer · '+timers.find(([s])=>s===room.ttl)?.[1]),...participants.map(p=>hint('@'+p.handle+(p.joined?'':' · Invited'))));
  }
  const action=button(invite?'Decline invitation':'Leave group',async e=>{
   if(!invite&&!confirmed(e.currentTarget,'Confirm leaving group'))return;
   await api('circleLeave',{room:room.id});list();
  },'danger line');
  open('Group details',el('h3','',room.name),hint(room.total+' people · Owner @'+(room.handle||'deleted')),
   ...controls,...(invite&&room.key?[button('Join group',async()=>{await api('circleJoin',{room:room.id});chat(await currentRoom(room.id,ctx))},'primary wide')]:[]),
   ...(!invite&&room.key?[button('Back to chat',()=>chat(room),'primary wide')]:[]),
   button('Report',()=>reportAbuse('group',room.id,room.name),'line','shield'),
   hint('Leaving removes your access. Earlier messages remain with the group.'),action,button('All groups',()=>list(),'plain wide'));
 }
 function chat(room){
  const log=el('section','groupLog'),info=el('p','groupStatus'),form=el('form','groupForm'),draft=el('textarea'),top=el('div','groupHeading');
  let members=[],closed=false,fetching=false,latest=0,first=0,again=false,more=false,pending;
  log.setAttribute('role','log');draft.maxLength=2000;draft.rows=1;draft.placeholder='Message group';draft.setAttribute('aria-label','Message group');
  const send=button('Send',null,'primary');send.type='submit';
  send.onpointerdown=e=>{if(document.activeElement===draft)e.preventDefault()};
  top.append(button('Groups',()=>list(),'plain','back'),button(room.name,()=>details(room,members),'plain','users'));
  const earlier=button('Earlier messages',()=>load(true),'plain wide');
  const banner=el('div','securityNotice'),verify=button('Review security code',()=>reviewKey(verify.issue),'line');
  banner.setAttribute('role','status');verify.hidden=true;
  let frozen=!!room.pending,sending=false;
  function updateBanner(issue){
   verify.issue=issue||(frozen&&rotationIssues?.get(room.id));verify.hidden=!verify.issue;
   if(verify.issue)verify.textContent=verify.issue.message+' · Review';
   rotationBanner(banner,send,frozen,sending||!!verify.issue);
  }
  updateBanner();
  const contextBar=el('div','groupContext');
  let mode=null;
  function cancelMode(){
   if(mode?.edit)draft.value=mode.saved;
   mode=null;contextBar.hidden=true;contextBar.replaceChildren();send.textContent='Send';
  }
  function quoteBlock(reply){
   const block=el('blockquote','groupQuote');
   block.append(el('strong','','@'+reply.handle),el('span','',reply.text));return block;
  }
  function compose(node,edit=false){
   if(!node?.content||sending)return;
   cancelMode();
   const {post,content}=node;
   const quote={handle:post.handle,text:Array.from(content.text).slice(0,90).join('')};
   mode={edit,post,saved:draft.value};
   if(edit){draft.value=content.text;send.textContent='Save'}
   contextBar.hidden=false;reveal(contextBar);
   contextBar.append(el('strong','',edit?'Editing':'Reply'),quoteBlock(quote),button('Cancel',cancelMode,'plain'));
   draft.focus({preventScroll:true});
  }
  function menu(node){
   if(!node)return;
   const {content,post}=node,mine=post.author===me.id;
   const more=async op=>{
    await api(op,{room:room.id,seq:post.seq});
    if(mode?.post.seq===post.seq)cancelMode();
    node.remove();dirty=true;load();
   };
   const items=[];
   if(content){
    items.push(['copy','Copy text','copy',async()=>{
     try{await navigator.clipboard.writeText(content.text);toast('Copied')}
     catch{
      const copy=el('textarea');copy.value=content.text;copy.readOnly=true;
      messageSheet(node,'Copy text',[],[copy]);copy.select();
     }
    }],['reply','Reply','quote',()=>compose(node)]);
    if(mine)items.push(['edit','Edit','ink',()=>compose(node,true)]);
   }
   items.push(['info','Message info','info',()=>{
    const time=ms=>new Date(ms).toLocaleString();
    messageSheet(node,'Message info',[],[hint('Sent · '+time(post.created)),...(post.edited?[hint('Edited · '+time(post.edited))]:[]),
     hint(post.expires?'Expires · '+time(post.expires):'Expiry · Off')]);
   }],['hide','Delete for me','trash',()=>confirmRemoval(node,()=>more('circleHide'))]);
   if(mine)items.push(['delete','Delete for everyone','trash',()=>confirmRemoval(node,()=>more('circleDelete'),true)]);
   if(!mine&&content?.text)items.push(['report','Report','shield',()=>reportAbuse('group',room.id,room.name,{id:post.seq,text:content.text})]);
   messageSheet(node,'Group message',items);
  }
  const bubble=seq=>log.querySelector('[data-letter="'+seq+'"]');
  installSwipe(seq=>compose(bubble(seq)),seq=>menu(bubble(seq)),log);
  cancelMode();
  form.append(draft,send);open('Group chat',top,banner,verify,log,info,contextBar,form);
  const fetchOriginal=quoteLoader(async(seq,rev)=>{
   if(closed||revision!==rev)return;
   const page=await api('circleHistory',{room:room.id,before:seq+1});
   const post=page.data.find(p=>p.seq===seq);
   if(!post||closed||page.revision!==rev||revision!==rev)return;
   await oldKeys(room,page.keys,me,crypt);
   return {post,content:await postContent(room,post)};
  });
  const authorName=post=>post.author===me.id?'You':contacts.find(p=>p.id===post.author)?.name||'@'+post.handle;
  const expiry=new Set();let revision,firstPaint=true,refreshing=false;
  function resetLog(){
   for(const timer of expiry)clearTimeout(timer);
   if(log.querySelector('.messagePicked'))clearSelection();
   expiry.clear();log.replaceChildren();latest=first=0;more=false;refreshing=true;
  }
  async function load(older=false){
   if(closed)return;if(fetching){again=true;return}
   fetching=true;
   try{
    const page=await api('circleHistory',{room:room.id,...(older?{before:first}:{after:latest})});
    if(closed)return;
    frozen=!!page.pending;updateBanner();
    const {data,people}=page;
    if(page.version!==room.version||page.roster!==room.roster){
     const previousKeys=room.keys;
     Object.assign(room,await currentRoom(room.id,{api,me,crypt}));
     for(const [version,key] of previousKeys)room.keys.set(version,key);
     if(!people||page.version!==room.version){resetLog();again=true;return}
    }
    if(revision!==undefined&&page.revision!==revision&&(latest||older)){
     resetLog();revision=page.revision;again=true;return;
    }
    revision=page.revision;room.ttl=page.ttl;
    if(people)members=people;
    await oldKeys(room,page.keys,me,crypt);
    const nodes=await Promise.all(data.slice().reverse().map(async post=>{
     const mine=post.author===me.id;
     const b=el('article','bubble'+(mine?' mine':''));
     b.dataset.letter=post.seq;b.post=post;
     try{b.content=await postContent(room,post)}catch{}
     b.append(el('small','tag',mine?'You':'@'+post.handle));
     if(b.content?.reply)b.append(el('blockquote','groupQuote',unavailable));
     b.append(el('div','body',b.content?.text??'Cannot decrypt this message.'),el('small','meta',(post.edited?'edited · ':'')+new Date(post.created).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})));
     if(post.expires){
      b.append(el('small','meta','Disappears '+new Date(post.expires).toLocaleString()));
      const timer=setTimeout(()=>{
       if(b.classList.contains('messagePicked'))clearSelection();
       if(mode?.post.seq===post.seq)cancelMode();
       b.remove();expiry.delete(timer);
      },Math.max(0,post.expires-page.now));expiry.add(timer);
     }
     const actions=button('',()=>menu(b),'msgMenu','more');
     actions.setAttribute('aria-haspopup','dialog');actions.setAttribute('aria-label','Message actions');b.append(actions);
     return b;
    }));
    if(closed){resetLog();return}
    const end=log.scrollHeight-log.scrollTop,near=end-log.clientHeight<100;
    if(older||!latest){more=data.length===40;earlier.remove()}
    if(!older&&latest&&nodes.length===40)again=true;
    if(!older&&!firstPaint&&!refreshing&&near){
     for(const node of nodes.slice(-4))arrive(node,node.classList.contains('mine'));
    }
    if(data.length){
     if(!first||older)first=data.at(-1).seq;
     if(!older)latest=data[0].seq;
     if(older)log.prepend(...nodes);else log.append(...nodes);
    }
    if(nodes.some(b=>b.content?.reply)){
     const known=new Map([...log.querySelectorAll('article[data-letter]')].map(node=>[node.post.seq,node]));
     const rev=revision;
     for(const b of nodes)if(b.content?.reply){
      const block=b.querySelector('.groupQuote');
      groupQuote(b.content.reply,b.post.seq,known,seq=>fetchOriginal(seq,rev),authorName).catch(()=>null).then(result=>{
       if(closed||!block.isConnected||revision!==rev)return;
       const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<60;
       const height=log.scrollHeight;
       paintQuote(block,result,el);
       if(older&&block.getBoundingClientRect().bottom<log.getBoundingClientRect().top)log.scrollTop+=log.scrollHeight-height;
       else if(bottom)log.scrollTop=log.scrollHeight;
      });
     }
    }
    if(more&&!earlier.isConnected)log.prepend(earlier);
    if(older)log.scrollTop=log.scrollHeight-end;else if(near)log.scrollTop=log.scrollHeight;
    if(firstPaint){revealThread(log);firstPaint=false}
    refreshing=false;
    info.textContent=latest||frozen?'':'Start the conversation';
   }catch(e){if(e.status===403){resetLog();draft.disabled=true;send.disabled=true}if(e.issue)updateBanner(e.issue);info.textContent=e.message}
   finally{fetching=false;if(again&&!closed){again=false;load()}}
  }
  form.onsubmit=async e=>{
   e.preventDefault();const value=draft.value.trim();if(!value||send.disabled)return;
   draft.focus({preventScroll:true});sending=true;updateBanner();
   try{
    const active=mode;
    if(active?.edit){
     const data=await editBox(room,me,active.post,value);
     if(frozen||closed||verify.issue||mode!==active)return;
     await api('circleEdit',data);
    }else{
     const payload=active?{text:value,reply:{seq:active.post.seq}}:value;
     if(pending?.value!==value||pending?.mode!==active)pending={value,mode:active,data:await postBox(room,me,payload)};
     else if(pending.data.version!==room.version)pending.data=await postBox(room,me,payload,pending.data.nonce);
     if(frozen||closed||verify.issue||mode!==active)return;
     await api('circleSend',pending.data);pending=null;
    }
    if(mode===active&&draft.value.trim()===value){draft.value='';cancelMode()}
    load();
   }catch(e){if(e.status===409)load();toast(e.message+' Draft kept here.')}finally{sending=false;updateBanner(verify.issue)}
  };
  draft.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&innerWidth>740){e.preventDefault();form.requestSubmit()}};
  const interval=setInterval(()=>{if(!document.hidden&&navigator.onLine&&log.isConnected)load()},2000);
  cleanup(()=>{closed=true;dirty=true;clearInterval(interval);resetLog()});load();
 }
 if(start==='create')create();else return inline();
}
