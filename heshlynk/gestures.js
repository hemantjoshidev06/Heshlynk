import {settleSwipe,interrupt} from './motion.js';
// Only a stationary hold selects a message. Moving into a swipe or scroll cancels it.
export function guardRelease(doc){
 if(!doc.addEventListener)return;
 // The compatibility click can be retargeted to a newly opened dialog.
 // A new press or keyboard activation is an intentional choice.
 const release=()=>{
  doc.removeEventListener('pointerdown',release,true);
  doc.removeEventListener('click',swallow,true);
  clearTimeout(timer);
 };
 const swallow=e=>{
  if(e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}
  release();
 };
 const timer=setTimeout(release,8000);
 doc.addEventListener('pointerdown',release,true);
 doc.addEventListener('click',swallow,true);
}
export function installSwipe(reply,select,log=document.getElementById('log')){
 const root=document.documentElement;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const enabled=()=>!document.hidden&&!document.documentElement.hasAttribute?.('data-covered');
 const moving=()=>enabled()&&!motion.matches&&!root.hasAttribute('data-still');
 let drag,suppress;
 function cancelHold(){if(drag){clearTimeout(drag.timer);drag.timer=null}}
 function release(e){
  if(!drag||drag.id!==e.pointerId)return;
  const {target,armed,shift}=drag;cancelHold();drag=null;
  target.classList.remove('swipeArmed');
  target.style.removeProperty('translate');
  if(shift&&moving()&&target.isConnected)settleSwipe(target,shift);
  if(armed&&enabled()&&e.type==='pointerup'&&target.isConnected)reply(Number(target.dataset.letter));
 }
 function choose(target,keyboard=false){
  if(stopSelection||!enabled()||!target.isConnected)return;
  if(drag&&!keyboard)guardRelease(document);
  if(drag)release({pointerId:drag.id});
  if(!keyboard)suppress={target,until:Date.now()+900};
  select(Number(target.dataset.letter),keyboard);
 }
 log.addEventListener('pointerdown',e=>{
  if(drag)release({pointerId:drag.id});
  suppress=null;
  if(stopSelection||!enabled()||!e.isPrimary||e.button>0||e.target.closest('input,select,textarea,audio,video'))return;
  const target=e.target.closest('.bubble[data-letter]');if(!target)return;
  interrupt(target);
  drag={target,id:e.pointerId,x:e.clientX,y:e.clientY,direction:target.classList.contains('mine')?-1:1,
   swipe:e.pointerType==='touch'&&!e.target.closest('a,button')};
  if(select)drag.timer=setTimeout(()=>choose(target),450);
 });
 log.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {direction,x,y,target}=drag;
  const dx=(e.clientX-x)*direction,dy=Math.abs(e.clientY-y);
  if(Math.hypot(dx,dy)>9)cancelHold();
  if(!drag.swipe)return;
  if(!drag.tracking){
   if(dy>9||dx< -8){cancelHold();drag=null;return}
   if(dx<10||dy>dx/2)return;
   drag.tracking=true;
  }
  drag.armed=dx>=54&&dy<48;
  target.classList.toggle('swipeArmed',drag.armed);
  if(moving()){
   drag.shift=direction*Math.min(52,Math.max(0,dx*.8));
   target.style.translate=drag.shift+'px 0';
  }
 });
 for(const type of ['pointercancel','lostpointercapture','pointerup','pointerleave'])log.addEventListener(type,release);
 if(!select)return;
 log.addEventListener('scroll',cancelHold,{passive:true});
 log.addEventListener('contextmenu',e=>{
  const target=e.target.closest('.bubble[data-letter]');
  if(!target||e.target.closest('input,textarea,select'))return;
  e.preventDefault();
  // A touch context menu can arrive even after movement cancelled the hold.
  if(e.pointerType==='touch')return;
  if(suppress?.target!==target||Date.now()>suppress.until)choose(target);
 });
 log.addEventListener('keydown',e=>{
  const target=e.target.closest('.bubble[data-letter]');
  if(target&&(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')){e.preventDefault();choose(target,true)}
 });
 log.addEventListener('click',e=>{
  if(suppress&&Date.now()<suppress.until&&suppress.target.contains(e.target)){
   e.preventDefault();e.stopImmediatePropagation();suppress=null;
  }
 },true);
}

// Pointer focus normally moves before the click. Leave keyboard activation alone.
export function keepComposerFocus(button,draft){
 const hold=e=>{if(e.button===0&&draft.ownerDocument.activeElement===draft)e.preventDefault()};
 button.addEventListener('pointerdown',hold);
 button.addEventListener('mousedown',hold);
}

// Track the message revision rather than the element. A receipt can repaint
// an entire bubble. An edit or a deletion must invalidate the selection.
let stopSelection;
export function endSelection(){
 if(!stopSelection)return false;
 stopSelection();return true;
}
export function selectionRows(nodes,picked,now=Date.now()){
 return Array.from(nodes).filter(node=>{
  const item=node.post||node.letter;
  return item&&picked.has(node.dataset.letter)&&picked.get(node.dataset.letter)===item.body&&
   (!item.expires||item.expires>now)&&!node.hidden;
 });
}
export async function runBatch(items,run,valid){
 const queue=items.slice();let done=0;
 async function next(){
  while(queue.length&&valid()){
   const item=queue.shift();
   try{await run(item);done++}catch{queue.length=0}
  }
 }
 await Promise.all([next(),next(),next()]);
 return done;
}
// Anchor the ten-minute window to the server's first delivery, even when
// the phone clock disagrees with the server. A missing receipt is pending.
export function stampDelivery(item,now){
 if(item.deliveredAt>0)item.deleteUntil=Date.now()+(item.deliveredAt+600000-(now||Date.now()));
 return item;
}
export function canRecall(item,now=Date.now()){
 return item.deliveredAt>0&&item.deleteUntil>now;
}
export function selectMany({log,head,node,el,button,t,toast,messageSheet,actions,more,reactions}){
 endSelection();
 const picked=new Map(),bar=el('div','multiBar'),tools=el('div','multiTools'),count=el('strong');
 let tray,anchor;
 tools.setAttribute('role','toolbar');tools.setAttribute('aria-label',t('Message actions'));bar.append(tools);
 const all=()=>log.querySelectorAll('article.bubble[data-letter]');
 const events=new AbortController(),options={capture:true,signal:events.signal};
 const observer=new MutationObserver(()=>{if(!log.isConnected)stop();else paint()});
 function stop(){
  if(stopSelection!==stop)return;
  stopSelection=null;observer.disconnect();events.abort();bar.remove();
  head.classList.remove('multiHead');log.classList.remove('multiLog');
  for(const b of all()){b.classList.remove('multiPicked');b.removeAttribute('aria-pressed');b.removeAttribute('tabindex')}
 }
 stopSelection=stop;
 function control(label,icon,run){
  const b=button('',run,'plain',icon);
  b.title=t(label);b.setAttribute('aria-label',b.title);return b;
 }
 const cancel=control('Cancel','back',stop);
 count.setAttribute('aria-live','polite');
 tools.append(cancel,count);
 const remove=actions.filter(a=>a[1]==='trash');
 const controls=actions.filter(a=>a[1]!=='trash').map(([label,icon,allowed,run])=>{
  const b=control(label,icon,async()=>{
   const items=selectionRows(all(),picked);
   if(items.length!==picked.size||!items.every(allowed))return paint();
   stop();
   try{await run(items)}catch(e){toast(e.message)}
  });
  tools.append(b);return [b,allowed,icon];
 });
 const trash=control('Delete','trash',()=>{
  const items=selectionRows(all(),picked);
  if(!items.length||items.length!==picked.size)return paint();
  const choices=remove.filter(a=>items.every(a[2])).map(([label,icon,allowed,run,question],i)=>
   [i?'delete':'hide',label,icon,async()=>{
    if(!confirm(t(question)+' ('+items.length+')'))return;
    if(selectionRows(all(),picked).length!==items.length||!items.every(allowed))return toast('Message unavailable.');
    await run(items);
   },i?Math.min(...items.map(b=>(b.post||b.letter).deleteUntil)):0]);
  stop();messageSheet(items[0],t('Delete')+' · '+items.length,choices);
 });
 trash.classList.add('removeSelected');
 const overflow=control('More options','more',()=>{
  const items=selectionRows(all(),picked);
  if(items.length!==1)return paint();
  stop();more(items[0]);
 });
 tools.append(trash,overflow);
 function quick(item){
  if(item===anchor)return;
  anchor=item;tray?.remove();tray=null;
  if(!item||!reactions)return;
  tray=reactions(item);
  if(!tray)return;
  tray.classList.add('quickReacts');
  const expand=tray.querySelector('.moreEmoji');
  const show=expand.onclick;
  expand.onclick=()=>{
   if(!selectionRows(all(),picked).includes(item))return stop();
   stop();expand.onclick=show;tray.classList.remove('quickReacts');
   messageSheet(item,'React',[],[tray]);show();
  };
  bar.append(tray);
 }
 function paint(){
  const nodes=all(),items=selectionRows(nodes,picked);
  if(!items.length)return stop();
  const chosen=new Set(items);
  for(const b of nodes){
   const active=chosen.has(b);
   if(!active)picked.delete(b.dataset.letter);
   b.classList.toggle('multiPicked',active);b.tabIndex=0;
   b.setAttribute('aria-pressed',String(active));
  }
  for(const id of picked.keys())if(!items.some(b=>b.dataset.letter===id))picked.delete(id);
  trash.hidden=!remove.some(a=>items.every(a[2]));
  count.textContent=String(items.length);
  const single=items.length===1;
  for(const [b,allowed,icon] of controls){
   b.hidden=!items.every(allowed)||(!single&&['quote','board'].includes(icon))||(single&&icon==='copy'&&!!items[0].letter);
   if(icon==='saved'){
    const saved=single&&!!items[0].letter.saved;
    b.setAttribute('aria-pressed',String(saved));b.title=t(saved?'Remove from saved':'Save message');b.setAttribute('aria-label',b.title);
   }
  }
  overflow.hidden=!more||!single;
  quick(single?items[0]:null);
 }
 function toggle(b){
  const id=b.dataset.letter;
  if(!picked.delete(id)){
   if(picked.size>=20)return toast('Select up to 20 messages');
   picked.set(id,(b.post||b.letter).body);
  }
  paint();
  if(picked.has(id)){
   const item=b.getBoundingClientRect(),area=log.getBoundingClientRect();
   log.scrollTop+=selectionShift(item.top,item.bottom,area.top,area.bottom);
  }
 }
 function tap(e){
  const target=e.target.closest('article.bubble[data-letter]');
  if(!target||!log.contains(target))return;
  e.preventDefault();e.stopImmediatePropagation();toggle(target);
 }
 log.addEventListener('click',tap,options);
 log.addEventListener('contextmenu',e=>e.preventDefault(),options);
 document.addEventListener('pointerdown',e=>{
  if(!bar.contains(e.target)&&!log.contains(e.target))stop();
 },options);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop()}
  else if(e.key==='Enter'||e.key===' ')tap(e);
 },options);
 head.classList.add('multiHead');head.append(bar);log.classList.add('multiLog');
 observer.observe(log,{childList:true});
 toggle(node);cancel.focus({preventScroll:true});
}

// Keep the actual bubble visible above a mobile action sheet, including
// the last message in a conversation. No cloned media or message content.
export function selectionShift(top,bottom,start,end){
 const first=start+12,last=end-16;
 if(last<=first)return 0;
 if(bottom-top>last-first||top<first)return top-first;
 return Math.max(0,bottom-last);
}
export function frameSelection(node,sheet){
 const list=node.parentElement,previous=list.scrollTop;
 const mobile=matchMedia('(max-width:560px)');
 function fit(){
  if(!node.isConnected||!sheet.open)return;
  if(!mobile.matches){
   list.classList.remove('selectionSpace');list.style.removeProperty('--action-space');
   return;
  }
  const area=list.getBoundingClientRect();
  const end=Math.min(area.bottom,document.documentElement.clientHeight-sheet.offsetHeight);
  list.style.setProperty('--action-space',Math.ceil(area.bottom-end+20)+'px');
  list.classList.add('selectionSpace');
  const item=node.getBoundingClientRect();
  list.scrollTop+=selectionShift(item.top,item.bottom,area.top,end);
 }
 const observer=new ResizeObserver(fit);
 observer.observe(sheet);observer.observe(list);observer.observe(node);
 fit();
 return ()=>{
  observer.disconnect();
  list.classList.remove('selectionSpace');list.style.removeProperty('--action-space');
  list.scrollTop=previous;
 };
}
