import {t} from './i18n.js';
import {reveal} from './motion.js';

const timers=[[0,'Off'],[3600,'1 hour'],[86400,'1 day'],[604800,'7 days']];
const policies=[[0,'Everyone'],[1,'Owner only']];

// Only use profiles already visible to this account. Keep the original
// roster objects separate so local names never become encryption identities.
export function groupDirectory(people,contacts,me,creator){
 const known=new Map(contacts.filter(p=>p.state==='friend').map(p=>[p.id,p]));
 known.set(me.id,me);
 const rows=people.map(p=>{
  const details=known.get(p.id);
  const name=details?.name||p.handle,owner=p.id===creator,self=p.id===me.id;
  const order=owner?0:self?1:p.joined?2:3;
  return {id:p.id,handle:p.handle,name,photo:details?.photo,owner,self,order,joined:!!p.joined};
 });
 const ids=new Set(people.map(p=>p.id));
 const available=[...known.values()].filter(p=>p.id!==me.id&&!ids.has(p.id));
 rows.sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
 available.sort((a,b)=>a.name.localeCompare(b.name));
 const manage=creator===me.id&&ids.has(me.id);
 return {rows,available,joined:rows.filter(p=>p.joined).length,
  canAdd:manage&&people.length<12,canRemove:manage&&people.length>3};
}
export function memberMatches(person,query){
 const q=query.trim().toLowerCase();
 const handle=person.handle.toLowerCase();
 return q.startsWith('@')?handle.includes(q.slice(1)):handle.includes(q)||person.name.toLowerCase().includes(q);
}
export async function updateGroupRule(api,room,field,value){
 if(field==='muted'&&(value===0||value===1)){
  const result=await api('circleMute',{room:room.id,muted:!!value});
  room.muted=result.muted;
 }else if(field==='ttl'&&timers.some(([n])=>n===value)){
  const result=await api('circleTimer',{room:room.id,ttl:value});
  room.ttl=result.ttl;
 }else if(field==='ownerOnly'&&policies.some(([n])=>n===value)){
  await api('boardPolicy',{room:room.id,ownerOnly:!!value});
  room.ownerOnly=value;
 }else throw Error('Invalid group setting.');
}

export function groupSettings({room,me,contacts,el,button,icon,avatar,api,toast,back,board,translate,activePair,refresh,change,leave,report,reviewKey,all}){
 const panel=el('section','groupPreferences'),head=el('div','gpHeader'),heading=el('h2');
 const go=button('',()=>panel.back(),'plain','back'),body=el('div','gpBody');
 go.setAttribute('aria-label',t('Back'));head.append(go,heading);panel.append(head,body);
 panel.setAttribute('role','region');panel.setAttribute('aria-label',t('Group settings'));
 let busy=false,previous,people=[],directory,owner=false;
 function view(title,prev,...nodes){
  previous=prev;heading.textContent=t(title);body.replaceChildren(...nodes);
  panel.scrollTop=0;
  go.focus({preventScroll:true});reveal(body,'panel');
 }
 panel.back=()=>{if(!busy)(previous||back)()};
 const tag=(name,cls='gpBadge')=>el('span',cls,t(name));
 function symbol(kind){
  const mark=el('span','gpSymbol');icon(mark,kind);return mark;
 }
 function card(...items){
  const box=el('section','gpCard');box.append(...items);return box;
 }
 function row(label,kind,fn){
  const line=fn?button('',fn,'gpRow'):el('div','gpRow');
  line.append(symbol(kind),tag(label,'gpLabel'));return line;
 }
 function section(label){return el('h3','gpSection',t(label))}
 function lock(value){
  busy=value;body.inert=value;go.disabled=value;panel.setAttribute('aria-busy',String(value));
 }
 async function perform(fn,recover){
  if(busy)return;
  lock(true);
  try{await fn()}catch(e){
   if(!panel.isConnected)return;
   if(e.issue)reviewKey(e.issue);
   else if(e.status===409)await reload();
   else{recover?.();toast(e.message)}
  }finally{lock(false)}
 }
 function rule(field,label,kind,choices){
  const line=row(label,kind);
  if(!owner&&field!=='muted'){
   line.append(tag(choices.find(([n])=>n===Number(room[field]))?.[1]||'Off','gpValue'));
   return line;
  }
  const select=el('select');select.setAttribute('aria-label',t(label));select.name=field;
  for(const [value,name] of choices){
   const option=el('option','',t(name));option.value=value;select.append(option);
  }
  const reset=()=>select.value=Number(room[field]);
  reset();select.onchange=()=>perform(async()=>{
   await updateGroupRule(api,room,field,Number(select.value));reset();
   if(panel.isConnected)toast(field==='muted'?(room.muted?'Group muted':'Group unmuted'):field==='ttl'?'Timer updated for new messages':'Board permissions updated');
  },reset);
  line.append(select);return line;
 }
 function confirm(title,name,note,label,run,prev=home){
  const desc=el('div','gpConfirm');
  desc.append(symbol('users'),el('strong','',name),el('p','detail',note));
  view(title,prev,desc,button(label,()=>perform(run),'danger wide gpConfirmAction'),button(label==='Cancel invitation'?'Keep invitation':'Cancel',prev,'plain wide'));
 }
 function person(p,adding){
  const line=el('div','gpPerson'),copy=el('span','gpIdentity');
  copy.append(el('strong','',p.self?t('You'):p.name),el('small','','@'+p.handle));
  line.append(avatar(p),copy);
  if(adding){
   line.append(button('Invite',()=>perform(()=>modify({add:p})),'gpInvite'));
  }else{
   if(p.owner)line.append(tag('Owner'));
   else if(!p.joined)line.append(tag('Invited','gpBadge pending'));
   if(!p.self&&directory.canRemove){
    const label=p.joined?'Remove member':'Cancel invitation';
    const remove=button('',()=>confirm(label,p.name+' · @'+p.handle,
     p.joined?'They will no longer receive new group messages.':'They will no longer be able to join with this invitation.',
     label,()=>modify({remove:p.id})),'plain gpRemove','x');
    remove.title=t(label)+' · @'+p.handle;remove.setAttribute('aria-label',remove.title);line.append(remove);
   }
  }
  return line;
 }
 function directoryList(rows,adding=false){
  const list=card(),box=el('section','gpDirectory'),search=el('input'),field=el('label','gpSearch');
  search.type='search';search.autocomplete='off';search.placeholder=t(adding?'Search contacts':'Search members');
  search.setAttribute('aria-label',search.placeholder);field.append(symbol('search'),search);
  field.hidden=!adding&&rows.length<3;
  const entries=rows.map(p=>person(p,adding)),empty=el('p','detail','No matches');
  empty.hidden=true;list.append(...entries,empty);
  search.oninput=()=>{
   entries.forEach((entry,i)=>entry.hidden=!memberMatches(rows[i],search.value));
   empty.hidden=entries.some(node=>!node.hidden);
  };
  box.append(field,list);return box;
 }
 function add(){
  const note=el('p','detail','New members can read messages from their invitation onward.');
  const choices=directory.available.length?directoryList(directory.available,true):el('p','detail','All your eligible contacts are already here.');
  view('Add member',home,note,choices);
 }
 async function modify(options){
  await change(people,options);
  if(!panel.isConnected)return;
  toast(options.add?'Invitation sent':'Member list updated');
  await reload();
 }
 function safety(prev){
  const exit=row('Leave group','returnPage',()=>confirm('Leave group',room.name,
   'Leaving removes your access. Earlier messages remain with the group.','Confirm leaving group',leave,prev));
  exit.classList.add('gpDanger');
  return card(row('Report','shield',report),exit);
 }
 function home(){
  const {rows,joined,canAdd}=directory;
  const hero=el('div','gpHero'),picture=el('div','gpAvatar'),identity=el('div','gpTitle');
  const count=joined+' '+t(joined===1?'member':'members')+(joined<rows.length?' · '+(rows.length-joined)+' '+t('invited'):'');
  picture.append(el('span','',Array.from(room.name.trim())[0]?.toUpperCase()||'#'),symbol('users'));
  identity.append(el('strong','',room.name),el('small','',count));hero.append(picture,identity);
  const actions=el('div','gpActions');
  actions.append(button('Chat',back,'','chat'),button('Board',board,'','board'));
  if(canAdd)actions.append(button('Add member',add,'','plus'));
  const translateRow=row('Auto translate','translate',()=>view('Auto translate',home,translate(home)));
  translateRow.append(tag(activePair()?'On':'Off','gpValue'),symbol('back'));
  const preferences=card(rule('muted','Mute group','bell',[[0,'Off'],[1,'On']]),
   rule('ttl','New messages disappear','clock',timers),rule('ownerOnly','Who can post to Board','board',policies),translateRow);
  const memberTitle=section('Members');
  memberTitle.append(el('span','',rows.length+' / 12'));

  const items=[hero,actions,section('Group preferences'),preferences,memberTitle,directoryList(rows)];
  if(owner&&rows.length===12)items.push(el('p','detail','This group is full.'));
  items.push(section('Safety'),safety(home),button('All groups',all,'plain wide'));
  view('Group settings',null,...items);
 }
 async function reload(){
  view('Group settings',null,el('p','detail','Loading members…'));
  try{
   people=await refresh();
   if(!panel.isConnected)return;
   owner=room.creator===me.id;
   directory=groupDirectory(people,contacts,me,room.creator);home();
  }catch(e){
   if(!panel.isConnected)return;
   view('Group settings',null,el('p','detail',e.message),
    button('Try again',reload,'primary wide'),section('Safety'),safety(reload),button('All groups',all,'plain wide'));
  }
 }
 return {panel,reload};
}
