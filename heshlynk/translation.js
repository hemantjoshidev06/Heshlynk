// Text is translated before sealing. This module has no transport to a server.
export const languages=Object.freeze({hi:'हिन्दी',en:'English',id:'Bahasa Indonesia',de:'Deutsch',es:'Español',ne:'नेपाली'});
const probes={hi:'नमस्ते',en:'Hello',id:'Halo',de:'Hallo',es:'Hola',ne:'नमस्ते'};
export function validPair(p){
 return !!p&&Object.hasOwn(languages,p.from)&&Object.hasOwn(languages,p.to)&&p.from!==p.to;
}
export function translator({native=()=>null,browser=()=>globalThis.Translator}={}){
 let session,pair;
 function close(){session?.destroy?.();session=null;pair=null}
 async function prepare(p){
  if(!validPair(p))throw Error('Choose two different languages.');
  const next=p.from+'-'+p.to;
  if(session&&pair===next)return session;
  close();
  const run=native();
  if(run){
   session={translate:text=>run(p.from,p.to,text)};
  }else{
   const api=browser();
   const options={sourceLanguage:p.from,targetLanguage:p.to};
   if(!api||await api.availability(options)==='unavailable')throw Error('Unavailable');
   session=await api.create(options);
  }
  pair=next;return session;
 }
 async function check(p){
  const engine=await prepare(p);
  if(native()&&!(await engine.translate(probes[p.from]))?.trim())throw Error('Unavailable');
 }
 async function convert(value,p){
  const original=value.text;
  const {original:old,from,to,...base}=value;
  if(!validPair(p)||!original?.trim())return base;
  const engine=await prepare(p);
  // Keep links, handles and line breaks byte-for-byte intact.
  const parts=original.split(/(https?:\/\/[^\s]+|www\.[^\s]+|\S+@\S+|@[\w.]+|\r?\n)/gi);
  for(let i=0;i<parts.length;i+=2){
   const part=parts[i],input=part.trim();
   if(!/\p{L}/u.test(input))continue;
   const out=await engine.translate(input);
   if(typeof out!=='string'||!out.trim())throw Error('Unavailable');
   parts[i]=part.replace(input,()=>out.trim());
  }
  const text=parts.join('');
  return text===original?base:{...base,text,original,from:p.from,to:p.to};
 }
 return {check,convert,close};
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
