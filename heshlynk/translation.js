import {subjectPhrase,keepMeaning} from './agreement.js';
import {conversational,everydayText,chatWording,slangText,phraseEngine} from './phrases.js';
// Text is translated before sealing. This module has no transport to a server.
export const languages=Object.freeze({hi:'हिन्दी',en:'English',id:'Bahasa Indonesia',de:'Deutsch',es:'Español',ne:'नेपाली'});
const probes={hi:'नमस्ते',en:'Hello',id:'Halo',de:'Hallo',es:'Hola',ne:'नमस्ते'};
export function validPair(p){
 return !!p&&Object.hasOwn(languages,p.from)&&Object.hasOwn(languages,p.to)&&p.from!==p.to;
}
// A chat can decide locally before starting any model. Keep the lower-level
// converter available for engine probes and non-chat translation work.
const dictionaries=new Map();
export function reviewMessage(text,p,keepShort=true){
 if(!validPair(p)||typeof text!=='string'||!text.trim()||/[⟦⟧]/u.test(text))return null;
 const saved=[];
 const masked=text.replace(protectedText,value=>'⟦'+(saved.push(value)-1)+'⟧');
 const before=masked.match(/^(?:\s|⟦\d+⟧)*/u)[0],after=masked.match(/(?:\s|⟦\d+⟧)*$/u)[0];
 const body=masked.slice(before.length,masked.length-after.length);
 let out=slangText(body,p.from,p.to);
 if(!out){
  if(!keepShort)return null;
  const words=body.match(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu);
  if(!words)return {text};
  if(words.length>2)return null;
  // No guessing short names, links, part numbers or incomplete phrases.
  if(!/^[¿¡]?[\p{L}\p{M} ’'\t-]+[.!?…।]*$/u.test(body))return {text};
  const natural=conversational(body,p.from);
  out=subjectPhrase(natural,p.from,p.to)??everydayText(natural,p.from,p.to);
  if(!out){
   const key=p.from+'-'+p.to;
   if(!dictionaries.has(key))dictionaries.set(key,phraseEngine(p));
   try{out=dictionaries.get(key).translate(body)}catch{return {text}}
  }
  if(p.style!=='standard')out=chatWording(out,p.to);
 }
 const result=(before+out+after).replace(/⟦(\d+)⟧/g,(_,n)=>saved[n]);
 return result===text?{text}:{text:result,original:text,from:p.from,to:p.to};
}
export function translator({chat=false,native=()=>null,browser=()=>globalThis.Translator,installed,fallback,cancel}={}){
 let session,pair,generation=0;
 function close(){generation++;session?.destroy?.();session=null;pair=null}
 async function prepare(p,skipNative=false,retryBrowser=true){
  if(!validPair(p))throw Error('Choose two different languages.');
  const next=p.from+'-'+p.to+(p.preferDevice?'/device':'');
  if(session&&pair===next)return session;
  close();
  const ticket=generation,run=!skipNative&&native();
  async function offline(){
   const model=await installed(p).catch(()=>null);
   if(ticket!==generation)throw Error('Cancelled');
   session=model;
  }
  if(installed&&(!p.preferDevice||skipNative))await offline();
  if(ticket!==generation)throw Error('Cancelled');
  if(session){pair=next;return session}
  if(run)session={android:true,translate:text=>run(p.from,p.to,text)};
  else{
   const api=retryBrowser&&browser();
   const options={sourceLanguage:p.from,targetLanguage:p.to};
   try{
    if(api&&await api.availability(options)!=='unavailable'&&ticket===generation){
     const model=await api.create(options);
     if(ticket!==generation)model.destroy?.();else session=model;
    }
   }catch(e){if(!fallback&&!installed)throw e}
   if(ticket!==generation)throw Error('Cancelled');
   if(!session&&installed&&p.preferDevice&&!skipNative)await offline();
   if(ticket!==generation)throw Error('Cancelled');
   if(!session)session=fallback?.(p);
   if(!session)throw Error('Unavailable');
  }
  pair=next;return session;
 }
 async function check(p){
  close();
  let engine=await prepare(p);
  if(engine.android||engine.local){
   try{
    const translated=await engine.translate(probes[p.from]);
    if(!translated?.trim())throw Error('Unavailable');
   }catch{
    if(engine.local)throw Error('Language pack unavailable');
    if(engine!==session)throw Error('Cancelled');
    close();engine=await prepare(p,true);
   }
  }
  return {limited:!!engine.limited};
 }
 async function convert(value,p){
  const original=value.text;
  const {original:old,from,to,...base}=value;
  if(!validPair(p)||!original?.trim())return base;
  const reviewed=reviewMessage(original,p,chat);
  if(reviewed)return {...base,...reviewed};
  let engine=await prepare(p);
  const casual=p.style!=='standard';
  const common=casual&&engine.local&&fallback?.(p);
  async function translate(input){
   if(engine!==session)throw Error('Cancelled');
   const natural=conversational(input,p.from);
   // Repeated greeting letters are common in chat and can be transliterated
   // as unrelated words by a small model. Only match the whole greeting.
   if(p.from==='en'&&/^(?:hi+|hey+|hello+)[!?.,…]*$/i.test(input)&&fallback){
    const greeting=fallback(p)?.translate(input.replace(/^[a-z]+/i,'hello'));
    if(greeting)return greeting;
   }
   const exact=subjectPhrase(natural,p.from,p.to)??(casual&&everydayText(natural,p.from,p.to));
   if(exact)return exact;
   if(subjectPhrase(input,p.to,p.from)||everydayText(input,p.to,p.from))return input;
   // Prefer curated short phrases over a neural guess for greetings and slang.
   if(common&&input.length<=96&&!input.includes('⟦')){
    try{const phrase=common.translate(natural);if(phrase&&phrase!==input)return phrase}catch{}
   }
   try{
    const out=await engine.translate(natural);
    return keepMeaning(natural,out,p.from,p.to);
   }catch(e){
    if(engine.local&&fallback)return fallback(p).translate(input);
    if(!fallback&&!installed)throw e;
    if(!engine.android&&(!p.preferDevice||!installed||engine.limited))throw e;
    if(engine!==session)throw Error('Cancelled');
    const retryBrowser=!!engine.android;
    close();engine=await prepare(p,true,retryBrowser);
    return keepMeaning(natural,await engine.translate(natural),p.from,p.to);
   }
  }
  async function friendly(input){
   const result=await translate(input);
   return !casual||result===input?result:chatWording(result,p.to);
  }
  const text=await sentences(original,async input=>{
   // Resolve subjects per sentence, including on native engines. Keep whitespace
   // and literal slots in their original line for the integrity check below.
   if(!/[.!?।]\s+\S/u.test(input)||!globalThis.Intl?.Segmenter)return friendly(input);
   const parts=[];
   for(const {segment} of new Intl.Segmenter(p.from,{granularity:'sentence'}).segment(input)){
    const part=segment.trim();
    const value=/\p{L}/u.test(part.replace(/⟦\d+⟧/g,''))?await friendly(part):part;
    parts.push(segment.replace(part,()=>value));
   }
   return parts.join('');
  },!engine.limited);
  return text===original?base:{...base,text,original,from:p.from,to:p.to};
 }
 return {check,convert,close,cancel,chat};
}
export function originalText(data){
 return validPair(data)&&typeof data.original==='string'&&data.original.length<=10000?data.original:'';
}
export function translationToggle(data,body,button,linked,t=x=>x,showing=false,changed){
 const original=originalText(data);
 if(!original)return;
 const action=button('',()=>{
  showing=!showing;body.textContent=showing?original:data.text;
  linked?.(body);label();changed?.(showing);
 },'translationToggle');
 function label(){
  action.textContent=showing?t('Original')+' ('+languages[data.from]+') · '+t('Show translation'):
   t('Show original')+' · '+languages[data.from];
  action.title=languages[showing?data.to:data.from];
  action.setAttribute('aria-pressed',String(showing));
 }
 label();body.after(action);
}

// Protect literal text inside a sentence with numbered slots. Ignore edge literals
// when sending the sentence to the translator. Reject lost or duplicate slots.
const literal=/(?:https?:\/\/|www\.)[^\s<>"']+|(?<![\w.+-])[\w.+-]+@[\w.-]+|@[\p{L}\p{M}\d_]+(?:\.[\p{L}\p{M}\d_]+)*|(?<![\w-])(?:[\w-]+\.)+[a-z]{2,24}\b(?:[/?#][^\s<>"']*)?|\p{Extended_Pictographic}(?:\u{E0100}|\uFE0F|\p{Emoji_Modifier}|\u200d\p{Extended_Pictographic})*/giu;
// Keep dates, amounts, phone numbers, times and leading zeros byte-for-byte.
const numeric=/(?<![\w-])(?=[a-z\d_-]*[a-z])(?=[a-z\d_-]*\d)[a-z\d]+(?:[_-][a-z\d]+)*(?![\w-])|\+\d{1,3}(?:[ -]\d{2,6}){2,5}|(?:\p{Sc}[ \t]?)?\p{Nd}+(?:[.,:/-]\p{Nd}+)*(?:[ \t]?(?:am|pm|km|kg|cm|ml|mm|GB|MB)\b|[%‰])?/iu;
const protectedText=new RegExp(literal.source+'|'+numeric.source,'giu');
export function languageSample(text){
 return text.replace(protectedText,' ').trim();
}
export async function sentences(text,translate,protectNumbers=true){
 const lines=text.split(/(\r\n?|\n)/);
 for(let n=0;n<lines.length;n+=2){
  const line=lines[n],saved=[];
  if(!/\p{L}/u.test(languageSample(line)))continue;
  if(/[⟦⟧]/u.test(line))throw Error('Reserved marker');
  const masked=line.replace(protectNumbers?protectedText:literal,s=>'⟦'+(saved.push(s)-1)+'⟧');
  const before=masked.match(/^(?:\s|⟦\d+⟧)*/u)[0],after=masked.match(/(?:\s|⟦\d+⟧)*$/u)[0];
  const input=masked.slice(before.length,masked.length-after.length);
  const result=await translate(input);
  if(typeof result!=='string'||!result.trim())throw Error('Unavailable');
  const seen=new Set();
  const restored=(before+result.trim()+after).replace(/⟦(\d+)⟧/g,(_,id)=>{
   if(!Object.hasOwn(saved,id)||seen.has(id))throw Error('Invalid slot');
   seen.add(id);return saved[id];
  });
  if(seen.size!==saved.length||/[⟦⟧]/u.test(restored))throw Error('Missing slot');
  lines[n]=restored;
 }
 return lines.join('');
}
