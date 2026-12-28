import {subjectPhrase,keepMeaning} from './agreement.js';
import {conversational,everydayText,chatWording} from './phrases.js';
// Text is translated before sealing. This module has no transport to a server.
export const languages=Object.freeze({hi:'हिन्दी',en:'English',id:'Bahasa Indonesia',de:'Deutsch',es:'Español',ne:'नेपाली'});
const probes={hi:'नमस्ते',en:'Hello',id:'Halo',de:'Hallo',es:'Hola',ne:'नमस्ते'};
export function validPair(p){
 return !!p&&Object.hasOwn(languages,p.from)&&Object.hasOwn(languages,p.to)&&p.from!==p.to;
}
export function translator({native=()=>null,browser=()=>globalThis.Translator,installed,fallback,cancel}={}){
 let session,pair,generation=0;
 function close(){generation++;session?.destroy?.();session=null;pair=null}
 async function prepare(p,skipNative=false){
  if(!validPair(p))throw Error('Choose two different languages.');
  const next=p.from+'-'+p.to;
  if(session&&pair===next)return session;
  close();
  const ticket=generation,run=!skipNative&&native();
  if(installed&&!skipNative){
   const model=await installed(p).catch(()=>null);
   if(ticket!==generation)throw Error('Cancelled');
   if(model){session=model;pair=next;return session}
  }
  if(run)session={android:true,translate:text=>run(p.from,p.to,text)};
  else{
   const api=browser();
   const options={sourceLanguage:p.from,targetLanguage:p.to};
   try{
    if(api&&await api.availability(options)!=='unavailable'&&ticket===generation){
     const model=await api.create(options);
     if(ticket!==generation)model.destroy?.();else session=model;
    }
   }catch(e){if(!fallback)throw e}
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
  let engine=await prepare(p);
  const casual=p.style!=='standard';
  const common=casual&&engine.local&&fallback?.(p);
  async function translate(input){
   if(engine!==session)throw Error('Cancelled');
   const natural=conversational(input,p.from);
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
    if(!engine.android||!fallback)throw e;
    if(engine!==session)throw Error('Cancelled');
    close();engine=await prepare(p,true);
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
 return {check,convert,close,cancel};
}
export function originalText(data){
 return validPair(data)&&typeof data.original==='string'&&data.original.length<=10000?data.original:'';
}
export function translationToggle(data,body,button,linked,t=x=>x){
 const original=originalText(data);
 if(!original)return;
 let showing=false;
 const action=button('',()=>{
  showing=!showing;body.textContent=showing?original:data.text;
  linked?.(body);label();
 },'translationToggle');
 function label(){
  action.textContent=t(showing?'Show translation':'Show original')+' · '+languages[showing?data.to:data.from];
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
