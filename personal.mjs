// Single-computer Heshlynk. No tunnel, remote database or file-server route.
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {constants,lstatSync,mkdirSync} from 'node:fs';
import {open,unlink} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {database,relay} from './preview.mjs';
import worker from './dist/server/index.js';

export const privateHome=()=>resolve(process.env.HESHLYNK_HOME||join(process.env.USERPROFILE||homedir(),'Heshlynk-Private'));
function folder(path){
 mkdirSync(path,{recursive:true,mode:0o700});
 if(!lstatSync(path).isDirectory())throw Error('Expected a private directory, not a link.');
}
function checkFile(path){
 const info=lstatSync(path,{throwIfNoEntry:false});
 if(info&&(!info.isFile()||info.nlink!==1))throw Error('The data path must be a regular private file.');
 return info;
}
export function diskBucket(root){
 folder(root);
 function filename(key){
  if(typeof key!=='string'||!/^relay\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key))
   throw Error('Invalid relay file name.');
  if(!lstatSync(root).isDirectory())throw Error('Invalid relay directory.');
  return join(root,key.slice(6)+'.bin');
 }
 async function remove(path){
  if(!checkFile(path))return;
  try{await unlink(path)}catch(e){if(e.code!=='ENOENT')throw e}
 }
 return {
  async put(key,bytes){
   const path=filename(key);
   if(!(bytes instanceof Uint8Array)||bytes.byteLength>10*1024*1024)throw Error('Invalid attachment.');
   // The worker stages a fresh UUID before writing. Never replace an older file.
   const file=await open(path,'wx',0o600);
   try{await file.writeFile(bytes);await file.sync();return {size:bytes.byteLength}}
   finally{await file.close()}
  },
  async get(key){
   const path=filename(key);
   const info=checkFile(path);
   if(!info)return null;
   if(info.size>10*1024*1024)throw Error('Oversized attachment.');
   let file;
   try{
    file=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
    const bytes=await file.readFile();
    return {size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
   }catch(e){if(e.code==='ENOENT')return null;throw e}
   finally{await file?.close()}
  },
  async delete(keys){
   const files=[].concat(keys).map(filename);
   for(const path of files)await remove(path);
  }
 };
}
export function openPersonal(home=privateHome()){
 folder(home);
 const file=join(home,'heshlynk.sqlite');
 for(const suffix of ['','-journal','-wal','-shm'])checkFile(file+suffix);
 const BUCKET=diskBucket(join(home,'attachments')),DB=database(file);
 try{
  if(DB.prepare('PRAGMA integrity_check').first()?.integrity_check!=='ok'||DB.prepare('PRAGMA foreign_key_check').first())
   throw Error('The private database failed its integrity check.');
  return {DB,BUCKET,LOCAL:true};
 }catch(e){DB.close();throw e}
}
export async function startPersonal({home=privateHome(),port=8795}={}){
 const env=openPersonal(home),pending=new Set();
 const context={waitUntil(p){
  pending.add(p);p.then(()=>pending.delete(p),()=>pending.delete(p));
 }};
 const server=relay({env,context,loopbackOnly:true,bodyLimit:10*1024*1024});
 try{
  await new Promise((ok,fail)=>{
   server.once('error',fail);
   server.listen(port,'127.0.0.1',()=>{server.removeListener('error',fail);ok()});
  });
 }catch(e){env.DB.close();throw e}
 const cleanup=()=>worker.scheduled({},env);
 const sweep=()=>context.waitUntil(cleanup().catch(()=>console.warn('Attachment cleanup will retry later.')));
 const timer=setInterval(sweep,15*60*1000);timer.unref();sweep();
 let stop;
 return {url:'http://127.0.0.1:'+server.address().port+'/',env,cleanup,close(){
  return stop??=(async()=>{
   clearInterval(timer);
   await new Promise(ok=>server.close(ok));
   await Promise.allSettled([...pending]);
   env.DB.close();
  })();
 }};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const home=privateHome();
 if(process.argv.includes('--init')){
  const {DB}=openPersonal(home);DB.close();
  console.log('SQLite integrity and foreign keys verified. Private data folder:',home);
 }else{
  const app=await startPersonal({home});
  console.log('Private Heshlynk:',app.url,'\nPrivate data folder:',home,'\nKeep this window open. Press Ctrl+C to stop.');
  if(process.platform==='win32'&&process.argv.includes('--open')){
   const opener=spawn(join(process.env.SystemRoot,'System32','rundll32.exe'),['url.dll,FileProtocolHandler',app.url],{windowsHide:true,stdio:'ignore'});
   opener.on('error',()=>console.warn('Open the printed address in your browser.'));opener.unref();
  }
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().catch(e=>{console.error(e.message);process.exitCode=1}));
 }
}
