// Fit the original square photo. Coordinate changes are relative to the viewport center.
import {t} from './i18n.js';
export function position(size,scale,x,y){
 scale=Math.min(4,Math.max(1,scale));
 const limit=(scale-1)*size/2;
 const bound=v=>Math.min(limit,Math.max(-limit,v));
 return {scale,x:bound(x),y:bound(y)};
}
// Keep the circular viewport inside the photo, even when panning diagonally.
export function portraitPosition(size,scale,x,y){
 const p=position(size,scale,x,y);
 const radius=(p.scale-1)*size/2;
 const ratio=radius/Math.hypot(p.x,p.y);
 if(ratio<1){p.x*=ratio;p.y*=ratio}
 return p;
}
export function portrait(person,{el,button}){
 const dialog=el('dialog','portrait'),space=el('div','portraitSpace'),frame=el('div','portraitStage'),image=el('img');
 dialog.setAttribute('aria-label',t('Profile photo of ')+person.name);
 dialog.dataset.person=person.id;
 image.src=person.photo;image.alt=person.name;image.draggable=false;
 const header=el('header'),dismiss=button('Close',()=>dialog.close(),'plain');
 header.append(el('strong','',person.name),dismiss);
 const controls=el('div','portraitControls'),points=new Map();
 const minus=button('−',()=>zoom(state.scale/1.35)),plus=button('+',()=>zoom(state.scale*1.35)),fit=button('100%',()=>set(1,0,0));
 minus.setAttribute('aria-label','Zoom out');plus.setAttribute('aria-label','Zoom in');fit.setAttribute('aria-label','Reset zoom');
 let state={scale:1,x:0,y:0},last;
 function set(scale,x,y){
  state=portraitPosition(frame.clientWidth,scale,x,y);
  image.style.transform='translate('+state.x+'px,'+state.y+'px) scale('+state.scale+')';
  fit.textContent=Math.round(state.scale*100)+'%';
  minus.disabled=state.scale===1;plus.disabled=state.scale===4;
  frame.classList.toggle('zoomed',state.scale>1);
 }
 function zoom(scale,cx=0,cy=0){
  const k=Math.min(4,Math.max(1,scale))/state.scale;
  set(scale,cx+(state.x-cx)*k,cy+(state.y-cy)*k);
 }
 const coord=e=>{const r=frame.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}};
 function sample(){
  const [a,b]=points.values();
  if(!b)return a;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 }
 frame.onpointerdown=e=>{
  if(points.size>=2)return;
  frame.setPointerCapture(e.pointerId);points.set(e.pointerId,coord(e));last=sample();
 };
 frame.onpointermove=e=>{
  if(!points.has(e.pointerId))return;
  points.set(e.pointerId,coord(e));const next=sample();
  const scale=Math.min(4,Math.max(1,state.scale*(next.distance?next.distance/last.distance:1)));
  set(scale,next.x+(state.x-last.x)*scale/state.scale,next.y+(state.y-last.y)*scale/state.scale);
  last=next;
 };
 frame.onlostpointercapture=e=>{points.delete(e.pointerId);last=sample()};
 frame.ondblclick=e=>{const p=coord(e);zoom(state.scale>1?1:2.25,p.x,p.y)};
 frame.onwheel=e=>{e.preventDefault();const p=coord(e);zoom(state.scale*(e.deltaY>0?.9:1.11),p.x,p.y)};
 dialog.onkeydown=e=>{
  const moves={ArrowUp:[0,32],ArrowDown:[0,-32],ArrowLeft:[32,0],ArrowRight:[-32,0]};
  if(moves[e.key]){e.preventDefault();const [x,y]=moves[e.key];set(state.scale,state.x+x,state.y+y)}
  if(e.key==='+'||e.key==='=')plus.click();if(e.key==='-')minus.click();if(e.key==='0')fit.click();
 };
 dialog.onclick=e=>{if(e.target===dialog||e.target===space)dialog.close()};
 controls.append(minus,fit,plus);frame.append(image);
 space.append(frame);dialog.append(header,space,controls);document.body.append(dialog);
 const watcher=new ResizeObserver(()=>set(state.scale,state.x,state.y));
 dialog.onclose=()=>{watcher.disconnect();dialog.remove();image.removeAttribute('src')};
 dialog.showModal();watcher.observe(frame);set(1,0,0);
}

// Full-frame photos use rectangular bounds. Letterboxed axes stay centred
// until zoom makes the actual image larger than the screen on that axis.
export function photoPosition(width,height,naturalWidth,naturalHeight,scale,x,y){
 if(!naturalWidth||!naturalHeight||!width||!height)return {scale:1,x:0,y:0};
 scale=Math.max(1,Math.min(8,scale));
 const fit=Math.min(width/naturalWidth,height/naturalHeight)*scale;
 const bound=(v,range)=>Math.max(-range,Math.min(range,v))||0;
 return {scale,x:bound(x,Math.max(0,(naturalWidth*fit-width)/2)),y:bound(y,Math.max(0,(naturalHeight*fit-height)/2))};
}
export function chatPhoto(dialog,blob,{el,button,immersive,once=false,expires,list,source,onSave}){
 if(dialog.open||dialog.photoBack||expires&&expires<=Date.now())return;
 const frame=el('div','photoCanvas'),image=el('img'),bar=el('div','photoControls');
 const name=t(once?'View once':'Photo');
 dialog.setAttribute('aria-label',name);
 image.alt=name;image.draggable=false;
 const close=()=>dialog.close();
 const back=button('',close,'plain','back'),magnify=button('',()=>toggle(0,0),'plain','zoomPhoto');
 back.title=t('Back');back.setAttribute('aria-label',back.title);
 bar.append(back);
 if(once)bar.append(el('span','',name));
 bar.append(magnify);frame.append(image);dialog.append(frame,bar);
 let state={scale:1,x:0,y:0},start,last,tap,timer,expiry,swipe=0,dragged=false,canSwipe=false;
 const points=new Map();
 let hold,more,save;
 function dismissOptions(){
  if(!more)return false;
  save?.remove();more.remove();save=more=null;
  magnify.hidden=false;return true;
 }
 function options(){
  if(once||!onSave||more||!dialog.open)return;
  dragged=true;tap=null;bar.hidden=false;magnify.hidden=true;
  more=button('',()=>{
   if(save){save.remove();save=null;more.setAttribute('aria-expanded','false');return}
   save=button('Save to device',()=>{
    dismissOptions();
    if(dialog.open&&(!expires||expires>Date.now()))return onSave();
   },'photoSave','saveMedia');
   more.setAttribute('aria-expanded','true');bar.append(save);save.focus({preventScroll:true});
  },'photoMore','more');
  more.title=t('More options');more.setAttribute('aria-label',more.title);more.setAttribute('aria-expanded','false');
  bar.append(more);more.focus({preventScroll:true});
 }
 dialog.photoBack=()=>{if(!dismissOptions())close()};
 dialog.oncancel=e=>{e.preventDefault();dialog.photoBack()};
 function place(scale,x,y,smooth=false){
  state=photoPosition(frame.clientWidth,frame.clientHeight,image.naturalWidth,image.naturalHeight,scale,x,y);
  frame.classList.toggle('smoothPhoto',smooth);
  frame.classList.toggle('zoomed',state.scale>1);
  image.style.transform='translate3d('+state.x+'px,'+(state.y+swipe)+'px,0) scale('+state.scale+')';
  const label=t(state.scale>1?'Reset zoom':'Zoom in');
  if(magnify.title!==label){
   magnify.title=label;magnify.setAttribute('aria-label',label);
   magnify.classList.toggle('resetPhoto',state.scale>1);
  }
 }
 function zoom(scale,x=0,y=0){
  const ratio=Math.min(8,Math.max(1,scale))/state.scale;
  place(scale,x+(state.x-x)*ratio,y+(state.y-y)*ratio,true);
 }
 function toggle(x,y){zoom(state.scale>1?1:2.5,x,y)}
 const point=e=>{
  const r=frame.getBoundingClientRect();
  return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
 };
 function sample(){
  const [a,b]=points.values();
  if(!b)return a;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 }
 frame.oncontextmenu=e=>{e.preventDefault();if(e.pointerType!=='touch'&&!points.size)options()};
 frame.onpointerdown=e=>{
  if(e.button!==0||points.size>=2)return;
  clearTimeout(timer);clearTimeout(hold);
  if(dismissOptions())return;
  if(!once&&onSave&&!points.size)hold=setTimeout(options,450);
  frame.setPointerCapture(e.pointerId);
  points.set(e.pointerId,point(e));last=sample();
  if(points.size===1){start=last;dragged=false;canSwipe=state.scale===1}
  else{canSwipe=false;dragged=true;tap=null;swipe=0}
 };
 frame.onpointermove=e=>{
  if(!points.has(e.pointerId))return;
  points.set(e.pointerId,point(e));const next=sample();
  if(!dragged&&Math.hypot(next.x-start.x,next.y-start.y)<6)return;
  clearTimeout(hold);dragged=true;tap=null;
  const ratio=next.distance?next.distance/last.distance:1;
  const scale=Math.min(8,Math.max(1,state.scale*ratio));
  swipe=canSwipe?Math.max(0,next.y-start.y):0;
  place(scale,next.x+(state.x-last.x)*scale/state.scale,next.y+(state.y-last.y)*scale/state.scale);
  last=next;
 };
 function finish(e){
  if(!points.delete(e.pointerId))return;
  clearTimeout(hold);
  if(points.size){last=sample();return}
  const end=point(e),released=e.type==='pointerup';
  if(released&&swipe>Math.min(115,frame.clientHeight*.16))return close();
  if(swipe){swipe=0;place(state.scale,state.x,state.y,true)}
  if(!released||dragged||Math.hypot(end.x-start.x,end.y-start.y)>10)return;
  const now=performance.now();
  if(tap&&now-tap.at<300&&Math.hypot(end.x-tap.x,end.y-tap.y)<38){
   tap=null;toggle(end.x,end.y);
  }else{
   tap={...end,at:now};timer=setTimeout(()=>{bar.hidden=!bar.hidden;tap=null},300);
  }
 }
 frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=finish;
 frame.onwheel=e=>{e.preventDefault();const p=point(e);zoom(state.scale*(e.deltaY<0?1.2:1/1.2),p.x,p.y)};
 dialog.onkeydown=e=>{
  bar.hidden=false;
  if(e.target!==dialog&&!bar.contains(e.target))return;
  if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();options();return}
  const offsets={ArrowLeft: [48,0],ArrowRight:[-48,0],ArrowUp:[0,48],ArrowDown:[0,-48]};
  if(Object.hasOwn(offsets,e.key)){
   const [dx,dy]=offsets[e.key];place(state.scale,state.x+dx,state.y+dy,true);
  }else if(e.key==='+'||e.key==='=')zoom(state.scale*1.4);
  else if(e.key==='-')zoom(state.scale/1.4);
  else if(e.key==='0')zoom(1);
  else return;
  e.preventDefault();
 };
 const url=URL.createObjectURL(blob);
 const resize=new ResizeObserver(()=>place(state.scale,state.x,state.y));
 const id=source?.closest('article[data-letter]')?.dataset.letter;
 const watch=new MutationObserver(()=>{
  if(!list.isConnected||!list.querySelector('article[data-letter="'+id+'"]'))close();
 });
 dialog.onclose=()=>{
  clearTimeout(timer);clearTimeout(hold);clearTimeout(expiry);resize.disconnect();watch.disconnect();
  dialog.onkeydown=null;dialog.onclose=null;dialog.oncancel=null;delete dialog.photoBack;
  frame.remove();bar.remove();image.removeAttribute('src');URL.revokeObjectURL(url);
  immersive?.(false);
 };
 dialog.showModal();resize.observe(frame);
 if(id&&list)watch.observe(list,{childList:true});
 if(expires)expiry=setTimeout(close,Math.max(0,expires-Date.now()));
 image.onerror=()=>{if(dialog.open)frame.replaceChildren(el('span','',t('Unable to display photo.')))};
 image.src=url;place(1,0,0);immersive?.(true);
}
