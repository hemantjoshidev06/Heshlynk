// A manifest and a valid signature alone cannot prove a component is loadable.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const required=['Launcher','GroupPushApp','GroupPush','AnswerActivity','UpdateActivity',
 'UpdateActivity$Result','MessageService','MessageService$Restart','CallService'];

export function verifyComponents(dumps,extra=[]){
 const classes=new Set();
 for(const xml of dumps){
  let pkg='';
  for(const [,type,name] of xml.matchAll(/<(package|class)\s+name="([^"]+)"/g)){
   if(type==='package')pkg=name;
   else if(pkg==='app.heshlynk.messenger')classes.add(name);
  }
 }
 const missing=[...required,...extra].filter(name=>!classes.has(name));
 if(missing.length)throw Error('Missing APK components: '+missing.join(', '));
}

export function verifyApk(file,dexdump){
 const apk=resolve(file),dir=mkdtempSync(join(tmpdir(),'heshlynk-check-'));
 const jar=process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',process.platform==='win32'?'jar.exe':'jar'):'jar';
 const run=(bin,args)=>execFileSync(bin,args,{cwd:dir,encoding:'utf8',windowsHide:true,maxBuffer:64*1024*1024});
 try{
  const files=run(jar,['tf',apk]).split(/\r?\n/);
  for(const name of ['index.html','headers.json','app.js','crypto.js','calls.js','groups.js','app.css']){
   if(!files.includes('assets/client/'+name))throw Error('Missing local client asset: '+name);
  }
  const entries=files.filter(name=>/^classes(?:[2-9]|[1-9]\d+)?\.dex$/.test(name));
  if(!entries.length||new Set(entries).size!==entries.length)throw Error('Invalid DEX entries');
  run(jar,['xf',apk,...entries]);
  function* dumps(){for(const name of entries)yield run(dexdump,['-l','xml',name]);}
  verifyComponents(dumps(),['ShareActivity','BundledClient']);
 }finally{rmSync(dir,{recursive:true,force:true});}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 verifyApk(process.argv[2],resolve(process.argv[3]));
 console.log('Verified Android component definitions in the packaged DEX.');
}
