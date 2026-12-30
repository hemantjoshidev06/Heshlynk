import {createHash} from 'node:crypto';
import {existsSync,readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
// Keep the shipped release until the separately signed Firebase build is ready.
const fcm=process.argv.includes('--fcm'),androidDir=fcm?'android/fcm/build':'android';
const assets={'/Heshlynk.apk':read(androidDir+'/Heshlynk.apk').toString('base64'),'/.well-known/assetlinks.json':read('android/assetlinks.json','utf8')};
for(const file of ['index.html','privacy.html','privacy.css','alerts.html','alerts.js','enable-alerts.js','app.js','app.css','refresh.css','default.css','interactions.css','extras.css','portrait.js','android.js','media.js','desk.js','help.js','provider.js','updates.js','ink.js','match.js','relay.css','finish.css','polish.css','inbox.css','launch.css','ribbon.svg','composer-emoji.css','composer-emoji.js','pixels.js','phrases.js','agreement.js','group-search.css','overview.js','inbox.js','motion.js','quotes.js','groups.js','group-settings.js','support.js','live.js','classroom.js','translation.js','chat-translation.js','language-packs.js','model-index.js','translation-worker.js','local-model.js','i18n.js','indonesian.js','language.css','privacy-id.html','classroom.css','nearby.js','qr-code.js','qr-read.js','studio.js','composition.js','delivery.js','transfers.js','attachments.js','attachments.css','byte.js','gestures.js','byte.css','crypto.js','calls.js','call-window.js','mark.svg','manifest.webmanifest','sw.js'])assets['/'+file]=read('heshlynk/'+file,'utf8');
for(const font of ['anton','archivo-black','kaushan-script','space-mono']){
 assets['/'+font+'.woff2']=read('heshlynk/fonts/'+font+'.woff2').toString('base64');
 assets['/'+font+'.txt']=read('heshlynk/fonts/'+font+'.txt','utf8');
}
// Raster equivalents of the SVG mark for Android's install prompt.
function icon(n,maskable=false){
 const uint=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(v);return b};
 function chunk(name,data){const body=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([uint(data.length),body,uint(crc32(body))])}
 const pixels=Buffer.alloc(n*(n*4+1));
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const factor=n===512?1.55:1;
  const x=(i*64/n-32)*factor+32,y=(j*64/n-32)*factor+32,s=x>=40?x-40:x-15;
  const h=((x>=15&&x<24||x>=40&&x<49)&&y>=14&&y<51-s*7/9)||(x>=24&&x<40&&y>=28&&y<36);
  const out=Math.hypot(Math.max(0,Math.abs(x-32)-14),Math.max(0,Math.abs(y-32)-14))>18;
  pixels.set(!maskable&&out?[0,0,0,0]:h?[255,255,255,255]:Math.hypot(x-32,y-19)<4?[116,239,208,255]:[8,117,100,255],j*(n*4+1)+1+i*4);
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([uint(n),uint(n),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
for(const size of [192,512])assets['/'+size+'.png']=icon(size);
assets['/maskable.png']=icon(512,true);
const supportEmail=process.env.HESH_SUPPORT_EMAIL;
if(supportEmail){
 if(!/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(supportEmail))throw Error('Invalid public support address');
 for(const page of ['/privacy.html','/privacy-id.html'])assets[page]=assets[page].replace('<!--support-contact-->','<p>Email <a href="mailto:'+supportEmail+'">'+supportEmail+'</a></p>');
}
// Every change to the web bundle gets a new version, including service worker edits.
const build=createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,16);
for(const file of ['/index.html','/sw.js'])assets[file]=assets[file].replaceAll('__HESH_BUILD__',build);
if(process.argv.includes('--android-assets')){
 await (await import('./android/fcm/bundle.mjs')).stageClient(assets);
 process.exit(0);
}
const manifest=read('android/AndroidManifest.xml','utf8');
const apk=Buffer.from(assets['/Heshlynk.apk'],'base64');
const android={
 code:Number(manifest.match(/android:versionCode="(\d+)"/)[1]),
 version:manifest.match(/android:versionName="([\d.]+)"/)[1],
 bytes:apk.length,
 sha256:createHash('sha256').update(apk).digest('hex')
};
if(fcm){
 const release=JSON.parse(read(androidDir+'/verified-release.json','utf8'));
 const signer=JSON.parse(assets['/.well-known/assetlinks.json'])[0].target;
 if(release.package!==signer.package_name||!signer.sha256_cert_fingerprints.includes(release.certificate)||
  !Number.isSafeInteger(release.code)||release.code<=android.code||!/^\d+\.\d+$/.test(release.version)||
  release.code<32||release.componentsVerified!==true||release.sha256!==android.sha256)throw Error('Verify and sign the Firebase release before assembly');
 android.code=release.code;android.version=release.version;
}
assets['/release.json']=JSON.stringify({build,android});
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
if(existsSync('.openai/hosting.json'))write('dist/.openai/hosting.json',read('.openai/hosting.json'));
// Preserve already open, time-limited Orbit conversations during a hosted upgrade.
const legacy=process.argv.includes('--upgrade')?"const legacy=(()=>{"+read('worker/relay.js','utf8').replace("if(q.op==='create'||","if(q.op==='create'||q.op==='join')return fail(410,'Please use Heshlynk.'); if(").replace('export default {','return {')+"})();":"const legacy=null;";
const backend=read('worker/heshlynk.js','utf8').replace("import {instructions} from '../heshlynk/provider.js';",()=>assets['/provider.js'].replace(/^export /gm,''));
const runtime=read('worker/continuity.js','utf8')+'\n'+read('worker/group-alerts.js','utf8')+'\n'+backend+'\n'+read('worker/live.js','utf8');
// Validate individual public assets so a CSS edit doesn't invalidate the fonts
// or scanner. HTML, update metadata, the APK and API responses stay uncached.
const assetTags={};
for(const [path,body] of Object.entries(assets)){
 if(path!=='/sw.js'&&/\.(css|js|png|svg|woff2)$/.test(path))assetTags[path]='W/"'+createHash('sha256').update(body).digest('hex')+'"';
}
write('dist/server/index.js','const assets='+JSON.stringify(assets)+';\nconst assetTags='+JSON.stringify(assetTags)+';\n'+legacy+'\n'+runtime);
if(process.env.HESH_WORKER_FILE)write(process.env.HESH_WORKER_FILE,'const legacy=null,assets={},assetTags={};\n'+runtime);
console.log('Heshlynk built');
