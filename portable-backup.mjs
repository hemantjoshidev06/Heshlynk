import {createCipheriv,createDecipheriv,randomBytes,randomUUID,scryptSync} from 'node:crypto';
import {createReadStream,createWriteStream,constants} from 'node:fs';
import {appendFile,copyFile,mkdir,mkdtemp,open,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {isAbsolute,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {Writable} from 'node:stream';
import {createInterface} from 'node:readline';

const format={format:'Heshlynk',version:1,kdf:'scrypt',N:131072,r:8,p:1,keyBytes:32,cipher:'aes-256-gcm',tagBytes:16};
const check=file=>execFileSync(process.execPath,[fileURLToPath(new URL('./archive-check.mjs',import.meta.url)),file],{stdio:'pipe'});
function cipher(header,password,decrypt=false){
 const h=JSON.parse(header.toString('utf8'));
 if(Object.keys(format).some(k=>h[k]!==format[k])||!/^[0-9a-f]{32}$/.test(h.salt)||!/^[0-9a-f]{24}$/.test(h.iv))throw Error('Unsupported backup format.');
 const key=scryptSync(password,Buffer.from(h.salt,'hex'),h.keyBytes,{N:h.N,r:h.r,p:h.p,maxmem:192*1024*1024});
 try{
  const make=decrypt?createDecipheriv:createCipheriv;
  const stream=make(h.cipher,key,Buffer.from(h.iv,'hex'),{authTagLength:h.tagBytes});
  stream.setAAD(header);return stream;
 }finally{key.fill(0)}
}
async function encrypt(source,path,password){
 const header=Buffer.from(JSON.stringify({...format,salt:randomBytes(16).toString('hex'),iv:randomBytes(12).toString('hex')})+'\n');
 const stream=cipher(header,password);
 await writeFile(path,header,{flag:'wx',mode:0o600});
 await pipeline(createReadStream(source),stream,createWriteStream(path,{flags:'a'}));
 await appendFile(path,stream.getAuthTag());
}
async function verify(file,db,password){
 const f=await open(file,'r');
 try{
  const {size}=await f.stat(),prefix=Buffer.alloc(1024),tag=Buffer.alloc(format.tagBytes);
  await f.read(prefix,0,prefix.length,0);
  const start=prefix.indexOf(10)+1,end=size-tag.length-1;
  if(!start||end<start||!prefix.toString('utf8',0,start).startsWith('{"format":"Heshlynk"'))throw Error('Invalid backup.');
  const stream=cipher(prefix.subarray(0,start),password,true);
  await f.read(tag,0,tag.length,end+1);stream.setAuthTag(tag);
  // Keep all output private. SQLite only opens it after authentication succeeds.
  await pipeline(f.createReadStream({start,end,autoClose:false}),stream,createWriteStream(db,{flags:'wx',mode:0o600}));
 }finally{await f.close()}
 check(db);
}
export async function portable(mode,file,password,destination){
 if(!['create','check'].includes(mode)||!file||!password?.length)throw Error('A file and a passphrase are required.');
 const dir=process.env.HESHLYNK_BACKUP_COPY_DIR;
 if(mode==='create'&&(!dir||!isAbsolute(dir)||password.length<12))throw Error('Use an absolute backup folder and at least 12 passphrase bytes.');
 const temp=await mkdtemp(join(tmpdir(),'heshlynk-')),db=join(temp,'check.sqlite');
 try{
  if(mode==='create'){
   const part=join(temp,'copy.hlb');
   await encrypt(file,part,password);
   await verify(part,db,password);
   await mkdir(dir,{recursive:true,mode:0o700});
   const path=join(dir,'Heshlynk-'+new Date().toISOString().replaceAll(':','-')+'-'+randomUUID()+'.hlb');
   await copyFile(part,path,constants.COPYFILE_EXCL);return path;
  }
  await verify(file,db,password);
  if(destination)await copyFile(db,destination,constants.COPYFILE_EXCL);
 }finally{await rm(temp,{recursive:true,force:true})}
}
async function prompt(confirm){
 const input=process.stdin,terminal=!!input.isTTY;
 const output=new Writable({write(chunk,encoding,done){done()}});
 const rl=createInterface({input,terminal,output,historySize:0});
 const lines=rl[Symbol.asyncIterator]();
 rl.on('SIGINT',()=>rl.close());
 const ask=async label=>{
  if(terminal)process.stderr.write(label);
  const line=await lines.next();
  if(terminal)process.stderr.write('\n');
  if(line.done||!line.value.trim())throw Error('Passphrase required.');
  return Buffer.from(line.value);
 };
 let password;
 try{
  password=await ask('Backup passphrase: ');
  if(confirm){
   const again=await ask('Confirm passphrase: ');
   try{if(!again.equals(password))throw Error('Passphrases differ.')}finally{again.fill(0)}
  }
  return password;
 }catch(e){password?.fill(0);throw e}finally{rl.close()}
}
if(import.meta.main){
 const [mode,file,destination]=process.argv.slice(2);
 let password;
 try{
  if(!file||!['create','check'].includes(mode))throw Error('Expected create or check and an archive path.');
  password=await prompt(mode==='create');
  const path=await portable(mode,file,password,destination);
  console.log(path?'Verified portable backup saved to '+path:'Authenticated. SQLite integrity and foreign keys verified.');
 }catch{
  console.error('Backup check failed. Check the path, passphrase, file integrity and available space. Use a new restore destination.');process.exitCode=1;
 }finally{password?.fill(0)}
}
