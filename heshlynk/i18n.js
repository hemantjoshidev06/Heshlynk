import {id} from './indonesian.js';
const key='heshlynk-language';
export const language=(()=>{try{return localStorage.getItem(key)==='id'?'id':'en'}catch{return 'en'}})();
export function t(text,locale=language){
 if(locale!=='id'||typeof text!=='string')return text;
 if(Object.hasOwn(id,text))return id[text];
 return text;
}
function change(value){
 if(!['id','en'].includes(value)||value===language)return;
 localStorage.setItem(key,value);
 location.reload();
}
export function languagePicker(picker,ready){
 return picker('App language',{en:'English',id:'Bahasa Indonesia'},language,async value=>{
  if(!await ready())throw Error(t('Finish calls, recordings and outgoing messages first.'));
  change(value);
 });
}
export function localizePage(){
 document.documentElement.lang=language;
 const selector=document.getElementById('interfaceLanguage');
 if(selector){
  selector.value=language;
  selector.onchange=()=>change(selector.value);
 }
 if(language!=='id')return;
 // Translate the static shell once, before any user content is loaded.
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let node;node=walker.nextNode();){
  const s=node.data.trim();
  if(s&&Object.hasOwn(id,s))node.data=node.data.replace(s,()=>id[s]);
 }
 const attrs=['placeholder','aria-label','title'];
 const translateAttrs=node=>{
  for(const name of attrs){
   const value=node.getAttribute(name);
   if(value&&value!==t(value))node.setAttribute(name,t(value));
  }
 };
 const selectorList=attrs.map(k=>'['+k+']').join(',');
 document.querySelectorAll(selectorList).forEach(translateAttrs);
 for(const link of document.querySelectorAll('[href="/privacy.html"]'))link.href='/privacy-id.html';
 // Only UI attributes and designated status labels. Never walk dynamic text in conversations.
 const labels='#title,#ask,#hint,#submit,#switch,#authError,#page,#inboxTitle,#result,#status,#videoState,#callStatus,#callQuality,#note,#details';
 new MutationObserver(records=>{
  for(const record of records){
   if(record.type==='attributes'){translateAttrs(record.target);continue}
   for(const node of record.addedNodes){
    if(node.nodeType===1){
     if(node.matches(selectorList))translateAttrs(node);
     node.querySelectorAll(selectorList).forEach(translateAttrs);
    }else if(node.nodeType===3&&node.parentElement?.matches(labels)&&t(node.data)!==node.data)node.data=t(node.data);
   }
  }
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:attrs});
}
if(typeof document!=='undefined'&&document.body?.classList.contains('alertPage'))localizePage();
