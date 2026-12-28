import {t as uiText,language} from './i18n.js';
// Catch up is computed from the visible, unlocked inbox. It never reads message bodies.
export function catchUpRows(contacts,book,protectedChat,hasDraft){
 const later=new Set(book.later);
 return contacts.filter(p=>p.state==='friend'&&!p.archived&&!protectedChat(p)).map(p=>{
  const reasons=[];
  if(p.unread)reasons.push(p.unread+' '+uiText('unread'));
  if(hasDraft(p))reasons.push(uiText('Draft'));
  if(later.has(p.id))reasons.push(uiText('Reply later'));
  return {id:p.id,reasons,at:Math.max(p.latest||0,p.recentCall||0),favorite:!!p.favorite};
 }).sort((a,b)=>Number(!!b.reasons.length)-Number(!!a.reasons.length)||Number(b.favorite)-Number(a.favorite)||b.at-a.at);
}
export function initials(name){
 const words=String(name||'').trim().split(/\s+/);
 const first=s=>Array.from(s)[0]||'';
 return (first(words[0])+(words.length>1?first(words.at(-1)):'')).toUpperCase();
}
export function avatarTone(value){
 let n=7;
 for(const c of String(value))n=(Math.imul(n,31)+c.codePointAt(0))|0;
 return String((n>>>0)%8);
}
export function dayLabel(at,now,format,weekday=format){
 const today=new Date(now),when=new Date(at);
 if(when.toDateString()===today.toDateString())return 'Today';
 today.setDate(today.getDate()-1);
 if(when.toDateString()===today.toDateString())return 'Yesterday';
 today.setDate(today.getDate()-1);
 return when.toDateString()===today.toDateString()?weekday(at):format(at);
}
const fullDate=new Intl.DateTimeFormat(language==='id'?'id-ID':undefined,{month:'short',day:'numeric',year:'numeric'}).format;
const weekday=new Intl.DateTimeFormat(language==='id'?'id-ID':'en',{weekday:'long'}).format;
export function chatDayLabel(at,now){
 return uiText(dayLabel(at,now,fullDate,weekday));
}
export function chatDate(el,at,now){
 const node=el('small','date',chatDayLabel(at,now));
 node.chatTime=at;
 return node;
}
export function presence(person,offline,stamp){
 if(offline||person.state!=='friend')return '';
 if(person.online)return uiText('Online');
 if(person.seen)return uiText('Last seen ')+stamp(person.seen);
 return '';
}
export function overview({el,button,avatar,open,close,choose,people,book,protectedChat,hasDraft,newGroup,scan,find,stamp}){
 const current=()=>catchUpRows(people(),book(),protectedChat,hasDraft);
 function openPerson(id){
  const p=people().find(v=>v.id===id);
  if(!p||protectedChat(p)||p.archived||p.state!=='friend')return catchUp();
  if(document.getElementById('modal').open)close();
  choose(p);
 }
 function rows(items){
  const list=el('div','resumeList'),contacts=new Map(people().map(p=>[p.id,p]));
  for(const {id,reasons,at,favorite} of items){
   const p=contacts.get(id),row=button('',()=>openPerson(id),'resumeRow');
   const label=el('span','grow');
   label.append(el('strong','',p.name),el('small','',reasons.join(' · ')||(favorite?uiText('Pinned'):uiText('Recent chat'))));
   row.append(avatar(p),label,el('time','',at?stamp(at):''));
   list.append(row);
  }
  return list;
 }
 function catchUp(){
  const waiting=current().filter(x=>x.reasons.length);
  const content=waiting.length?rows(waiting):el('p','empty',uiText('You’re all caught up. Unread chats, drafts and conversations marked Reply later appear here.'));
  open('Catch up',content,button('Start a chat',find,'primary wide','plus'));
 }
 function render(root){
  const active=current(),waiting=active.filter(x=>x.reasons.length);
  const picks=waiting.length?waiting.slice(0,3):active.slice(0,3);
  const card=el('div','homePanel'),actions=el('div','homeActions');
  actions.append(button('New group',newGroup,'outline','users'),button('Scan QR',scan,'outline','qr'));
  card.append(actions);
  if(picks.length){
   const heading=el('div','resumeHead');
   heading.append(el('strong','',waiting.length?uiText('Catch up'):uiText('Jump back in')));
   if(waiting.length>3)heading.append(button('View all ('+waiting.length+')',catchUp,'plain'));
   card.append(heading,rows(picks));
  }
  if(!card.isEqualNode(root.firstChild))root.replaceChildren(card);
 }
 return {render,catchUp};
}
