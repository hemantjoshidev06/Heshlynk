// Move only what changed. A message already on screen can keep focus and playback.
export function reconcile(parent,children){
 const keep=new Set(children);
 for(const old of Array.from(parent.children))if(!keep.has(old))old.remove();
 let cursor=parent.firstElementChild;
 for(const node of children){
  if(node===cursor)cursor=cursor.nextElementSibling;
  else parent.insertBefore(node,cursor);
 }
}
// The keyboard, multi-line draft or a rotation can shrink a log without a scroll event.
// Follow the bottom only if the reader was already there before the size changed.
export function watchThread(log,canFollow,changed=()=>{}){
 let height=0,width=0,follows=false;
 const remember=()=>{
  if(height===log.clientHeight&&width===log.clientWidth)
   follows=height>0&&log.scrollHeight-height-log.scrollTop<=12;
 };
 const observer=new ResizeObserver(()=>{
  const h=log.clientHeight,w=log.clientWidth;
  if(h&&height&&follows&&(h!==height||w!==width)&&canFollow())log.scrollTop=log.scrollHeight;
  height=h;width=w;remember();changed();
 });
 log.addEventListener('scroll',remember,{passive:true});
 observer.observe(log);
 return ()=>{observer.disconnect();log.removeEventListener('scroll',remember)};
}
export function rowStamp(m,peer,mine,filter,now){
 // The body is encrypted and immutable between edits. Do not copy the text into DOM attributes.
 return [m.body,m.at,m.deliveredAt,m.expires,m.edited,m.saved,m.pinned,m.flags,m.ra,m.rb,m.moment,
  m.media,m.onceonly,m.viewed,peer.name,filter,mine&&m.at<=now,mine&&peer.got>=m.at,mine&&peer.read>=m.at];
}
export const unchanged=(a,b)=>!!a&&a.length===b.length&&a.every((x,i)=>x===b[i]);
export function activeLook(look,id){
 const choice=id&&look.chats?.[id];
 return choice?{palette:choice,photo:'',blur:0,dim:25}:look;
}
export function saveLook(look,draft,id,reset,defaults){
 const chats={...look.chats};
 if(id){
  if(reset||!draft.palette)delete chats[id];else chats[id]=draft.palette;
 }
 const next={...(id?look:reset?defaults:draft)};
 if(Object.keys(chats).length)next.chats=chats;else delete next.chats;
 return next;
}
// Motion never owns navigation, focus or message delivery. Replacing a view
// cancels its previous animation and leaves the real UI ready for input.
const running=new WeakMap(),active=new Set();
const curve='cubic-bezier(.2,.8,.2,1)';
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export function stopMotion(){
 for(const a of active)a.cancel();
 active.clear();
}
reduced?.addEventListener?.('change',e=>{if(e.matches)stopMotion()});
globalThis.document?.addEventListener?.('visibilitychange',()=>{if(document.hidden)stopMotion()});
export function moving(){
 const root=globalThis.document?.documentElement;
 return !!root&&!document.hidden&&!reduced?.matches&&!root.hasAttribute('data-still')&&!root.hasAttribute('data-covered');
}
function play(node,frames,duration,delay=0,easing=curve){
 if(!node?.animate)return;
 running.get(node)?.cancel();
 if(!moving())return;
 const a=node.animate(frames,{duration,delay,easing,fill:'backwards'});
 running.set(node,a);active.add(a);
 const done=()=>{
  active.delete(a);
  if(running.get(node)===a)running.delete(node);
 };
 a.oncancel=a.onfinish=done;
 return a;
}
export function reveal(node,kind='page',direction=1){
 const rest={opacity:1,transform:'none'};
 if(kind==='button')return play(node,[
  {opacity:.35,transform:'scale(.66) rotate(-16deg)'},
  {opacity:1,transform:'scale(1.06) rotate(2deg)',offset:.72},rest
 ],205,0,'cubic-bezier(.22,.65,.32,1)');
 if(kind==='tab')return play(node,[{opacity:.6,transform:'translateX('+direction*16+'px)'},rest],205);
 if(kind==='chat')return play(node,[{opacity:.7,transform:'translateX('+direction*(direction>0?30:19)+'px)'},rest],250);
 if(kind==='panel')return play(node,[{opacity:.46,transform:'translateX('+direction*20+'px)'},rest],215);
 if(kind==='filter')return play(node,[{transform:'scale(.93)'},{transform:'scale(1.02)',offset:.7},{transform:'none'}],195);
 if(kind==='tick')return play(node,[{opacity:.5,transform:'scale(.72)'},{opacity:1,transform:'scale(1.14)',offset:.62},rest],220);
 return play(node,[{opacity:.58,transform:'translateY(9px)'},rest],200);
}
// A short entrance only for the nearest rows. No listeners on individual messages.
export function revealThread(log){
 if(!moving())return;
 let delay=0;
 for(let node=log.lastElementChild;node&&delay<54;node=node.previousElementSibling){
  if(!node.matches('.bubble:not(.arrived,.inTransit)'))continue;
  play(node,[{opacity:.56,transform:'translateY(10px)'},{opacity:1,transform:'none'}],185,delay);
  delay+=18;
 }
}
// A queued message and its confirmed replacement share one animation clock.
export function arrive(node,mine,started=performance.now()){
 const age=Math.max(0,performance.now()-started);
 if(age>=235||!moving())return;
 node.classList.add('arrived');
 play(node,[
  {opacity:.28,transform:'translate('+(mine?8:-8)+'px,12px) scale(.955)'},
  {opacity:1,transform:'translateY(-1px) scale(1.004)',offset:.75},
  {opacity:1,transform:'none'}
 ],235,-age,'cubic-bezier(.18,.58,.28,1)');
}
export function settleSwipe(node,x){
 if(!x)return;
 play(node,[{translate:x+'px 0'},{translate:-Math.sign(x)*2+'px 0',offset:.76},{translate:'0px 0'}],195,0,'cubic-bezier(.18,.65,.25,1)');
}
export function interrupt(node){running.get(node)?.cancel()}
// Only the tint travels. The actual navigation buttons never leave their hit areas.
export function moveNav(nav,from,to){
 nav.querySelector('.navGlide')?.remove();
 const previous=nav.children[from],next=nav.children[to];
 if(!previous||!next||from===to||!moving())return;
 const symbol=next.querySelector('svg');
 const top=symbol&&document.documentElement.dataset.mode==='system'?
  symbol.getBoundingClientRect().top-next.getBoundingClientRect().top:0;
 reveal(symbol,'button');
 if(document.documentElement.dataset.mode==='byte')return;
 const shift=previous.offsetLeft-next.offsetLeft;
 if(!shift)return;
 const chip=document.createElement('span');
 chip.className='navGlide';chip.setAttribute('aria-hidden','true');

 if(top)chip.style.setProperty('--glide-top',top+'px');
 next.append(chip);
 const anim=play(chip,[
  {transform:'translateX('+shift+'px) scaleX(.92)'},
  {transform:'translateX('+shift*.34+'px) scaleX(1.12)',offset:.45},
  {transform:'none'}
 ],245);
 if(!anim){chip.remove();return}
 const done=()=>chip.remove();
 anim.addEventListener('finish',done,{once:true});
 anim.addEventListener('cancel',done,{once:true});
}
export function scrollEdge(node,surface){
 let frame=0;
 const update=()=>{
  frame=0;
  surface.toggleAttribute('data-scrolled',node.scrollTop>6);
 };
 node.addEventListener('scroll',()=>{frame||=requestAnimationFrame(update)},{passive:true});
 update();
}
