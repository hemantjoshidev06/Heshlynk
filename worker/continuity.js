// The public origin retains its URL, APK trust relationship and private attachment
// bucket. The account Worker only handles authenticated traffic from that origin.
function allows(req,secret){
 const got=req.headers.get('X-Heshlynk-Service')||'';
 if(typeof secret!=='string'||secret.length<40||secret.length!==got.length)return false;
 let difference=0;
 for(let i=0;i<secret.length;i++)difference|=got.charCodeAt(i)^secret.charCodeAt(i);
 return difference===0;
}
const noService=()=>result({error:'Unavailable.'},404);
const waitForService=()=>result({error:'Chat service reconnecting. Please try again.'},503,{'Retry-After':'5'});
async function relayObject(req,env,path){
 if(!allows(req,env.HESH_FILES)||!env.BUCKET)return noService();
 const bucket=env.BUCKET,key=path.slice('/_objects/'.length);
 const valid=k=>typeof k==='string'&&/^relay\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(k);
 if(req.method==='POST'&&key==='remove'){
  const keys=await req.json();
  if(!Array.isArray(keys)||!keys.length||keys.length>32||!keys.every(valid))return noService();
  await bucket.delete(keys);return result({ok:true});
 }
 if(!valid(key))return noService();
 if(req.method==='PUT'){
  const body=await req.arrayBuffer();
  if(!body.byteLength||body.byteLength>8000000)return result({error:'Invalid file.'},400);
  const saved=await bucket.put(key,body,{httpMetadata:{contentType:'application/octet-stream'}});
  return result({size:saved.size});
 }
 if(req.method==='GET'){
  const object=await bucket.get(key);
  if(!object)return new Response(null,{status:410,headers:security});
  return new Response(await object.arrayBuffer(),{headers:{...security,'Content-Type':'application/octet-stream'}});
 }
 return noService();
}
function connectedFiles(env){
 const send=async(path,method,body)=>{
  const r=await fetch(env.HESH_SITE+'/_objects/'+path,{method,body,redirect:'manual',headers:{'X-Heshlynk-Service':env.HESH_FILES}});
  if(r.status===410&&method==='GET')return null;
  if(!r.ok)throw Error('Storage transport unavailable');
  return r;
 };
 return {
  async put(key,data){return (await send(key,'PUT',data)).json()},
  async get(key){
   const object=await send(key,'GET');
   if(!object)return null;
   const bytes=await object.arrayBuffer();
   return {size:bytes.byteLength,arrayBuffer:async()=>bytes};
  },
  async delete(keys){await (await send('remove','POST',JSON.stringify([].concat(keys)))).json()}
 };
}
async function forwardApi(req,env,u){
 if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json'||(req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin))return result({error:'Invalid request.'},400);
 if(!env.HESH_GATE||!env.HESH_UPSTREAM?.startsWith('https://'))return waitForService();
 const headers={'Content-Type':'application/json','X-Heshlynk-Service':env.HESH_GATE,'X-Heshlynk-Visitor':req.headers.get('cf-connecting-ip')||'local',Authorization:req.headers.get('Authorization')||''};
 if(req.headers.get('X-Hesh-Transfer')==='1')headers['X-Hesh-Transfer']='1';
 const r=await fetch(env.HESH_UPSTREAM+'/api',{method:'POST',headers,body:req.body,duplex:'half',signal:req.signal,redirect:'manual'});
 if(!r.headers.get('content-type')?.includes('application/json'))return waitForService();
 return new Response(r.body,{status:r.status,headers:{...security,'Content-Type':'application/json',...(r.headers.get('X-Hesh-Listen')==='1'?{'Content-Encoding':'identity','Cache-Control':'no-store, no-transform'}:{}),...(r.headers.has('Retry-After')?{'Retry-After':r.headers.get('Retry-After')}:{})}});
}
async function transferRequest(req,env,headers){
 const channel=await hash('transfer/'+req.headers.get('Authorization'));
 return hub(env.HUB,'transfer:'+channel).fetch('https://hub/transfer',{method:'POST',headers,body:req.body,duplex:'half',signal:req.signal});
}
async function accountApi(req,env,ctx,u){
 if(!allows(req,env.HESH_GATE)||u.pathname!=='/api'||req.method!=='POST')return noService();
 const headers=new Headers({'Content-Type':req.headers.get('Content-Type')||'','cf-connecting-ip':req.headers.get('X-Heshlynk-Visitor')||'local',Authorization:req.headers.get('Authorization')||''});
 const url=new URL('/api',env.HESH_SITE);
 if(env.HUB&&req.headers.get('X-Hesh-Transfer')==='1'&&headers.get('Authorization')){
  return transferRequest(req,env,headers);
 }
 const clean=new Request(url,{method:'POST',headers,body:req.body,duplex:'half',signal:req.signal});
 return result(await api(clean,{DB:env.DB,HUB:env.HUB,requireMail:true,BUCKET:connectedFiles(env),AI:env.AI,
  ...Object.fromEntries(Object.entries(env).filter(([name])=>/^(MAIL_|LOGIN_|RECOVERY_|SIGNUP_IP_)/.test(name)&&name!=='MAIL_FROM')),
  OWNER_ID:env.OWNER_ID,OWNER_KEY_HASH:env.OWNER_KEY_HASH,GOOGLE_MAIL_URL:env.GOOGLE_MAIL_URL,GOOGLE_MAIL_SECRET:env.GOOGLE_MAIL_SECRET,
  OTP_SECRET:env.OTP_SECRET,RESEND_API_KEY:env.RESEND_API_KEY,MAIL_FROM:env.MAIL_FROM,
  FCM_SERVICE_ACCOUNT:env.FCM_SERVICE_ACCOUNT,TURN_KEY_ID:env.TURN_KEY_ID,TURN_API_TOKEN:env.TURN_API_TOKEN},ctx,url));
}
