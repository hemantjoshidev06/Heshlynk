import {seal,b64,un64} from './crypto.js';

// Older clients use one sealed string. Larger files stay as encrypted Blobs
// in IndexedDB, with at most one piece encoded for the wire at a time.
export const inlineLimit=5*1024*1024,fileLimit=500*1024*1024;
const chunk=3*1024*1024,enc=new TextEncoder();
const aes=(raw,usage)=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,[usage]);
const params=(context,size,index,iv)=>({name:'AES-GCM',iv,additionalData:enc.encode(context+'/parts/'+size+'/'+index)});
function count(size){
 if(!Number.isSafeInteger(size)||size<=inlineLimit||size>fileLimit)throw Error('Invalid file size.');
 return Math.ceil(size/chunk);
}
function partSize(size,index){
 return Math.min(chunk,size-index*chunk)+28+(index===count(size)-1?73:0);
}
export async function sealUpload(key,context,file,prepared){
 if(!file?.size||file.size>fileLimit)throw Error('Choose a file up to 500 MiB.');
 if(file.size<=inlineLimit){
  const box=await seal(key,context,b64(await file.arrayBuffer()));
  prepared?.(1);return box;
 }
 const {size}=file,parts=[],n=count(size);
 const raw=crypto.getRandomValues(new Uint8Array(32)),session=await aes(raw,'encrypt');
 // Wrap the random file key with the conversation key. Only the final piece
 // carries this envelope, so a partial view-once download cannot be opened.
 const envelope=un64(await seal(key,context+'/key',b64(raw)));
 for(let i=0;i<n;i++){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await file.slice(i*chunk,(i+1)*chunk).arrayBuffer();
  const cipher=await crypto.subtle.encrypt(params(context,size,i,iv),session,data);
  const part=new Blob(i===n-1?[iv,cipher,envelope]:[iv,cipher]);
  if(part.size!==partSize(size,i))throw Error('Incomplete file.');
  parts.push(part);prepared?.(Math.min(1,(i+1)*chunk/size));
 }
 return {size,parts};
}
export async function readUpload(decrypt,context,box,type='application/octet-stream'){
 if(!Array.isArray(box?.parts))return new Blob([un64(await decrypt(context,box))],{type});
 const {size,parts}=box,n=count(size);
 if(parts.length!==n||parts.some((p,i)=>p.size!==partSize(size,i)))throw Error('Incomplete file.');
 const envelope=new Uint8Array(await parts.at(-1).slice(-73).arrayBuffer());
 const session=await aes(un64(await decrypt(context+'/key',envelope)),'decrypt');
 const plain=[];
 for(let i=0;i<n;i++){
  const part=i===n-1?parts[i].slice(0,-73):parts[i];
  const bytes=new Uint8Array(await part.arrayBuffer());
  const data=await crypto.subtle.decrypt(params(context,size,i,bytes.subarray(0,12)),session,bytes.subarray(12));
  plain.push(new Blob([data]));
 }
 return new Blob(plain,{type});
}

// Retries keep accepted pieces for the same encrypted payload. The final
// send rechecks membership, key version, quota and the original message nonce.
const receipts=new WeakMap();
export async function transfer(request,op,args,progress){
 // Express each request as a fraction of the original file. The final one
 // percent is reserved for acknowledgement of the complete message.
 const uploading=(op==='send'||op==='circleSend')&&args.file;
 const segment=(start,end)=>progress&&((fraction)=>progress(Math.min(.99,start+(end-start)*fraction)));
 function accepted(res){
  if(res?.id||res?.seq)progress?.(1);
  return res;
 }
 if(uploading&&Array.isArray(args.file.parts)){
  const {file,...base}=args,{size,parts}=file,n=count(size);
  if(parts.length!==n)throw Error('Incomplete upload.');
  let state=receipts.get(file);
  if(!state||state.until<=Date.now()){
   state={keys:[],until:Date.now()+115*60000};receipts.set(file,state);
  }
  const part=i=>Math.min(1,i*chunk/size);
  progress?.(Math.min(.99,part(state.keys.length)));
  for(let i=state.keys.length;i<n;i++){
   if(parts[i].size!==partSize(size,i))throw Error('Invalid file part.');
   const res=await request(op,{...base,uploadPart:i,uploadSize:size,file:b64(await parts[i].arrayBuffer())},segment(part(i),part(i+1)));
   if(res.id||res.seq)return accepted(res); // An earlier final request succeeded.
   if(!res.object)throw Error('Upload interrupted.');
   state.keys.push(res.object);progress?.(Math.min(.99,part(i+1)));
  }
  try{
   return accepted(await request(op,{...base,file:{size,keys:state.keys}}));
  }catch(e){if(e.status===409||e.status===410)receipts.delete(file);throw e}
 }
 if(uploading&&progress){
  progress(0);return accepted(await request(op,args,segment(0,1)));
 }
 if(op!=='file'&&op!=='circleFile')return request(op,args);
 // Keep already authenticated chunks in memory across a brief network failure.
 // Always use the same message and index. The server still checks every read.
 async function download(part){
  for(let attempt=0;;attempt++){
   try{return await request(op,{...args,part})}
   catch(e){
    const temporary=e.status===408||e.status>=500||!e.status&&(e instanceof TypeError||e.name==='TimeoutError');
    if(!temporary||attempt>=2)throw e;
    await new Promise(resolve=>setTimeout(resolve,300*3**attempt));
   }
  }
 }
 const first=await download(0);
 if(!first.large)return first;
 const size=first.size,n=count(size),parts=[];
 for(let i=0;i<n;i++){
  const part=i?await download(i):first;
  if(part.size!==size||part.index!==i||typeof part.file!=='string')throw Error('Invalid download.');
  const blob=new Blob([un64(part.file)]);
  if(blob.size!==partSize(size,i))throw Error('Incomplete download.');
  parts.push(blob);
 }
 return {file:{size,parts}};
}

// A 500 MiB attachment cannot fit in a single base64 JSON string on Android.
// Reuse the sealed pieces, replacing only the wrapped per-file key. The offsets,
// lengths and message references live inside the authenticated backup index.
export async function appendBackupFile(stream,box,context,decrypt,key){
 const {size,parts}=box,n=count(size);
 if(parts.length!==n||parts.some((p,i)=>p.size!==partSize(size,i)))throw Error('Incomplete file.');
 const last=parts.at(-1),name=context+'/key';
 const raw=await decrypt(name,new Uint8Array(await last.slice(-73).arrayBuffer()));
 const wrapped=un64(await seal(key,name,raw));
 if(wrapped.length!==73)throw Error('Invalid attachment key.');
 const offset=stream.length;
 for(const p of [...parts.slice(0,-1),last.slice(0,-73),wrapped]){
  stream.parts.push(p);stream.length+=p.size??p.byteLength;
 }
 return {size,offset};
}
export function backupBlob(index,stream){
 const header=new Blob([JSON.stringify(index)]);
 if(header.size>128*1024*1024)throw Error('Backup index too large.');
 return new Blob(['HLB2',String(header.size).padStart(10,'0'),header,...stream.parts],{type:'application/octet-stream'});
}
export async function backupIndex(file){
 const prefix=await file.slice(0,14).text();
 if(!prefix.startsWith('HLB2'))return {index:JSON.parse(await file.text())};
 const length=Number(prefix.slice(4));
 if(!/^HLB2\d{10}$/.test(prefix)||length>128*1024*1024||length+14>file.size)throw Error('Invalid backup.');
 return {index:JSON.parse(await file.slice(14,14+length).text()),stream:file.slice(14+length)};
}
export function backupFile(stream,{size,offset}){
 const n=count(size),parts=[];
 if(!stream||!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid backup.');
 for(let i=0;i<n;i++){
  const end=offset+partSize(size,i);
  if(end>stream.size)throw Error('Incomplete backup.');
  parts.push(stream.slice(offset,end));offset=end;
 }
 return {size,parts};
}

// Fetch has no upload progress events. Only file bodies take this path.
// Use the existing same-origin endpoint, session headers and abort deadline.
export function uploadRequest({body,headers,signal},progress){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  const abort=()=>{xhr.abort();reject(signal.reason||Error('Upload interrupted.'))};
  if(signal?.aborted)return abort();
  xhr.open('POST','/api');
  for(const [name,value] of Object.entries(headers))xhr.setRequestHeader(name,value);
  xhr.upload.onprogress=e=>{
   if(e.lengthComputable&&e.total>0)progress(Math.min(1,e.loaded/e.total));
  };
  xhr.onload=()=>{
   if(!xhr.status)return reject(Error('Upload interrupted.'));
   resolve({status:xhr.status,ok:xhr.status>=200&&xhr.status<300,json:async()=>JSON.parse(xhr.responseText)});
  };
  xhr.onerror=xhr.onabort=xhr.ontimeout=()=>reject(Error('Upload interrupted.'));
  xhr.onloadend=()=>signal?.removeEventListener('abort',abort);
  signal?.addEventListener('abort',abort,{once:true});
  xhr.send(body);
 });
}
