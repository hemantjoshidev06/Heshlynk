// Keep calls responsive. Let an unattended foreground app settle down while
// preserving a bounded fallback for clients without push notifications.
// Group sequence numbers are local to the post table. Compare timestamps only.
export function inboxRows(people,rooms,view,query=''){
 const groups=(view===0||view===1)?rooms.filter(r=>r.joined&&(view===0||r.unread>0)&&r.name.toLowerCase().includes(query)):[];
 const activity=row=>row.group?row.activity:Math.max(row.latest||0,row.recentCall||0);
 return [...people,...groups].sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)||activity(b)-activity(a));
}
export function pollDelay(activeCall,chat,idleMs){
 if(activeCall)return 900;
 if(idleMs<30000)return chat?1350:3200;
 return chat?5000:8000;
}
export function refreshThread(loaded,signature,elapsedMs,activeCall){
 // Edits, reactions and deletions can leave the inbox stamp unchanged.
 return !loaded||!signature||elapsedMs>=4000||activeCall;
}
// These filters use local metadata only. No message history or file reads.
export const filters=[
 ['All chats','chat'],['Unread','bell'],['Pinned','favorite'],['Archived','archive'],
 ['Reply later','clock'],['Drafts','ink'],['Muted','quiet']
];
export function searchLabel(page,view,book){
 if(page===1)return 'Search contacts';
 if(page===2)return 'Search calls';
 if(view==='groups')return 'Search group chats';
 const custom=book.lists.find(l=>l.id===view);
 return custom?'Search '+custom.name:['Search chats','Search unread chats','Search pinned chats','Search archived chats','Search reply later','Search drafts','Search muted chats'][view]||'Search chats';
}
export function includesChat(person,view,book,hasDraft){
 if(person.state!=='friend')return false;
 if(view===3)return !!person.archived;
 if(person.archived)return false;
 switch(view){
  case 0:return true;
  case 1:return !!person.unread;
  case 2:return !!person.favorite;
  case 4:return book.later.includes(person.id);
  case 5:return hasDraft(person);
  case 6:return !!person.muted;
  default:return book.lists.find(l=>l.id===view)?.members.includes(person.id)??false;
 }
}
export function updateList(book,id,label,members){
 const name=label.trim().replace(/\s+/g,' ');
 if(!name||name.length>28)throw Error('Choose a list name up to 28 characters.');
 const names=[...filters.map(f=>f[0]),...book.lists.filter(l=>l.id!==id).map(l=>l.name)];
 if(names.some(n=>n.toLowerCase()===name.toLowerCase()))throw Error('Choose a different name for this list.');
 const entry={id,name,members:[...new Set(members)]};
 return {...book,lists:book.lists.some(l=>l.id===id)?book.lists.map(l=>l.id===id?entry:l):[...book.lists,entry]};
}
export function toggleMember(ids,id){
 return ids.includes(id)?ids.filter(v=>v!==id):[...ids,id];
}
export const contactContext=(owner,id)=>'contact-name/'+owner+'/'+id;
export const cleanName=value=>typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,48):'';
// Sync returns public profile names. Overlay a private name only after
// opening the owner's copy. A single unreadable label must not stop chat.
export async function resolveNames(incoming,previous,unlock){
 const old=new Map(previous.map(p=>[p.id,p]));
 await Promise.all(incoming.map(async p=>{
  if(!p.savedName||p.state!=='friend')return;
  const prior=old.get(p.id);
  p.profileName=p.name;
  try{
   const label=prior?.savedName===p.savedName&&!prior.nameError?prior.name:await unlock(p.id,p.savedName);
   if(!cleanName(label))throw Error('Invalid name');
   p.name=cleanName(label);
  }catch{p.nameError=true}
 }));
}
// Match the server's visibility rules without making a user lookup.
export function previewIdentity(me,contact){
 const p=me.prefs,show=k=>p[k]==='everyone'||(contact&&p[k]!=='nobody');
 return {name:me.name,handle:me.handle,photo:show('photo')?me.photo:'',
  bio:show('bio')?me.bio:'',mood:contact?p.mood:'',
  sharesOnline:show('online'),sharesLast:show('last')};
}

// Hiding adds a separate device marker. Restoring visibility never removes
// a chat lock the user set independently.
export function chatAccess(id,enabled,unavailable,markers){
 const hidden=enabled&&(unavailable||markers.has('hide:'+id));
 return {hidden,locked:hidden||enabled&&markers.has(id)};
}

export function chatSnippet(data,mine){
 const label=data?.game?'Ink Relay':data?.tasks?'Checklist':
  typeof data?.text==='string'&&data.text.trim()?data.text:
  typeof data?.type==='string'&&data.type.startsWith('audio/')?'Voice message':
  typeof data?.type==='string'&&data.type.startsWith('image/')?'Photo':
  typeof data?.name==='string'&&data.name?data.name:'Message';
 return (mine?'You · ':'')+Array.from(label.replace(/\s+/g,' ').trim()).slice(0,110).join('');
}

// A link can bind a username to a key. Only an in-person scan verifies it.
export function parseInvite(hash){
 const match=/^#add=([a-z][a-z0-9_]{2,23})(?:&fp=([\w-]{43}))?$/.exec(hash);
 return match?{handle:match[1],fp:match[2]||''}:null;
}
export function inviteHandle(hash){
 return parseInvite(hash)?.handle||'';
}
export function inviteLink(handle,origin,fp=''){
 if(inviteHandle('#add='+handle)!==handle||!handle||fp&&!/^[\w-]{43}$/.test(fp))throw Error('Invalid username');
 return new URL('/#add='+handle+(fp?'&fp='+fp:''),origin).href;
}
export function searchMatch(m,kind,query,summary){
 if(m.caller)return false;
 const d=m.data||{},type=typeof d.type==='string'?d.type:'';
 if(kind==='saved'&&!m.saved)return false;
 if(kind==='links'&&!/(?:https?:\/\/|www\.)[^\s]+/i.test(d.text||''))return false;
 if(kind==='photos'&&(!m.media||m.onceonly||!type.startsWith('image/')))return false;
 if(kind==='voice'&&(!m.media||!type.startsWith('audio/')))return false;
 if(kind==='files'&&(!m.media||m.onceonly||/^(image|audio)\//.test(type)))return false;
 if(!query)return true;
 const terms=[summary(m)];
 if(!m.onceonly)terms.push(d.name,...(Array.isArray(d.tasks)?d.tasks:[]));
 return terms.some(t=>typeof t==='string'&&t.toLowerCase().includes(query));
}
export async function searchPages(fetch,active,show){
 let cursor;
 while(active()){
  const page=await fetch(cursor);
  if(!active())return;
  show(page,page.length===36);
  if(page.length<36)return;
  const next=page.at(-1);
  if(cursor&&next.at===cursor.at&&next.id===cursor.id)throw Error('History did not advance');
  cursor=next;
 }
}
export function firstUnread(rows,owner,count){
 if(!Number.isInteger(count)||count<=0)return;
 for(const row of rows){
  if(row.caller||row.author===owner)continue;
  count--;
  if(count===0)return row.id;
 }
}

export function reportPayload(kind,target,reason,note,block,message,consent){
 const data={kind,target,reason,note,block:kind==='user'&&block===true};
 if(message&&consent===true)data.attachment={id:message.id,text:message.text,consent:true};
 return data;
}

// A delayed sync snapshot must not revive an already seen badge. Never hide
// a newer incoming message behind an earlier receipt.
export function readMarkers(){
 const through=new Map();
 return {
  mark(key,at){if(at>0)through.set(key,Math.max(at,through.get(key)||0))},
  undo(key,at){if(through.get(key)===at)through.delete(key)},
  reconcile(rows,prefix=''){
   for(const p of rows){
    const id=prefix+p.id,value=through.get(id);
    if(value&&p.latest<=value)p.unread=0;
   }
  }
 };
}
// Keep one warm thread only for fast in-app back/return. No plaintext on disk.
export function warmThread(){
 let cache;
 const valid=(p,x)=>x&&x.id===p.id&&x.pub===p.pub&&x.revision===p.revision&&
  x.hiddenRevision===p.hiddenRevision&&x.latest===p.latest&&x.recentCall===p.recentCall;
 return {
  clear(){cache=null},
  remember(p,rows,now){
   cache=null;
   if(!p||!rows.length||rows.some(m=>m.expires||m.onceonly||m.unreadable||m.media||m.caller))return;
   cache={...p,until:now+30000,items:rows.slice(0,36)};
  },
  take(p,now){
   const hit=cache;cache=null;
   return valid(p,hit)&&!p.unread&&now<hit.until?hit.items:null;
  }
 };
}
