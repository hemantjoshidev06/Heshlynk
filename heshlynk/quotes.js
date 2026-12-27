// A reply carries a locator, never an assertion about who wrote what.
import {t} from './i18n.js';
export const unavailable=t('Original message unavailable');
export const validRef=id=>Number.isSafeInteger(id)&&id>0&&id<Number.MAX_SAFE_INTEGER;
export const directRef=m=>({replyId:m.id,replyAt:m.at});
export function quoteText(original,name,text){
 if(!original||original.unreadable||!name||!text||original.expires&&original.expires<=Date.now())return null;
 return {name,text:Array.from(text).slice(0,160).join(''),expires:original.expires};
}
export function legacyQuote(reply){
 if(typeof reply==='string')return {name:t('unverified'),text:reply};
 if(typeof reply?.handle==='string'&&typeof reply.text==='string')return {name:'@'+reply.handle+' · '+t('unverified'),text:reply.text};
 return null;
}
export async function directQuote(m,known,load,me,peer,summary){
 const {replyId:id,replyAt:at,reply}=m.data;
 if(id===undefined)return legacyQuote(reply);
 if(!validRef(id)||id===m.id||!validRef(at)||at>m.at)return null;
 const row=known.get(id)??await load(id,at);
 if(!row||row.id!==id||row.at!==at||row.caller||row.unreadable||![me.id,peer.id].includes(row.author))return null;
 return quoteText(row,row.author===me.id?t('You'):peer.name,row.onceonly?t('View once'):summary(row));
}
// Deduplicate missing originals within a view and limit parallel history requests.
export function quoteLoader(load){
 const pending=new Map(),queue=[];
 let running=0;
 function start(){
  if(running>=3||!queue.length)return;
  running++;
  const {args,finish,key}=queue.shift();
  Promise.resolve().then(()=>load(...args)).catch(()=>null).then(value=>{
   pending.delete(key);running--;finish(value);start();
  });
 }
 return (...args)=>{
  const key=args.join(':');
  if(!pending.has(key))pending.set(key,new Promise(finish=>{queue.push({args,finish,key});start()}));
  return pending.get(key);
 };
}
// Only link a validated quote to a bubble already present in this conversation.
export function paintQuote(block,quote,el,log,id){
 clearTimeout(block.expiry);
 function unlink(){
  block.onclick=block.onkeydown=null;
  for(const key of ['tabindex','role','title'])block.removeAttribute?.(key);
 }
 unlink();
 if(!quote||quote.expires&&quote.expires<=Date.now()){block.textContent=unavailable;return}
 if(log&&validRef(id)){
  const original=()=>log.querySelector('article[data-letter="'+id+'"]');
  if(original()){
   const jump=()=>{
    const target=original();
    if(!target||quote.expires&&quote.expires<=Date.now()){unlink();return}
    target.scrollIntoView({block:'center',inline:'nearest'});
    target.classList.add('quoteTarget');
    clearTimeout(target.flashTimer);
    target.flashTimer=setTimeout(()=>target.classList.remove('quoteTarget'),1250);
   };
   block.setAttribute('role','button');block.tabIndex=0;block.title='Jump to original';
   block.onclick=jump;
   block.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();jump()}
   };
  }
 }
 block.replaceChildren(el('strong','',quote.name),el('span','',quote.text));
 if(quote.expires){
  const expire=()=>{
   const delay=quote.expires-Date.now();
   if(delay<=0){unlink();block.textContent=unavailable}
   else block.expiry=setTimeout(expire,Math.min(delay,2147483647));
  };
  expire();
 }
}
