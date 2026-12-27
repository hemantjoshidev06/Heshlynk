// The same stage and media elements stay mounted through every size change.
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
export function bounds(view,insets,buttons=[]){
 const left=view.x+insets.left+8,top=view.y+insets.top+8,right=view.x+view.width-insets.right-8;
 let bottom=view.y+view.height-insets.bottom-8;
 for(const r of buttons)if(r.width&&r.height&&r.top>top&&r.left<right&&r.right>left)bottom=Math.min(bottom,r.top-8);
 return {left,top,right,bottom};
}
export function position(area,w,h,x,y,snap=false){
 const right=Math.max(area.left,area.right-w),bottom=Math.max(area.top,area.bottom-h);
 const east=x>(area.left+right)/2,south=y>(area.top+bottom)/2;
 return {east,south,x:snap?east?right:area.left:clamp(x,area.left,right),y:snap?south?bottom:area.top:clamp(y,area.top,bottom)};
}
// Test the preferred corner first, then each free edge of the controls.
export function avoidControls(area,w,h,anchor,rects){
 const xs=new Set([anchor.x,area.left,area.right-w]),ys=new Set([anchor.y,area.top,area.bottom-h]);
 const blocks=rects.filter(r=>r.width&&r.height&&r.top<area.bottom&&r.bottom>area.top&&r.left<area.right&&r.right>area.left);
 for(const r of blocks){
  xs.add(r.left-w-5);xs.add(r.right+5);ys.add(r.top-h-5);ys.add(r.bottom+5);
 }
 let best,score=Infinity;
 for(const x of xs)for(const y of ys){
  if(x<area.left||y<area.top||x+w>area.right||y+h>area.bottom)continue;
  const distance=(anchor.x-x)**2+(anchor.y-y)**2;
  if(distance>=score||blocks.some(r=>r.left<x+w+3&&r.right>x-3&&r.top<y+h+3&&r.bottom>y-3))continue;
  best={...anchor,x,y};score=distance;if(!score)return best;
 }
 return best;
}
export function edgeSwipe(dx,dy,left,right){
 return Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.2&&(dx<0?left<12:right<12);
}
export function callWindow(layer,$,onSize){
 const topBars='#room>header,#inboxHead,#tabs,.groupHeading,.groupSearch,#bar,#searchStrip,#keyNotice,dialog[open]>header,.sheetTitle,.boardHeading';
 const bottomBars='#composer,.groupForm,#send,.groupForm button,#nav';
 let frame;
 function schedule(){if(mini&&!frame)frame=requestAnimationFrame(()=>{frame=0;layout()})}
 let mini=false,tab=false,peek=false,east=true,south=false,drag,observer,watch,ignoreClick=0;
 const toggle=(name,on)=>layer.classList.toggle(name,on);
 function measure(){
  const v=window.visualViewport;
  const view=v?{x:v.offsetLeft,y:v.offsetTop,width:v.width,height:v.height}:{x:0,y:0,width:innerWidth,height:innerHeight};
  const computed=getComputedStyle(layer);
  const inset=side=>parseFloat(computed.getPropertyValue('scroll-padding-'+side))||0;
  const area=bounds(view,{top:inset('top'),bottom:inset('bottom'),left:inset('left'),right:inset('right')},
   [...document.querySelectorAll(bottomBars)].map(n=>n.getBoundingClientRect()));
  const host=layer.closest?.('dialog')||document;
  for(const n of host.querySelectorAll(topBars)){
   const r=n.getBoundingClientRect();
   if(r.height&&r.top<area.bottom&&r.bottom>area.top&&r.top<view.y+view.height*.5)area.top=Math.max(area.top,r.bottom+6);
  }
  area.blocks=[...host.querySelectorAll('button,a,input,select,textarea,[role=button]')].filter(n=>!layer.contains(n)&&!n.matches('.msgMenu')&&!n.hidden).map(n=>n.getBoundingClientRect());
  return area;
 }
 function move(area,x,y,snap){
  const fit=()=>avoidControls(area,layer.offsetWidth,layer.offsetHeight,position(area,layer.offsetWidth,layer.offsetHeight,x,y,snap),area.blocks);
  let p=fit();
  if(!p&&snap){toggle('tab',true);p=fit()}
  p??=position(area,layer.offsetWidth,layer.offsetHeight,x,y,snap);
  layer.style.setProperty('--float-x',p.x+'px');layer.style.setProperty('--float-y',p.y+'px');
  return p;
 }
 function layout(){
  if(!mini)return;
  const area=measure();
  toggle('tab',tab||area.bottom-area.top<116);
  layer.style.setProperty('--float-w',Math.max(0,area.right-area.left)+'px');
  layer.style.setProperty('--float-h',Math.max(0,area.bottom-area.top)+'px');
  move(area,east?area.right:area.left,south?area.bottom:area.top,true);
 }
 function privacy(on){
  peek=on;toggle('peeking',on);
  $('peek').textContent=peek?'Hide':'Peek';
  $('peek').setAttribute?.('aria-pressed',String(peek));
 }
 function cover(){
  if(mini&&document.hidden)privacy(false);
 }
 function minimize(){
  if(!layer.open||mini||!$('answer').hidden)return;
  mini=true;tab=false;privacy(false);toggle('mini',true);
  $('soundRoutes').hidden=true;
  onSize(true);layout();
 }
 function expand(){
  if(!mini)return;
  mini=false;tab=false;drag=null;privacy(false);
  toggle('mini',false);toggle('tab',false);onSize(false);
 }
 // An open modal makes its siblings inert. Host the stage inside the active
 // sheet as a manual popover so the call stays interactive above a group.
 function host(){
  const panels=[...document.querySelectorAll('dialog[open]')];
  const target=panels.find(n=>n.id==='messageSheet')||panels.at(-1)||document.body;
  if(target.id==='curtain')return;
  if(layer.parentElement!==target){
   if(layer.hasAttribute('popover'))layer.removeAttribute('popover');
   if(target.moveBefore&&layer.isConnected)target.moveBefore(layer,null);else target.append(layer);
   if(target!==document.body&&layer.showPopover){
    layer.setAttribute('popover','manual');
    try{layer.showPopover()}catch{layer.removeAttribute('popover')}
   }
   for(const video of [$('local'),$('remote')])if(video.srcObject)video.play().catch(()=>{});
  }
  observer?.disconnect();
  for(const node of document.querySelectorAll(topBars+','+bottomBars))observer?.observe(node);
  layout();
 }
 function show(){
  layer.open=true;layer.hidden=false;layer.setAttribute?.('open','');
  if(!layer.addEventListener||watch)return;
  document.addEventListener('visibilitychange',cover);
  document.addEventListener('scroll',schedule,true);
  observer=new ResizeObserver(schedule);
  watch=new MutationObserver(changes=>{
   schedule();
   if(changes.some(m=>m.type==='attributes'||[...m.addedNodes,...m.removedNodes].some(n=>n.matches?.('dialog,.groupForm'))))host();
  });
  watch.observe(document.body,{attributes:true,attributeFilter:['open','data-phone-edges','hidden'],subtree:true,childList:true});
  watch.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
  for(const target of [window,window.visualViewport])target?.addEventListener('resize',layout);
  window.visualViewport?.addEventListener('scroll',layout);
  host();
 }
 function close(){
  document.removeEventListener?.('visibilitychange',cover);
  document.removeEventListener?.('scroll',schedule,true);
  observer?.disconnect();watch?.disconnect();observer=watch=null;
  if(globalThis.window?.removeEventListener){
   for(const target of [window,window.visualViewport])target?.removeEventListener('resize',layout);
   window.visualViewport?.removeEventListener('scroll',layout);
  }
  mini=tab=peek=false;drag=null;ignoreClick=0;
  for(const name of ['mini','tab','peeking'])toggle(name,false);
  layer.open=false;layer.hidden=true;layer.removeAttribute?.('open');layer.removeAttribute?.('popover');
  if(document.body&&layer.parentElement!==document.body)document.body.append(layer);
 }
 $('minimize').onclick=minimize;
 $('peek').onclick=()=>privacy(!peek);
 $('expandCall').onclick=e=>{if(!e.detail||performance.now()>ignoreClick)expand()};
 layer.addEventListener?.('pointerdown',e=>{
  if(!mini||!e.isPrimary||e.button!==0||e.target.closest('#peek'))return;
  const r=layer.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};
  $('expandCall').setPointerCapture(e.pointerId);
 });
 layer.addEventListener?.('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)<6&&!drag.moved)return;
  drag.moved=true;move(measure(),drag.left+dx,drag.top+dy,false);
 });
 function finish(e){
  if(drag?.id!==e.pointerId)return;
  const start=drag;drag=null;
  if(!start.moved)return;
  ignoreClick=performance.now()+300;
  const r=layer.getBoundingClientRect(),area=measure();
  const p=position(area,r.width,r.height,r.left,r.top,true);
  east=p.east;south=p.south;
  if(e.type==='pointerup'&&edgeSwipe(e.clientX-start.x,e.clientY-start.y,r.left-area.left,area.right-r.right)){
   tab=true;privacy(false);
  }
  layout();
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])layer.addEventListener?.(event,finish);
 return {show,close,minimize,expand,get mini(){return mini}};
}
