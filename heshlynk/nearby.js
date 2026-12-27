import {t as uiText} from './i18n.js';
import {seal,read,fingerprint} from './crypto.js';
import qr from './qr-code.js';
export const contactCode=(handle,fp='')=>'heshlynk:add:'+handle+(fp?':'+fp:'');
export function parseContact(value){
 const handle=/^heshlynk:add:([a-z][a-z0-9_]{2,23})(?::[\w-]{43})?$/.exec(value)?.[1];
 if(!handle)throw Error('Choose a Heshlynk contact code.');
 return handle;
}
export async function makeNote(key,from,to,text){
 if(!text.trim()||text.length>100)throw Error('Write up to 100 characters.');
 return 'hl1.'+await seal(key,'nearby/'+from+'/'+to,{id:crypto.randomUUID(),text});
}
export async function openNote(key,from,to,code){
 if(typeof code!=='string'||!/^hl1\.[\w-]{40,1100}$/.test(code))throw Error('Use an offline message code.');
 const note=await read(key,'nearby/'+from+'/'+to,code.slice(4));
 if(typeof note?.id!=='string'||typeof note.text!=='string'||note.text.length>100)throw Error('Invalid message.');
 return note;
}
export function matrix(value){
 const grid=qr(0,'M');grid.addData(value);grid.make();return grid;
}
export function nearby({el,open,button,cleanup,me,toast,crypt}){
 function draw(value){
  const grid=matrix(value),n=grid.getModuleCount(),paper=el('canvas','qrPaper');
  paper.width=paper.height=(n+8)*6;
  const ctx=paper.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,paper.width,paper.height);
  ctx.fillStyle='#071b1b';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(grid.isDark(y,x))ctx.fillRect((x+4)*6,(y+4)*6,6,6);
  paper.setAttribute('aria-label','Heshlynk QR code');return paper;
 }
 async function scan(onRead){
  let stream,timer,done=false;
  const video=el('video','qrVideo'),status=el('p','detail',uiText('Allow the camera or select an image.')),file=el('input');
  video.muted=video.playsInline=true;
  file.type='file';file.accept='image/*';file.hidden=true;
  const stop=()=>{done=true;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null};
  open('Scan QR',video,status,button('Choose QR image',()=>file.click(),'outline wide'),file);cleanup(stop);
  const canvas=el('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  let busy=false;
  const decoder=import('./qr-read.js').then(m=>m.default).catch(()=>null);
  async function check(source,w,h){
   if(!w||!h||done||busy)return;
   busy=true;
   try{
    const decode=await decoder;if(!decode)throw Error('Scanner unavailable. Reopen the app once while online.');
    const scale=Math.min(1,(source===video?640:1100)/Math.max(w,h));
    const width=canvas.width=Math.max(1,Math.round(w*scale)),height=canvas.height=Math.max(1,Math.round(h*scale));
    ctx.drawImage(source,0,0,width,height);
    const code=decode(ctx.getImageData(0,0,width,height).data,width,height,{inversionAttempts:'dontInvert'});
    if(code&&!done){await onRead(code.data,()=>done,source===video);stop()}
    else if(source!==video)status.textContent=uiText('No QR found. Try a clearer photo.');
   }catch(e){status.textContent=e.message||uiText('Could not scan this code.')}finally{busy=false}
  }
  file.onchange=async()=>{
   const f=file.files[0];file.value='';if(!f)return;
   try{const img=await createImageBitmap(f);try{await check(img,img.width,img.height)}finally{img.close()}}
   catch{status.textContent=uiText('Choose a clear QR image.')}
  };
  try{
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960}},audio:false});
   if(done)return stop();
   video.srcObject=stream;await video.play();status.textContent=uiText('Center the QR in the frame.');
   async function tick(){
    if(!document.hidden&&!done)await check(video,video.videoWidth,video.videoHeight);
    if(!done)timer=setTimeout(tick,280);
   }
   tick();
  }catch{stream?.getTracks().forEach(t=>t.stop());video.hidden=true;status.textContent=uiText('Camera unavailable. Choose a QR image or grant camera permission.')}
 }
 async function share(){open('My QR',draw(contactCode(me.handle,await fingerprint(me.pub))),el('h3','qrName','@'+me.handle),el('p','detail',me.prefs.discoverable===false?uiText('New contacts cannot find you with this code. Enable username or QR discovery in Privacy first.'):uiText('Scan in person to verify my username and security code.')))}
 function exchange(p,history=[]){
  const feed=el('div','nearbyFeed');
  for(const note of history)feed.append(el('article','bubble'+(note.mine?' mine':''),note.text));
  const input=el('textarea');input.placeholder='Short message · up to 100 characters';input.rows=2;input.maxLength=100;input.setAttribute('aria-label','Nearby message');
  const send=button('Show message QR',async()=>{
   if(!input.value.trim())return input.focus();
   const text=input.value.trim(),payload=await makeNote((await crypt(p)).key,me.id,p.id,text);
   if(!input.isConnected)return;
   open('Offline exchange',el('h3','',p.name),draw(payload),el('p','detail',uiText('Have your contact open Offline exchange in your chat and scan this code.')),
    button('Back to exchange',()=>exchange(p,[...history,{mine:true,text}]),'primary wide'));
  },'primary wide');
  const receive=button('Scan their message',()=>scan(async(code,closed)=>{
   let note;
   try{note=await openNote((await crypt(p)).key,p.id,me.id,code)}catch{throw Error('Use a message code from '+p.name+' addressed to you.')}
   if(closed())return;
   if(history.some(n=>n.id===note.id))toast('Already scanned');
   exchange(p,history.some(n=>n.id===note.id)?history:[...history,note]);
  }),'outline wide');
  open('Offline exchange',el('h3','',p.name),el('p','detail',uiText('Nearby, without internet. Messages here are encrypted for this contact and stay only until you close the exchange.')),feed,input,send,receive);
  feed.scrollTop=feed.scrollHeight;
 }
 return {share,scanContact:found=>scan((value,closed,camera)=>found(parseContact(value),value.split(':')[3]||'',camera)),exchange};
}
