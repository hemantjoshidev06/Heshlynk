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
