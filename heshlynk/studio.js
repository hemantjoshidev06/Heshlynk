import {t as uiText} from './i18n.js';
import {clamp,fitFrame,zoomAt,dimensions,paletteFor,rotateCover} from './composition.js';

const node=(tag,cls='',text='')=>Object.assign(document.createElement(tag),{className:cls,textContent:text});
const action=(text,onclick,className='')=>Object.assign(node('button',className,text),{type:'button',onclick});
const toBlob=(canvas,q,type)=>new Promise(resolve=>canvas.toBlob(resolve,type,q));
export function dataURL(blob){
 return new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);
 });
}
async function decode(file){
 const img=new Image(),url=typeof file==='string'?file:URL.createObjectURL(file);
 try{img.src=url;await img.decode();return img}
 catch{throw Error('Could not open this photo. Try a JPEG, PNG or WebP.')}
 finally{if(typeof file!=='string')URL.revokeObjectURL(url)}
}
export async function matchPhoto(photo){
 const img=await decode(photo),c=node('canvas');c.width=c.height=24;
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,24,24);
 const pixels=ctx.getImageData(0,0,24,24).data,votes={};
 for(let i=0;i<pixels.length;i+=4){
  const rgb=Array.from(pixels.slice(i,i+3)),key=paletteFor(rgb);
  votes[key]=(votes[key]||0)+Math.max(...rgb)-Math.min(...rgb)+1;
 }
 return Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0];
}
export function slider(label,low,high,value,step,suffix,change){
 const box=node('label','slide',label),input=node('input'),out=node('output');
 Object.assign(input,{type:'range',min:low,max:high,step,value});
 box.append(out,input);
 box.show=v=>{input.value=v;out.textContent=input.value+suffix};
 box.show(value);input.oninput=()=>{box.show(input.value);change(+input.value)};
 return box;
}
export const limits={profile:[640,138000],photo:[1600,1200000],wallpaper:[1600,460000]};
export async function encode(frame,mode,paint,c=node('canvas')){
 let [side,bytes]=limits[mode];
 let tryWebP=mode!=='profile';
 while(side>=96){
  [c.width,c.height]=dimensions(frame,side);paint(c);
  for(const q of mode==='profile'?[.96,.92,.88,.84]:[.88,.76,.62,.48]){
   let blob=await toBlob(c,q,'image/jpeg');
   // Always encode the edited canvas, never the original photo or EXIF.
   // Try both formats before lowering quality or dimensions. Unsupported
   // browsers can silently substitute PNG, so check the actual MIME type.
   if(tryWebP){
    const alt=await toBlob(c,q,'image/webp').catch(()=>null);
    if(alt?.type!=='image/webp'||!alt.size)tryWebP=false;
    else if(!blob?.size||alt.size<blob.size)blob=alt;
   }
   if(blob?.size&&blob.size<=bytes)return blob;
  }
  side=Math.floor(side*.74);
 }
 throw Error('This photo could not be compressed. Choose a smaller photo.');
}
export async function editImage(file,mode){
 const image=await decode(file),portrait=mode==='profile',sharing=mode==='photo';
 const modal=node('dialog','studio'),stage=node('div','photoStage'),canvas=node('canvas');
 modal.setAttribute('aria-label',portrait?'Crop profile photo':sharing?'Edit photo':'Adjust wallpaper');
 const info=node('p','studioHint'),controls=node('div','studioTools'),footer=node('div','studioFoot');
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Crop area. Use arrow keys to move the photo.');
 if(portrait)canvas.className='circle';
 stage.append(canvas);
 const defaultRatio=portrait?1:0;
 let angle=0,ratio=defaultRatio,frame=fitFrame(image,0,ratio,1,{x:image.width/2,y:image.height/2});
 let covers=[],drawing=false,mark=null,gesture=null,result=null,busy=false;
 const pointers=new Map();
 function paint(c){
  const ctx=c.getContext('2d');
  ctx.imageSmoothingQuality='high';ctx.save();ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  if(portrait){
   ctx.beginPath();ctx.arc(c.width/2,c.height/2,c.width/2,0,2*Math.PI);ctx.clip();
  }
  ctx.imageSmoothingQuality='high';
  ctx.scale(c.width/frame.width,c.height/frame.height);
  ctx.translate(frame.width/2-frame.x,frame.height/2-frame.y);
  ctx.save();ctx.translate(frame.w/2,frame.h/2);ctx.rotate(angle*Math.PI/2);
  ctx.drawImage(image,-image.width/2,-image.height/2);ctx.restore();
  ctx.fillStyle='#10171b';
  for(const box of mark?[...covers,mark]:covers)ctx.fillRect(box.x,box.y,box.w,box.h);
  ctx.restore();
 }
 let frameRequest=0;
 function renderFrame(){
  frameRequest=0;
  if(!modal.open)return;
  const k=Math.min((stage.clientWidth-2)/frame.width,(stage.clientHeight-2)/frame.height);
  const width=Math.max(1,Math.round(frame.width*k)),height=Math.max(1,Math.round(frame.height*k));
  // Panning and zooming should not allocate a new pixel buffer on each move.
  if(!canvas.style.width||canvas.width!==width*2){canvas.width=width*2;canvas.style.width=width+'px'}
  if(!canvas.style.height||canvas.height!==height*2){canvas.height=height*2;canvas.style.height=height+'px'}
  paint(canvas);range.show(Math.round(frame.zoom*100));undo.disabled=!covers.length;
 }
 function scheduleFrame(){if(!frameRequest)frameRequest=requestAnimationFrame(renderFrame)}
 function redraw(center=frame,zoom=frame.zoom){
  frame=fitFrame(image,angle,ratio,zoom,center);
  scheduleFrame();
 }
 const range=slider('Zoom',100,600,100,1,'%',v=>redraw(frame,v/100));
 const rotate=action('Rotate 90°',()=>{
  angle=(angle+1)%4;
  covers=covers.map(b=>rotateCover(b,frame.h));
  redraw({x:frame.h-frame.y,y:frame.x});
 });
 const undo=action('Undo cover',()=>{covers.pop();redraw()});
 const cover=action('Cover',()=>setDrawing(!drawing));
 function setDrawing(on){
  drawing=on;cover.setAttribute('aria-pressed',on);canvas.classList.toggle('drawing',on);
  info.textContent=on?uiText('Drag over details to hide them in the sent photo.'):uiText('Drag to reposition · Pinch or use the slider to zoom');
 }
 const shape=node('select');shape.setAttribute('aria-label','Crop ratio');
 for(const [val,name] of [[0,'Original'],[1,'Square'],[.8,'4 : 5'],[16/9,'16 : 9'],[9/16,'9 : 16']])shape.add(new Option(uiText(name),val));
 shape.onchange=()=>{ratio=+shape.value;redraw(frame,1)};
 const reset=action('Reset',()=>{
  covers=[];angle=0;shape.selectedIndex=0;ratio=defaultRatio;setDrawing(false);
  redraw({x:image.width/2,y:image.height/2},1);
 });
 controls.append(rotate);if(!portrait)controls.append(shape);
 if(sharing)controls.append(cover,undo);
 controls.append(reset);setDrawing(false);
 const point=e=>{
  const r=canvas.getBoundingClientRect();
  return {x:clamp((e.clientX-r.left)/r.width,0,1)-.5,y:clamp((e.clientY-r.top)/r.height,0,1)-.5};
 };
 const position=p=>({x:frame.x+frame.width*p.x,y:frame.y+frame.height*p.y});
 function current(reference=frame){
  const [a,b=a]=pointers.values();
  return {frame:reference,mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},dist:Math.hypot((a.x-b.x)*reference.width,(a.y-b.y)*reference.height)};
 }
 canvas.onpointerdown=e=>{
  if(pointers.size>=2||busy)return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));gesture=current();
  mark=drawing&&pointers.size===1?{...position(gesture.mid),w:0,h:0}:null;
 };
 canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,point(e));
  if(mark){
   const p=position(point(e));mark.w=p.x-mark.x;mark.h=p.y-mark.y;scheduleFrame();return;
  }
  const {mid,dist}=current(gesture.frame);
  const center=zoomAt(gesture.frame,gesture.dist?dist/gesture.dist:1,gesture.mid,mid);
  redraw(center,center.zoom);
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(!pointers.delete(e.pointerId))return;
  if(mark&&Math.abs(mark.w*mark.h)>1)covers.push(mark);
  mark=null;gesture=pointers.size?current():null;redraw();
 };
 canvas.onwheel=e=>{
  e.preventDefault();const p=zoomAt(frame,Math.exp(-e.deltaY*.002),point(e));redraw(p,p.zoom);
 };
 canvas.onkeydown=e=>{
  const dir={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(dir){e.preventDefault();redraw({x:frame.x+dir[0]*frame.width*.035,y:frame.y+dir[1]*frame.height*.035})}
 };
 const save=action(sharing?'Continue':'Save',async()=>{
  if(busy)return;
  busy=true;save.disabled=true;save.textContent=uiText('Processing…');stage.inert=controls.inert=range.inert=true;
  try{
   const blob=await encode(frame,mode,paint);
   if(modal.open){result=blob;modal.close()}
  }catch(e){
   info.textContent=e.message;busy=false;save.disabled=false;stage.inert=controls.inert=range.inert=false;save.textContent=uiText('Retry');
  }
 },'primary');
 footer.append(action('Cancel',()=>modal.close()),save);
 modal.append(node('h2','',modal.getAttribute('aria-label')),stage,info,range,controls,footer);
 return new Promise(resolve=>{
  const observer=new ResizeObserver(()=>redraw());
  modal.onclose=()=>{observer.disconnect();cancelAnimationFrame(frameRequest);modal.remove();image.src='';resolve(result)};
  document.body.append(modal);modal.showModal();observer.observe(stage);renderFrame();
 });
}
