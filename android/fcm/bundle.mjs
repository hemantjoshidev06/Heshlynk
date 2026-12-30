import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

// Use exactly the public client allow-list and headers from the site assembly.
export async function stageClient(assets){
 const root=fileURLToPath(new URL('./build/clientAssets/client/',import.meta.url));
 mkdirSync(root,{recursive:true});
 const source=readFileSync('worker/heshlynk.js','utf8').split('const result=')[0];
 const {security}=await import('data:text/javascript;base64,'+Buffer.from('export '+source).toString('base64'));
 if(!security['Content-Security-Policy']?.includes("connect-src 'self'"))throw Error('Missing security policy');
 writeFileSync(join(root,'headers.json'),JSON.stringify(security));
 for(const [route,body] of Object.entries(assets)){
  if(!/^\/[\w.-]+\.(?:js|css|html|webmanifest|woff2|png|svg)$/.test(route)||route==='/sw.js')continue;
  let content=body;
  if(route==='/index.html')content=body.replace(/(src|href)="\/(?!\/)/g,'$1="/_local/');
  writeFileSync(join(root,route.slice(1)),content,/\.(png|woff2)$/.test(route)?'base64':'utf8');
 }
}
