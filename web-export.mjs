import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const endpoint=new URL(process.argv[2]);
if(endpoint.protocol!=='https:'||endpoint.origin!==process.argv[2])throw Error('Enter the Worker HTTPS origin without a trailing slash');
const source=readFileSync('dist/server/index.js','utf8').split('\n')[0];
const files=JSON.parse(source.slice('const assets='.length,-1));
mkdirSync('web',{recursive:true});
mkdirSync('web/.well-known',{recursive:true});
for(const [file,body] of Object.entries(files)){
 if(file!=="/.well-known/assetlinks.json"&&!/^\/[\w.-]+$/.test(file))throw Error('Unexpected file');
 writeFileSync('web'+file,/\.(png|woff2|apk)$/.test(file)?Buffer.from(body,'base64'):body);
}
writeFileSync('web/_redirects',['api','google','callback'].map(p=>'/'+p+' '+endpoint.origin+'/'+p+' 200!').join('\n')+'\n');
writeFileSync('web/_headers',"/release.json\n  Cache-Control: no-store\n/*\n  Cache-Control: no-cache\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'\n");
console.log('Static frontend ready in web/');
