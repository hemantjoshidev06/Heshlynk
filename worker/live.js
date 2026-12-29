// Internal binding only. No route to this class from the public internet.
// No message contents, proofs or user profiles are stored in a Durable Object.
export class HeshHub{
 constructor(state){this.state=state}
 async fetch(request){
  const path=new URL(request.url).pathname;
  if(path==='/derive'&&request.method==='POST'){
   const {proof,id}=await request.json();
   return new Response(await passwordHash(proof,id));
  }
  if(path==='/listen'&&request.headers.get('Upgrade')==='websocket'){
   const tag=request.headers.get('X-Channel');
   if(!/^[an]:[\w-]{20}$/.test(tag))return new Response(null,{status:400});
   const sockets=this.state.getWebSockets(tag);
   if(sockets.length>=24)return new Response(null,{status:429});
   const [client,server]=Object.values(new WebSocketPair());
   this.state.acceptWebSocket(server,[tag]);
   return new Response(null,{status:101,webSocket:client});
  }
  if(path==='/wake'&&request.method==='POST'){
   const {tags,close}=await request.json();
   for(const tag of tags)for(const socket of this.state.getWebSockets(tag)){
    try{if(close)socket.close(1000,'refresh');else socket.send('w')}catch{}
   }
   return new Response(null,{status:204});
  }
  return new Response(null,{status:404});
 }
 webSocketMessage(socket){socket.close(1008,'Receive only')}
 webSocketClose(socket){try{socket.close(1000)}catch{}}
 webSocketError(socket){try{socket.close(1011)}catch{}}
}

function hub(binding,name){return binding.get(binding.idFromName(name))}
async function offloadVerifier(binding,proof,id){
 check(cipher(proof,43)&&proof.length===43,'Invalid sign-in');
 if(!binding)return passwordHash(proof,id);
 // Same WebCrypto work factor and output, independent CPU budget per request.
 const r=await hub(binding,'verify:'+id).fetch('https://hub/derive',{method:'POST',body:JSON.stringify({id,proof})});
 const digest=await r.text();
 assert(r.ok&&/^[\w-]{43}$/.test(digest),'Sign-in unavailable. Try again.',503);
 return digest;
}
function inboxHub(binding){return hub(binding,'heshlynk:v1:inbox')}
async function notifyHub(binding,ids,kind='a',close=false){
 if(!binding)return;
 const tags=[...new Set(ids.filter(id=>typeof id==='string'&&/^[\w-]{20}$/.test(id)))].map(id=>kind+':'+id);
 if(!tags.length)return;
 const response=await inboxHub(binding).fetch('https://hub/wake',{method:'POST',body:JSON.stringify({tags,close})});
 if(!response.ok)throw Error('Notice failed');
}
async function signalChange(env,db,q,id){
 const {op,peer}=q,binding=env.HUB;
 const wake=ids=>notifyHub(binding,ids);
 if(['logout','revoke','password','deviceReset','erase','deskBan'].includes(op)){
  const who=op==='deskBan'?q.person:id;
  await Promise.all(['a','n'].map(kind=>notifyHub(binding,[who],kind,true)));return;
 }
 if(op==='testAlert')return notifyHub(binding,[id],'n');
 if(op==='helpNew'||op==='report')return wake([env.OWNER_ID,id]);
 if(op==='helpReply'||op==='deskResolve'&&q.box==='help'){
  const row=await db.prepare('SELECT person FROM help_threads WHERE id=?').bind(q.id).first();
  return wake([row?.person,env.OWNER_ID]);
 }
 if(op==='side'&&!['typing','opened'].includes(q.key)||['save','hide','contactName','circleHide'].includes(op))return wake([id]);
 if(op==='side'&&q.key==='typing')return wake([peer]);
 if(op==='space'&&q.body===undefined)return;
 if(op==='signal'&&!['connected','answer','end'].includes(q.action))return;
 if(['side','send','edit','delete','call','signal','check','react','timer','space','pin','request','respond','block'].includes(op))return wake([id,peer]);
 if(['circleCreate','circleRotate','circleLeave','circleTimer','circleDelete','circleReact','circleJoin','circleEdit','circleSend','boardAdd','boardRemove','boardPolicy'].includes(op)){
  const members=await db.prepare('SELECT person FROM circle_members WHERE room=? LIMIT 12').bind(q.room).all();
  return wake([id,op==='circleRotate'?q.remove:null,...members.results.map(m=>m.person)]);
 }
 if(op==='profile'||op==='restoreDefaults'){
  const friends=await db.prepare('SELECT peer FROM sides WHERE owner=? AND blocked=0 LIMIT 150').bind(id).all();
  return wake([id,...friends.results.map(r=>r.peer)]);
 }
}

// Browser streams contain single-line hints. Android 2.9 already reads until EOF,
// so JSON whitespace keeps its existing 36.5 s read timeout alive until a wake.
// Always reauthenticate for the final frame. A dropped connection triggers catch-up.
async function watchInbox(binding,id,signal,finish=null,pending=null){
 const r=await inboxHub(binding).fetch('https://hub/listen',{headers:{Upgrade:'websocket','X-Channel':(finish?'n:':'a:')+id}});
 const socket=r.webSocket;
 if(!socket)return null;
 const started=Date.now(),lifetime=1800000+Math.random()*600000;
 let timer,ended=false,sink;
 const send=text=>sink.enqueue(enc.encode(text));
 const end=async(reason)=>{
  if(ended)return;
  ended=true;clearInterval(timer);signal?.removeEventListener('abort',abort);
  try{socket.close(1000)}catch{}
  if(reason==='cancel')return;
  try{
   if(finish&&reason!=='abort'){
    try{send(JSON.stringify(await finish()))}catch(e){if(e.status===410)send('{"native":false}')}
   }
   sink.close();
  }catch{}
 };
 const abort=()=>end('abort');
 const body=new ReadableStream({
  start(controller){
   sink=controller;
   socket.addEventListener('message',()=>{
    if(ended)return;
    if(finish)return end('wake');
    if(sink.desiredSize>=0)send('w\n');
    else end('slow');
   });
   socket.addEventListener('close',()=>end('closed'));
   socket.addEventListener('error',()=>end('error'));
   socket.accept();
   if(signal?.aborted)return abort();
   signal?.addEventListener('abort',abort,{once:true});
   if(pending)pending().then(changed=>{if(changed)end('wake')},()=>end('retry'));
   send(finish?' \n':'ready\n');
   timer=setInterval(()=>{
    if(Date.now()-started>=lifetime||sink.desiredSize<0)return end('renew');
    send(finish?' \n':'.\n');
   },15000);
  },
  cancel(){return end('cancel')}
 });
 return new Response(body,{encodeBody:'manual',headers:{...security,'Content-Type':'application/json','Content-Encoding':'identity','X-Hesh-Listen':'1','Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'}});
}
