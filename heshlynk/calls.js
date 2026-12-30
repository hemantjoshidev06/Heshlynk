import {t as uiText} from './i18n.js';
import {seal,read,b64,un64} from './crypto.js';
import {callWindow} from './call-window.js';
const $=id=>document.getElementById(id);
export function callTime(milliseconds){
 const seconds=Math.max(0,Math.floor(milliseconds/1000));
 const digits=n=>String(n).padStart(2,'0');
 return (seconds>=3600?Math.floor(seconds/3600)+':':'')+digits(Math.floor(seconds/60)%60)+':'+digits(seconds%60);
}
export function callDetails(row,owner,now=Date.now()){
 const mine=row.caller===owner;
 const kind=row.video?'Video call':'Voice call';
 const state=row.status==='ringing'&&now-row.at>=60000?'missed':row.status;
 const missed=!mine&&['missed','cancelled'].includes(state);
 const status={missed:mine?'No answer':'Missed',cancelled:mine?'Cancelled':'Missed',
  declined:mine?'Declined':'You declined',ringing:mine?'Ringing':'Incoming',active:'In progress',
  ended:row.connected?callTime(row.updated-row.connected):'Ended'}[state]||'Ended';
 return {mine,kind:uiText(kind),status:uiText(status),missed,live:['active','ringing'].includes(state),direction:uiText(mine?'Outgoing':'Incoming')};
}
export async function callServers(api){
 try{
  const {iceServers}=await api('turn',{},AbortSignal.timeout(4200));
  if(Array.isArray(iceServers)&&iceServers.length&&iceServers.every(s=>s?.urls))return iceServers;
 }catch{/* Allow calls to continue during a rolling server upgrade. */}
 return [{urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'}];
}
// A pooled candidate may already be in the SDP when setLocalDescription resolves.
// Keep a longer window for TURN so a fast direct candidate cannot crowd out a relay.
export function gatherRoutes(pc,servers){
 if(pc.iceGatheringState==='complete')return Promise.resolve();
 const turn=servers.some(s=>[s.urls].flat().some(url=>/^turns?:/i.test(url)));
 return new Promise(resolve=>{
  let grace;
  const done=()=>{
   clearTimeout(limit);clearTimeout(grace);
   pc.onicecandidate=pc.onicegatheringstatechange=null;resolve();
  };
  const limit=setTimeout(done,turn?4500:2400);
  const candidate=type=>{
   if(!grace&&(type==='relay'||!turn&&type==='srflx'))grace=setTimeout(done,180);
  };
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()};
  pc.onicecandidate=e=>e.candidate?candidate(e.candidate.type):done();
  for(const match of (pc.localDescription?.sdp||'').matchAll(/ typ (srflx|relay)\b/g))candidate(match[1]);
 });
}
// Only the selected pair describes the active path. Gathered candidates do not.
export function selectedRoute(stats){
 const reports=Array.from(stats.values());
 let pairs=reports.filter(s=>s.type==='transport'&&s.selectedCandidatePairId).map(t=>stats.get(t.selectedCandidatePairId));
 if(!pairs.length)pairs=reports.filter(s=>s.type==='candidate-pair'&&s.selected===true);
 if(!pairs.length)return '';
 let complete=true;
 for(const pair of pairs){
  const types=[stats.get(pair?.localCandidateId)?.candidateType,stats.get(pair?.remoteCandidateId)?.candidateType];
  if(types.includes('relay'))return 'relay';
  if(!types.every(type=>['host','srflx','prflx'].includes(type)))complete=false;
 }
 return complete?'direct':'';
}
export function callQuality(stats){
 const reports=[...stats.values()];
 const selected=new Set(reports.filter(r=>r.type==='transport').map(r=>r.selectedCandidatePairId).filter(Boolean));
 let score=-1;
 const grade=(n,fair,weak)=>{if(Number.isFinite(n))score=Math.max(score,n>=weak?2:n>=fair?1:0)};
 for(const r of reports){
  if(r.type==='candidate-pair'&&(selected.has(r.id)||!selected.size&&r.selected))grade(r.currentRoundTripTime,.18,.45);
  if(r.type==='remote-inbound-rtp'){grade(r.fractionLost,.025,.08);grade(r.roundTripTime,.18,.45)}
  if(r.type==='inbound-rtp')grade(r.jitter,.035,.085);
 }
 return ['Good','Fair','Weak'][score]||'';
}
export function captureOptions(facing,low){
 return {facingMode:{ideal:facing},...low?{width:{ideal:320,max:426},height:{ideal:240,max:240},frameRate:{ideal:15,max:15}}:{}};
}
export async function videoBudget(sender,low){
 const params=sender.getParameters();
 if(!params.encodings?.length)throw Error('Video settings unavailable');
 for(const encoding of params.encodings){
  if(low){encoding.maxBitrate=150000;encoding.maxFramerate=15}
  else{delete encoding.maxBitrate;delete encoding.maxFramerate}
 }
 await sender.setParameters(params);
}
export async function audioRoutes(bridge){
 const result=await (bridge.listRoutes||bridge.getRoutes).call(bridge);
 const list=typeof result==='string'?JSON.parse(result):result;
 if(!Array.isArray(list))return [];
 return list.map(route=>typeof route==='string'?{id:route,label:route}:route)
  .filter(r=>r&&['string','number'].includes(typeof r.id)&&typeof (r.label||r.name)==='string');
}
// Store a single, short mono clip on the device. Never upload the source file.
const rate=22050;
export function packTone(audio,name){
 const length=Math.min(audio.length,rate*25),pcm=new Int16Array(length);
 if(!length||audio.sampleRate!==rate)throw Error('Choose a playable sound.');
 const left=audio.getChannelData(0),right=audio.numberOfChannels>1?audio.getChannelData(1):left;
 for(let i=0;i<length;i++){
  const fade=Math.min(1,i/80,(length-i)/160);
  pcm[i]=Math.round(32767*fade*Math.min(1,Math.max(-1,(left[i]+right[i])/2)));
 }
 return {name:name.slice(0,100),clip:b64(pcm.buffer)};
}
export async function importTone(file){
 if(!file.size||file.size>8*1024*1024)throw Error('Choose an audio file up to 8 MB.');
 const decoder=new OfflineAudioContext(1,1,rate);
 return packTone(await decoder.decodeAudioData(await file.arrayBuffer()),file.name);
}
export function loopTone(ctx,tone){
 const bytes=un64(tone.clip);
 if(!bytes.length||bytes.length>rate*50||bytes.length%2)throw Error('Invalid sound.');
 const pcm=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
 const buffer=ctx.createBuffer(1,pcm.length,rate),out=buffer.getChannelData(0);
 for(let i=0;i<pcm.length;i++)out[i]=pcm[i]/32768;
 const source=ctx.createBufferSource(),gain=ctx.createGain();
 source.buffer=buffer;source.loop=true;gain.gain.value=.65;
 source.connect(gain);gain.connect(ctx.destination);source.start();
 return Object.assign(()=>{source.stop();source.disconnect();gain.disconnect()},{keepPlaying:()=>{}});
}
export function ringtone(play,allowed,repeat=setInterval,cancel=clearInterval){
 let silence,stopped=false;
 const ring=()=>{
  if(stopped)return;
  if(!allowed()){silence?.();silence=null;return}
  if(silence?.keepPlaying){silence.keepPlaying();return}
  silence?.();silence=play(true);
 };
 ring();
 const timer=repeat(ring,3150);
 const doc=globalThis.document;
 const visibility=()=>{if(doc.hidden){silence?.();silence=null}else ring()};
 doc?.addEventListener?.('visibilitychange',visibility);
 return ()=>{stopped=true;cancel(timer);silence?.();silence=null;doc?.removeEventListener?.('visibilitychange',visibility)};
}
export function calling({nativeCall,api,crypt,me,quiet,toast,ding,avatar,refresh}){
 let active=null,lastEnded=null,pendingAnswer;
 function answerFromAlert(id,authenticated=false){
  pendingAnswer={id,until:Date.now()+30000,servers:authenticated?callServers(api):null};checkAnswer();
 }
 function checkAnswer(){
  if(!pendingAnswer||!active?.stopRing||document.hidden||pendingAnswer.id!==active.id||Date.now()>pendingAnswer.until)return;
  if(pendingAnswer.servers)active.servers=pendingAnswer.servers;
  pendingAnswer=null;connect(active,true);
 }
 function connected(c){
  if(active!==c||c.connected)return;
  clearTimeout(c.timeout);c.connected=Date.now();
  nativeCall?.('connected');
  let checking=false,nextStats=0;
  const tick=async()=>{
   const elapsed=callTime(Date.now()-c.connected);
   $('callState').textContent=uiText('Connected · ')+elapsed;$('miniTimer').textContent=elapsed;
   if(checking||Date.now()<nextStats||!c.pc.getStats)return;
   checking=true;
   try{
    const stats=await c.pc.getStats();
    if(active!==c)return;
    const route=selectedRoute(stats),quality=callQuality(stats);
    const chip=$('quality');
    chip.textContent=[route==='direct'?'Direct':route==='relay'?'Relay':'',quality].filter(Boolean).map(value=>uiText(value)).join(' · ');
    chip.hidden=!chip.textContent;
   }catch{if(active===c)$('quality').hidden=true}
   finally{checking=false;nextStats=Date.now()+3000}
  };
  tick();c.clock=setInterval(tick,1000);
  api('signal',{action:'connected',call:c.id,peer:c.person.id}).then(refresh).catch(()=>{});
 }
 const dialog=$('call'),stage=$('callStage'),remote=$('remote'),local=$('local'),fit=$('videoFit');
 function leaveFullscreen(){
  if(document.fullscreenElement===stage)document.exitFullscreen?.().catch(()=>{});
 }
 const floating=callWindow(dialog,$,mini=>{
  const c=active;if(!c)return;
  c.wantsFullscreen=c.video&&!mini;
  if(mini)leaveFullscreen();else if(c.video)enterFullscreen(c);
 });
 async function enterFullscreen(c){
  if(!c.video||!stage.requestFullscreen||document.fullscreenElement||!document.fullscreenEnabled)return;
  try{
   await stage.requestFullscreen({navigationUI:'hide'});
   if(!active?.wantsFullscreen)leaveFullscreen();
  }catch{/* A full-window call remains available without browser fullscreen. */}
 }
 function setFit(enabled){
  dialog.classList.toggle('fitVideo',enabled);
  fit.title=enabled?'Fill screen':'Show full video';
  fit.setAttribute?.('aria-label',fit.title);
 }
 fit.onclick=()=>setFit(!dialog.classList.contains('fitVideo'));
 function updateControls(c){
  const audio=c.stream?.getAudioTracks()[0],video=c.stream?.getVideoTracks()[0],incoming=!$('answer').hidden;
  $('mute').disabled=!audio;
  $('mute').textContent=audio&&!audio.enabled?uiText('Unmute'):uiText('Mute');
  $('camera').textContent=video?uiText('Camera off'):uiText('Camera on');
  $('flip').hidden=$('lowData').hidden=incoming||!c.video;
  for(const name of ['camera','flip','lowData'])$(name).disabled=!c.ready||!c.sender||!!c.switching;
  $('flip').disabled||=!video;
  $('lowData').setAttribute?.('aria-pressed',String(!!c.low));
  $('sound').hidden=incoming||!globalThis.window?.HeshlynkAudio;
  $('peek').hidden=!c.video;
  local.hidden=!video;
  dialog.classList.toggle('rear',c.facing==='environment');
 }
 function paused(c,value){
  if(active!==c||!c.video)return;
  $('videoPaused').hidden=!value;
  dialog.classList.toggle('paused',value);
 }
 function shareCamera(c){
  if(c.channel?.readyState==='open')c.channel.send(c.sender?.track?'on':'off');
 }
 function channel(c,link){
  if(link.label!=='camera'||c.channel)return;
  c.channel=link;
  link.onopen=()=>{if(active===c)shareCamera(c)};
  link.onmessage=({data})=>{
   if(data==='on'||data==='off'){c.remoteOff=data==='off';paused(c,c.remoteOff)}
  };
 }
 async function releaseCamera(c){
  const track=c.sender.track;
  if(!track)return;
  track.stop();c.stream.removeTrack(track);local.srcObject=null;
  await c.sender.replaceTrack(null);
  shareCamera(c);
 }
 async function acquireCamera(c,facing){
  const video=captureOptions(facing,c.low);
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video});
  const track=stream.getVideoTracks()[0];
  try{
   if(active!==c)return;
   await c.sender.replaceTrack(track);
   if(active!==c)return;
   c.facing=track.getSettings?.().facingMode||facing;
   c.stream.addTrack(track);local.srcObject=c.stream;shareCamera(c);
  }finally{if(active!==c||c.sender.track!==track)track.stop()}
 }
 async function changeVideo(action){
  const c=active;
  if(!c?.sender||c.switching||!c.ready)return;
  c.switching=true;updateControls(c);
  try{
   if(action==='budget'){
    const low=!c.low,track=c.sender.track;
    if(track)await track.applyConstraints(captureOptions(c.facing,low));
    try{await videoBudget(c.sender,low)}
    catch(e){if(track)await track.applyConstraints(captureOptions(c.facing,c.low));throw e}
    c.low=low;
   }else if(action==='flip'){
    const previous=c.facing;
    await releaseCamera(c);
    if(active!==c)return;
    try{await acquireCamera(c,previous==='user'?'environment':'user')}
    catch(e){if(active===c)await acquireCamera(c,previous);throw e}
   }else if(c.sender.track)await releaseCamera(c);
   else await acquireCamera(c,c.facing);
  }catch{if(active===c)toast('Could not change video settings.')}
  finally{c.switching=false;if(active===c)updateControls(c)}
 }
 function routeButton(c,bridge,route){
  const b=document.createElement('button'),label=route.label||route.name;
  b.type='button';b.textContent=uiText(label);b.dataset.route=label;
  b.setAttribute('aria-pressed',String(c.route===route.id));
  b.onclick=async()=>{
   if(active!==c||c.routing)return;
   c.routing=true;
   try{
    await (bridge.setRoute||bridge.selectRoute).call(bridge,route.id);
    if(active!==c)return;
    c.route=route.id;
    $('soundRoutes').hidden=true;
    for(const item of $('quickRoutes').children)item.setAttribute('aria-pressed',String(item.dataset.route===label));
   }catch{if(active===c)toast('Sound route unavailable.')}
   finally{c.routing=false}
  };
  return b;
 }
 async function quickRoutes(c){
  const bridge=globalThis.window?.HeshlynkAudio,bar=$('quickRoutes');
  if(!bar||!bridge||c.video)return;
  try{
   const routes=await audioRoutes(bridge);
   if(active!==c)return;
   const items=['Earpiece','Speaker'].map(name=>routes.find(r=>r.label===name)).filter(Boolean);
   bar.replaceChildren(...items.map(r=>routeButton(c,bridge,r)));bar.hidden=!items.length;
  }catch{/* The Sound picker can retry after Android attaches a route. */}
 }
 $('sound').onclick=async()=>{
  const c=active,bridge=window.HeshlynkAudio,panel=$('soundRoutes');
  if(!panel.hidden){panel.hidden=true;return}
  try{
   const routes=await audioRoutes(bridge);
   if(c!==active||floating.mini)return;
   if(!routes.length)throw Error();
   panel.replaceChildren();
   for(const route of routes)panel.append(routeButton(c,bridge,route));
   panel.hidden=false;
  }catch{if(active===c)toast('Sound routes unavailable.')}
 };
 function show(c,incoming){
  $('callPortrait').replaceChildren(avatar(c.person));
  $('callType').textContent=c.video?uiText('Video call'):uiText('Voice call');
  dialog.classList.toggle('videoCall',!!c.video);
  dialog.classList.toggle('receiving',incoming);
  dialog.classList.toggle('watching',!!c.video&&!incoming);
  $('caller').textContent=c.person.name;$('callState').textContent=(incoming?uiText('Incoming '):uiText('Starting '))+uiText(c.video?'Video call':'Voice call').toLowerCase();
  $('answer').hidden=!incoming;$('camera').hidden=incoming||!c.video;$('mute').hidden=incoming;
  updateControls(c);
  remote.hidden=incoming||!c.video;$('end').textContent=incoming?uiText('Decline'):uiText('End');
  $('minimize').hidden=incoming;
  if(!dialog.open)floating.show();
 }
 function stop(notify=true){
  const c=active;if(!c)return;
  active=null;
  if($('quickRoutes'))$('quickRoutes').hidden=true;
  if($('soundRoutes'))$('soundRoutes').hidden=true;
  globalThis.window?.HeshlynkAudio?.reset?.()?.catch(()=>{});
  nativeCall?.('end');document.documentElement?.removeAttribute?.('data-pip');lastEnded=c.id;c.stopRing?.();clearTimeout(c.timeout);clearTimeout(c.answerRetry);clearInterval(c.clock);
  c.wait?.abort();c.pc?.close();c.stream?.getTracks().forEach(t=>t.stop());
  remote.onplaying=remote.onresize=null;
  local.srcObject=remote.srcObject=null;
  leaveFullscreen();floating.close();
  $('quality').hidden=$('videoPaused').hidden=$('soundRoutes').hidden=true;
  $('soundRoutes').replaceChildren();dialog.classList.toggle('paused',false);
  fit.hidden=true;setFit(false);
  for(const name of ['videoCall','watching','hasVideo'])dialog.classList.toggle(name,false);
  if(notify&&c.id)api('signal',{call:c.id,peer:c.person.id,action:'end'}).then(refresh).catch(()=>{});
 }
 async function connect(c,answer=false){
  try{
   if(!navigator.mediaDevices||!window.RTCPeerConnection)throw Error('This browser does not support calls.');
   if(answer){c.stopRing?.();c.stopRing=null;show(c,false)}
   if(c.video){c.wantsFullscreen=true;enterFullscreen(c)}
   $('answer').hidden=true;$('callState').textContent=uiText('Connecting…');
   // Fetch the encrypted offer while Android opens the microphone.
   const offer=answer?api('signal',{peer:c.person.id,call:c.id,action:'get'}):null;
   offer?.catch(()=>{});
   const setup=Promise.all([Promise.resolve().then(()=>crypt(c.person)),c.servers||callServers(api)]).then(([{key},iceServers])=>{
    if(c===active)c.pc=new RTCPeerConnection({iceServers,iceCandidatePoolSize:1});
    return {key,iceServers};
   });
   setup.catch(()=>{});
   const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:!!c.video});
   if(active!==c){stream.getTracks().forEach(x=>x.stop());return}
   c.stream=stream;nativeCall?.(c.video?'video':'voice');if(c.video)local.srcObject=stream;updateControls(c);
   quickRoutes(c);
   const {key,iceServers}=await setup;
   if(active!==c)return;
   const pc=c.pc;
   const reveal=()=>{
    if(active!==c||!c.video||!remote.videoWidth||!remote.videoHeight)return;
    dialog.classList.toggle('hasVideo',true);fit.hidden=false;
   };
   if(c.video){
    remote.onplaying=remote.onresize=reveal;
    if(answer)pc.ondatachannel=e=>channel(c,e.channel);
    else if(pc.createDataChannel)channel(c,pc.createDataChannel('camera'));
   }
   pc.ontrack=e=>{
    if(active!==c)return;
    if(e.track?.kind==='video'){
     e.track.onmute=()=>paused(c,true);
     e.track.onunmute=()=>{paused(c,!!c.remoteOff);reveal()};
    }
    const stream=e.streams[0];
    if(stream&&remote.srcObject!==stream)remote.srcObject=stream;
    remote.play().catch(()=>{});
   };
   pc.onconnectionstatechange=()=>{
    if(c!==active)return;
    if(pc.connectionState==='connected'&&c.ready)connected(c);
    if(['failed','closed'].includes(pc.connectionState)){stop();toast('Call ended. Your network may need a TURN relay.')}
   };
   for(const track of stream.getTracks()){
    const sender=pc.addTrack(track,stream);
    if(track.kind==='video'){c.sender=sender;c.facing=track.getSettings?.().facingMode||'user'}
   }
   if(answer){
    const {data}=await offer;
    await pc.setRemoteDescription(await read(key,'call/'+c.person.id,data));
   }
   await pc.setLocalDescription(answer?await pc.createAnswer():await pc.createOffer());
   await gatherRoutes(pc,iceServers);
   if(c!==active)return;
   const data=await seal(key,'call/'+me().id,pc.localDescription.toJSON());
   const r=await api(answer?'signal':'call',{action:'answer',call:c.id,video:!!c.video,peer:c.person.id,data});
   if(!answer)c.id=r.id;
   if(c!==active){api('signal',{action:'end',call:c.id,peer:c.person.id}).catch(()=>{});return}
   show(c,false);$('callState').textContent=answer?uiText('Connecting…'):uiText('Ringing…');
   c.ready=true;updateControls(c);if(pc.connectionState==='connected')connected(c);
   if(!answer)watchAnswer(c);
   refresh();
  }catch(e){if(c===active){stop();toast(e.message)}}
 }
 function begin(person,video,id,at=Date.now()){
  const c=active={person,video,id,incoming:!!id};
  $('miniTimer').textContent='00:00';setFit(false);fit.hidden=true;show(c,!!id);c.timeout=setTimeout(()=>{if(active===c)stop()},Math.max(1000,at+59000-Date.now()));
  if(!id)connect(c);
  else{
   c.servers=pendingAnswer?.id===id&&pendingAnswer.servers||callServers(api);
   c.stopRing=ringtone(ding,()=>!document.hidden&&!quiet(c.person)&&me().prefs?.sound!==false);
  }
 }
 async function update(calls,contacts){
  const c=active;
  if(!c){
   const call=calls.find(x=>x.id!==lastEnded&&x.status==='ringing'&&x.caller!==me().id&&Date.now()-x.at<58000);
   const p=contacts.find(x=>x.id===call?.peer);
   if(p){begin(p,call.video,call.id,call.at);checkAnswer()}return;
  }
  // A block removes both the contact and its call history from sync. Stop the
  // local WebRTC stream even when there is no final call record to display.
  const current=contacts.find(p=>p.id===c.person.id&&p.state==='friend');
  if(!current){stop(false);return}
  if(c.stopRing)c.person=current;
  const row=calls.find(x=>x.id===c.id);
  if(!row){if(c.stopRing)stop(false);return}
  if(['declined','ended','cancelled','missed'].includes(row.status)||c.incoming&&!c.pc&&row.status==='active'){stop(false);return}
  if(row.status==='ringing')checkAnswer();
  if(!c.incoming&&row.status==='active')await applyAnswer(c);
 }
 async function applyAnswer(c){
  if(c!==active||c.answered||c.applying)return;
  clearTimeout(c.answerRetry);
  c.applying=true;c.wait?.abort();
  try{
   const [{data,status},{key}]=await Promise.all([api('signal',{peer:c.person.id,call:c.id,action:'get'},AbortSignal.timeout(6500)),crypt(c.person)]);
   if(c!==active)return;
   if(status!=='active'){stop(false);return}
   const description=await read(key,'call/'+c.person.id,data);
   if(c!==active)return;
   await c.pc.setRemoteDescription(description);
   c.answered=true;
  }catch(error){
   if(active!==c)return;
   const transient=error instanceof TypeError||error.name==='TimeoutError'||error.status>=500;
   if(!transient){stop();return}
   // A new sync may be minutes away. Retry only the encrypted answer, never redial.
   c.answerRetries=(c.answerRetries||0)+1;
   if(c.answerRetries<=3)c.answerRetry=setTimeout(()=>applyAnswer(c),350*2**(c.answerRetries-1));
  }finally{c.applying=false}
 }
 async function watchAnswer(c){
  c.wait=new AbortController();
  try{
   while(c===active&&!c.answered&&!c.wait.signal.aborted){
    const {status}=await api('signal',{peer:c.person.id,call:c.id,action:'wait'},c.wait.signal);
    if(c!==active||c.wait.signal.aborted)return;
    if(status==='active')return await applyAnswer(c);
    if(status!=='ringing'){if(status)refresh();return}
   }
  }catch{/* Normal sync still handles the answer on old or unavailable servers. */}
 }
 $('answer').onclick=()=>connect(active,true);
 $('end').onclick=()=>stop();
 $('mute').onclick=()=>{const a=active?.stream?.getAudioTracks()[0];if(a){a.enabled=!a.enabled;updateControls(active)}};
 $('camera').onclick=()=>changeVideo('camera');
 $('flip').onclick=()=>changeVideo('flip');
 $('lowData').onclick=()=>changeVideo('budget');
 return {minimize:floating.minimize,expand:floating.expand,get expanded(){return !!active&&!floating.mini},answerFromAlert,start:(p,v)=>{if(!active)begin(p,v)},stop,update,get active(){return !!active}};
}
