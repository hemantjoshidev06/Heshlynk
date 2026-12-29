import {validPair,originalText,languageSample,translationToggle,reviewMessage} from './translation.js';
import {phraseEngine,conversational} from './phrases.js';

export const unavailableText="Translation isn't available on this device";
export function translationPrefs(storage,account){
 const root='heshlynk-translate/'+account;
 const key=scope=>scope?root+'/'+scope:root;
 function read(scope){
  try{
   const raw=storage.getItem(key(scope));
   if(raw===null&&scope)return read();
   const p=JSON.parse(raw);return validPair(p)?p:null;
  }catch{return null}
 }
 // The legacy pair is a language suggestion. Only an explicit device-wide
 // opt-in or an exact conversation record may activate translation.
 const scoped=scope=>typeof scope==='string'&&/^(?:chat|group)\/(?!undefined$|null$)[^/]+$/.test(scope);
 function active(scope){
  if(!scoped(scope))return null;
  try{
   const raw=storage.getItem(key(scope));
   if(raw!==null){const p=JSON.parse(raw);return validPair(p)?p:null}
   const preset=read();
   return preset?.allChats===true?preset:null;
  }catch{return null}
 }
 function set(scope,p){
  if(scope!==null&&!scoped(scope))throw Error('Select a conversation.');
  if(p===undefined)storage.removeItem(key(scope));
  else if(p===null||validPair(p))storage.setItem(key(scope),JSON.stringify(p));
  else throw Error('Invalid language pair');
 }
 return {read,active,set,custom:scope=>storage.getItem(key(scope))!==null};
}

// Only use a detector already installed locally. For short chats, compare known
// phrases and language-specific words instead of trusting a low confidence guess.
const words={
 en:'i you we he she him her hers his they them their it what where when why how is are was the this tomorrow hello thanks please my your today here there friend meet see morning go to at with for tonight can send me good have love everyone',
 id:'aku saya kamu dia mereka tidak belum kita kami apa siapa kapan kenapa bagaimana itu ini di besok halo terima kasih selamat tolong dengan hari teman mau bisa sudah sedang akan untuk jangan juga lagi yang dari kirim pesan sampai nanti baik kabar pagi',
 es:'yo tú ella él ellos ellas está es qué dónde cuándo cómo estás esta estoy el los hola gracias buenos días mañana por favor para con quiero hoy aquí puedes nos vemos bien',
 de:'ich du er sie ihn ihr sind kommt was wo wann wie hallo danke guten morgen das der die und bitte mein heute wir uns dir geht bist ist nicht mit zum für',
 ne:'तिमी तिम्रो कहाँ के छ छु छन् हो हुन्छ आज हामी म मलाई मेरो भोलि तपाईं राम्रो',
 hi:'वह वो रही रहा मेरी तुम आपका कैसे कहाँ क्या मैं है हूँ हैं आज हम कल मेरा मुझे तुमसे अच्छा ठीक'
};
const vocabulary=Object.fromEntries(Object.entries(words).map(([lang,s])=>[lang,new Set(s.split(' '))]));
const dictionaries=new Map();
function known(text,from,to){
 const id=from+to;
 if(!dictionaries.has(id))dictionaries.set(id,phraseEngine({from,to}));
 try{dictionaries.get(id).translate(text);return true}catch{return false}
}
let detector;
async function localDetect(sample){
 const api=globalThis.LanguageDetector;
 if(!api||sample.length<12)return;
 if(!detector){
  if(await api.availability()!=='available')return;
  detector??=api.create();
 }
 const [result]=await (await detector).detect(sample);
 if(result?.confidence>=.85)return result.detectedLanguage.split('-')[0];
}
export async function inLanguage(text,target,other,detect=localDetect){
 const sample=languageSample(text);
 if(!/\p{L}/u.test(sample))return true;
 const indic=lang=>lang==='ne'||lang==='hi';
 for(const lang of ['hi','ne']){
  if((other===lang||target===lang)&&conversational(sample,lang)!==sample)return target===lang;
 }
 if(indic(target)!==indic(other))return indic(target)===/\p{Script=Devanagari}/u.test(sample);
 if(known(sample,target,other))return true;
 if(known(sample,other,target))return false;
 const tokens=sample.toLowerCase().match(/[\p{L}\p{M}]+/gu)||[];
 const score=lang=>tokens.reduce((n,w)=>n+Number(vocabulary[lang].has(w)),0);
 if(score(target)>score(other))return true;
 try{return await detect(sample)===target}catch{return false}
}
export async function received(data,p,engine,detect){
 if(!validPair(p)||!data?.text)return data;
 const source=originalText(data);
 if(source&&data.to===p.from)return data;
 // Use the exact text the sender wrote if it is already in my language.
 if(source&&data.from===p.from)return {text:source};
 const text=source||data.text;
 const from=source?data.from:p.to;
 const reverse={from,to:p.from,style:p.style,preferDevice:p.preferDevice};
 const quick=reviewMessage(text,reverse,!!engine.chat);
 if(quick)return quick.original||source?quick:data;
 if(!source&&await inLanguage(text,p.from,from,detect))return data;
 return engine.convert({text},reverse);
}

// WebMessagePort supports one native job at a time. Start with visible rows,
// put sends before waiting history and bound the entire request, including queueing.
export function translationQueue(create,timeout=20000){
 let engine=create(),running=null;
 const jobs=[];
 function finish(job,error,value){
  if(job.done)return;
  job.done=true;clearTimeout(job.timer);
  if(job===running)running=null;
  else if(jobs.includes(job))jobs.splice(jobs.indexOf(job),1);
  if(error)job.reject(error);else job.resolve(value);
  pump();
 }
 function pump(){
  if(running||!jobs.length)return;
  const job=running=jobs.shift(),current=engine;
  Promise.resolve().then(()=>{
   if(job.done||!job.live())throw Error('Cancelled');
   return job.run(current);
  }).then(value=>finish(job,null,value),err=>finish(job,err));
 }
 function request(run,priority=false,live=()=>true){
  return new Promise((resolve,reject)=>{
   const job={run,resolve,reject,live};
   job.timer=setTimeout(()=>{
    if(job===running){engine.cancel?.();engine.close();engine=create()}
    finish(job,Error(unavailableText));
   },timeout);
   if(priority)jobs.unshift(job);else jobs.push(job);
   pump();
  });
 }
 function close(){
  const all=jobs.splice(0);
  if(running)all.push(running);
  for(const job of all)finish(job,Error('Cancelled'));
  engine.close();engine=create();
 }
 return {request,close};
}

// Keep both encrypted variants when the reader understands the original.
// An inbox preview uses exactly the same initial choice as the bubble.
export function originalFirst(data,mine,pair){
 return !mine&&validPair(pair)&&data?.from===pair.from&&!!originalText(data);
}
export const readingKey=pair=>validPair(pair)?pair.from+'/'+pair.to+'/'+(pair.style||'casual')+(pair.preferDevice?'/device':''):'off';
export function translationView({log,queue,button,t,notify,paint,display}){
 let active=true,lastNotice=-Infinity;
 const pending=new WeakMap(),cache=new WeakMap(),choices=new WeakMap();
 const observer=globalThis.IntersectionObserver&&new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);pending.get(entry.target)?.();
  }
 },{root:log});
 // Expiry, deletion and paging can remove a bubble before it becomes visible.
 const removed=observer&&globalThis.MutationObserver&&new MutationObserver(records=>{
  for(const record of records)for(const node of record.removedNodes){
   if(node.isConnected)continue;
   const body=node.querySelector?.('.body');
   if(body)observer.unobserve(body);
  }
 });
 removed?.observe(log,{childList:true});
 function show(body,data,mine,pair,message){
  const action=body.nextElementSibling;
  if(action?.classList.contains('translationToggle'))action.remove();
  observer?.unobserve(body);
  const token={};body.translationToken=token;
  const live=()=>active&&body.isConnected&&body.translationToken===token;
  const key=readingKey(pair),hit=cache.get(data);
  function render(value){
   const near=log.scrollHeight-log.scrollTop-log.clientHeight<55;
   const original=originalText(value);
   const first=!!original&&(choices.get(data)??originalFirst(value,mine,pair));
   const text=first?original:value.text;
   if(body.textContent!==text){body.textContent=text;paint(body)}
   if(original){
    display?.(message,text,key);
    translationToggle(value,body,button,paint,t,first,show=>{
     if(!live())return;
     choices.set(data,show);
     display?.(message,show?original:value.text,key);
    });
   }
   if(near&&body.isConnected)log.scrollTop=log.scrollHeight;
  }
  if(hit?.key===key){render(hit.value);return}
  render(data);
  if(!pair||mine||body.hidden||!data.text||data.tasks||data.game||data.file&&!data.file.caption)return;
  if(originalText(data)&&(data.to===pair.from||data.from===pair.from))return;
  async function start(){
   if(!live())return;
   try{
    // A busy or unavailable language model must not block a short message.
    const source=originalText(data);
    const quick=reviewMessage(source||data.text,{from:source?data.from:pair.to,to:pair.from,style:pair.style});
    if(quick&&!quick.original&&!source)return;
    const value=quick||await queue.request(engine=>received(data,pair,engine),false,live);
    if(!live()||value===data)return;
    cache.set(data,{key,value});
    if(body.nextElementSibling?.classList.contains('translationToggle'))body.nextElementSibling.remove();
    render(value);
   }catch{
    if(live()&&Date.now()-lastNotice>10000){lastNotice=Date.now();notify(unavailableText)}
   }
  }
  if(observer){pending.set(body,start);observer.observe(body)}else setTimeout(start,0);
 }
 return {show,close(){active=false;observer?.disconnect();removed?.disconnect()}};
}

// WebViews can evict localStorage independently of the encrypted chat database.
// Keep the synchronous lookup for rendering, but commit each explicit choice
// (including Off) to an account-scoped encrypted record before confirming it.
export async function savedTranslationPrefs(storage,account,keys,record){
 const prefix=account+'/translation/',root='heshlynk-translate/'+account;
 const cache=new Map(),pending=new Map();
 const identifier=scope=>scope?root+'/'+scope:root;
 const path=scope=>prefix+(scope||'default');
 const valid=scope=>scope===null||/^(chat|group)\/[A-Za-z0-9_-]+$/.test(scope);
 const local={
  getItem(key){
   if(cache.has(key))return cache.get(key);
   try{return storage?.getItem(key)??null}catch{return null}
  },
  setItem(key,value){cache.set(key,value);try{storage?.setItem(key,value)}catch{}},
  removeItem(key){cache.set(key,null);try{storage?.removeItem(key)}catch{}}
 };
 const prefs=translationPrefs(local,account);
 async function set(scope,value){
  if(!valid(scope)||value!=null&&!validPair(value))throw Error('Invalid translation setting');
  const key=path(scope),previous=pending.get(key);
  const save=async()=>{
   await record(key,{choice:value??null,inherit:value===undefined});
   prefs.set(scope,value);
  };
  const job=previous?previous.catch(()=>{}).then(save):save();
  pending.set(key,job);
  try{await job}finally{if(pending.get(key)===job)pending.delete(key)}
 }
 for(const key of keys){
  if(typeof key!=='string'||!key.startsWith(prefix))continue;
  const scope=key===path(null)?null:key.slice(prefix.length);
  if(!valid(scope))continue;
  try{
   const stored=await record(key);
   if(stored&&(stored.choice===null||validPair(stored.choice)))
    prefs.set(scope,stored.inherit?undefined:stored.choice);
  }catch{} // Leave a valid legacy preference in place if this record is unreadable.
 }
 // Upgrade earlier device-only settings without promoting a suggested language
 // to a conversation, or enabling any conversation the user switched off.
 const legacy=[];
 try{
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);
   if(key===root||key?.startsWith(root+'/'))legacy.push(key);
  }
 }catch{}
 for(const key of legacy){
  const scope=key===root?null:key.slice(root.length+1);
  if(!valid(scope)||cache.has(identifier(scope)))continue;
  try{
   const value=JSON.parse(storage.getItem(key));
   if(value===null||validPair(value))await set(scope,value);
  }catch{}
 }
 return {...prefs,set};
}

// One volatile draft at a time. Only an already downloaded local model can
// process unfinished text. Typing, leaving a chat or locking invalidates it.
export function draftTranslations({queue,installed,translator,delay=480}){
 let draft,timer;
 function clear(){clearTimeout(timer);draft=null}
 function prepare(scope,text,pair,live){
  clear();
  if(!validPair(pair)||pair.preferDevice||text.length<5||text.length>650||!/\p{L}/u.test(text))return;
  const current=draft={scope,text,key:readingKey(pair)};
  const valid=()=>draft===current&&live();
  timer=setTimeout(async()=>{
   if(!valid())return;
   try{
    const model=await installed(pair);
    if(!model||!valid())return;
    current.result=queue.request(async()=>{
     current.started=true;
     const local=translator({installed:async()=>model,browser:()=>null,fallback:phraseEngine});
     try{return await local.convert({text},pair)}finally{local.close()}
    },false,valid).catch(error=>{current.error=error;return null});
   }catch{/* Send will try the regular path. */}
  },delay);
 }
 async function take(scope,text,pair){
  const current=draft;
  if(!current||current.scope!==scope||current.text!==text||current.key!==readingKey(pair))return null;
  if(!current.started){clear();return null}
  const value=await current.result;
  if(draft!==current)return null;
  clear();if(current.error?.message===unavailableText)throw current.error;
  return value;
 }
 return {clear,prepare,take};
}
// Avoid a cold model start for complete, known chat phrases. Anything with
// slots, digits or mixed content follows the regular protected-text path.
export async function fastPhrase(text,pair,translator){
 const reviewed=reviewMessage(text,pair,false);
 if(reviewed)return reviewed;
 if(!validPair(pair)||pair.style==='standard'||!text||text.length>96||
    !/^[\p{L}\p{M} ’'¿¡!?।.…-]+$/u.test(text)||!known(text,pair.from,pair.to))return null;
 const engine=translator({browser:()=>null,fallback:phraseEngine});
 try{return await engine.convert({text},pair)}catch{return null}finally{engine.close()}
}
