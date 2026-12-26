// A reply carries a locator, never an assertion about who wrote what.
export const unavailable='Original message unavailable';
export const validRef=id=>Number.isSafeInteger(id)&&id>0&&id<Number.MAX_SAFE_INTEGER;
export const directRef=m=>({replyId:m.id,replyAt:m.at});
export function quoteText(original,name,text){
 if(!original||original.unreadable||!name||!text||original.expires&&original.expires<=Date.now())return null;
 return {name,text:Array.from(text).slice(0,160).join(''),expires:original.expires};
}
export function legacyQuote(reply){
 if(typeof reply==='string')return {name:'unverified',text:reply};
 if(typeof reply?.handle==='string'&&typeof reply.text==='string')return {name:'@'+reply.handle+' · unverified',text:reply.text};
 return null;
}
export async function directQuote(m,known,load,me,peer,summary){
 const {replyId:id,replyAt:at,reply}=m.data;
 if(id===undefined)return legacyQuote(reply);
 if(!validRef(id)||id===m.id||!validRef(at)||at>m.at)return null;
 const row=known.get(id)??await load(id,at);
 if(!row||row.id!==id||row.at!==at||row.caller||row.unreadable||![me.id,peer.id].includes(row.author))return null;
 return quoteText(row,row.author===me.id?'You':peer.name,row.onceonly?'View once':summary(row));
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
export function paintQuote(block,quote,el){
 clearTimeout(block.expiry);
 if(!quote||quote.expires&&quote.expires<=Date.now()){block.textContent=unavailable;return}
 block.replaceChildren(el('strong','',quote.name),el('span','',quote.text));
 if(quote.expires){
  const expire=()=>{
   const delay=quote.expires-Date.now();
   if(delay<=0)block.textContent=unavailable;
   else block.expiry=setTimeout(expire,Math.min(delay,2147483647));
  };
  expire();
 }
}
