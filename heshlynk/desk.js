import {t as uiText} from './i18n.js';
import {appAnswer,guideTopics,instantAnswer} from './help.js';
const instant=q=>instantAnswer(q)||appAnswer(q);
const pauses=new Map();
export function assistWait(account,now=Date.now()){
 return Math.max(0,(pauses.get(account)||0)-now);
}
export function waitText(ms){
 const seconds=Math.max(0,Math.ceil(ms/1000));
 if(seconds>=3600){const mins=Math.ceil(seconds/60);return Math.floor(mins/60)+'h '+mins%60+'m'}
 if(seconds>=60)return Math.floor(seconds/60)+'m '+(seconds%60)+'s';
 return seconds+'s';
}
export async function requestAnswer({api,turns,consent,signal,account}){
 if(signal.aborted)throw Error('Cancelled');
 const local=instant(turns.at(-1));
 if(local)return {reply:local,local:true};
 if(!consent)throw Error('Please allow online questions by pressing Send.');
 const left=assistWait(account);
 if(left>0)throw Object.assign(Error('Please wait before retrying.'),{status:429,retryMs:left});
 try{
  const result=await api('ask',{turns,consent:true,provider:'workers'},signal);
  if(typeof result?.reply!=='string'||!result.reply.trim())throw Error('Empty reply. Try again.');
  return result;
 }catch(e){
  if(e.status===429)pauses.set(account,Date.now()+Math.max(1000,e.retryMs||10000));
  throw e;
 }
}
// The assistant is a separate, short-lived conversation. No messenger state,
// clipboard, contacts, files or local storage are available through this interface.
export function contextFor(history,question){
 const turns=[question.trim()];
 let size=turns[0].length;
 for(let i=history.length-1;i>=0&&turns.length<9;i--){
  const {ask,reply}=history[i];
  if(size+ask.length+reply.length>16000)break;
  turns.unshift(ask,reply);size+=ask.length+reply.length;
 }
 return turns;
}
export function assistant({el,button,open,api,toast,cleanup,account}){
 const wrap=el('section','assist'),history=[],feed=el('div','assistFeed'),form=el('form','assistForm'),input=el('textarea');
 let pending,disposed=false,coolTimer;
 const intro=el('section','assistIntro'),starters=el('div','assistStarts');
 intro.append(el('h3','',uiText('How can I help?')),el('p','',uiText('Plan your day, work through a problem or get help with Heshlynk.')));
 for(const [label,prompt] of [
  ['Heshlynk guide','What can I do in Heshlynk?'],
  ['Quick maths','18% of 450'],
  ['Convert units','2.5 hours in minutes'],
  ['Play Ink Relay','How do I play Ink Relay?'],
  ['Plan my day','Help me plan a realistic day. Ask about my commitments first.'],
  ['Explain a concept','Explain a tricky topic with a simple example. The topic is '],
  ['Write a reply','Help me write a polite reply in my own words. The situation is '],
  ['Solve a problem','Help me work through this problem step by step. ']
 ])starters.append(button(label,()=>{input.value=instant(prompt)?prompt:uiText(prompt);input.oninput();if(instant(prompt))form.requestSubmit();else input.focus()},'assistChip'));
 intro.append(starters);feed.append(intro);
 const clear=button('New chat',reset,'plain'),meta=el('div','assistMeta');
 const info=button('Privacy',()=>{notice.hidden=!notice.hidden},'plain','shield');
 const notice=el('p','assistantPrivacy',uiText('Send shares your question and up to four prior Assistant exchanges with Cloudflare. Personal chats stay separate. Maths, conversions and the app guide work offline.'));
 meta.append(info,clear);
 feed.setAttribute('role','log');feed.setAttribute('aria-live','polite');feed.tabIndex=0;
 input.maxLength=2000;input.rows=1;input.placeholder='Ask anything…';input.setAttribute('aria-label','Ask Heshlynk Assistant');
 input.enterKeyHint='enter';
 const send=button('Send',null,'primary');send.type='submit';send.disabled=true;
 const stop=button('Stop',()=>pending?.abort(),'outline');stop.hidden=true;
 const warning=el('div','assistWarning');warning.setAttribute('role','status');
 form.append(input,send,stop);wrap.append(meta,notice,feed,warning,form);
 function tick(){
  clearTimeout(coolTimer);
  if(disposed)return;
  input.style.height='auto';input.style.height=Math.min(108,input.scrollHeight+2)+'px';
  const left=instant(input.value)?0:assistWait(account);
  send.disabled=!input.value.trim()||!!pending||left>0;
  if(left){
   warning.textContent=uiText('Your question is here. Retry in ')+waitText(left)+'.';
   warning.dataset.wait='1';coolTimer=setTimeout(tick,Math.min(1000,left));
  }else if(warning.dataset.wait){warning.replaceChildren();delete warning.dataset.wait}
 }
 input.oninput=()=>{send.textContent=uiText('Send');warning.replaceChildren();tick()};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&(innerWidth>740||e.ctrlKey||e.metaKey)){e.preventDefault();if(!send.disabled)form.requestSubmit()}};
 function reset(){
  pending?.abort();pending=null;history.length=0;feed.replaceChildren(intro);
  clear.hidden=true;notice.hidden=false;warning.replaceChildren();
  input.disabled=false;input.value='';stop.hidden=true;send.hidden=false;send.textContent=uiText('Send');tick();input.focus();
 }
 function bubble(text,mine=false){
  const b=el('article',mine?'assistQuestion':'assistReply'),p=el('p','',text);b.append(p);
  if(!mine){
   // Format emphasis without interpreting untrusted model output as HTML.
   const lines=text.split('**');
   if(lines.length>1&&lines.length%2===1){
    p.replaceChildren(...lines.map((v,i)=>i%2?el('strong','',v):document.createTextNode(v)));
   }
  }
  if(!mine)b.append(button('Copy',async()=>{await navigator.clipboard.writeText(text);toast('Copied')},'plain'));
  feed.append(b);return b;
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  const ask=input.value.trim();send.textContent=uiText('Send');
  if(!ask||pending)return;
  const local=instant(ask);
  if(local){
   warning.replaceChildren();intro.remove();clear.hidden=false;
   bubble(ask,true);const b=bubble(local);
   b.prepend(el('small','assistSource',instantAnswer(ask)?uiText('Calculated on this device'):uiText('Heshlynk guide · On this device')));
   if(local.startsWith('Heshlynk is a private')){
    const links=el('div','assistStarts');
    for(const title of guideTopics){
     links.append(button(title,()=>{
      input.value='Heshlynk '+title;input.oninput();form.requestSubmit();
     },'assistChip'));
    }
    b.append(links);
   }
   while(feed.childElementCount>48){feed.firstElementChild.remove();feed.firstElementChild.remove()}
   input.value='';tick();feed.scrollTop=Math.max(0,b.offsetTop-12);return;
  }
  if(assistWait(account)){tick();return}
  if(navigator.onLine===false){warning.textContent=uiText('Reconnect to send your question.');send.textContent=uiText('Retry');return}
  const controller=new AbortController();pending=controller;
  warning.replaceChildren();intro.remove();notice.hidden=true;clear.hidden=false;
  const q=bubble(ask,true),wait=el('p','assistWaiting',uiText('Thinking…'));
  let timedOut=false;
  const slow=setTimeout(()=>{wait.textContent=uiText('Still working. You can stop and keep your question.')},8000);
  const timeout=setTimeout(()=>{timedOut=true;controller.abort()},55000);
  feed.append(wait);input.value='';input.disabled=true;send.hidden=true;stop.hidden=false;tick();feed.scrollTop=feed.scrollHeight;
  try{
   const {reply}=await requestAnswer({api,turns:contextFor(history,ask),consent:true,signal:controller.signal,account});
   if(disposed||controller!==pending)return;
   history.push({ask,reply});if(history.length>4)history.shift();
   wait.remove();const b=bubble(reply);
   while(feed.childElementCount>48){feed.firstElementChild.remove();feed.firstElementChild.remove()}
   feed.scrollTop=Math.max(0,b.offsetTop-12);
  }catch(error){
   if(disposed||controller!==pending)return;
   q.remove();wait.remove();input.value=ask;send.textContent=uiText('Retry');
   if(!feed.childElementCount)feed.append(intro);
   warning.textContent=timedOut?uiText('Request timed out. Try again.'):controller.signal.aborted?uiText('Stopped. Your question is ready to edit.'):uiText('Could not get a reply. Try again.');
  }finally{
   clearTimeout(slow);clearTimeout(timeout);
   if(controller===pending){pending=null;input.disabled=false;stop.hidden=true;send.hidden=false;tick();if(innerWidth>740)input.focus()}
  }
 };
 clear.hidden=true;
 open('Heshlynk Assistant',wrap);tick();
 cleanup(()=>{disposed=true;clearTimeout(coolTimer);pending?.abort();pending=null;history.length=0;feed.replaceChildren();input.value=''});
}
