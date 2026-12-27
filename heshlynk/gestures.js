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
  if(!enabled()||!target.isConnected)return;
  if(drag&&!keyboard)guardRelease(document);
  if(drag)release({pointerId:drag.id});
  if(!keyboard)suppress={target,until:Date.now()+900};
  select(Number(target.dataset.letter),keyboard);
 }
 log.addEventListener('pointerdown',e=>{
  if(drag)release({pointerId:drag.id});
  suppress=null;
  if(!enabled()||!e.isPrimary||e.button>0||e.target.closest('input,select,textarea,audio,video'))return;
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
