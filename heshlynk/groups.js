import {groupSettings} from './group-settings.js';
import {paintPixels} from './pixels.js';
import {composerEmoji} from './composer-emoji.js';
import {originalText} from './translation.js';
import {t,language} from './i18n.js';
import {chatDate} from './overview.js';
const uiLocale=language==='id'?'id-ID':undefined;
const messageTime=new Intl.DateTimeFormat(uiLocale,{hour:'2-digit',minute:'2-digit'}).format;
import {fileLimit} from './transfers.js';
import {classBoard,groupFiles,roomReactions,sealGroupUpload} from './classroom.js';
import {arrive,revealThread,reveal,watchThread} from './motion.js';
import {validRef,legacyQuote,paintQuote,quoteLoader,quoteText,unavailable} from './quotes.js';
import {installSwipe,selectMany,runBatch,stampDelivery,canRecall} from './gestures.js';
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
export async function inboxGroups(entries,cache,me,crypt){
 const previous=new Map(cache.map(r=>[r.id,r]));
 return Promise.all(entries.filter(r=>r.joined).map(async entry=>{
  let name;
  const old=previous.get(entry.id);
  try{
   if(old?.trusted&&old.title===entry.title&&old.pub===entry.pub&&old.envelope===entry.envelope&&old.version===entry.version){
    await crypt(signer(entry.id,entry));name=old.name;
   }else name=(await unlockRoom(entry,me,crypt)).name;
  }catch{}
  return {...entry,group:true,trusted:typeof name==='string',name:typeof name==='string'?name:'Encrypted group'};
 }));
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
 const value=originalText(data)?{text,original:data.original,from:data.from,to:data.to}:{text};
 if(data.file&&post.media){
  const {name,type,size,voice}=data.file;
  if(typeof name!=='string'||typeof type!=='string'||!Number.isSafeInteger(size)||size<=0||size>fileLimit)throw Error('Invalid attachment');
  return {...value,file:{name:name.slice(0,180),type:type.slice(0,120),size,voice:!!voice,seconds:data.file.seconds,caption:!!data.file.caption},...(reply&&validRef(reply.seq)?{reply:{seq:reply.seq}}:{})};
 }
 if(reply&&Object.hasOwn(reply,'seq'))return {...value,reply:{seq:reply.seq}};
 if(typeof reply?.text==='string'&&typeof reply.handle==='string')
  return {...value,reply:{handle:reply.handle.slice(0,32),text:reply.text.slice(0,180)}};
 return value;
}
export async function groupQuote(reply,seq,known,load,name){
 if(!Object.hasOwn(reply,'seq'))return legacyQuote(reply);
 if(!validRef(reply.seq)||reply.seq>=seq)return null;
 const original=known.get(reply.seq)??await load(reply.seq);
 if(original?.post?.seq!==reply.seq||!original.content)return null;
 return quoteText(original.post,name(original.post),original.content.text);
}
export const messageText=async(room,post)=>(await postContent(room,post)).text;
export async function editBox(room,me,post,text,translation){
 if(me.id!==post.author||!text.trim())throw Error('Only your own text can be edited.');
 const version=post.version||1,{reply}=await postContent(room,post);
 const message=translation?.original?{...translation,...(reply?{reply}:{})}:reply?{text,reply}:text;
 const body=await seal(postKey(room,version),epoch(room.id,me.id,version)+'/'+post.nonce,message);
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
 const text=pending?t('Sending paused. The group owner must open Heshlynk to finish updating encryption. You can still read earlier messages.'):'';
 if(node.textContent!==text)node.textContent=text;
 send.disabled=!!pending||sending;
}
export function visibleGroupPost(node,{covered,bottom,height,now}){
 if(covered||height<=0||bottom>12||!node?.content)return;
 const {seq,expires}=node.post;
 if(expires==null||expires>now)return seq;
}
// Only inspect the decrypted body of a visible post. Replies, sender labels,
// ciphertext and placeholder text are deliberately outside the search index.
export function groupMatches(nodes,query,now){
 const clean=value=>value.trim().normalize('NFC').toLowerCase();
 const needle=clean(query);
 return needle?Array.from(nodes).filter(({content,post})=>content&&
  (post.expires==null||post.expires>now)&&clean(content.text).includes(needle)):[];
}
export function groupSearch({log,top,el,button,older,now}){
 const bar=el('section','groupSearch'),input=el('input'),status=el('small'),controls=el('div','groupSearchState');
 const icon=(title,action,cls,svg)=>{
  const b=button('',action,'plain '+cls,svg);b.title=title;b.setAttribute('aria-label',title);return b;
 };
 let hits=[],active,more=false,waiting=false;
 function select(node,jump=true){
  active?.classList.remove('groupHit');
  active=node;
  active?.classList.add('groupHit');
  if(active&&jump)active.scrollIntoView({block:'center',inline:'nearest'});
  const count=hits.length;
  status.textContent=count?(hits.indexOf(active)+1)+t(' of ')+count:more?t('No matches here'):t('No matches');
  previous.disabled=next.disabled=count<2;
 }
 function move(step){
  if(hits.length)select(hits[(hits.indexOf(active)+step+hits.length)%hits.length]);
 }
 const previous=icon('Previous match',()=>move(-1),'groupPrevious','down');
 const next=icon('Next match',()=>move(1),'groupNext','down');
 const expand=button('Search earlier',async()=>{
  if(waiting)return;
  waiting=expand.disabled=true;
  try{await older()}finally{waiting=expand.disabled=false}
 },'plain');
 function refresh(hasMore=more,olderPage=false){
  more=hasMore;
  if(bar.hidden)return;
  const before=hits[0]?.post.seq;
  hits=groupMatches(log.querySelectorAll('article[data-letter]'),input.value,now());
  const earlierHit=olderPage&&hits.filter(n=>!before||n.post.seq<before).at(-1);
  const focus=earlierHit||(hits.includes(active)?active:hits.at(-1));
  select(focus,active!==focus);
  controls.hidden=!input.value.trim();
  expand.hidden=!more;
 }
 const close=icon('Close search',()=>{
  input.value='';hits=[];select(null);bar.hidden=true;top.hidden=false;launch.focus({preventScroll:true});
 },'groupSearchClose','back');
 const launch=icon('Search group messages',()=>{
  bar.hidden=false;top.hidden=true;refresh();input.focus({preventScroll:true});
 },'groupFind','search');
 input.type='search';input.placeholder='Search messages';input.autocomplete='off';input.spellcheck=false;
 input.maxLength=2000;input.setAttribute('aria-label','Search group messages');
 input.oninput=()=>{hits=[];select(null);refresh()};
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();close.click()}
  if(e.key==='Enter'){e.preventDefault();move(e.shiftKey?1:-1)}
 };
 status.setAttribute('role','status');controls.append(status,expand);
 bar.hidden=true;bar.setAttribute('role','search');bar.append(close,input,previous,next,controls);top.append(launch);
 return {bar,refresh,get engaged(){return !bar.hidden&&!!input.value.trim()}};
}
export function groups({groupSeen=()=>{},live=()=>false,icon,prepareText,clearDraftTranslation,activePair,translationPanel,makeView,translated=async data=>data,avatar,mediaNode,showAttachment,reportAbuse,encryptionMark,messageSheet,confirmRemoval,clearSelection,me,contacts,crypt,api,el,open,button,toast,cleanup,showGroups,rotationIssues,reviewKey},start='list'){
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
   title.textContent=t('Select 2–11 contacts · ')+selected.size+t(' selected');
  }
  const friends=contacts.filter(p=>p.state==='friend');
  const search=el('input','memberLookup'),empty=hint('No contacts found.');
  search.type='search';search.placeholder='Search contacts';search.setAttribute('aria-label','Search contacts');
  search.autocomplete='off';search.hidden=friends.length<5;
  for(const p of friends){
   const b=button('',()=>{
    if(selected.has(p))selected.delete(p);
    else if(selected.size<11)selected.add(p);
    else return toast('Choose up to 11 contacts.');
    b.setAttribute('aria-pressed',selected.has(p));update();
   },'line memberChoice');
   const copy=el('span','grow');
   copy.append(el('strong','',p.name),el('small','','@'+p.handle));
   if(avatar)b.append(avatar(p));
   b.append(copy);
   b.setAttribute('aria-pressed',false);people.append(b);
  }
  empty.hidden=!!friends.length;
  if(!friends.length)empty.textContent=t('Add at least two contacts to start a group.');
  search.oninput=()=>{
   const q=search.value.trim().toLowerCase().replace(/^@/,'');
   let count=0;
   friends.forEach((p,i)=>{
    const hit=(p.name+' '+p.handle).toLowerCase().includes(q);
    people.children[i].hidden=!hit;
    if(hit)count++;
   });
   people.scrollTop=0;empty.hidden=count>0;
  };
  name.oninput=update;update();
  open('Create group',name,title,search,people,empty,hint('People see the member list when they join, including invited usernames. Members can read earlier messages.'),send,button('Back to groups',()=>list(),'plain wide'));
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
    text.append(el('strong','',room.name||room.issue?.message||t('Unable to open group')),el('small','',invite?t('Invitation from @')+(room.handle||'deleted'):room.total+t(' people')));
    line.append(mark,text);
    if(unread||invite)line.append(el('small','groupTag',invite?t('Invite'):room.unread?String(room.unread):t('New')));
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
 function details(room){
  const invite=!room.joined,controls=[];
  if(room.issue)controls.push(button(room.issue.message+' · Review',()=>reviewKey(room.issue),'line'));
  if(invite&&room.key)controls.push(button('Join group',async e=>{
   const b=e.currentTarget;b.disabled=true;
   try{
    await api('circleJoin',{room:room.id});
    const joined=await currentRoom(room.id,{me,crypt,api});
    if(b.isConnected)chat(joined);
   }finally{b.disabled=false}
  },'primary wide'));
  const action=button(invite?'Decline invitation':'Leave group',async e=>{
   const b=e.currentTarget;
   if(!invite&&!b.dataset.confirm){
    b.dataset.confirm='yes';b.textContent=t('Confirm leaving group');
    setTimeout(()=>{b.textContent=t('Leave group');delete b.dataset.confirm},5000);return;
   }
   await api('circleLeave',{room:room.id});if(b.isConnected)list();
  },'danger line');
  open('Group details',el('h3','',room.name||t('Encrypted group')),hint(room.total+' '+t('people')+' · '+t('Owner')+' @'+(room.handle||'deleted')),
   ...controls,button('Report',()=>reportAbuse('group',room.id,room.name),'line','shield'),
   ...(invite?[]:[hint('Leaving removes your access. Earlier messages remain with the group.')]),action,button('All groups',()=>list(),'plain wide'));
 }
 function chat(room,restored='',shared){
  const log=el('section','groupLog'),info=el('p','groupStatus'),form=el('form','groupForm'),draft=el('textarea'),top=el('div','groupHeading');
  let preferences,closed=false,fetching=false,latest=0,first=0,again=false,more=false,pending;
  log.setAttribute('role','log');draft.maxLength=2000;draft.rows=1;draft.placeholder='Message group';draft.setAttribute('aria-label','Message group');
  draft.value=restored;
  const send=button('Send',null,'primary groupSend','send');send.type='submit';send.setAttribute('aria-label','Send');
  send.onpointerdown=e=>{if(document.activeElement===draft)e.preventDefault()};
  const board=classBoard({room,me,button,el,api,open,toast,cleanup,messageSheet,clearSelection,
   keys:entries=>oldKeys(room,entries,me,crypt),back:()=>chat(room,draft.value)});
  const reactions=roomReactions({room,me,el,button,api,clearSelection,toast,load});
  const back=button('',()=>list(),'plain','back');back.setAttribute('aria-label','Groups');
  const title=button('',settings,'plain groupName');
  const gear=button('',settings,'plain groupGear','gear');
  gear.title=t('Group settings');gear.setAttribute('aria-label',gear.title);
  const scope='group/'+room.id,subtitle=el('small');
  draft.addEventListener('input',()=>prepareText?.(scope,draft));
  let pair=activePair(scope),translatedView=makeView(log,paintPixels);
  function subtitleText(){
   subtitle.textContent=room.total+(language==='id'?' anggota':' members');
   if(pair)subtitle.append(el('span','translating',' · '+t('Translating')));
  }
  subtitleText();title.append(el('strong','',room.name),subtitle);
  const boardButton=button('Board',board.show,'groupBoard','board');boardButton.setAttribute('aria-label','Class Board');
  top.append(back,title,boardButton);
  const earlier=button('Earlier messages',()=>load(true),'plain wide');
  let clockOffset=0;
  const search=groupSearch({log,top,el,button,now:()=>Date.now()+clockOffset,older:()=>load(true)});
  top.append(gear);
  function settings(){
   if(preferences||closed)return;
   if(sending||files.recording)return toast('Finish sending or recording first.');
   emojis.close();
   const host=top.closest('dialog'),content=top.parentElement,trigger=document.activeElement===title?title:gear;
   const ctx={api,me,crypt};
   function dismiss(){
    panel.remove();content.inert=false;preferences=null;
   }
   function resume(){
    dismiss();trigger.focus({preventScroll:true});load();
   }
   async function refresh(){
    // The member query requests no posts, delivery receipts or read marks.
    const owner=room.creator===me.id;
    const state=owner?await api('circleRoster',{room:room.id}):
     await api('circleHistory',{room:room.id,before:1,deferSeen:true});
    if(!panel.isConnected)return [];
    if(state.version!==room.version||state.roster!==room.roster||state.creator!==room.creator){
     const latestRoom=await currentRoom(room.id,ctx);
     if(!panel.isConnected)return [];
     const previous=room.keys;
     Object.assign(room,latestRoom);
     for(const [v,k] of previous)room.keys.set(v,k);
     subtitleText();
     if(state.creator!==room.creator||state.version!==room.version||state.roster!==room.roster||!owner&&room.creator===me.id)
      throw Error('Group changed. Refresh and try again.');
    }
    Object.assign(room,{ttl:state.ttl,ownerOnly:state.ownerOnly,muted:state.muted||0,total:state.people.length});
    frozen=!!state.pending;updateBanner(verify.issue);subtitleText();
    return state.people;
   }
   const {panel,reload}=groupSettings({room,me,contacts,el,button,icon,avatar,api,toast,reviewKey,
    back:resume,board:board.show,activePair:()=>activePair(scope),translate:translateRoom,refresh,all:()=>list(),
    report:()=>reportAbuse('group',room.id,room.name),
    leave:async()=>{await api('circleLeave',{room:room.id});if(panel.isConnected)list()},
    change:async(people,options)=>{
     const data=await rotateRoom(room,people,crypt,options);
     if(panel.isConnected)await api('circleRotate',data);
    }
   });
   preferences={dismiss};content.inert=true;host.append(panel);reload();
  }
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
   mode=null;contextBar.hidden=true;contextBar.replaceChildren();send.classList.remove('saving');send.setAttribute('aria-label','Send');
  }
  function quoteBlock(reply){
   const block=el('blockquote','groupQuote');
   block.append(el('strong','','@'+reply.handle),el('span','',reply.text));return block;
  }
  function compose(node,edit=false){
   if(!node?.content||sending)return;
   if(!files.panel.hidden)return toast('Finish or cancel the attachment first.');
   cancelMode();
   const {post,content}=node;
   const quote={handle:post.handle,text:Array.from(content.text).slice(0,90).join('')};
   mode={edit,post,saved:draft.value};
   if(edit){draft.value=originalText(content)||content.text;send.setAttribute('aria-label','Save');send.classList.add('saving')}
   contextBar.hidden=false;reveal(contextBar);
   contextBar.append(el('strong','',edit?t('Editing'):t('Reply')),quoteBlock(quote),button('Cancel',cancelMode,'plain'));
   draft.focus({preventScroll:true});
  }
  function selectGroup(node){
   const mutate=op=>async nodes=>{
    const count=await runBatch(nodes,async b=>{
     if(!b.isConnected||b.post.expires&&b.post.expires<=Date.now())throw Error('Message unavailable.');
     await api(op,{room:room.id,seq:b.post.seq});
     if(closed)return;
     if(mode?.post.seq===b.post.seq)cancelMode();
     b.dispose?.();if(b.post.media)files.forget(b.post.seq);b.remove();
    },()=>!closed);
    if(closed)return;
    if(count!==nodes.length)toast('Some messages could not be updated.');
    syncDates();search.refresh();dirty=true;load();
   };
   selectMany({log,head:top,node,el,button,t,toast,messageSheet,more:menu,
    reactions:b=>b.content&&!frozen?reactions.picker(b):null,actions:[
    ['Reply','quote',b=>!!b.content,([b])=>compose(b)],
    ['Add to Board','board',b=>!!b.content&&!frozen&&(!room.ownerOnly||room.creator===me.id),([b])=>board.add(b)],
    ['Copy text','copy',b=>!!b.content?.text&&!b.post.media,async nodes=>{
     await navigator.clipboard.writeText(nodes.map(b=>b.querySelector('.body').innerText||b.content.text).join('\n'));toast('Copied')
    }],
    ['Delete for me','trash',()=>true,mutate('circleHide'),'Delete for me? Others will still see it.'],
    ['Delete for everyone','trash',b=>b.post.author===me.id&&canRecall(b.post),mutate('circleDelete'),'Delete for everyone? Saved files, quotes and forwarded copies may remain.']
   ]});
  }
  function menu(node){
   if(!node)return;
   const {content,post}=node,mine=post.author===me.id;
   const more=async op=>{
    await api(op,{room:room.id,seq:post.seq});
    if(mode?.post.seq===post.seq)cancelMode();
    node.dispose?.();if(post.media)files.forget(post.seq);
    node.remove();syncDates();search.refresh();dirty=true;load();
   };
   const items=[['multiple','Select multiple','multiple',()=>selectGroup(node)]];
   const attachment=node.querySelector('.mediaFrame,.fileTile');
   if(attachment?.saveFile)items.push(['download','Save to device','saveMedia',attachment.saveFile]);
   if(content){
    items.push(['copy','Copy text','copy',async()=>{
     try{await navigator.clipboard.writeText(content.text);toast('Copied')}
     catch{
      const copy=el('textarea');copy.value=content.text;copy.readOnly=true;
      messageSheet(node,'Copy text',[],[copy]);copy.select();
     }
    }],['reply','Reply','quote',()=>compose(node)]);
    if(!frozen&&(!room.ownerOnly||room.creator===me.id))items.push(['board','Add to Board','board',()=>board.add(node)]);
    if(mine&&!post.media)items.push(['edit','Edit','ink',()=>compose(node,true)]);
   }
   items.push(['info','Message info','info',()=>{
    const time=ms=>new Date(ms).toLocaleString(uiLocale);
    messageSheet(node,'Message info',[],[hint(t('Sent · ')+time(post.created)),...(post.edited?[hint(t('Edited · ')+time(post.edited))]:[]),
     hint(post.expires?t('Expires · ')+time(post.expires):'Expiry · Off')]);
   }],['hide','Delete for me','trash',()=>confirmRemoval(node,()=>more('circleHide'))]);
   if(mine&&canRecall(post))items.push(['delete','Delete for everyone','trash',()=>confirmRemoval(node,()=>more('circleDelete'),true,false,post.deleteUntil),post.deleteUntil]);
   else if(mine&&!post.deliveredAt)items.push(['delete','Cancel send','trash',()=>{if(confirm(t('Cancel send?')))return more('circleDelete')}]);
   if(!mine)items.push(['report','Report','shield',()=>reportAbuse('group',room.id,room.name,content?.text&&!post.media?{id:post.seq,text:content.text}:undefined)]);
   messageSheet(node,'Group message',items,content&&!frozen?[reactions.picker(node)]:[]);
  }
  // A page boundary or a deleted post can move the first bubble of a day.
  function syncDates(){
   const unused=new Set(log.querySelectorAll(':scope > .date')),now=Date.now();
   let previous='';
   for(const b of log.querySelectorAll('article[data-letter]')){
    const at=b.post.created,key=new Date(at).toDateString();
    if(key===previous)continue;
    const label=b.previousElementSibling;
    if(unused.has(label)&&new Date(label.chatTime).toDateString()===key)unused.delete(label);
    else b.before(chatDate(el,at,now));
    previous=key;
   }
   for(const label of unused)label.remove();
  }
  const bubble=seq=>log.querySelector('[data-letter="'+seq+'"]');
  installSwipe(seq=>compose(bubble(seq)),seq=>menu(bubble(seq)),log);
  cancelMode();
  let retryFile;
  const canAttach=()=>{
   if(mode?.edit){toast('Finish editing first.');return false}
   return !closed&&!sending&&!frozen&&!verify.issue;
  };
  function translateRoom(returnToSettings){
   return translationPanel(scope,changed=>{
    if(returnToSettings)returnToSettings();else files.hide();
    if(!changed||closed)return;
    pair=activePair(scope);subtitleText();
    translatedView.close();translatedView=makeView(log,paintPixels);
    for(const b of log.querySelectorAll('article[data-letter]')){
     const body=b.querySelector('.body');
     if(b.content&&body)translatedView.show(body,b.content,b.post.author===me.id,pair);
    }
   },true,()=>{if(!closed){pair=activePair(scope);subtitleText()}});
  }
  const files=groupFiles({room,me,api,el,button,mediaNode,showAttachment,log,messageSheet,toast,translateRoom,isReady:canAttach,sendFile:async(blob,meter)=>{
   if(!canAttach())return;
   const active=mode,value=draft.value.trim();
   sending=true;updateBanner();
   try{
    if(retryFile?.blob!==blob||retryFile.mode!==active||retryFile.value!==value||retryFile.data.version!==room.version){
     const nonce=crypto.randomUUID(),version=room.version;
     const file={name:(blob.name||'Voice message').slice(0,180),size:blob.size,type:blob.type,voice:!blob.name,seconds:blob.seconds,caption:!!value};
     const text=value||(!blob.name?'Voice message':blob.type.startsWith('image/')?'Photo':file.name);
     const caption=value?await translated({text},8400,scope,()=>!closed&&active===mode):{text};
     if(!caption)return;
     const [data,box]=await Promise.all([postBox(room,me,{...caption,file,...(active?{reply:{seq:active.post.seq}}:{})},nonce),sealGroupUpload(room,me.id,nonce,blob,meter.prepare)]);
     if(room.version!==version)throw Error('Group changed. Try again.');
     retryFile={blob,mode:active,value,data:{...data,file:box}};
    }
    if(closed||active!==mode||frozen||verify.issue)return;
    const {seq}=await api('circleSend',retryFile.data,undefined,meter.upload);
    await files.remember(seq,retryFile.data.file,room.ttl?Date.now()+room.ttl*1000:null).catch(()=>toast('Could not keep a local copy.'));
    retryFile=null;
    if(active===mode&&draft.value.trim()===value){draft.value='';cancelMode()}
    load();return true;
   }finally{sending=false;updateBanner(verify.issue)}
  }});
  form.append(files.attach,draft,send,files.file,files.photo);
  open('Group chat',top,search.bar,banner,verify,log,info,contextBar,files.panel,form);
  if(shared)files.review(shared);
  const stopWatching=watchThread(log,()=>!closed&&search.bar.hidden);
  const emojis=composerEmoji({el,button,toast,draft,thread:form.parentElement,room:true});
  const fetchOriginal=quoteLoader(async(seq,rev)=>{
   if(closed||revision!==rev)return;
   const page=await api('circleHistory',{room:room.id,before:seq+1,deferSeen:true});
   const post=page.data.find(p=>p.seq===seq);
   if(!post||closed||page.revision!==rev||revision!==rev)return;
   await oldKeys(room,page.keys,me,crypt);
   return {post,content:await postContent(room,post)};
  });
  const authorName=post=>post.author===me.id?t('You'):contacts.find(p=>p.id===post.author)?.name||'@'+post.handle;
  const expiry=new Set();let revision,firstPaint=true,refreshing=false,seen=room.seen||0;
  function resetLog(){
   for(const timer of expiry)clearTimeout(timer);
   if(log.querySelector('.messagePicked'))clearSelection();
   for(const node of log.querySelectorAll('article'))node.dispose?.();
   expiry.clear();log.replaceChildren();latest=first=0;more=false;refreshing=true;search.refresh(false);
  }
  function readThrough(){
   return latest>seen&&visibleGroupPost(log.lastElementChild,{
     covered:document.hidden||!document.hasFocus()||!log.isConnected||!log.closest('dialog[open]')||
      !search.bar.hidden||!verify.hidden||document.documentElement.hasAttribute('data-covered')||
      document.querySelector('dialog[open]:not(#modal),#call:not([hidden])'),
     height:log.clientHeight,bottom:log.scrollHeight-log.scrollTop-log.clientHeight,now:Date.now()+clockOffset
    });
  }
  async function load(older=false){
   if(closed||preferences)return;if(fetching){if(older)again='earlier';else if(!again)again=true;return}
   fetching=true;
   try{
    const seenThrough=!older&&readThrough();
    const visible=[...log.querySelectorAll('article[data-letter]')].filter(node=>node.offsetTop+node.offsetHeight>=log.scrollTop).slice(0,80);
    const targets=visible.map(n=>n.post.seq);
    const deliveryFor=visible.filter(n=>n.post.author===me.id&&!n.post.deliveredAt).map(n=>n.post.seq);
    const page=await api('circleHistory',{room:room.id,deferSeen:true,reactions:targets,deliveryFor,...(seenThrough>seen?{seenThrough}:{}),...(older?{before:first}:{after:latest})});
    if(closed||preferences)return;
    if(seenThrough>seen){seen=seenThrough;groupSeen(room.id,seen)}
    clockOffset=page.now-Date.now();
    for(const receipt of page.deliveries||[]){
     const b=bubble(receipt.seq);
     if(b&&!b.post.deliveredAt){
      stampDelivery(Object.assign(b.post,receipt),page.now);
      const tick=b.querySelector('.groupDelivery');if(tick)tick.textContent=' ✓✓';
     }
    }
    frozen=!!page.pending;updateBanner();
    const {data,people}=page;
    if(page.version!==room.version||page.roster!==room.roster){
     const previousKeys=room.keys;
     Object.assign(room,await currentRoom(room.id,{api,me,crypt}));
     if(closed)return;
     subtitleText();
     for(const [version,key] of previousKeys)room.keys.set(version,key);
     if(!people||page.version!==room.version){resetLog();again=true;return}
    }
    if(revision!==undefined&&page.revision!==revision&&(latest||older)){
     resetLog();revision=page.revision;again=true;return;
    }
    revision=page.revision;room.ttl=page.ttl;room.ownerOnly=page.ownerOnly;
    await oldKeys(room,page.keys,me,crypt);
    const nodes=await Promise.all(data.slice().reverse().map(async post=>{
     const mine=post.author===me.id;
     const b=el('article','bubble'+(mine?' mine':''));
     b.dataset.letter=post.seq;b.post=stampDelivery(post,page.now);
     try{b.content=await postContent(room,post)}catch{}
     b.append(el('small','tag',authorName(post)));
     if(b.content?.reply)b.append(el('blockquote','groupQuote',unavailable));
     if(b.content?.file)files.render(b);
     const body=el('div','body',b.content?.text??t('Cannot decrypt this message.'));
     body.hidden=!!b.content?.file&&!b.content.file.caption;
     b.append(body,el('small','meta',(post.edited?t('edited')+' · ':'')+messageTime(post.created)));
     if(mine)b.querySelector('.meta').append(el('span','groupDelivery',post.deliveredAt?' ✓✓':' ✓'));
     if(b.content)translatedView.show(paintPixels(body),b.content,mine,pair);
     if(post.expires){
      b.append(el('small','meta',t('Disappears ')+new Date(post.expires).toLocaleString(uiLocale)));
      const timer=setTimeout(()=>{
       if(b.classList.contains('messagePicked'))clearSelection();
       if(mode?.post.seq===post.seq)cancelMode();
       b.dispose?.();if(post.media)files.forget(post.seq);b.remove();syncDates();expiry.delete(timer);search.refresh();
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
     syncDates();
    }
    if(page.reactions){
     const bySeq=new Map();
     for(const r of page.reactions){
      if(!bySeq.has(r.seq))bySeq.set(r.seq,[]);
      bySeq.get(r.seq).push(r);
     }
     await Promise.all([...targets,...data.map(p=>p.seq)].map(seq=>{
      const b=bubble(seq);if(b)return reactions.paint(b,bySeq.get(seq)||[]);
     }));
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
       paintQuote(block,result,el,log,b.content.reply.seq);
       if(older&&block.getBoundingClientRect().bottom<log.getBoundingClientRect().top)log.scrollTop+=log.scrollHeight-height;
       else if(bottom&&!search.engaged)log.scrollTop=log.scrollHeight;
      });
     }
    }
    if(more&&!earlier.isConnected)log.prepend(earlier);
    if(older)log.scrollTop=log.scrollHeight-end;else if(near&&!search.engaged)log.scrollTop=log.scrollHeight;
    if(nodes.length||older||!latest)search.refresh(more,older);
    if(firstPaint){revealThread(log);firstPaint=false}
    if(!older&&nodes.length)requestAnimationFrame(()=>{if(!closed&&readThrough()>seen)load()});
    refreshing=false;
    info.textContent=latest||frozen?'':t('Start the conversation');
   }catch(e){if(e.status===403){resetLog();draft.disabled=true;send.disabled=true}if(e.issue)updateBanner(e.issue);info.textContent=e.message}
   finally{fetching=false;if(again&&!closed){const prior=again==='earlier'&&more;again=false;load(prior)}}
  }
  form.onsubmit=async e=>{
   e.preventDefault();const value=draft.value.trim();if(!value||send.disabled)return;
   if(!files.panel.hidden)return toast('Use Send next to the attachment or close it first.');
   draft.focus({preventScroll:true});sending=true;updateBanner();
   try{
    const active=mode;
    const dataText=await translated({text:value},8900,scope,()=>!closed&&active===mode);
    if(!dataText||closed||active!==mode)return;
    if(active?.edit){
     const data=await editBox(room,me,active.post,dataText.text,dataText);
     if(frozen||closed||verify.issue||mode!==active)return;
     await api('circleEdit',data);
    }else{
     const payload=active?{...dataText,reply:{seq:active.post.seq}}:dataText.original?dataText:value;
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
  let checked=0;
  const refresh=()=>{if(!document.hidden&&navigator.onLine&&log.isConnected){checked=Date.now();load()}};
  window.addEventListener('heshlynk:wake',refresh);
  document.addEventListener('visibilitychange',refresh);
  const interval=setInterval(()=>{if(!closed&&!preferences&&!fetching&&(!live()||readThrough()>seen||Date.now()-checked>=180000))refresh()},2000);
  cleanup(()=>{preferences?.dismiss();clearDraftTranslation?.();closed=true;dirty=true;stopWatching();emojis.close();translatedView.close();files.close();clearInterval(interval);window.removeEventListener('heshlynk:wake',refresh);document.removeEventListener('visibilitychange',refresh);resetLog()});load();
 }
 if(start?.room){
  return currentRoom(start.room,{me,crypt,api}).then(room=>{
   if(!document.querySelector('dialog[open]')&&room.joined)chat(room,'',start.photo);
  }).catch(e=>{if(e.issue)reviewKey(e.issue);else toast(e.message)});
 }
 if(start==='create')create();else return inline();
}
