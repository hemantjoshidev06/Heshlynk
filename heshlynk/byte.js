// Local artwork for Byte. The background is rendered once per size or palette change.
const root=document.documentElement, get=id=>document.getElementById(id);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const enabled=()=>root.dataset.mode==='byte';
const moving=()=>enabled()&&!motion.matches&&!root.hasAttribute('data-still');
const heart=[
 '   oooo    oooo   ',
 '  ohhhho  ohhhho  ',
 ' ohwwhhhoohhhhhao ',
 'ohwwwhhhhhhhhhhaao',
 'ohwwhhhhhhhhhaaaao',
 'ohwhhhhaaaaaaaaaao',
 'ohhaaaaaaaaaaaaaro',
 ' oaaaaaaaaaaaarrd ',
 '  oaaaaaaaaarrdd  ',
 '   oaaaaaaarrrd   ',
 '    oaaaarrrdd    ',
 '     oarrrrdd     ',
 '      orrrdd      ',
 '       ordd       ',
 '        od        '
];
function pixelHeart(){
 const c=document.createElement('canvas');c.className='byteHeart';c.width=22;c.height=19;
 c.setAttribute('aria-hidden','true');
 const ctx=c.getContext('2d');
 const color={o:'#ff8239',h:'#ffb733',w:'#fff6bc',a:'#ff672d',r:'#e53c1b',d:'#9d251a'};
 for(const layer of [1,0])heart.forEach((line,y)=>[...line].forEach((v,x)=>{
  if(!color[v])return;
  ctx.fillStyle=layer?'#711d14':color[v];ctx.fillRect(x+2+layer,y+1+layer*2,1,1);
 }));
 return c;
}
function landscape(c){
 const w=c.clientWidth,h=c.clientHeight;
 if(!enabled()||!w||!h)return;
 const scale=Math.min(devicePixelRatio,2);
 c.width=w*scale;c.height=h*scale;
 const ctx=c.getContext('2d');
 ctx.scale(w*scale/1000,h*scale/400);
 const glow=ctx.createRadialGradient(500,312,0,500,312,460);
 glow.addColorStop(0,'#ff5a264f');glow.addColorStop(.59,'#ff4c1418');glow.addColorStop(1,'#ff5a2400');
 ctx.fillStyle=glow;ctx.fillRect(0,0,1000,400);
 const floor=ctx.createLinearGradient(0,260,0,410);
 floor.addColorStop(0,'#ff8131');floor.addColorStop(1,'#f3441c14');
 ctx.strokeStyle=floor;ctx.lineWidth=1;
 ctx.beginPath();
 for(let i=-24;i<=24;i++){
  ctx.moveTo(500+i*8,264);ctx.lineTo(500+i*86,408);
 }
 for(let n=0;n<16;n++){
  const y=264+142*(n/15)**2.45;ctx.moveTo(0,y);ctx.lineTo(1000,y);
 }
 ctx.stroke();
 // Draw both banks back to front with a different height profile at each depth.
 for(let side=0;side<2;side++){
  ctx.save();
  if(side){ctx.translate(1000,0);ctx.scale(-1,1)}
  const point=(x,z)=>{
   const edge=450-255*z;
   const a=Math.max(0,1-x/edge);
   const y=266+165*z**2-(
    162+42*Math.sin(x/47+z*5+side*2.4)+35*Math.sin(x/83-z*8+side)+
    17*Math.cos(x/28-z*4)+7*Math.sin(x/14+z*5)
   )*a**1.12*(1-.22*z);
   return [x,y];
  };
  let last;
  for(let j=0;j<=30;j++){
   const z=j/30;
   const points=Array.from({length:37},(_,i)=>point(i*(450-255*z)/36,z));
   ctx.beginPath();for(const p of points)ctx.lineTo(...p);
   ctx.lineTo(195,431);ctx.lineTo(0,431);ctx.closePath();
   ctx.fillStyle='#0a0b13';ctx.fill();
   ctx.beginPath();for(const p of points)ctx.lineTo(...p);
   if(last)points.forEach((p,i)=>{ctx.moveTo(...p);ctx.lineTo(...last[i])});
   ctx.lineWidth=1.05;
   ctx.strokeStyle='rgba(255,'+Math.round(141-80*z)+',40,'+(.72-.51*z)+')';ctx.stroke();
   last=points;
  }
  ctx.restore();
 }
}
const scenes=[];
const observer=new ResizeObserver(entries=>{for(const e of entries)landscape(e.target)});
function scene(parent){
 const canvas=document.createElement('canvas');canvas.className='terrain';canvas.setAttribute('aria-hidden','true');
 parent.prepend(canvas);scenes.push(canvas);observer.observe(canvas);
}
let mounted=false;
function mount(){
 if(mounted)return;
 mounted=true;
 const side=document.querySelector('aside');
 scene(get('workspace'));scene(side.querySelector('.pad .row'));scene(side);
 const rail=document.createElement('div');rail.className='byteRail';rail.setAttribute('aria-hidden','true');
 const clock=document.createElement('time');
 function tick(){if(enabled()&&!document.hidden)clock.textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
 tick();setInterval(tick,30000);document.addEventListener('visibilitychange',tick);
 rail.append(clock);get('workspace').prepend(rail);
 const dial=document.createElement('span');dial.className='byteMeter';dial.setAttribute('aria-hidden','true');
 for(let i=0;i<7;i++)dial.append(document.createElement('i'));
 get('recording').prepend(dial);
}
export function applyByte(prefs){
 const previous=enabled();
 root.dataset.mode=prefs.mode||'system';
 if(previous!==enabled()){
  document.querySelector('meta[name=theme-color]').content=enabled()?'#07080f':'#087564';
  if(enabled()){mount();for(const c of scenes)landscape(c)}
  const log=get('log');
  if(log.lastElementChild&&log.scrollHeight-log.scrollTop-log.clientHeight<160)log.scrollTop=log.scrollHeight;
 }
 root.toggleAttribute('data-still',prefs.byteMotion===false);
}
export function byteBanner(){
 const preview=document.createElement('div');preview.className='bytePreview';preview.setAttribute('aria-hidden','true');
 const title=document.createElement('b');title.textContent='BYTE';
 preview.append(title,pixelHeart());return preview;
}
export function decorateEmpty(el){
 if(!enabled())return;
 const art=document.createElement('div');art.className='byteEmpty';art.setAttribute('aria-hidden','true');
 art.append(pixelHeart());el.prepend(art);
}
export function byteSend(){
 if(!moving())return;
 const pad=get('composer');
 for(let i=0;i<10;i++){
  const px=document.createElement('span');px.className='byteParticle';px.setAttribute('aria-hidden','true');pad.append(px);
  const angle=Math.PI*(1.06+.85*i/9),radius=32+Math.random()*37;
  const anim=px.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+Math.cos(angle)*radius+'px,'+(Math.sin(angle)*radius-14)+'px)',opacity:0}],{duration:380+Math.random()*185,easing:'ease-out'});
  anim.onfinish=anim.oncancel=()=>px.remove();
 }
}
export function byteSwitch(){
 if(!moving())return;
 get('page').animate([{opacity:.3,transform:'translateX(-7px)'},{opacity:1,transform:'translateX(0)'}],{duration:210,easing:'ease-out'});
}
