// Native releases and web build hashes advance independently.
export function androidUpdate(ua,release){
 const installed=ua.match(/\bHeshlynkAndroid\/(\d+(?:\.\d+)*)/)?.[1];
 const build=Number(ua.match(/\bHeshlynkBuild\/(\d+)/)?.[1]||0);
 const known=!!installed&&Number.isSafeInteger(release?.code)&&release.code>0&&/^\d+(?:\.\d+)*$/.test(release?.version);
 const available=known&&(build?release.code>build:release.code>=18);
 return {installed,known,available,inApp:available&&build>=18,latest:known?release.version:null,code:known?release.code:0};
}
// A changed build, not the APK version, signals new web code. Keep the old
// document live until it is safe to replace it. No account information is sent.
export function mayApply({ready,hidden,online,idle,busy}){
 return ready&&!hidden&&online&&!busy&&idle>=8000;
}
export function autoUpdates({state,flush,announce,packaged=false}){
 const current=document.querySelector('meta[name="hesh-build"]')?.content;
 const stampKey='heshlynk-update-attempt';
 let checked=0,active=false,next='',lastAction=Date.now(),timer=0,queued=false,reloading=false;
 let lastTry=0,android=null;
 const manager={check,get available(){return !!next},get lastCheck(){return checked},get android(){return android}};
 const idle=()=>mayApply({...state(),hidden:document.hidden,online:navigator.onLine,idle:Date.now()-lastAction});
 const activity=()=>{lastAction=Date.now()};
 for(const event of ['pointerdown','keydown','input','wheel','touchstart','scroll'])document.addEventListener(event,activity,{capture:true,passive:true});
 async function version(){
  const r=await fetch('/release.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error();
  const {build,android:apk}=await r.json();
  if(!/^[0-9a-f]{16}$/.test(build))throw Error();
  android=apk??null;
  return build;
 }
 function pending(){
  clearTimeout(timer);
  if(!next||reloading||document.hidden||!navigator.onLine)return;
  timer=setTimeout(apply,Math.max(3500,8100-(Date.now()-lastAction)));
 }
 async function apply(){
  if(queued||reloading||!next)return;
  if(!idle())return pending();
  queued=true;
  try{
   const target=next;
   if(await version()!==target){next='';return}
   // Never reload from a stale/captive portal response, even during a rollout.
   const page=await fetch('/',{cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!page.ok||!(await page.text()).includes('name="hesh-build" content="'+target+'"'))return;
   await flush();
   if(!idle()||target!==next)return;
   // Avoid repeated reloads when a stale upstream cache serves an old shell.
   if(sessionStorage.getItem(stampKey)===target){next='';return}
   sessionStorage.setItem(stampKey,target);
   reloading=true;
   location.reload();
  }catch{lastAction=Date.now()+22000}
  finally{queued=false;pending()}
 }
 async function check(force=false){
  if(active||reloading||document.hidden||!navigator.onLine)return false;
  if(!force&&Date.now()-lastTry<25000){pending();return !!checked}
  active=true;lastTry=Date.now();
  try{
   const build=await version();
   checked=Date.now();
   if(packaged||build===current){next='';try{sessionStorage.removeItem(stampKey)}catch{}}
   else if(build!==next){
    next=build;announce();
    if('serviceWorker'in navigator)navigator.serviceWorker.getRegistration().then(r=>r?.update()).catch(()=>{});
   }
   return true;
  }catch{return false}
  finally{active=false;pending();manager.onCheck?.()}
 }
 if(/^[0-9a-f]{16}$/.test(current)){
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){activity();check()}});
  window.addEventListener('online',()=>check(true));
  window.addEventListener('pageshow',()=>check());
  setInterval(()=>check(),180000);
  check();
 }
 return manager;
}
