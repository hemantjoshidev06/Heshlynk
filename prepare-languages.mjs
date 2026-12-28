// Build-time download only. Clients load immutable model data from Heshlynk.
import {mkdirSync,readFileSync,writeFileSync,existsSync,copyFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {packages} from './heshlynk/model-index.js';
const sources=JSON.parse(readFileSync(new URL('./model-sources.json',import.meta.url)));
const output=resolve(process.argv[2]||'dist','languages');
mkdirSync(output,{recursive:true});
const digest=b=>createHash('sha256').update(b).digest('hex');
const files=new Map(Object.values(packages).flat());
for(const [hash,size] of files){
 const file=join(output,hash+'.bin');
 if(existsSync(file)&&digest(readFileSync(file))===hash)continue;
 const local=resolve('dist/languages',hash+'.bin');
 if(existsSync(local)&&digest(readFileSync(local))===hash){copyFileSync(local,file);continue}
 const url='https://firefox-settings-attachments.cdn.mozilla.net/'+sources[hash];
 for(let i=0;i<3;i++){
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
   if(!response.ok)throw Error('Language download failed '+response.status);
   const bytes=Buffer.from(await response.arrayBuffer());
   if(bytes.length!==size||digest(bytes)!==hash)throw Error('Unexpected pack contents');
   writeFileSync(file,bytes);break;
  }catch(e){if(i===2)throw e}
 }
}
copyFileSync(new URL('./heshlynk/MODEL-LICENSE.txt',import.meta.url),join(output,'LICENSE.txt'));
console.log(files.size,'verified language assets ready');
