import {t,language} from './i18n.js';

const topics={account:'Account',chat:'Messages',call:'Calls',translation:'Translation',other:'Other'};
const reasons={spam:'Spam',harassment:'Harassment',impersonation:'Impersonation',scam:'Scam',unsafe:'Unsafe content',other:'Other'};
const when=ms=>new Date(ms).toLocaleString(language==='id'?'id-ID':undefined,{dateStyle:'medium',timeStyle:'short'});
export function supportDesk({api,open,button,el,icon,field,picker,stamp,toast,settings,refresh,modal}){
 let status={},account='';
 const total=s=>(s.reports||0)+(s.requests||0);
 const count=(text,n)=>t(text)+(n?' · '+n:'');
 const label=(name,cls='')=>el('span',cls,t(name));
 const detail=text=>el('p','detail',text);
 function update(next,user){
  if(!next)return;
  if(account===user){
   if(next.reports>status.reports)toast('New report in Owner inbox');
   else if(next.requests>status.requests)toast('New help request');
   else if(next.replies>status.replies)toast('New reply in Help');
  }
  status=next;account=user;
 }
 function notices(frag){
  function notice(name,title,n,action,kind){
   if(!n)return;
   const b=button('',action,'contact deskNotice');
   const mark=el('span','avatar'),copy=el('span','grow');icon(mark,kind);
   copy.append(el('strong','',t(name)),el('small','',t(title)));
   b.append(mark,copy,el('span','count',n));frag.append(b);
  }
  notice('Owner inbox',status.reports?'Reports to review':'New help requests',total(status),owner,'shield');
  notice('Help','Your request has an update',status.replies,()=>list('mine'),'chat');
 }
 function entries(){
  const items=[button(count('Help',status.replies),()=>list('mine'),'line helpEntry','chat')];
  if(status.owner)items.push(button(count('Owner inbox',total(status)),owner,'line ownerEntry','shield'));
  return items;
 }
 function page(title,back,...nodes){
  const root=el('section','supportPage');root.append(...nodes);
  open(title,root);modal.listBack=back;
  return root;
 }
 function run(b,fn){
  if(b.disabled)return;
  b.disabled=true;
  Promise.resolve().then(fn).catch(e=>toast(e.message)).finally(()=>b.disabled=false);
 }
 const action=(name,fn,style='primary wide',symbol)=>button(name,e=>run(e.currentTarget,fn),style,symbol);
 function owner(){
  if(status.staff)return list(status.requests&&!status.reports?'help':'reports');
  const key=field('Owner key','','password');
  key.controlEl.autocomplete='off';key.controlEl.maxLength=120;
  const unlock=action('Unlock inbox',async()=>{
   const value=key.controlEl.value.trim();key.controlEl.value='';
   if(!value)return toast('Enter your owner key.');
   await api('ownerUnlock',{key:value});
   if(!unlock.isConnected)return;
   status.staff=true;refresh();list('reports');
  },'primary wide','lock');
  page('Owner inbox',settings,detail('Use the private owner key from your PC. Access lasts for this sign-in.'),key,unlock);
 }
 function compose(){
  const subject=picker('Topic',topics,'chat',()=>{}),body=field('How can we help?','','textarea');
  const input=body.controlEl;input.maxLength=1500;input.rows=6;
  const send=action('Send to owner',async()=>{
   if(!input.value.trim())return input.focus();
   const result=await api('helpNew',{topic:subject.querySelector('select').value,body:input.value});
   if(send.isConnected)read('mine',result.id);
  },'primary wide','send');
  page('New request',()=>list('mine'),subject,body,detail('The owner can read your request and username. Keep passwords, codes and private keys out of it.'),send);
 }
 function tabs(box){
  const nav=el('div','supportTabs');
  for(const [key,name,n] of [['reports','Reports',status.reports],['help','Help',status.requests],['bans','Bans',0]]){
   const control=button(count(name,n),()=>list(key),'plain');
   control.setAttribute('aria-pressed',key===box);nav.append(control);
  }
  return nav;
 }
 async function list(box,offset=0){
  const mine=box==='mine',items=el('div','caseRows'),foot=el('div','casePages');
  const reload=()=>list(box,offset);
  const root=page(mine?'Help':'Owner inbox',settings,
   ...(mine?[action('New request',compose,'primary wide','plus'),label('Your requests','caseHeading')]:[tabs(box)]),
   items,foot,button('Refresh',reload,'plain wide','refreshBoard'));
  if(!mine)root.append(action('Lock owner inbox',async()=>{
   await api('ownerLock');if(!root.isConnected)return;
   status={owner:true,replies:status.replies};refresh();settings();
  },'plain wide','lock'));
  items.append(detail('Loading…'));
  try{
   const {rows,more}=await api('deskList',{box,offset});
   if(!root.isConnected)return;
   items.replaceChildren();
   for(const row of rows){
    const ban=box==='bans',report=box==='reports';
    const item=button('',()=>ban?unban(row,reload):read(box,row.id,reload),'caseRow');
    const copy=el('span','grow'),marker=el('span','deskMark');
    icon(marker,ban?'lock':report?'shield':'chat');
    const name=ban?'@'+row.handle:report?t(reasons[row.reason])+' · '+(row.handle?'@'+row.handle:t(row.kind==='group'?'Group':'Deleted account')):
     t(topics[row.topic])+' · #'+row.id+(mine?'':' · @'+row.handle);
    const sub=ban?(row.untilMs?when(row.untilMs):t('Permanent')):report?'#'+row.id+' · '+when(row.updated):row.preview;
    copy.append(el('strong','',name),el('small','',sub));
    item.append(marker,copy);
    if(row.unread)item.append(label('New','caseTag'));
    else if(row.closed)item.append(label('Closed','caseDone'));
    else if(!report&&!ban)item.append(el('small','',stamp(row.updated)));
    items.append(item);
   }
   if(!rows.length)items.append(detail(mine?'Send an issue directly to the owner. Replies will appear here.':'Nothing here yet.'));
   if(offset)foot.append(button('Previous',()=>list(box,offset-20),'plain'));
   if(more)foot.append(button('Next',()=>list(box,offset+20),'plain'));
  }catch(e){if(root.isConnected)items.replaceChildren(detail(e.message))}
 }
 async function read(box,id,back=()=>list(box)){
  const report=box==='reports',mine=box==='mine',container=el('div','caseView');
  const root=page((report?t('Report'):t('Request'))+' #'+id,back,container);
  container.append(detail('Loading…'));
  const again=()=>read(box,id,back);
  try{
   const data=await api('deskRead',{box,id});
   if(!root.isConnected)return;
   refresh();container.replaceChildren();
   if(report){
    const name=data.account?'@'+data.account.handle:t(data.kind==='group'?'Group':'Deleted account');
    container.append(el('h3','',t(reasons[data.reason])+' · '+name),detail(when(data.created)),
     detail(t('Reported by')+' @'+(data.by||'—')));
    if(data.kind==='group')container.append(detail(t('Group')+' · '+data.target));
    if(data.note)container.append(el('p','caseText',data.note));
    if(data.message_text)container.append(label('Excerpt supplied by reporter · unverified','caseHeading'),el('blockquote','caseText',data.message_text));
    if(data.canBan)container.append(button('Restrict account',()=>ban(data,again,back),'line danger','lock'));
    else if(!data.account&&data.kind==='group')container.append(detail('No message author identified. No account can be banned from this report.'));
   }else{
    container.append(el('h3','',t(topics[data.topic])+(mine?'':' · @'+data.handle)));
    for(const msg of data.messages){
     const bubble=el('div','caseMessage'+(!!msg.staff!==mine?' own':''));
     bubble.append(el('small','',(msg.staff?t('Owner'):mine?t('You'):'@'+data.handle)+' · '+when(msg.created)),el('p','caseText',msg.body));
     container.append(bubble);
    }
    if(data.closed)container.append(detail('Closed'));
    else if(data.messages.length<60){
     const reply=field('Reply','','textarea');reply.controlEl.maxLength=1500;reply.controlEl.rows=3;
     const send=action('Send reply',async()=>{
      if(!reply.controlEl.value.trim())return reply.controlEl.focus();
      await api('helpReply',{box,id,body:reply.controlEl.value});if(root.isConnected)again();
     },'primary wide','send');
     container.append(reply,send,button('Refresh',again,'plain wide','refreshBoard'));
    }else container.append(detail('Thread full. Start a new request.'));
   }
   if(!mine)container.append(action(data.closed?'Reopen':'Mark resolved',async()=>{
    await api('deskResolve',{box,id,closed:!data.closed});refresh();if(root.isConnected)back();
   },'outline wide'));
  }catch(e){if(root.isConnected)container.replaceChildren(detail(e.message),button('Try again',again,'plain wide'))}
 }
 function ban(data,back,done){
  const duration=picker('Duration',{'1':'1 day','3':'3 days','7':'7 days','30':'30 days',custom:'Custom days',permanent:'Permanent'},'1',()=>{});
  const select=duration.querySelector('select'),custom=field('Days (1–365)','14','number');
  custom.hidden=true;custom.controlEl.min=1;custom.controlEl.max=365;custom.controlEl.required=true;
  select.addEventListener('change',()=>custom.hidden=select.value!=='custom');
  const name='@'+data.account.handle;
  const show=()=>{
   if(!custom.hidden&&!custom.controlEl.reportValidity())return;
   const days=select.value==='custom'?Number(custom.controlEl.value):select.value==='permanent'?'permanent':Number(select.value);
   const confirm=action('Confirm ban',async()=>{
    await api('deskBan',{box:'reports',id:data.id,person:data.account.id,days});
    refresh();if(confirm.isConnected){done();toast('Account restricted')}
   },'red wide');
   page('Confirm ban',()=>ban(data,back,done),el('h3','',name),
    detail(days==='permanent'?'Sign out all devices and block this account until you lift the ban.':t('Signed out and suspended for this many days')+' · '+days),
    confirm,button('Cancel',back,'plain wide'));
  };
  page('Restrict account',back,el('h3','',name),duration,custom,button('Review ban',show,'outline wide'));
 }
 function unban(row,back){
  const confirm=action('Lift ban',async()=>{
   await api('deskUnban',{box:'bans',action:row.action});
   if(confirm.isConnected){back();toast('Ban lifted')}
  });
  page('Lift ban',back,el('h3','','@'+row.handle),detail(t('Report')+' #'+row.source),detail(row.untilMs?when(row.untilMs):'Permanent'),confirm,button('Cancel',back,'plain wide'));
 }
 return {update,notices,entries};
}
