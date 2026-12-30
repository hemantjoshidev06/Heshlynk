import './alerts.js';
import {liveUpdates} from './live.js';
import {reorder} from './motion.js';
import {readMarkers,warmThread} from './inbox.js';
import {attachmentCard,saveAttachment,canExport,autoExports,fileSize,uploadMeter} from './attachments.js';
import {transfer,uploadRequest,sealUpload,readUpload,fileLimit,appendBackupFile,backupBlob,backupIndex,backupFile} from './transfers.js';
import {directRef,directQuote,paintQuote,quoteLoader,unavailable} from './quotes.js';
import {composerEmoji} from './composer-emoji.js';
import {overview,initials,avatarTone,chatDate,chatDayLabel,presence} from './overview.js';
import {inboxRows,reportPayload,parseInvite,inviteHandle,inviteLink,searchMatch,searchPages,firstUnread,filters,chatSnippet,chatAccess,searchLabel,includesChat,toggleMember,updateList,previewIdentity,contactContext,cleanName,resolveNames,pollDelay,refreshThread} from './inbox.js';
import {autoUpdates,androidUpdate} from './updates.js';
import {androidFiles,sharedPhoto} from './android.js';
import {portrait,chatPhoto} from './portrait.js';
import {supportDesk} from './support.js';
import {phraseEngine} from './phrases.js';
import {installed,install,downloadSize,stopModel,library} from './language-packs.js';
import {savedTranslationPrefs,translationQueue,translationView,readingKey,draftTranslations,fastPhrase,unavailableText} from './chat-translation.js';
import {translator,languages,validPair,originalText,reviewMessage} from './translation.js';
import {t,language,languagePicker,localizePage} from './i18n.js';
import {linked,player,stopVoice,photoType,originalPhoto,reactionPicker} from './media.js';
import {forwardPacket,forwardable,copyText,messageStatus,outbox,capsuleDate,anniversaries,draftBook} from './delivery.js';
import {editImage,dataURL,matchPhoto,slider} from './studio.js';
import {arrivals,visibleReceipt,quietHours} from './composition.js';
import {reconcile,watchThread,rowStamp,unchanged,activeLook,saveLook,reveal,scrollEdge,moveNav,arrive,revealThread,stopMotion} from './motion.js';
import {storeMedia,deviceStorage,protectStorage,purgeMedia,finishDelivery,privateRecord,local,credentials,createKeys,seal,read,contactPins,securityCode,fingerprint,un64,b64,sealNotice} from './crypto.js';
import {calling,callDetails,importTone,loopTone} from './calls.js';
import {applyByte,byteBanner,decorateEmpty,byteSwitch,byteSend} from './byte.js';
import {installSwipe,keepComposerFocus,endSelection,selectMany,runBatch,stampDelivery,canRecall,frameSelection} from './gestures.js';
const byteColors={jade:'Ember',blue:'Tide',plum:'Bloom',rust:'Moss'};
const $=id=>document.getElementById(id),main=document.querySelector('main'),modal=$('modal'),content=$('content');
localizePage();
const icons={
 multiple:'M3 4h12v12H3zM6 10l2 2 4-5M19 8h2v13H8v-2',
 saveMedia:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 savedMedia:'M4 12l5 5L20 6',
 translate:'M3 5h11M8 2v3M5 8c1 4 3 6 7 8M12 5c-1 6-4 10-9 12m9 4 5-12 5 12m-8-4h6',
 pixel:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 refreshBoard:'M20 5v6h-6m6 0a8 8 0 1 0-2 7',
 quote:'M10 5 3 11l7 6v-4c5 0 8 1 11 6-1-8-5-10-11-10Z',
 forward:'m14 5 7 6-7 6v-4c-5 0-8 1-11 6 1-8 5-10 11-10Z',
 pin:'M15 3l6 6m-1-1-6 7 .5 4.5-10-10L9 10l7-6M9.5 14.5 3 21',
 info:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M12 11v5m0-9v.3',
 returnPage:'M10 6l-6 6 6 6M5 12h10a5 5 0 0 0 5-5V5',
 concealed:'M3 3l18 18M9 5.5A11 11 0 0 1 22 12a16 16 0 0 1-3 4M6 6.5A17 17 0 0 0 2 12c4 7 10 9 16 5.5M9 9a4 4 0 0 0 6 6',
 profile:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1c0-4 3.5-6 8-6s8 2 8 6v1Z',
 lists:'M3 7h5m4 0h9M3 17h10m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
 folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z',
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3M14 21h3M21 21h-1',
 ink:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4M3 21h18',desk:'M8 19l-5 2 1.5-5A8.5 8.5 0 0 1 12 3a9 8.5 0 1 1-4 16ZM8 11v2m4-5v7m4-5v3',
 restore:'M4 5v6h6M4 11a8.5 8.5 0 1 1 1 6M12 7v5l3 2',
 favorite:'M6 3h12v18l-6-4-6 4z',
 copy:'M9 8h12v13H9zM15 5V3H3v12h3',
 down:'M5 10l7 7 7-7M12 4v13',
 file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6M9 17h5',
 moment:'M12 21S2 15 2 8.5C2 3 9 1 12 7c3-6 10-4 10 1.5C22 15 12 21 12 21Z',
 quiet:'M3 3l18 18M5 9v3l-2 5h14m2-4V9q0-7-7-7Q9 2 8 4m2 16h4',
 checklist:'M3 6l2 2 4-4m3 2h9M3 13l2 2 4-4m3 2h9M4 20h4m4 0h9',

 memory:'M4 6h16v15H4zM8 3v6M16 3v6M4 11h16M9 16h.1M13 16h2',
 board:'M3 4h18v16H3zM9 4v16m3-11h5m-5 5h3',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5M18.5 5.5 20 4',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 auto:'M3 4h18v13H3zM8 21h8M12 17v4',
 photo:'M3 4h18v16H3zM3 16l5-5 4 4 4-5 5 6M14 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 note:'M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h4',
 bell:'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 21h4',
 theme:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 2-3q-2-3 2-3 5 0 4-5a9 9 0 0 0-9-7M7 12h.4M10 8h.4M15 8h.4M17 11h.4',
 shield:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6ZM8 12l3 3 5-6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
 eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 gear:'M10 2h4l1 3 3 1 3-1 2 4-3 3 2 3-2 4-4-1-2 4h-4l-2-4-4 1-2-4 2-3-2-3 2-4 4 1ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 zoomPhoto:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6M7 10h6',
 plus:'M5 12h14M12 5v14',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 chat:'M21 11a9 9 0 1 1-17 4L3 21l6-2M3 11a9 9 0 0 1 18 0M8 10h8M8 14h5',
 users:'M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q6 3 0 7m1 4q5 1 5 6',
 phone:'M5 3H3q-1 16 16 18l2-5-6-3-2 2q-3-1-5-5l2-2-3-5Z',
 video:'M3 6h12v12H3ZM15 10l6-4v12l-6-4Z',
 back:'M15 5l-7 7 7 7',more:'M12 5h.1M12 12h.1M12 19h.1',
 x:'M6 6l12 12M18 6 6 18',mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8',
 send:'M3 3l19 9-19 9 3-9ZM6 12h14',trash:'M4 6h16M10 3h4M6 6l1 15h10l1-15M10 10v7m4-7v7',
 saved:'M6 3h12v18l-6-4-6 4Z',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
};
function icon(el,k){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 p.setAttribute('d',icons[k]);if(k==='more')p.setAttribute('stroke-width',4);
 svg.append(p);el.prepend(svg);if(el.title)el.setAttribute('aria-label',el.title);
}
document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i));
function el(tag,cls='',label){
 const x=document.createElement(tag);x.className=cls;if(label!=null)x.textContent=['detail','sectionTitle','groupStatus','securityNotice','emptyTitle','meta'].includes(cls)?t(label):label;return x;
}
let user,me,contacts=[],roomRows=[],calls=[],peer,authMode=false,google=false,ready=false,page=0,tab=0,busy=false;
let draftError=false;
let book={lists:[],later:[]},bookError=false,savingBook=false;
const hasDraft=p=>!isProtected(p)&&!!drafts.get(p.id).trim();
const inView=(p,view)=>!isHidden(p)&&includesChat(p,view,book,hasDraft);
let rows=[],more=true,filter='',reply=null,editing=null,drafts=draftBook(personal,()=>{draftError=true;toast('Draft kept in this tab. Browser storage is unavailable.')}),overlayCleanup;
const status=$('status'),log=$('log');
function toast(msg){
 const dlg=$('chatPhoto').open?$('chatPhoto'):document.querySelector('dialog[open]');
 (dlg||document.body).append(status);status.hidden=false;status.textContent=t(msg);
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>status.hidden=true,4300);
}
const nativeAndroid=/\bHeshlynkAndroid\/\d+/.test(navigator.userAgent);
const packaged=nativeAndroid&&Number(navigator.userAgent.match(/HeshlynkBuild\/(\d+)/)?.[1])>=32;
const directAndroid=nativeAndroid&&parseFloat(navigator.userAgent.match(/HeshlynkAndroid\/([\d.]+)/)?.[1])>=1.7;
// Keep Android editing controls in fields and allow the explicit Copy actions.
if(nativeAndroid)document.documentElement.classList.add('androidApp');
document.addEventListener('contextmenu',e=>{
 if((nativeAndroid||e.pointerType==='touch'||matchMedia('(pointer:coarse)').matches)&&
   !e.target.closest('input,textarea,[contenteditable=true],a,.rescueKey,.code'))e.preventDefault();
});
const nativeTone=nativeAndroid&&Number(navigator.userAgent.match(/HeshlynkBuild\/(\d+)/)?.[1])>=20;
const nativeAlertsV2=nativeAndroid&&Number(navigator.userAgent.match(/HeshlynkBuild\/(\d+)/)?.[1])>=21;
const nativeChannels=nativeAndroid&&Number(navigator.userAgent.match(/HeshlynkBuild\/(\d+)/)?.[1])>=27;
const saveOnPhone=nativeAndroid?androidFiles(toast):null;
const copyToPhone=autoExports(local);
let deviceExports={};
const translations=translationQueue(()=>translator({chat:true,native:()=>saveOnPhone?.translate,installed,fallback:phraseEngine,cancel:stopModel}));
const draftTranslation=draftTranslations({queue:translations,installed,translator});
function prepareText(scope,input){
 const text=input.value.trim(),owner=user?.id;
 const pair=activePair(scope);
 if(reviewMessage(text,pair))return draftTranslation.clear();
 draftTranslation.prepare(scope,text,pair,()=>ready&&!locking&&!document.hidden&&
  user?.id===owner&&input.isConnected&&input.value.trim()===text);
}
let languageChoices;
const preferences=()=>languageChoices;
const directScope=id=>'chat/'+id;
const activePair=scope=>preferences()?.active(scope);
let directView;
const makeView=(log,paint)=>translationView({log,queue:translations,button,t,notify:toast,paint,display:log.id==='log'?showReading:null});
async function translated(data,max,scope,live){
 const pair=activePair(scope);
 const {original,from,to,...plain}=data;
 if(!pair)return plain;
 try{
  const quick=reviewMessage(plain.text,pair)||await fastPhrase(plain.text,pair,translator);
  if(quick)draftTranslation.clear();
  const prepared=quick||await draftTranslation.take(scope,plain.text,pair);
  if(!live()||locking||!ready)return null;
  const content=prepared?{...plain,...prepared}:await translations.request(engine=>engine.convert(plain,pair),true,live);
  if(content.original&&new TextEncoder().encode(JSON.stringify(content)).length>max)throw Error('Too large');
  return content;
 }catch{
  if(!live()||locking||!ready)return null;
  if(confirm(t(unavailableText)+'\n'+t('Send the original instead?')))return plain;
  return null;
 }
}
function updateDirect(){
 renderList();
 if(!peer)return;
 directView?.close();directView=makeView(log,linked);
 refreshPeer();
 const byId=new Map(rows.map(m=>[String(m.id),m])),pair=activePair(directScope(peer.id));
 for(const b of log.querySelectorAll('article[data-letter]')){
  const m=byId.get(b.dataset.letter);
  const body=b.querySelector('.body');
  if(body&&m?.data?.text&&!m.unreadable)directView.show(body,m.data,m.author===me.id,pair,m);
 }
}
function translationPanel(scope,done,group=false,refresh){
 const prefs=preferences(),preset=prefs.read(),current=scope?prefs.active(scope):preset;
 const pair={...(current||preset||{from:'en',to:'id'})};
 let allChats=!scope&&preset?.allChats===true;
 const panel=el('section','translationPanel');
 const contextLabel=scope?el('div','translateScope',t(group?'This group':'This chat')):toggle('Auto translate all chats',allChats,value=>{allChats=value;options()});
 if(scope){
  const state=el('strong',current?'enabled':'',t(current?'On':'Off'));
  contextLabel.append(state);
 }
 const source=picker(scope?'My language':'I write in',languages,pair.from,v=>{pair.from=v;options()});
 const target=picker(scope?(group?'Group language':'Their language'):'Translate into',languages,pair.to,v=>{pair.to=v;options()});
 const style=picker('Translation style',{casual:'Casual',standard:'Standard'},pair.style==='standard'?'standard':'casual',v=>{pair.style=v});
 const prefer=toggle('Prefer device translator',!!pair.preferDevice,v=>{pair.preferDevice=v;return options()});
 prefer.hidden=true;
 const selection=()=>({from:pair.from,to:pair.to,style:pair.style==='standard'?'standard':'casual',preferDevice:!!pair.preferDevice});
 const status=el('p','detail'),progress=el('progress','packProgress');
 status.setAttribute('role','status');progress.max=100;progress.hidden=true;
 progress.setAttribute('aria-label',t('Downloading languages'));
 const save=button('',()=>enable(prefer.hidden||!pair.preferDevice),'primary wide');
 const device=button('Use device translator',()=>enable(false),'plain wide');
 const remove=button('Remove downloaded languages',async()=>{
  if(!confirm(t('Remove offline language packs for all accounts on this device?')))return;
  try{translations.close();stopModel();await caches.delete(library);options();toast('Language packs removed')}
  catch{toast(unavailableText)}
 },'plain wide');
 let revision=0,controller;
 async function options(){
  const id=++revision;
  save.disabled=true;prefer.hidden=device.hidden=remove.hidden=true;
  const presetOnly=!scope&&!allChats;
  save.textContent=t(presetOnly?'Save languages':current?'Check and update':'Enable translation');
  device.textContent=t(presetOnly?'Save without downloading':'Use device translator');
  if(!validPair(pair)){status.textContent=t('Choose two different languages.');return}
  const size=await downloadSize(pair).catch(()=>null);
  if(id!==revision)return;
  prefer.hidden=size===null||!(saveOnPhone?.translate||globalThis.Translator);
  if(!prefer.hidden&&pair.preferDevice)status.textContent=t('Device first. Installed packs are a backup.');
  else if(size){
   save.textContent=t(presetOnly?'Download and save':'Download and enable')+' · '+Math.ceil(size/1e6)+' MB';
   status.textContent=t('One download for both directions. Works offline.');
   device.hidden=false;
  }else if(size===0)status.textContent=t('Downloaded · Ready offline');
  else status.textContent=t('Uses your device translator. Without it, only common phrases are available.');
  if(!scope)status.textContent=t(allChats?'Applies to chats without a separate choice.':'Suggests these languages when you enable a chat.')+' '+status.textContent;
  save.disabled=false;
  if(!scope&&globalThis.caches){
   try{const keys=await (await caches.open(library)).keys();if(id===revision)remove.hidden=!keys.length}catch{}
  }
 }
 async function enable(download){
  if(!validPair(pair)||controller)return;
  if(!download&&!prefer.hidden){
   pair.preferDevice=true;prefer.querySelector('input').checked=true;
  }
  controller=new AbortController();
  const signal=controller.signal;
  const watch=new MutationObserver(()=>{if(!panel.isConnected)controller?.abort()});
  watch.observe(content,{childList:true,subtree:true});
  save.disabled=device.disabled=contextLabel.inert=source.inert=target.inert=style.inert=prefer.inert=remove.disabled=true;
  let downloading=false;
  try{
   // Commit the user's explicit choice before a download or slow device check.
   // Navigating away may cancel preparation, never the saved language pair.
   if(scope){
    await prefs.set(scope,selection());
    if(preferences()!==prefs||!ready||locking)return;
    refresh?.();
    if(signal.aborted||!panel.isConnected)return;
    const state=contextLabel.querySelector('strong');
    state.textContent=t('On');state.classList.add('enabled');
    panel.querySelector('.translateOff').hidden=false;
   }
   if(download&&await downloadSize(pair).catch(()=>null)>0){
    downloading=true;progress.hidden=false;progress.value=0;
    status.textContent=t('Downloading languages');
    await install(pair,percent=>{
     progress.value=percent;status.textContent=t('Downloading languages')+' · '+percent+'%';
    },signal);
    downloading=false;
   }
   if(signal.aborted||!panel.isConnected)return;
   status.textContent=t('Checking on-device translation…');
   const result=(!scope&&!allChats&&!download)?{}:await translations.request(async engine=>{
    const send=await engine.check(pair);
    const receive=await engine.check({...pair,from:pair.to,to:pair.from});
    return {limited:send.limited||receive.limited};
   },true,()=>panel.isConnected&&!signal.aborted);
   if(signal.aborted||!panel.isConnected||!ready||locking)return;
   if(!scope)await prefs.set(null,{...selection(),...result,allChats});
   if(!panel.isConnected||signal.aborted||!ready||locking)return;
   done(true);toast(!scope&&!allChats?'Languages saved':result.limited?'Offline phrases enabled':'Automatic translation enabled');
  }catch(e){
   if(panel.isConnected&&!signal.aborted){
    await options();
    status.textContent=t(e.name==='QuotaExceededError'?'Free some space on this device and retry.':downloading?'Language download interrupted. Tap to retry.':unavailableText);
   }
  }finally{
   watch.disconnect();controller=null;progress.hidden=true;
   save.disabled=device.disabled=contextLabel.inert=source.inert=target.inert=style.inert=prefer.inert=remove.disabled=false;
  }
 }
 panel.append(contextLabel,source,target,style,prefer,status,progress,save,device,remove);options();
 if(!scope&&nativeChannels)panel.append(button('Android language packs',async()=>{
  try{await saveOnPhone.alerts('languages')}
  catch{status.textContent=t('Android has no language pack settings on this phone. Offline phrases are available.')}
 },'plain wide'));
 if(current||scope){
  const off=button(!scope&&!preset.allChats?'Clear saved languages':'Turn off',async()=>{
   controller?.abort();
   await prefs.set(scope,scope?null:undefined);if(panel.isConnected)done(true);toast('Automatic translation off');
  },'plain wide');
  off.classList.add('translateOff');off.hidden=!current;panel.append(off);
 }
 if(scope&&preset?.allChats&&prefs.custom(scope))panel.append(button('Use Settings default',async()=>{
  controller?.abort();await prefs.set(scope,undefined);if(panel.isConnected)done(true);
 },'plain wide'));
 if(scope)panel.append(button('Cancel',()=>done(false),'plain wide'));
 return panel;
}
function translationSettings(){
 open('Automatic translation',translationPanel(null,()=>{close();updateDirect()}),backSettings());
}
function chatTranslation(){
 const id=peer.id;
 open('Auto translate',translationPanel(directScope(id),changed=>{
  close();if(changed&&peer?.id===id)updateDirect();
 },false,()=>{if(peer?.id===id)refreshPeer()}));
}
if(nativeAndroid)$('install').hidden=true;
const report=e=>toast(e.message||String(e));
window.addEventListener('unhandledrejection',e=>report(e.reason));
function button(label,fn,cls='',ico){
 const b=el('button',cls,cls==='task'?label:t(label));b.type='button';b.onclick=fn;if(ico)icon(b,ico);return b;
}
scrollEdge(log,$('room'));
scrollEdge($('list'),document.querySelector('aside'));
let returning=false;
function releaseVoice(node){for(const voice of node.querySelectorAll('.voiceStrip'))voice.dispose?.()}
function open(title,...children){
 endSelection();
 clearSelection();
 releaseVoice(content);
 modal.classList.toggle('assistantPanel',children.some(c=>c?.classList?.contains('assist')));
 modal.classList.toggle('toolSheet',title==='Chat tools');
 const supportPage=children.some(c=>c?.classList?.contains('supportPage'));
 const settingsRoot=title==='Settings';
 modal.classList.toggle('settingsHome',settingsRoot);
 const profilePage=children.some(c=>c?.classList?.contains('friendHero'));
 modal.classList.toggle('friendPage',profilePage);
 $('settingsFind').hidden=!settingsRoot;
 $('settingsFind').setAttribute('aria-expanded','false');
 const listSheet=['Chat lists','Edit list','New list','Delete list?'].includes(title)||title.startsWith('Lists for ');
 modal.classList.toggle('listSheet',listSheet);modal.listBack=null;
 const back=$('close'),useBack=supportPage||listSheet||settingsRoot||profilePage||children.some(c=>c?.textContent===t('Back to settings'));
 back.replaceChildren();back.title=useBack?'Back':'Close';icon(back,useBack?'returnPage':'x');
 back.onclick=useBack?stepBack:close;
 modal.classList.toggle('groupView',title==='Group chat');
 modal.classList.toggle('boardView',title==='Class Board');
 modal.classList.toggle('fullPage',supportPage||settingsRoot||profilePage||modal.open&&modal.classList.contains('fullPage')||['Groups','Create group','Group chat','Offline exchange','Scan QR','My QR'].includes(title));
 modal.classList.toggle('themeEditor',title==='Chat Theme');
 const transition=modal.open&&modal.sectionTitle!==title;
 overlayCleanup?.();overlayCleanup=null;
 modal.sectionTitle=title;modal.querySelector('h2').textContent=t(title);content.replaceChildren(...children);
 if(!modal.open)modal.showModal();
 else if(transition){
  const dir=returning||settingsRoot?-1:1;
  reveal(content,'panel',dir);reveal(modal.querySelector('h2'),'tab',dir);
 }
 modal.scrollTop=0;
}
function close(){
 const back=modal.open&&modal.classList.contains('fullPage');
 modal.close();
 if(back&&ready&&!locking&&!document.hidden)reveal(peer?$('room'):$('list'),'tab',-1);
}
$('close').onclick=close;modal.onclose=()=>{if(modal.open)return;releaseVoice(content);overlayCleanup?.();overlayCleanup=null;content.replaceChildren()};
async function confirmIt(title,message,action){
 open(title,el('p','',t(message)),button('Cancel',close),button('Confirm',async()=>{await action();close()},'red'));
}
const uiLocale=language==='id'?'id-ID':undefined;
const day=new Intl.DateTimeFormat(uiLocale,{month:'short',day:'numeric',year:'numeric'}).format;
const time=new Intl.DateTimeFormat(uiLocale,{hour:'2-digit',minute:'2-digit'}).format;
const stamp=t=>day(t)===day(Date.now())?time(t):day(t);
async function api(op,args={},cancel,progress){
 const token=user?.token;
 return transfer((action,data,reportBytes)=>{
  if(token!==user?.token)throw Error('Session changed.');
  return requestApi(action,data,cancel,reportBytes);
 },op,args,progress);
}
async function requestApi(op,args,cancel,reportBytes){
 const options={method:'POST',headers:{'Content-Type':'application/json',Authorization:user?.token||''},body:JSON.stringify({op,...args}),signal:cancel||AbortSignal.timeout(reportBytes||args.uploadPart!==undefined||op==='file'||op==='circleFile'?120000:35000)};
 if(op==='file'||op==='circleFile'||(op==='send'||op==='circleSend')&&args.file)options.headers['X-Hesh-Transfer']='1';
 const r=await (reportBytes&&typeof XMLHttpRequest==='function'?uploadRequest(options,reportBytes):fetch('/api',options));
 const x=await r.json().catch(()=>null);
 if(!x)throw Object.assign(Error('The server did not return a usable response. Try again.'),{status:503});
 if(!r.ok){
  if(r.status===401&&user&&op!=='login')await reset();
  throw Object.assign(Error(x.error||'Please retry.'),{status:r.status,stepUp:x.stepUp,retryMs:x.retryMs,reason:x.reason});
 }
 return x;
}
let pins;
const crypt=p=>pins.crypt(p);
let noticeStamp='',noticeVersion=0;
async function updateNotices(){
 if(!nativeAlertsV2||!user)return;
 const account=user.id;
 const list=!bookError&&!book.hidePreviews&&!user.pin&&!lockUnknown&&me.nativeAlerts?contacts.filter(p=>p.state==='friend'&&!isProtected(p)&&!isHidden(p)&&!pins.issue(p.id)).slice(0,600):[];
 const stamp=JSON.stringify([account,!!me.nativeAlerts,list.map(p=>[p.id,p.pub,p.name])]);
 if(stamp===noticeStamp)return;
 const version=++noticeVersion;
 const directory={owner:account,people:{}};
 for(const person of list){
  if(version!==noticeVersion)return;
  try{
   const pinned=await crypt(person);
   directory.people[person.id]={name:person.name.slice(0,64),key:b64(await pinned.notice())};
  }catch{}
 }
 if(version===noticeVersion&&account===user?.id&&saveOnPhone.directory(directory))noticeStamp=stamp;
}

const rotationIssues=new Map();
function keyBanner(){
 const notice=$('keyNotice'),issue=pins?.issue(peer?.id);
 notice.hidden=!issue;
 if(issue){
  $('keyMessage').textContent=issue.message;
  $('reviewKey').onclick=()=>reviewKey(issue);
 }
 for(const id of ['voiceCall','videoCall','mic','attach'])$(id).disabled=!!issue;
 $('send').disabled=busy||!!issue;
}
async function reviewKey(issue){
 const {id,pub,handle,previous}=issue;
 if(pins.issue(id)!==issue)return toast('Check the latest security code first.');
 const person=contacts.find(c=>c.id===id&&c.state==='friend');
 if(person&&person.pub!==pub){
  syncStamp='';await sync();
  return toast('Group key does not match your contact. Verify @'+handle+' in their chat.');
 }
 const old=previous?await securityCode(user.pub,previous):null;
 const code=await securityCode(user.pub,pub);
 const accept=button(previous?'Accept new key':'Trust verified key',async()=>{
  accept.disabled=true;
  try{
   await pins.accept(issue);close();syncStamp='';
   if(person)person.verified=false;
   if(peer?.id===id){peer.verified=false;refreshPeer()}
   keyBanner();
   if(peer?.id===id){signature='';threadLoaded=false;rows=[];log.replaceChildren()}
   for(const [room,problem] of rotationIssues)if(problem.id===id)rotationIssues.delete(room);
   groupPanel?.view?.refresh(true);
   await sync();toast('Security code saved for @'+handle);
  }catch(e){report(e)}finally{accept.disabled=false}
 },'primary wide');
 open('Verify @'+handle,el('p','detail',t('Compare this code with your contact in person or over a trusted call. Accept only if it matches.')),
  ...(old?[el('small','',t('Previously saved')),el('p','code',old)]:[]),el('small','',t('New security code')),el('p','code',code),
  accept,button('Cancel',close,'plain wide'));
}
async function pinContacts(list){
 await Promise.all(list.map(async p=>{
  p.verified=false;
  if(p.state!=='friend')return;
  await pins.observe(p);
  p.verified=await pins.verified(p);
 }));
 keyBanner();
}
function finishRotations(ids){
 if(!ids?.length)return;
 import('./groups.js').then(g=>g.rotatePending(ids,{me,crypt,api,rotationIssues})).then(()=>{syncStamp=''}).catch(e=>{
  syncStamp='';if(e.issue)keyBanner();
 });
}
function appearance(){
 const p=me?.prefs||{};
 if(p.mode==='byte'&&p.byteMotion===false&&!document.documentElement.hasAttribute('data-still'))stopMotion();
 applyByte(p.mode==='byte'?p:{mode:p.mode});
 arrangeInbox(p.mode==='byte');
 const root=document.documentElement;
 root.dataset.accent=peer?.theme||(p.mode==='byte'&&p.byteScene)||p.accent||'jade';
 if(p.mode==='byte'&&(peer?.theme||p.byteScene))root.dataset.byteColor=root.dataset.accent;
 else delete root.dataset.byteColor;
 main.dataset.wall=p.wall||'plain';main.dataset.font=p.font||'medium';
}
let mailEnabled=false,joinStep=0,configReady=false;
const aliasProof=async(handle,password)=>(await credentials('@'+handle,password)).proof;
async function sendCode(email,signup,button,login=false){
 button.disabled=true;
 try{
  await api('mailCode',{email,signup,login});
  if(button!==$('getCode'))toast('Check your inbox for a code valid for 10 minutes.');
 }finally{button.disabled=false}
}
function loginCode(show){
 const form=$('auth').elements;
 const alias=show&&!form.email.value.includes('@',1);
 $('challengeAddress').hidden=form.challengeEmail.disabled=!alias;
 $('verifySignup').hidden=!show;form.otp.value='';
 form.otp.required=show;form.challengeEmail.required=alias;
 if(show)form.otp.pattern='[0-9]{8}';else form.otp.removeAttribute('pattern');
 $('codeHint').hidden=true;$('getCode').textContent=t('Send code');
}
$('getCode').onclick=()=>{
 const form=$('auth').elements;
 const address=(form.challengeEmail.disabled?form.email:form.challengeEmail).value.trim().toLowerCase();
 if(!(form.challengeEmail.disabled?form.email:form.challengeEmail).reportValidity())return;
 $('authError').textContent='';
 sendCode(address,authMode,$('getCode'),!authMode).then(()=>{
  if($('verifySignup').hidden||(form.challengeEmail.disabled?form.email:form.challengeEmail).value.trim().toLowerCase()!==address)return;
  $('getCode').textContent=t('Resend code');
  $('codeHint').hidden=false;$('codeHint').textContent=t('Check your inbox. Your code expires in 10 minutes.');
  form.otp.focus();
 }).catch(e=>$('authError').textContent=e.message);
};
$('auth').elements.challengeEmail.addEventListener('input',()=>{
 $('auth').elements.otp.value='';$('codeHint').hidden=true;$('getCode').textContent=t('Send code');
});
$('auth').elements.email.addEventListener('input',()=>{
 if(!authMode)return loginCode(false);
 $('auth').elements.otp.value='';$('getCode').textContent=t('Send code');$('codeHint').hidden=true;
});
function recoverySettings(){
 let independent=false;
 const keyOnly=toggle('Allow this key to reset without an email code',false,on=>{independent=on});
 const current=field('Current password','','password');
 current.controlEl.autocomplete='current-password';
 const make=button('Create new key',async()=>{
  make.disabled=true;
  try{
   const code=b64(crypto.getRandomValues(new Uint8Array(24)));
   const {proof}=await credentials(me.email,current.controlEl.value);
   const k=await credentials('rescue/'+me.email,code);
   await api('recoveryKey',{proof,independent,rescue:k.proof,wrapped:await seal(k.key,me.pub,user.privateKey)});
   me.recovery=true;
   if(!make.isConnected)return;
   const key=el('code','rescueKey',code);
   open('Recovery key',el('p','',t('Store this key in a password manager. You will only see it once. Anyone with the key may be able to access your account.')),key,
    button('Copy key',async()=>{await navigator.clipboard.writeText(code);toast('Copied. Clear your clipboard after saving.')},'outline wide'),
    button('I saved my key',securitySettings,'primary wide'));
  }finally{make.disabled=false}
 },'primary wide');
 open('Recovery key',el('p','',t('Use a one-time key to reset a forgotten password and keep your encrypted history. Creating a key or changing your password invalidates any earlier key.')),current,keyOnly,make);
}
$('forgot').onclick=()=>{
 const email=field('Email address','','email'),secret=field('Recovery key','','password'),password=field('New password','','password'),otp=field('Email code');
 password.controlEl.autocomplete='new-password';password.controlEl.maxLength=160;otp.controlEl.inputMode='numeric';
 if($('auth').elements.email.value.includes('@'))email.controlEl.value=$('auth').elements.email.value;
 const get=button('Email me a code',()=>sendCode(email.controlEl.value.trim().toLowerCase(),false,get),'outline wide');
 const needCode=()=>{get.hidden=false;otp.hidden=false;otp.controlEl.focus()};
 get.hidden=otp.hidden=true;
 const apply=button('Reset password',async()=>{
  const address=email.controlEl.value.trim().toLowerCase(),code=secret.controlEl.value.trim(),next=password.controlEl.value;
  if(!email.controlEl.validity.valid||!address||code.length!==32||next.length<12)return toast('Enter your email, 32-character recovery key and at least 12 password characters.');
  apply.disabled=true;
  try{
   const rescue=await credentials('rescue/'+address,code);
   const info=await api('recover',{email:address,proof:rescue.proof});
   if(info.mail&&!/^\d{8}$/.test(otp.controlEl.value.trim())){needCode();return toast('Request an email code to finish recovery.')}
   const original=await read(rescue.key,info.pub,info.wrapped);
   const k=await credentials(address,next);
   if(!apply.isConnected)return;
   await api('recoverFinish',{email:address,proof:rescue.proof,otp:otp.controlEl.value.trim(),next:k.proof,alias:await aliasProof(info.handle,next),wrapped:await seal(k.key,info.pub,original)});
   close();auth(false);$('pass').value='';$('auth').elements.email.value=address;
   toast('Password reset. Sign in and create a new recovery key.');
  }finally{apply.disabled=false}
 },'primary wide');
 open('Reset password',el('p','detail',t('Use the key you saved in Settings → Security. Without it or your password we cannot unlock your history. On a signed-in device, use Settings → Security → Reset by email.')),email,secret,get,otp,password,apply);
};
let invited=parseInvite(location.hash);
function showInvite(){
 $('pendingInvite').hidden=!invited;
 $('pendingInvite').textContent=invited?t('Sign in or join to find @')+invited.handle:'';
}
showInvite();
window.addEventListener('hashchange',()=>{
 invited=parseInvite(location.hash);showInvite();
 if(ready)renderList();
});
function joinPreview(){
 const fields=$('auth').elements,name=fields.name.value.trim(),handle=fields.handle.value;
 const avatar=$('joinAvatar');
 $('joinName').textContent=name||handle||t('Your name');
 $('joinHandle').textContent='@'+(handle||'username');
 avatar.replaceChildren();
 if(name||handle)avatar.textContent=initials(name||handle);
 else icon(avatar,'profile');
 $('joinFormat').classList.toggle('joinInvalid',!!handle&&!fields.handle.validity.valid);
}
function passwordFeedback(){
 const value=$('pass').value,repeat=$('repeatPassword').value,match=repeat===value&&!!value;
 $('passwordLength').classList.toggle('met',value.length>=12);
 $('passwordMatch').classList.toggle('met',match);
 $('passwordMatch').classList.toggle('joinInvalid',!!repeat&&!match);
 $('passwordMatch').textContent=t(match?'Passwords match':repeat?'Passwords differ':'Matching passwords');
}
function joinMail(){
 const verify=authMode&&mailEnabled;
 $('verifySignup').hidden=!verify;
 const code=$('auth').elements.otp;
 code.required=verify&&joinStep===2;
 if(code.required)code.pattern='[0-9]{8}';else code.removeAttribute('pattern');
 $('joinPaused').hidden=!(authMode&&configReady&&!mailEnabled&&location.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname));
}
function joinSubmit(){
 $('submit').textContent=t(joinStep===1?'Continue':authMode?'Create account':'Sign in');
 if(joinStep===1){const next=el('i');icon(next,'back');$('submit').append(next)}
}
function joinPage(step){
 joinStep=step;
 const profile=step===1,security=step===2,form=$('auth').elements;
 $('gate').classList.toggle('joining',!!step);
 $('interfaceLanguage').querySelector('[value=id]').textContent=step?'Indonesia':'Bahasa Indonesia';
 $('gate').classList.toggle('securing',security);
 $('joinProgress').hidden=$('joinPrivacy').hidden=!step;
 $('joinBack').hidden=!security;
 $('joinProgress').querySelectorAll('.joinStep').forEach((item,i)=>{
  if(i+1===step)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');
 });
 $('signup').hidden=!profile;$('accountFields').hidden=profile;
 form.email.disabled=$('pass').disabled=profile;
 form.otp.disabled=profile;
 $('repeatLabel').hidden=$('repeatPassword').disabled=$('pwHelp').hidden=!security;
 $('repeatPassword').required=security;
 $('authError').textContent='';
 $('title').textContent=t(profile?'Create account':security?'Secure your account':'Sign in');
 joinSubmit();
 $('hint').textContent=profile?t('Friends can find you by your username.'):security?t('After joining, save a recovery key in Settings.'):google?t('Your password unlocks your encrypted history.'):t('Welcome back to Heshlynk.');
 joinMail();joinPreview();passwordFeedback();
 $('gate').scrollTop=0;
 if(step){$('title').focus({preventScroll:true});reveal(profile?$('signup'):$('accountFields'),'panel',profile?-1:1)}
}
$('auth').elements.handle.oninput=e=>{
 const field=e.currentTarget,pos=field.selectionStart;
 const clean=field.value.replace(/^@/,'').replace(/[A-Z]/g,c=>c.toLowerCase());
 if(clean!==field.value){
  const cursor=Math.max(0,pos+clean.length-field.value.length);
  field.value=clean;field.setSelectionRange(cursor,cursor);
 }
 joinPreview();
};
$('auth').elements.name.oninput=joinPreview;
for(const field of [$('pass'),$('repeatPassword')])field.addEventListener('input',passwordFeedback);
$('joinBack').onclick=()=>{if(!$('submit').disabled)joinPage(1)};
function auth(create){
 $('repeatPassword').value='';
 $('pass').type=$('repeatPassword').type='password';
 $('reveal').title=t('Show password');$('reveal').setAttribute('aria-label',t('Show password'));
 $('codeHint').hidden=true;$('getCode').textContent=t('Send code');
 $('auth').elements.email.autocomplete=create?'email':'username';
 $('addressLabel').textContent=create?t('Email address'):t('Email or username');
 $('auth').elements.email.type=create?'email':'text';
 $('auth').elements.email.placeholder=create?'you@example.com':'you@example.com or @username';
 $('forgot').hidden=create||google;
 loginCode(false);authMode=create;
 $('auth').elements.handle.required=create;
 $('auth').elements.handle.disabled=!create;
 $('ask').textContent=create?t('Already a member?'):t('New to Heshlynk?');
 $('switch').textContent=create?t('Sign in'):t('Create account');
 $('pass').autocomplete=create?'new-password':'current-password';
 $('pass').placeholder=create?'At least 12 characters':'Enter your password';
 joinPage(create?1:0);
}
$('reveal').onclick=()=>{
 const visible=$('pass').type==='text';
 $('pass').type=visible?'password':'text';$('repeatPassword').type=$('pass').type;$('reveal').title=t(visible?'Show password':'Hide password');$('reveal').setAttribute('aria-label',$('reveal').title);
};
$('switch').onclick=()=>{if(google){location.replace('/');return}auth(!authMode)};
$('privacy').onclick=()=>open('Privacy',el('p','',t('Message text, file contents and call signaling are encrypted in your browser. Compare contact codes by another trusted method before sharing anything sensitive.')),
 el('p','',t('The server handles account information, contacts, message times, reactions and delivery status. Camera and microphone calls may reveal your IP address to the other person.')),
 el('p','',t('Text stays until deleted or set to expire. Files stay on the first receiving device after download. Unsaved files expire from the relay after three days. Clearing browser storage removes local copies.')),
 el('p','',t('Never reuse a password. Save a recovery key in Settings → Security. This app has not had an independent security audit.')));
$('auth').onsubmit=async e=>{
 e.preventDefault();
 if($('submit').disabled)return;
 if(authMode&&joinStep===1)return joinPage(2);
 const data=Object.fromEntries(new FormData(e.target));
 const email=data.email.trim().toLowerCase(),password=data.password;
 if(authMode&&$('repeatPassword').value!==password){
  $('authError').textContent=t('Passwords don’t match. Check the second entry.');
  $('repeatPassword').focus();return;
 }
 $('submit').disabled=true;$('submit').setAttribute('aria-busy','true');
 $('submit').textContent=authMode?t('Creating account…'):t('Signing in…');$('switch').disabled=true;$('authError').textContent='';
 try{
  const handle=authMode?data.handle.toLowerCase():email.includes('@',1)?'':email.replace(/^@/,'');
  const byHandle=!authMode&&!!handle;
  const login=await credentials(byHandle?'@'+handle:email,password);
  const keys=authMode?{...await createKeys(login.key),alias:await aliasProof(handle,password),otp:data.otp}:{otp:data.otp,challengeEmail:data.challengeEmail};
  const x=await api(authMode?'register':'login',{email:byHandle?'':email,proof:login.proof,name:data.name,handle,...keys,google,label:nativeAndroid?'Heshlynk for Android':/Android/.test(navigator.userAgent)?'Android browser':navigator.platform+' browser'});
  const key=byHandle?(await credentials(x.me.email,password)).key:login.key;
  user={token:x.token,id:x.me.id,pub:x.me.pub,privateKey:await read(key,x.me.pub,x.wrapped)};
  if(!byHandle&&!x.me.aliasEnabled)await api('enableAlias',{proof:login.proof,alias:await aliasProof(x.me.handle,password)}).catch(()=>{});
  await local('put','session',user);locks?.postMessage('login');me=x.me;e.target.reset();await enter();
  if(authMode)auth(false);
 }catch(e){
  if(e.stepUp&&!authMode){
   const initial=$('verifySignup').hidden;
   loginCode(true);
   if(initial&&$('challengeAddress').hidden){$('getCode').click();return}
   else ($('challengeAddress').hidden?$('getCode'):$('auth').elements.challengeEmail).focus();
  }
  if(authMode&&e.message.includes('username'))joinPage(1);
  $('authError').textContent=e.message;
 }
 finally{$('submit').disabled=$('switch').disabled=false;$('submit').removeAttribute('aria-busy');joinSubmit()}
};
async function reset(){
 warm.clear();photoQueue=[];
 updates.stop();
 draftTranslation.clear();
 directView?.close();directView=null;languageChoices=null;translations.close();stopModel();roomRows=[];
 if(directAndroid)saveOnPhone.alerts('stop').catch(()=>{});
 ready=false;user=null;await local('delete','session');locks?.postMessage('logout');location.replace('/');
}
async function logout(all=false){
 await drafts.flush();await api(all?'revoke':'logout',{all});await reset();
}
let deliveries,offline=false,cachedDirectory='',retryDelay=0,reconnectAt=0;
const optimistic=new Map(),uploads=new WeakMap();
function connection(down){
 const changed=offline!==down;
 offline=down;
 for(const b of document.querySelectorAll('.connection')){
  b.hidden=!down;b.textContent=t('Offline · Messages will queue on this device');
 }
 $('settings').disabled=down&&!me?.email;
 if(changed&&page===3&&me?.name)renderList();
}
async function cacheDirectory(){
 const snapshot={
  me:{id:me.id,pub:me.pub,handle:me.handle,name:me.name,prefs:me.prefs},
  contacts:contacts.filter(c=>c.state==='friend').map(({id,name,profileName,pub,handle,archived,favorite,muted,theme,ttl,state})=>({id,name,profileName,pub,handle,archived,favorite,muted,theme,ttl,state}))
 };
 const serialized=JSON.stringify(snapshot);
 if(serialized===cachedDirectory)return;
 await personal('directory',snapshot);cachedDirectory=serialized;
}
function encryptionMark(){
 const note=el('div','encryptionMark');
 icon(note,'lock');note.append(el('span','',t('Messages are end-to-end encrypted')));
 return note;
}
// Keep animation progress when the queue updates or a server receipt arrives.
const outgoingMotion=new Map();
function queueArrival(node,nonce){
 const started=outgoingMotion.get(nonce);
 if(started!==undefined)arrive(node,true,started);
}
function drawQueue(){
 if(!deliveries||!peer)return;
 const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<120;
 for(const b of log.querySelectorAll('.inTransit'))b.remove();
 if(filter)return;
 const inHistory=new Set(rows.map(m=>m.nonce));
 for(const item of deliveries.ordered()){
  const {request:r,id}=item;
  if(r.peer!==peer.id||inHistory.has(r.nonce))continue;
  const bubble=el('article','bubble mine inTransit');
  const state=item.sending?'Sending…':item.failed?'Could not send':item.next?'Waiting to retry':'Queued';
  const meter=uploads.get(r);
  if(meter){meter.state(state);bubble.append(meter.node)}
  else bubble.append(el('div','body',optimistic.get(r.nonce)||t('Encrypted message')),el('small','meta',state));
  if(!item.sending){
   if(item.failed)bubble.append(el('small','',item.error));
   if(item.next)bubble.append(button('Retry',()=>deliveries.retry(id),'plain'));
   bubble.append(button('Cancel',()=>{optimistic.delete(r.nonce);return deliveries.cancel(id)},'plain'));
  }
  log.append(bubble);queueArrival(bubble,r.nonce);
 }
 for(const [nonce,entry] of confirmed){
  if(entry.peer!==peer.id)continue;
  if(inHistory.has(nonce)){confirmed.delete(nonce);continue}
  const b=el('article','bubble mine inTransit');
  if(entry.meter)b.append(entry.meter.node);
  else b.append(el('div','body',entry.text),el('small','meta',t('Sent ✓')));
  log.append(b);queueArrival(b,nonce);
 }
 const empty=log.querySelector('.empty');if(empty)empty.hidden=!!log.querySelector('.inTransit');
 if(bottom)log.scrollTop=log.scrollHeight;
}
const confirmed=new Map();
function deliveryChanged(request,result){
 if($('outboxRows'))renderOutbox();
 if(request){
  const value=optimistic.get(request.nonce);optimistic.delete(request.nonce);
  if(request.peer===peer?.id&&!filter&&!(request.at>Date.now())){
   confirmed.set(request.nonce,{peer:peer.id,text:value||'Sent',id:result.id,meter:uploads.get(request)});
   signature='';
  }
  if(request.at>Date.now())toast('Scheduled for '+day(request.at));
  sync();
 }
 drawQueue();
}
async function enter(){
 // Hide the network round-trip behind local decryption and outbox recovery.
 const first=navigator.onLine?api('sync',{desk:true,groups:true,groupRows:true,previews:{},photos:{},stamp:''},AbortSignal.timeout(12000)).catch(()=>null):null;
 pins=await contactPins(user,{warn:issue=>{
  if(peer?.id===issue.id)keyBanner();
  else if(!lockUnknown&&!protectedChats.has(issue.id)&&!protectedChats.has('hide:'+issue.id))toast(issue.message);
 }});
 const owner=user.id,privateKey=pins.self.key;
 let legacyOptions;
 try{legacyOptions=localStorage}catch{}
 const [keys,locksState,lists,tone,exportsOnDevice,cached]=await Promise.all([
  local('getAllKeys'),user.pin?personal('chat-locks').catch(()=>{lockUnknown=true;return []}):null,
  personal('inbox-lists').catch(()=>{bookError=true;return null}),
  nativeAlertsV2?null:personal('call-tone').catch(()=>null),personal('auto-save').catch(()=>null),
  personal('directory').catch(()=>null)
 ]);
 if(user?.id!==owner||pins?.self.key!==privateKey)return;
 const choices=await savedTranslationPrefs(legacyOptions,owner,keys,(id,value)=>privateRecord(privateKey,id,value));
 if(user?.id!==owner||pins?.self.key!==privateKey)return;
 languageChoices=choices;
 $('gate').hidden=true;main.hidden=false;
 me??={id:user.id,pub:user.pub,prefs:{}};
 deliveries=outbox({owner:me.id,store:local,finish:finishDelivery,changed:deliveryChanged,
  post:async request=>{
   const p=contacts.find(c=>c.id===request.peer&&c.state==='friend');
   if(!p)throw Error('Waiting for this contact.');
   const pinned=await crypt(p);
   let data;
   try{data=await read(pinned.key,'letter/'+me.id,request.body)}
   catch{throw Object.assign(Error('Queued with a previous security code. Cancel and resend.'),{status:409})}
   const preview=await sealNotice(pinned,me.id,request,chatSnippet(data,false)).catch(()=>undefined);
   if(request.file&&!uploads.has(request)){uploads.set(request,uploadMeter(data,el,t));drawQueue()}
   return api('send',{...request,preview},undefined,uploads.get(request)?.upload);
  },online:()=>ready&&!offline&&navigator.onLine});
 if(user.pin)try{protectedChats=new Set(locksState||[])}catch{lockUnknown=true}
 book=lists||{lists:[],later:[]};
 if(bookError)toast('Saved lists could not be opened. Reopen the app to try again.');
 deviceTone=tone;deviceExports=exportsOnDevice||{};
 if(cached){
  me=cached.me;contacts=cached.contacts;await pinContacts(contacts);appearance();renderList();loadingLook=loadLook();
 }
 const prefix=me.id+'/draft/';
 const draftIds=keys.filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length));
 await Promise.all([purgeMedia(me.id).catch(()=>{}),deliveries.restore(keys),
  drafts.restore(draftIds).catch(()=>toast('Some local drafts were unavailable.'))]);
 if(cached&&draftIds.length)renderList();
 for(const {request:r} of deliveries.ordered()){
  const person=contacts.find(c=>c.id===r.peer);
  if(r.moment){optimistic.set(r.nonce,'Moment');continue}
  if(person)try{
   const data=await read((await crypt(person)).key,'letter/'+me.id,r.body);
   optimistic.set(r.nonce,summary({data}));
   if(r.file)uploads.set(r,uploadMeter(data,el,t));
  }catch{}
 }
 ready=true;connection(!navigator.onLine||!me.email);
 $('lock').hidden=!user.pin;
 if(navigator.onLine)await sync(first);
 else if(!cached)toast('Reconnect once to load your contacts.');
 offerPhotos();
}
window.addEventListener('offline',()=>connection(true));
window.addEventListener('online',async()=>{reconnectAt=0;await sync();deliveries?.retry()});

$('curtain').oncancel=e=>e.preventDefault();
$('forget').onclick=reset;
const locks=typeof BroadcastChannel==='function'?new BroadcastChannel('heshlynk-device'):null;
if(locks)locks.onmessage=()=>location.reload();
// Keep the encrypted session locked when returning after an extended absence.
let awaySince=0,lockTimer,locking=false;
function cover(hidden){
 document.documentElement.toggleAttribute('data-covered',!!(hidden&&ready&&me?.prefs.shield!==false));
}
function visibility(){
 clearTimeout(lockTimer);
 const delay=Number(me?.prefs.lockAfter??60)*1000;
 const shouldLock=user?.pin&&delay>0&&!phone.active;
 if(document.hidden){
  warm.clear();
  drafts.flush();awaySince=Date.now();cover(true);
  if(shouldLock)lockTimer=setTimeout(()=>{if(document.hidden&&!phone.active)lock()},delay);
  return;
 }
 if(shouldLock&&awaySince&&Date.now()-awaySince>=delay){lock();return}
 awaySince=0;if(!locking){cover(false);wakeInbox()}
}
document.addEventListener('visibilitychange',visibility);
let midnightTimer;
function refreshChatDates(){
 clearTimeout(midnightTimer);
 if(document.hidden)return;
 const now=Date.now(),next=new Date(now);
 for(const node of document.querySelectorAll('#log > .date,.groupLog > .date')){
  const text=chatDayLabel(node.chatTime,now);
  if(node.textContent!==text)node.textContent=text;
 }
 next.setHours(24,0,0,0);
 midnightTimer=setTimeout(refreshChatDates,next.getTime()-now+50);
}
document.addEventListener('visibilitychange',refreshChatDates);
refreshChatDates();
window.addEventListener('pageshow',e=>{if(e.persisted)visibility()});
async function lock(){
 draftTranslation.clear();endSelection();
 if(!user?.pin||locking)return;
 locking=true;updates.stop();stopModel();cover(true);
 try{
  // The PIN-protected record is already stored. Avoid restoring a session revoked in another tab.
  await drafts.flush();const current=await local('get','session');
  if(current?.box===user.pin.box)locks?.postMessage('lock');
  location.reload();
 }catch(e){locking=false;cover(false);report(e)}
}
function removePin(){
 const entry=field('Enter current PIN','','password');entry.controlEl.inputMode='numeric';
 const error=el('p','');error.setAttribute('role','alert');
 const remove=button('Turn off PIN',async()=>{
  remove.disabled=true;
  try{
   const {key}=await credentials(user.pin.salt,entry.controlEl.value);
   try{await read(key,'pin',user.pin.box)}catch{error.textContent=t('Incorrect PIN.');return}
   if(!remove.isConnected)return;
   const {pin,...plain}=user;await personal('chat-locks',null);protectedChats.clear();lockUnknown=false;await local('put','session',plain);user=plain;
   $('lock').hidden=true;renderList();securitySettings();
  }finally{remove.disabled=false}
 },'primary wide');
 open('Turn off PIN?',el('p','detail',t('This also unhides chats and removes chat locks on this device.')),entry,error,remove,backSettings());entry.controlEl.focus();
}

$('lock').onclick=lock;
$('unlock').onsubmit=async e=>{
 e.preventDefault();const stored=await local('get','session');
 try{
  const k=await credentials(stored.salt,e.target.querySelector('input').value);
  user={...await read(k.key,'pin',stored.box),pin:stored};
  $('curtain').close();e.target.reset();await enter();
 }catch{toast('Could not unlock this device.')}
};
// Read existing exports only on the original browser origin, with their original passphrase.
let oldCopies=[];
async function previousCopies(){
 if(!indexedDB.databases||!(await indexedDB.databases()).some(x=>x.name==='orbit-copies'))return;
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('orbit-copies');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 if(!db.objectStoreNames.contains('copies')){db.close();return}
 oldCopies=await new Promise((resolve,reject)=>{
  const req=db.transaction('copies').objectStore('copies').getAll();
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 db.close();
 $('previous').hidden=!oldCopies.length;
}
function oldChats(){
 open('Saved Orbit chats',...oldCopies.map(c=>button(day(c.date)+' · '+time(c.date),()=>{
  const password=field('Original backup passphrase','','password');
  open('Open Orbit copy',password,button('Unlock',async()=>{
   const bytes=new TextEncoder().encode(password.controlEl.value);
   const raw=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey']);
   const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:c.salt,iterations:600000},raw,{name:'AES-GCM',length:256},false,['decrypt']);
   try{
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:c.iv},key,c.ciphertext);
    const data=JSON.parse(new TextDecoder().decode(plain)),items=[];
    for(const m of data.messages){
     items.push(el('small','',(m.mine?t('You'):data.name)+' · '+stamp(m.time)),el('p','body',m.text||''));
     if(/^data:(image\/jpeg|audio\/(webm|mp4|ogg|wav|mpeg|aac));base64,[a-zA-Z0-9+/=]+$/.test(m.src)){
      const part=el(m.src.startsWith('data:image')?'img':'audio');part.src=m.src;part.controls=true;
      const box=el('div','media');box.append(part);items.push(box);
     }
     if(Array.isArray(m.options))items.push(el('p','',m.options.join(' · ')));
    }
    open(data.name+' · Read only',...items);
   }catch{toast('Check the original backup passphrase.')}
  },'primary wide'));
 },'line')));
}
$('previous').onclick=oldChats;
previousCopies().catch(()=>{});
async function init(){
 const stored=await local('get','session');
 if(stored?.box){$('gate').hidden=true;$('curtain').showModal();return}
 if(stored?.token){user=stored;await enter();return}
 const authResult=new URLSearchParams(location.search).get('auth');
 if(authResult)history.replaceState({},'','/');
 if(authResult==='google'){
  const x=await api('googleInfo',{google:true});google=true;mailEnabled=x.mail;configReady=true;
  $('auth').elements.email.value=x.email;$('auth').elements.email.readOnly=true;
  auth(!x.exists);$('ask').hidden=true;$('switch').textContent=t('Cancel Google sign-in');
 }else{
  if(authResult)$('authError').textContent=t('Google sign-in unavailable.');
  const load=async()=>{
   if(user)return;
   try{
    const config=await api('config');mailEnabled=config.mail;configReady=true;$('google').hidden=nativeAndroid||!config.google;if(authMode)joinMail();
   }catch(e){
    if(!navigator.onLine)return offlineLogin();
    toast('Could not reach Heshlynk. Check your connection.');
   }
  };
  function offlineLogin(){
   $('authError').textContent=t('Connect to the internet to sign in.');
   window.addEventListener('online',()=>{$('authError').textContent='';load()},{once:true});
  }
  if(!navigator.onLine)return offlineLogin();
  await load();
 }
}
let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();installPrompt=event;
 if($('installWeb'))$('installWeb').hidden=false;
});
window.addEventListener('appinstalled',()=>{installPrompt=null;close();toast('Heshlynk installed')});
function installOptions(){
 const apk=el('a','primary wide apkLink',t('Download Android APK'));
 const release=releases.android;
 apk.href='/Heshlynk.apk'+(release?.code?'?v='+release.code:'');
 apk.download=release?.version?'Heshlynk-'+release.version+'.apk':'Heshlynk.apk';
 const web=button('Install web app',async()=>{
  if(!installPrompt)return;
  const event=installPrompt;installPrompt=null;web.hidden=true;
  await event.prompt();await event.userChoice;
 },'outline wide');
 web.id='installWeb';web.hidden=!installPrompt;
 const section=(title,steps,...controls)=>{
  const card=el('section','installSteps');
  card.append(el('h3','',title),el('p','detail',steps),...controls);return card;
 };
 const id=language==='id';
 const android=section('Android',id?'Unduh APK resmi. Pilih Perbarui tanpa menghapus aplikasi lama.':'Download the signed APK. If you already have Heshlynk, choose Update and keep your current installation.',apk);
 const apple=section('iPhone · iPad',id?'Safari → Bagikan → Tambah ke Layar Utama → Buka sebagai App Web → Tambah.':'In Safari, tap Share → Add to Home Screen. Turn on Open as Web App if shown, then tap Add.');
 const pc=section('Windows · Linux',id?'Gunakan Chrome atau Edge. Pilih Instal di bilah alamat atau menu aplikasi.':'Open Heshlynk in Chrome or Edge and choose Install from the address bar or the browser’s Apps menu.',web);
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 open('Get Heshlynk',...(ios?[apple,pc,android]:/Android/.test(navigator.userAgent)?[android,pc,apple]:[pc,apple,android]));
}
$('install').onclick=installOptions;
async function storageSettings(){
 const relay=el('section','storageMeter'),device=el('section','storageMeter');
 relay.append(el('p','',t('Checking transfers…')));device.append(el('p','',t('Checking device storage…')));
 const controls=[];
 if(saveOnPhone?.album){
  const update=(kind,label)=>toggle(label,!!deviceExports[kind],async on=>{
   const settings={...deviceExports,[kind]:on?Date.now():0};
   await personal('auto-save',settings);deviceExports=settings;
  });
  controls.push(el('h3','sectionTitle',t('Auto-save to phone')),
   update('media','Photos and videos'),update('files','Documents'),
   el('small','detail',t('New downloads appear outside Heshlynk in Gallery or Downloads. Private and disappearing media stay in the app.')));
 }
 open('Storage',...controls,relay,device,backSettings());
 const amount=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GiB':n>=1048576?(n/1048576).toFixed(1)+' MiB':Math.ceil(n/1024)+' KiB';
 function gauge(node,title,used,limit){
  node.replaceChildren(el('small','meterTitle',title));
  if(used==null)return;
  node.append(el('h3','',amount(used)+(limit?' of '+amount(limit):'')));
  if(!limit)return;
  const meter=el('progress');meter.max=limit;meter.value=used;meter.setAttribute('aria-label',title);node.append(meter);
 }
 async function usage(){
  const x=await deviceStorage();
  if(!device.isConnected)return;
  gauge(device,'On this device',x.usage,x.quota);
  device.append(el('p','',x.usage==null?t('This browser does not report storage use.'):t('Estimated space for all Heshlynk data in this browser. New downloads use compact storage.')));
  if(x.persisted===true)device.append(el('strong','',t('Automatic cleanup protection is on')));
  else if(x.canPersist){
   const protect=button('Protect local downloads',async()=>{
    protect.disabled=true;
    if(await protectStorage())return usage();
    protect.disabled=false;toast('Your browser did not grant storage protection. Save important files separately.');
   },'outline wide');
   device.append(protect,el('small','detail',t('Ask the browser to keep local copies when space runs low.')));
  }
  device.append(el('small','detail',t('Clearing app data removes local copies. Back up important files from Chat settings.')));
 }
 usage().catch(report);
 try{
  const x=await api('storage');
  if(!relay.isConnected)return;
  gauge(relay,x.local?'Private PC transfers':'Pending transfers',x.used,x.limit);
  relay.append(el('p','',x.pending?x.pending+' '+(x.pending===1?'file awaiting':'files awaiting')+' download.':t('All transfers complete.')),
   el('small','detail',x.separate?t('Encrypted files are stored separately from chats. Space is shared across users.'):t('Temporary files are using the chat database.')),
   el('small','detail',t('Files up to 500 MiB. Each download frees space after delivery. Unclaimed files expire after three days.')));
  if(x.prior)relay.append(el('small','detail',amount(x.prior)+' of earlier uploads are still available.'));
 }catch{
  if(relay.isConnected)relay.replaceChildren(el('p','',t('Connect to check pending transfers.')),button('Try again',storageSettings,'plain'));
 }
}
function showPortrait(person,src){
 const active=person.id===me?.id?me:contacts.find(p=>p.id===person.id);
 if(active&&active.photo!==src)return toast('Photo changed. Open the latest profile.');
 if(document.querySelector('.portrait[open]'))return;
 portrait({...person,photo:src},{el,button});armBack();
}

function avatar(person){
 const a=el('div','avatar',initials(person.name));
 a.dataset.tone=avatarTone(person.id||person.name);
 if(/^data:image\/jpeg;base64,/.test(person.photo)){
  const img=el('img');img.src=person.photo;img.alt='';img.title='View profile photo';img.draggable=false;
  img.onclick=e=>{e.stopPropagation();showPortrait(person,img.src)};
  a.replaceChildren(img);
 }
 return a;
}
function nameBox(p,sub){
 const a=el('span','grow');a.append(el('strong','',p.name));if(sub)a.append(el('small','',sub));return a;
}
function contactRow(p,sub,fn,count=0){
 const b=button('',fn,'contact');b.classList.toggle('online',!!p.online);b.dataset.person=p.id;b.append(avatar(p),nameBox(p,sub));
 if(count)b.append(el('span','count',count));
 if(p.id===peer?.id)b.classList.add('selected');
 return b;
}
async function copyUsername(){
 if(!me?.handle)return;
 const handle='@'+me.handle;
 try{await navigator.clipboard.writeText(handle);toast('Username copied')}
 catch{const box=field('Your username',handle);box.controlEl.readOnly=true;open('Copy username',box);box.controlEl.select()}
}
$('copyHandle').onclick=copyUsername;
async function shareContact(){
 if(me.prefs.discoverable===false||me.prefs.requests==='nobody')return open('Contact sharing',el('p','',t('New contact requests are private. Review your privacy settings to share your username.')),button('Privacy settings',privacySettings,'primary wide','shield'));
 const url=inviteLink(me.handle,location.origin,await fingerprint(user.pub));
 try{
  if(navigator.share)return await navigator.share({title:'Heshlynk',text:'Find me on Heshlynk · @'+me.handle,url});
 }catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);toast('Contact link copied')}
 catch{const link=field('My contact link',url);link.controlEl.readOnly=true;open('Share contact',link);link.controlEl.select()}
}
function findHandle(handle,fp='',camera=false){
 addContact({handle,fp,camera});
 const input=content.querySelector('form input');
 input.value=handle;input.form.requestSubmit();
}
function clearInvite(){
 invited=null;history.replaceState(history.state,'',location.pathname+location.search);showInvite();renderList();
}
function startCard(box){
 box.classList.add('startCard');
 box.firstChild.textContent=t('Start a conversation');
 const title=el('span','contactIdentity','@'+me.handle);
 const copy=button('Copy',copyUsername,'plain','copy');
 title.append(copy);
 const actions=el('div','startActions');
 actions.append(button('Find a friend',()=>$('add').onclick(),'primary wide','search'),
  button('Scan QR',scanFriend,'outline','qr'),button('Invite',shareContact,'outline','forward'));
 box.append(title,actions);
 if(!me.recovery&&!offline)box.append(button('Set up a recovery key',recoverySettings,'plain recoveryLink','shield'));
}
const desktopHome=matchMedia('(min-width:741px)');
desktopHome.addEventListener('change',()=>{if(ready&&!peer)renderHome()});
const hub=overview({el,button,avatar,open,close,choose,people:()=>contacts,book:()=>book,
 protectedChat:p=>isProtected(p),hasDraft,newGroup:()=>openGroups('create'),scan:scanFriend,find:()=>addContact(),stamp});
function renderHome(){
 const home=$('welcome'),quick=$('shortlist'),byte=me?.prefs.mode==='byte';
 const panel=$('overview');panel.hidden=byte||!desktopHome.matches;
 if(panel.hidden)panel.replaceChildren();else hub.render(panel);
 const favorites=contacts.filter(p=>!isProtected(p)&&p.favorite&&!p.archived&&p.state==='friend').slice(0,4);
 const name=me?.name?.trim().split(/\s+/)[0];
 home.querySelector('h2').textContent=byte||!name?'Heshlynk':t('Welcome, ')+name;
 home.querySelector('p').textContent=byte?t('Choose a chat or find someone by username.'):favorites.length?t('Pick up a conversation with a favorite.'):t('Pick up a chat or start a new one.');
 quick.hidden=byte||!favorites.length;
 $('copyHandle').hidden=byte||!me?.handle;
 if(quick.hidden)return;
 const buttons=favorites.map(p=>{
  const b=button('',()=>{
   const current=contacts.find(x=>x.id===p.id&&x.state==='friend');
   if(current&&!isHidden(current))choose(current);
  },'quickPerson');b.append(avatar(p),el('span','',p.name));return b;
 });
 if(buttons.length!==quick.children.length||buttons.some((b,i)=>!b.isEqualNode(quick.children[i])))quick.replaceChildren(...buttons);
}
function chatActivity(p){
 if(p.typing&&!offline)return t('Typing…');
 if(p.recentCall>(p.latest||0))return t('Call');
 if(p.preview?.expires&&p.preview.expires<=Date.now())return t('Message expired');
 if((bookError||book.hidePreviews)&&p.latest)return t('Message');
 const pair=activePair(directScope(p.id));
 if(p.reading?.key===readingKey(pair))return p.reading.snippet;
 if(p.sourceSnippet&&p.sourceSnippet.lang===pair?.from)return p.sourceSnippet.snippet;
 return p.snippet||t(p.latest?'Message':'Start a conversation');
}
// Match the exact letter and ciphertext revision. A late result, an edit or a
// toggle on an older bubble must never replace the latest message.
function showReading(m,text,key){
 if(!ready||!peer||!m?.body||bookError||book.hidePreviews)return;
 const p=contacts.find(c=>c.id===peer.id);
 if(!p?.snippet||isProtected(p)||isHidden(p)||p.preview?.once||
  p.preview?.key!==m.id+'-'+m.body.slice(-24)||m.expires&&m.expires<=Date.now())return;
 const was=chatActivity(p);
 p.reading={key,snippet:chatSnippet({text},m.author===me.id)};
 if(!page&&tab!=='groups'&&chatActivity(p)!==was)renderList();
}
function clearSnippet(p){
 delete p.snippet;delete p.sourceSnippet;delete p.reading;
}
async function loadSnippets(list,cached){
 await Promise.all(list.map(async p=>{
  const m=p.preview;
  if(!m)return;
  if(bookError||book.hidePreviews||isProtected(p)||m.expires&&m.expires<=Date.now()){delete m.body;return}
  if(m.once){p.snippet=t('View-once photo');return}
  const prior=cached.get(p.id);
  if(prior?.preview.key===m.key&&prior.pub===p.pub){
   p.snippet=prior.snippet;p.sourceSnippet=prior.sourceSnippet;p.reading=prior.reading;return
  }
  if(!m.body)return;
  try{
   const data=await pins.openLetter(p,'letter/'+m.author,m.body);
   p.snippet=chatSnippet(data,m.author===me.id);
   if(m.author!==me.id&&originalText(data)&&!data.tasks&&!data.game)
    p.sourceSnippet={lang:data.from,snippet:chatSnippet({text:data.original},false)};
  }catch{/* A damaged preview must never interrupt inbox sync. */}
  finally{delete m.body}
 }));
}
function arrangeInbox(byte){
 const row=$('byteHeading'),search=$('inboxSearch');
 if(row.hidden===!byte)return;
 row.hidden=!byte;
 if(byte){
  row.append($('groups'));row.after(search);
 }else{
  $('tabs').after(search);
  $('lists').before($('groups'));
 }
 for(const btn of $('tabs').querySelectorAll('[data-view]'))if(Number(btn.dataset.view)>1)btn.hidden=!byte;
}
function clearSearch(){
 $('filter').value='';$('filter').blur();renderList();
}
document.addEventListener('keydown',e=>{
 if(!ready||page===3||document.querySelector('dialog[open]')||e.isComposing||!$('inboxHead').getClientRects().length)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('filter').focus();$('filter').select()}
 else if(e.key==='Escape'&&document.activeElement===$('filter')){
  e.preventDefault();clearSearch();
 }
});
function renderList(){
 inviteSetting();
 if(!peer)renderHome();
 const list=$('list'),q=$('filter').value.toLowerCase().trim().replace(/^@/,'');
 $('page').textContent=t(['Chats','Contacts','Calls','Profile'][page]);$('tabs').hidden=page!==0;
 $('inboxSearch').hidden=page===3;
 const label=t(searchLabel(page,tab,book));
 $('filter').placeholder=label;$('filter').setAttribute('aria-label',label);
 $('inboxTitle').textContent=page&&$('byteHeading').hidden?$('page').textContent:'Heshlynk';
 $('badge').textContent=contacts.filter(c=>c.state==='received').length||'';
 for(const [i,b] of [...$('nav').children].entries())b.setAttribute('aria-pressed',page===i);
 if(page||tab!=='groups')groupPanel=null;
 if(page===3){$('activeList').hidden=true;renderProfile(list);return}
 list.profileState=null;
 for(const b of $('tabs').querySelectorAll('[data-view]')){
  const i=Number(b.dataset.view);
  b.setAttribute('aria-pressed',tab===i);
  b.hidden=i>1&&($('byteHeading').hidden||i===2&&tab!==2&&!contacts.some(c=>c.favorite));
 }
 const unread=contacts.filter(p=>inView(p,1)).length+roomRows.filter(r=>r.unread>0).length;
 $('unreadChats').textContent=unread>99?'99+':unread||'';
 const groupView=!page&&tab==='groups';
 $('groups').setAttribute('aria-pressed',String(groupView));
 const custom=book.lists.find(l=>l.id===tab),listed=tab!==0&&tab!==1&&!groupView;
 $('lists').setAttribute('aria-pressed',String(listed));
 $('activeList').hidden=!!page||!listed;
 if(listed&&!page){
  const label=$('activeList').firstElementChild;
  label.replaceChildren(el('b','',custom?.name||t(filters[tab]?.[0])||''));
  icon(label,custom?'folder':filters[tab]?.[1]||'lists');
  $('listCount').textContent=contacts.filter(p=>inView(p,tab)).length;
 }
 $('editList').hidden=!custom;
 if(groupView){drawGroups(list,q);return}
 groupPanel=null;
 const frag=document.createDocumentFragment();
 if(!page&&!tab&&!q)support.notices(frag);
 if(!page&&!tab&&!q&&invited&&invited.handle!==me.handle){
  const invite=el('div','contactInvite'),{handle}=invited;
  invite.append(button('Find @'+handle,()=>{if(invited?.handle!==handle)return;const {fp}=invited;clearInvite();findHandle(handle,fp)},'primary','search'),button('Dismiss',clearInvite,'plain'));
  frag.append(invite);
 }
 const found=p=>p&&!isHidden(p)&&(p.name+' '+(p.profileName||'')+' @'+p.handle).toLowerCase().includes(q);
 if(!page&&tab===0&&!q&&!book.hideArchive){
  const archived=contacts.filter(p=>inView(p,3));
  if(archived.length){
   const folder=button('',()=>switchList(3),'archiveShortcut','archive');
   folder.append(el('span','grow',t('Archived chats')),el('span','archiveCount',archived.length));
   if(archived.some(p=>p.unread))folder.classList.add('hasUnread');
   frag.append(folder);
  }
 }
 if(page===2){
  for(const call of calls){
   const p=contacts.find(c=>c.id===call.peer);if(!found(p))continue;
   const info=callDetails(call,me.id);
   const line=el('div','callListRow');
   const b=contactRow(p,info.direction+' · '+info.status+' · '+stamp(call.at),()=>choose(p));
   if(info.missed)b.classList.add('missed');
   const redial=button('',()=>phone.start(p,!!call.video),'callAgain',call.video?'video':'phone');
   redial.setAttribute('aria-label',info.kind+' · '+p.name);redial.disabled=info.live;
   line.append(b,redial);frag.append(line);
  }
 }else{
  const filtered=contacts.filter(found);
  const ordered=page?filtered:inboxRows(filtered,roomRows,tab,q);
  for(const p of ordered){
   if(p.group){
    const line=button('',async()=>{
     const {groups}=await import('./groups.js');
     return groups({...toolContext(),showGroups},{room:p.id});
    },'contact mixedRoom');
    const mark=el('span','avatar');icon(mark,'users');
    const text=el('span','grow');text.append(el('strong','',p.name),el('small','',t('Group · ')+p.total+(language==='id'?' anggota':' members')));
    line.dataset.room=p.id;line.append(mark,text);
    if(p.unread)line.append(el('span','count',p.unread));
    line.append(el('time','latest',stamp(p.activity)));frag.append(line);continue;
   }
   const friend=p.state==='friend';
   if(!page&&!inView(p,tab))continue;
   const recent=!page&&friend&&!p.typing&&p.recentCall>(p.latest||0)&&calls.find(c=>c.peer===p.id&&c.at===p.recentCall);
   const event=recent?callDetails(recent,me.id):null;
   const sub=event?event.kind+' · '+event.status:friend?(page?('@'+p.handle):chatActivity(p)):t(p.state==='sent'?'Request sent':'Contact request');
   const draft=!page&&peer?.id!==p.id&&drafts.get(p.id);
   const item=contactRow(p,isProtected(p)?t('Locked on this device'):draft?t('Draft on this device'):sub,()=>friend?choose(p):contactInfo(p),p.unread);
   if(draft&&!isProtected(p))item.classList.add('hasDraft');
   if(friend)item.setAttribute('aria-haspopup','dialog');
   if(!page&&p.favorite){const mark=el('i','favoriteMark');mark.title='Favorite';icon(mark,'favorite');item.querySelector('strong').append(mark)}
   if(!page&&book.later.includes(p.id)){const mark=el('i','favoriteMark laterMark');mark.title='Reply later';mark.setAttribute('role','img');mark.setAttribute('aria-label',mark.title);icon(mark,'clock');item.querySelector('strong').append(mark)}
   const last=Math.max(p.latest||0,p.recentCall||0);
   if(!page&&last)item.append(el('time','latest',stamp(last)));
   if(event?.missed)item.classList.add('missed');
   frag.append(item);
  }
 }
 if(!frag.childElementCount){
  const e=el('div','empty');e.append(el('h3','',q?t('No results'):page===2?t('No calls yet'):page===1?t('No contacts yet'):tab===1?t('All caught up'):tab===3?t('No archived chats'):tab===2?t('No favorites yet'):t('No chats yet')));
  if(!q&&tab===2)e.append(el('p','',t('Hold a chat and choose Pin to top.')));
  if(!q&&(custom||tab>=4)){
   e.firstChild.textContent=custom?t('This list is empty'):tab===4?t('Nothing to follow up'):tab===5?t('No drafts'):t('No muted chats');
   if(custom)e.append(button('Edit list',()=>editList(custom),'plain','ink'));
   else e.append(el('p','',tab===4?t('Hold a chat and choose Reply later.'):tab===5?t('Leave a message unfinished in an unlocked chat to find it here.'):t('Hold a chat and choose Mute chat.')));
  }
  if(!q&&!tab&&page!==2&&me?.handle)startCard(e);
  if(q&&!tab&&page!==2&&inviteHandle('#add='+q)&&q!==me?.handle)e.append(button('Find @'+q,()=>findHandle(q),'outline','search'));
  decorateEmpty(e);frag.append(e);
 }
 if(!page&&!q&&frag.querySelector('.contact'))frag.append(encryptionMark());
 const focused=list.contains(document.activeElement)?document.activeElement.dataset.person:null;
 const before=[...list.children],after=[...frag.children];
 if(before.length===after.length&&after.every((el,i)=>el.isEqualNode(before[i]))){
  after.forEach((item,i)=>{if(item.dataset.person)before[i].onclick=item.onclick});
 }else{
  const prev=new Map(before.filter(x=>x.dataset.person).map(x=>[x.dataset.person,x]));
  after.forEach((item,i)=>{
   const old=prev.get(item.dataset.person);
   if(old&&old.isEqualNode(item)){old.onclick=item.onclick;after[i]=old}
  });
  const moved=!page&&!q&&!list.scrollTop?reorder(before,after):null;
  reconcile(list,after);moved?.();
  if(focused)after.find(el=>el.dataset.person===focused)?.focus({preventScroll:true});
 }
}
function pages(i){
 if(i)queueMicrotask(armBack);
 const previous=page;
 page=i;tab=0;$('filter').value='';renderList();$('list').scrollTop=0;
 if(previous!==page){
  byteSwitch();moveNav($('nav'),previous,page);
  reveal($('list'),'tab',page<previous?-1:1);
 }
}
[...$('nav').children].forEach((b,i)=>b.onclick=()=>pages(i));
function switchList(next){
 const previous=tab;
 if(next!==tab)$('filter').value='';
 tab=next;renderList();$('list').scrollTop=0;
 if(previous===next)return;
 const control=key=>key==='groups'?$('groups'):$('tabs').querySelector('[data-view="'+key+'"]:not([hidden])')||$('lists');
 const buttons=[...$('tabs').children];
 reveal($('list'),'tab',buttons.indexOf(control(next))<buttons.indexOf(control(previous))?-1:1);
 reveal(control(next),'filter');
}
for(const b of $('tabs').querySelectorAll('[data-view]'))b.onclick=()=>switchList(Number(b.dataset.view));
$('clearList').onclick=()=>switchList(0);
$('lists').onclick=()=>showLists();
$('editList').onclick=()=>editList(book.lists.find(l=>l.id===tab));
$('filter').oninput=renderList;
$('filter').onkeydown=e=>{
 if(e.isComposing||!['ArrowDown','Enter'].includes(e.key))return;
 const first=$('list').querySelector(':scope > .contact,.callListRow .contact,button.groupRow');
 if(!first)return;
 e.preventDefault();
 if(e.key==='ArrowDown')first.focus();
 else if(e.target.value.trim())first.click();
};
$('chatFind').onclick=()=>view('search');
document.addEventListener('keydown',e=>{
 if(!peer||e.isComposing||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='f'||phone.expanded||document.querySelector('dialog[open]'))return;
 e.preventDefault();if(filter==='search')$('query').focus();else view('search');
});
function refreshPeer(){
 if(!peer)return;
 keyBanner();
 const verified=peer.verified&&!pins.issue(peer.id);
 const translating=!!activePair(directScope(peer.id));
 const header=$('person'),stamp=[peer.id,peer.name,peer.photo,verified,translating];
 if(!unchanged(header.lastContact,stamp)){
  header.lastContact=stamp;const photo=avatar(peer);const image=photo.querySelector('img');if(image)image.onclick=null;header.replaceChildren(photo,nameBox(peer));
  if(verified)header.querySelector('.grow').append(verifiedBadge());
  if(translating)header.querySelector('.grow').append(el('small','translating',t('Translating')));
  header.setAttribute('aria-label',peer.name+(verified?' · Verified':'')+(translating?' · '+t('Translating'):'')+' · Contact details');
 }
 const line=$('typing'),message=peer.typing?t('Typing'):'';
 if(line.textContent!==message){
  line.textContent=message;
  if(message){
   const dots=el('span','typingPulse');dots.setAttribute('aria-hidden','true');
   dots.append(el('i'),el('i'),el('i'));line.append(dots);
  }
 }
}
let syncing=false,lastBell=0,syncStamp='',lastPurge=Date.now(),nameVersion=0;
const readState=readMarkers(),warm=warmThread();
let fastAt=0;
function liveThread(){
 if(!ready||!peer||filter||document.hidden||offline||locking||phone.active||Date.now()-fastAt<220)return;
 fastAt=Date.now();
 historyPage().catch(()=>{lastThreadCheck=0});
}
let lastInteraction=Date.now(),lastThreadCheck=0,pollTimer;
let lastSnapshot=0;
const updates=liveUpdates({
 token:()=>user?.token,
 enabled:()=>ready&&!locking&&navigator.onLine&&(!document.hidden||phone.active),
 wake:()=>{
  lastThreadCheck=0;
  liveThread();
  window.dispatchEvent(new Event('heshlynk:wake'));
  if(Date.now()>=reconnectAt)sync();
 }
});
document.addEventListener('visibilitychange',()=>updates.start());
for(const name of ['offline','online','pageshow'])window.addEventListener(name,()=>updates.start());
window.addEventListener('pagehide',()=>updates.start(false));
function wakeInbox(){
 lastInteraction=Date.now();lastThreadCheck=0;
 if(!ready||locking||document.hidden)return;
 poll();
 if(navigator.onLine&&Date.now()>=reconnectAt)sync();
}
function interacted(){
 if(Date.now()-lastInteraction>=30000)wakeInbox();
 else lastInteraction=Date.now();
}
for(const name of ['pointerdown','keydown','wheel'])window.addEventListener(name,interacted,{passive:true});
navigator.serviceWorker?.addEventListener('message',e=>{
 if(e.data==='heshlynk:activity'&&e.source===navigator.serviceWorker.controller)wakeInbox();
});
function quiet(p){return !!p?.muted||quietHours(me.prefs)}
let chime,deviceTone;
function readySound(){
 if(me?.prefs?.sound===false||document.hidden||!window.AudioContext)return;
 try{
  if(!chime||chime.state==='closed')chime=new AudioContext();
  if(chime.state==='suspended')chime.resume().catch(()=>{});
  return chime;
 }catch{}
}
// Unlock audio during an actual gesture, before a later asynchronous sync.
for(const event of ['pointerup','keydown'])document.addEventListener(event,()=>{
 if(!chime||chime.state==='suspended')readySound();
},{passive:true});
function ding(call=false){
 if(!call&&nativeAlertsV2&&!document.hidden&&me?.prefs?.sound!==false&&saveOnPhone.message())return;
 if(call){
  if(deviceTone){
   const ctx=readySound();
   if(ctx?.state==='running')try{return loopTone(ctx,deviceTone)}catch{}
  }
  if(nativeTone&&saveOnPhone.ring(true))return Object.assign(()=>saveOnPhone.ring(false),{keepPlaying:()=>saveOnPhone.ring(true)});
 }
 return chord(call);
}
function chord(call){
 const a=readySound();if(!a||a.state!=='running')return;
 const notes=call?[[0,523],[.15,659],[.3,784],[.66,659],[.81,784],[.96,988]]:[[0,784],[.105,1047]];
 const bus=a.createGain();bus.connect(a.destination);
 const start=a.currentTime;
 for(const [i,[offset,hz]] of notes.entries()){
  const o=a.createOscillator(),volume=a.createGain(),at=start+offset;
  o.frequency.value=hz;o.connect(volume);volume.connect(bus);
  volume.gain.setValueAtTime(0,at);volume.gain.linearRampToValueAtTime(call ? .145 : .11,at+.015);
  volume.gain.exponentialRampToValueAtTime(.0001,at+.48);
  if(i===notes.length-1)o.onended=()=>bus.disconnect();
  o.start(at);o.stop(at+.49);
 }
 return ()=>bus.disconnect();
}
async function sync(initial=null){
 if(!ready||!navigator.onLine||locking)return;
 if(syncing){sync.again=true;return}
 syncing=true;
 try{
  const version=profileVersion,namesAtStart=nameVersion;
  const cachedPhotos=new Map(contacts.filter(p=>p.photo&&Number.isInteger(p.photoRev)).map(p=>[p.id,p]));
  const cached=new Map(contacts.filter(p=>p.preview&&p.snippet&&!isProtected(p)).map(p=>[p.id,p]));
  const previews=bookError||book.hidePreviews?undefined:Object.fromEntries([...cached].map(([id,p])=>[id,p.preview.key]));
  const x=(initial instanceof Promise?await initial:null)||await api('sync',{desk:true,groups:true,groupRows:true,previews,stamp:offline?'':syncStamp,photos:Object.fromEntries([...cachedPhotos].map(([id,p])=>[id,p.photoRev]))},AbortSignal.timeout(12000));if(!ready||locking)return;
  connection(false);retryDelay=0;reconnectAt=0;lastSnapshot=Date.now();
  updates.start(!!x.live);
  if(typeof x.mail==='boolean')mailEnabled=x.mail;
  if(x.unchanged){
   deliveries?.flush();
   if(!page&&tab==='groups'&&!modal.open)groupPanel?.view?.refresh();
   lastBell=x.now;
   phone.update(calls,contacts);
   if(peer&&!filter){
    if(refreshThread(threadLoaded,signature,Date.now()-lastThreadCheck,phone.active))await historyPage();
    else await markVisible(peer);
   }
   return;
  }
  if(x.me.id!==user.id||x.me.pub!==user.pub)throw Error('Your account security code changed.');
  // A ringing call must not wait for unrelated group keys and previews.
  const ringing=x.calls.find(c=>c.status==='ringing'&&c.caller!==me.id);
  if(ringing&&!phone.active){
   const caller=x.contacts.find(p=>p.id===ringing.peer&&p.state==='friend');
   if(caller){
    await pinContacts([caller]);
    if(ready&&!locking&&!pins.issue(caller.id)){
     const cachedCaller=contacts.find(p=>p.id===caller.id&&p.pub===caller.pub);
     phone.update(x.calls,[{...caller,name:cachedCaller?.name||caller.name,photo:caller.photo??cachedCaller?.photo}]);
    }
   }
  }
  await pinContacts(x.contacts);
  const [nextRooms]=await Promise.all([
   x.rooms?.length?import('./groups.js').then(g=>g.inboxGroups(x.rooms,roomRows,me,crypt)):[],
   loadSnippets(x.contacts,cached),
   resolveNames(x.contacts,contacts,async(id,box)=>read((await crypt(me)).key,contactContext(me.id,id),box))
  ]);
  if(!ready)return;
  if(namesAtStart!==nameVersion){syncStamp='';sync.again=true;return}
  support.update(x.desk,user.id);
  readState.reconcile(x.contacts);readState.reconcile(nextRooms,'group/');
  roomRows=nextRooms;
  $('groups').classList.toggle('groupNews',!!x.groupNews);syncStamp=x.stamp||'';
  if(version===profileVersion&&!pendingEdits.length)me=x.me;else syncStamp='';
  const panel=content.querySelector('.alertSetup');
  if(panel&&panel.dataset.connected!==String(!!me.subscribed)+'/'+!!me.nativeAlerts)alertPanel(panel);
  for(const p of x.contacts)if(p.photo===null)p.photo=cachedPhotos.get(p.id)?.photo||'';
  const viewer=document.querySelector('.portrait[open]');
  if(viewer){
   const id=viewer.dataset.person,was=contacts.find(c=>c.id===id);
   if(was&&x.contacts.find(c=>c.id===id)?.photo!==was.photo)viewer.close();
  }
  loadingLook??=loadLook();contacts=x.contacts;calls=x.calls;updateNotices().catch(()=>{});finishRotations(x.rotations);deliveries?.flush();cacheDirectory().catch(()=>{});$('lock').hidden=!user.pin;
  if(lastBell&&contacts.some(p=>p.unread&&p.latest>lastBell)){
   lastInteraction=Date.now();
   const incoming=calls.some(c=>c.status==='ringing'&&c.caller!==me.id&&x.now-c.at<55000&&contacts.some(p=>p.id===c.peer&&!quiet(p)));
   if(!incoming&&contacts.some(p=>p.unread&&p.latest>lastBell&&p.preview?.author!==me.id&&!quiet(p)&&!p.silent))ding();
  }
  lastBell=x.now;
  phone.update(calls,contacts);
  if(peer){
   const p=contacts.find(c=>c.id===peer.id&&c.state==='friend');
   if(!p){document.querySelector('.studio[open]')?.close();if(modal.open)close();choose(null)}else{
    const renamed=peer.name!==p.name,hiddenChanged=peer.hiddenRevision!==p.hiddenRevision;
    peer=p;onRevision?.(p.revision);refreshPeer();
    if(renamed&&threadLoaded)renderRows();
    if(hiddenChanged){
     if(reply||editing)cancelReply();
     if(filter){
      const id=++ticket,items=await allRows(p,filter);
      if(ticket===id){rows=items;renderRows()}
     }else{
      ++ticket;rows=[];more=true;signature='';renderRows();await historyPage();
     }
    }else if(!filter){
     if(lastThreadCheck>=fastAt&&Date.now()-fastAt<400&&threadLoaded&&(!p.latest||rows.some(m=>m.at===p.latest)))await markVisible(p);
     else await historyPage();
    }
   }
  }
  appearance();renderList();
 }catch(e){if(ready){
   connection(true);retryDelay=Math.min(30000,(retryDelay||1200)*2);reconnectAt=Date.now()+retryDelay;
  }}
 finally{syncing=false;if(sync.again){sync.again=false;sync()}}
}
function poll(){
 clearTimeout(pollTimer);
 pollTimer=setTimeout(async()=>{
  if(ready&&(!document.hidden||phone.active)&&!locking){
   let expired=false;
   for(const p of contacts)if(p.snippet&&p.preview?.expires&&p.preview.expires<=Date.now()){clearSnippet(p);expired=true}
   if(expired)renderList();
   if(Date.now()-lastPurge>=60000){lastPurge=Date.now();purgeMedia(me.id).catch(()=>{})}
   if(peer&&filter!=='planned'&&rows.some(m=>m.expires&&m.expires<=Date.now())){
    rows=rows.filter(m=>!m.expires||m.expires>Date.now());signature='';renderRows();
   }
   const now=Date.now(),busy=now-lastInteraction<60000;
   const safety=contacts.some(p=>p.typing)?5000:phone.active?15000:busy?45000:900000;
   if(now>=reconnectAt&&(!updates.healthy()||offline||now-lastSnapshot>=safety))await sync();
  }
  poll();
 },Math.min(pollDelay(phone.active,!!peer,Date.now()-lastInteraction),
  nativeAlertsV2&&me?.nativeAlerts?8000:peer?1350:2400));
}

async function act(op,args,done=true){
 const r=await api(op,args);
 if(done)close();await sync();return r;
}
$('add').onclick=$('findUser').onclick=()=>addContact();
function addContact(invite){
 const f=el('form'),field=el('input'),out=el('div');
 field.placeholder='Exact username';field.autocomplete='off';field.required=true;field.setAttribute('aria-label','Username');
 field.autocapitalize='none';field.spellcheck=false;field.maxLength=25;
 const expected=invite?.fp;
 if(expected)field.readOnly=true;
 f.append(field,el('button','primary wide',t('Find contact')));
 field.oninput=()=>out.replaceChildren();
 f.onsubmit=async e=>{
  e.preventDefault();
  const handle=field.value.trim().replace(/^@/,'').toLowerCase();
  if(!inviteHandle('#add='+handle)){out.textContent=t('Enter a username with 3–24 letters, numbers or underscores.');return}
  if(handle===me.handle){out.textContent=t('That’s your own username.');return}
  const submit=f.querySelector('button');
  if(submit.disabled)return;
  submit.disabled=true;out.replaceChildren();
  let p;
  if(expected&&invite.handle!==handle){out.textContent=t('Security code does not match');submit.disabled=false;return}
  try{p=(await api('find',{handle,...(expected?{fingerprint:expected}:{})})).person}
  catch(error){out.textContent=error.status===409?t('Security code does not match'):error.status===429?t('Too many searches. Try again in a minute.'):t('Could not search. Check your connection and try again.');return}
  finally{submit.disabled=false}
  if(!f.isConnected||field.value.trim().replace(/^@/,'').toLowerCase()!==handle)return;
  if(!p){out.textContent=t('No matching user.');return}
  const c=contacts.find(x=>x.id===p.id);
  if(c&&isHidden(c)){out.textContent=t('No matching user.');return}
  if(expected){
   const vault=pins;
   try{
    if(p.handle!==handle||!p.pub||await fingerprint(p.pub)!==expected||c?.pub&&c.pub!==p.pub)throw Error();
    if(!f.isConnected||pins!==vault)return;
    await vault.bindInvite(p,expected);
   }catch{out.textContent=t('Security code does not match');return}
   if(!f.isConnected||pins!==vault)return;
   if(invite.camera){
    const mark=button('Confirm in-person scan',async()=>{
     if(pins!==vault||!mark.isConnected)return;
     mark.disabled=true;
     try{
      const verified=await vault.bindInvite(p,expected,true,true);
      if(!verified||pins!==vault)return;
      for(const x of [p,c,peer,...contacts])if(x?.id===p.id&&x.pub===p.pub)x.verified=true;
      mark.textContent=t('Verified');refreshPeer();syncStamp='';
     }catch{out.textContent=t('Security code does not match')}
    },'outline wide','shield');
    out.append(el('p','detail',t('Only confirm if @')+handle+' is here and showing My QR on their own device.'),mark);
   }
  }
  out.prepend(contactRow(p,'@'+p.handle,()=>contactInfo(c||p)));
  if(!c)out.append(button('Send contact request',async()=>{
   try{await act('request',{peer:p.id,...(expected?{fingerprint:expected}:{})});pages(1);toast('Request sent')}
   catch(e){if(expected&&e.status===409)out.textContent=t('Security code does not match');else report(e)}
  },'primary wide'));
 };
 const qr=el('div','qrTools');
 qr.append(button('Scan QR',scanFriend,'outline','qr'),button('My QR',shareCode,'outline','users'));
 open('Add contact',el('p','',t('Your username is @')+me.handle+'.'),f,out,qr,button('Share my contact link',shareContact,'plain wide','forward'));field.focus();
};
let protectedChats=new Set(),lockUnknown=false;
const access=p=>chatAccess(p.id,!!user?.pin,lockUnknown,protectedChats);
const isHidden=p=>access(p).hidden;
const isProtected=p=>access(p).locked;
function groupSeen(id,seq){
 readState.mark('group/'+id,seq);readState.reconcile(roomRows,'group/');renderList();
}
const toolContext=()=>({groupSeen,live:updates.healthy,icon,prepareText,clearDraftTranslation:draftTranslation.clear,translated,activePair,translationPanel,makeView,avatar,mediaNode,showAttachment,reportAbuse,el,button,encryptionMark,messageSheet,confirmRemoval,clearSelection,api,crypt,me,reviewKey,rotationIssues,contacts:contacts.filter(p=>!isHidden(p)),toast,open,cleanup:fn=>overlayCleanup=fn});
const nearbyTools=async()=> (await import('./nearby.js')).nearby({...toolContext(),me:{...me,pub:user.pub}});
async function scanFriend(){
 (await nearbyTools()).scanContact((handle,fp,camera)=>findHandle(handle,fp,camera));
}
async function shareCode(){return (await nearbyTools()).share()}
let groupPanel=null;
function drawGroups(list,query){
 if(groupPanel){
  groupPanel.query=query;
  groupPanel.view?.search(query);
  if(!modal.open)groupPanel.view?.refresh();
  return;
 }
 const panel=groupPanel={query};
 list.replaceChildren(el('p','detail',t('Loading groups…')));
 import('./groups.js').then(({groups})=>{
  if(panel!==groupPanel||page||tab!=='groups')return;
  panel.view=groups({...toolContext(),showGroups},'inline');
  list.replaceChildren(panel.view.root);
  panel.view.search(panel.query);panel.view.refresh(true,panel.go);
 }).catch(()=>{
  if(panel===groupPanel)list.replaceChildren(button('Retry loading groups',()=>{groupPanel=null;renderList()},'line'));
 });
}
function showGroups(go){
 if(peer&&innerWidth<=740)choose(null);
 if(modal.open)close();
 if(page)pages(0);
 $('filter').value='';
 groupPanel=null;switchList('groups');groupPanel.go=go;
}
async function openGroups(start){
 if(start==='create')return (await import('./groups.js')).groups({...toolContext(),showGroups},'create');
 if(page||tab!=='groups'||modal.open)return showGroups();
 switchList(0);
}
$('groups').onclick=()=>openGroups('list');
function verifyChat(done){
 const entry=field('App PIN','','password'),error=el('p','detail');
 entry.controlEl.inputMode='numeric';entry.controlEl.maxLength=12;
 const b=button('Unlock',async()=>{
  b.disabled=true;
  try{
   const stored=user.pin,{key}=await credentials(stored.salt,entry.controlEl.value);
   await read(key,'pin',stored.box);
   if(!b.isConnected)return;
   close();done();
  }catch{error.textContent=t('Incorrect PIN. Try again.')}
  finally{b.disabled=false}
 },'primary wide');
 entry.controlEl.onkeydown=e=>{if(e.key==='Enter'&&!b.disabled)b.click()};
 open('Locked chat',entry,error,b);entry.controlEl.focus();
}
async function changeHidden(p,hide){
 if(!user.pin){securitySettings();toast('Set an app PIN first. Then hold the chat and choose Hide chat.');return}
 if(lockUnknown)return toast('Reopen Heshlynk to load your chat locks.');
 const next=new Set(protectedChats);
 if(hide)next.add('hide:'+p.id);else next.delete('hide:'+p.id);
 await personal('chat-locks',[...next]);protectedChats=next;syncStamp='';
 if(hide&&peer?.id===p.id)choose(null);
 close();renderList();toast(hide?'Hidden on this device. Find it under ⋮ → Hidden chats.':'Chat restored');
}
function hideChat(p){
 if(!user.pin)return changeHidden(p,true);
 verifyChat(()=>changeHidden(p,true));
}
function hiddenChats(){
 if(!user.pin){securitySettings();toast('Set an app PIN, then hold a chat to hide it.');return}
 verifyChat(()=>{
  if(lockUnknown)return toast('Chat locks could not be loaded. Reopen Heshlynk.');
  const hidden=contacts.filter(p=>p.state==='friend'&&isHidden(p));
  const items=hidden.map(p=>{
   const row=el('div','hiddenRow');
   row.append(contactRow(p,'Open chat',()=>{close();choose(p,true)}),button('Unhide',()=>changeHidden(p,false),'plain'));
   return row;
  });
  open('Hidden chats',el('p','detail',items.length?t('Hidden on this device. Calls and notifications can still arrive.'):t('Hold a chat and choose Hide chat to move it here.')),...items);
 });
}
async function toggleChatLock(p){
 if(!user.pin){securitySettings();toast('Set an app PIN first, then long-press this chat to lock it.');return}
 const change=async()=>{
  const next=new Set(protectedChats);
  if(isHidden(p))return toast('Unhide this chat before removing its lock.');
  if(next.has(p.id))next.delete(p.id);else next.add(p.id);
  await personal('chat-locks',[...next]);protectedChats=next;syncStamp='';
  if(peer?.id===p.id)choose(null);
  close();renderList();toast(next.has(p.id)?'Chat locked on this device':'Chat unlocked');
 };
 if(lockUnknown)return toast('Unable to read locks. Reopen the app.');
 if(isProtected(p))return verifyChat(change);
 await change();
}
// Store only list labels, contact IDs and flags in the account's encrypted device store.
async function saveBook(next,view=tab,notice=''){
 if(bookError)return toast('Saved lists are unavailable. Reopen the app and try again.');
 if(savingBook)return;
 savingBook=true;
 const panel=content.firstElementChild;
 try{
  await personal('inbox-lists',next);book=next;
  if(modal.open&&panel===content.firstElementChild){
   close();if(view!==tab)switchList(view);else renderList();
   if(notice)toast(notice);
  }else renderList();
 }catch{toast('Could not save your lists on this device.')}
 finally{savingBook=false}
}
function showLists(){
 const grid=el('div','filterGrid'),mine=el('div','savedLists');
 function option(index,name,ico,area){
  const select=button('',()=>{close();switchList(index)},'listOption',ico);
  select.setAttribute('aria-pressed',String(index===tab));
  select.append(el('span','',name),el('small','',contacts.filter(p=>inView(p,index)).length));
  area.append(select);
 }
 for(const i of [4,5,2,3,6,0])option(i,...filters[i],grid);
 for(const l of book.lists)option(l.id,l.name,'folder',mine);
 open('Chat lists',grid,el('h3','listHeading',t('My lists')),mine,
  button('New list',()=>editList(null,null,showLists),'outline wide','plus'),
  el('p','detail',t('Custom lists and Reply later stay on this device. Archived chats appear only in Archived.')));
}
function editList(list,include,back){
 const name=field('List name',list?.name||''),members=new Set(list?.members||[]),panel=el('div','memberPicker');
 name.controlEl.maxLength=28;name.controlEl.placeholder='Family, college, friends…';
 if(include)members.add(include.id);
 for(const p of contacts.filter(p=>p.state==='friend'&&!p.archived&&!isHidden(p))){
  const row=toggle('',members.has(p.id),checked=>checked?members.add(p.id):members.delete(p.id));
  row.prepend(nameBox(p,'@'+p.handle));panel.append(row);
 }
 if(!panel.childElementCount)panel.append(el('p','detail',t('You can add chats from your inbox later.')));
 const save=button('Save list',()=>{
  const id=list?.id||crypto.randomUUID();
  try{
   const next=updateList(book,id,name.controlEl.value,members);
   saveBook(next,include?tab:id,'List saved');
  }catch(e){toast(e.message);name.controlEl.focus()}
 },'primary wide');
 const remove=button('Delete list',()=>confirmIt('Delete list?','Your contacts and messages will stay in place.',async()=>{
  await saveBook({...book,lists:book.lists.filter(l=>l.id!==list.id)},tab===list.id?0:tab);
 }),'danger wide');
 open(list?'Edit list':'New list',name,panel,save,...(list?[remove]:[]));
 modal.listBack=back;
 if(!list)name.controlEl.focus();
}
function assignLists(p){
 if(!book.lists.length)return editList(null,p);
 const panel=el('div','memberPicker');
 let lists=book.lists.slice();
 lists.forEach((l,i)=>panel.append(toggle(l.name,l.members.includes(p.id),on=>{
  if(on!==lists[i].members.includes(p.id))lists[i]={...l,members:toggleMember(lists[i].members,p.id)};
 })));
 open('Lists for '+p.name,panel,button('Save',()=>saveBook({...book,lists},tab,'Lists updated'),'primary wide'),
  button('New list',()=>editList(null,p,()=>assignLists(p)),'plain wide','plus'));
}
function quickActions(p,verified=false){
 if(isProtected(p)&&!verified&&peer?.id!==p.id)return verifyChat(()=>quickActions(p,true));
 const toggle=(label,key,ico)=>button(label,async()=>{
  await api('side',{peer:p.id,key,value:!p[key]});
  close();if(key==='archived'&&peer?.id===p.id)choose(null);
  syncStamp='';sync();
 },'line',ico);
 const later=book.later.includes(p.id);
 open(p.name,toggle(p.favorite?'Unpin from top':'Pin to top','favorite','favorite'),
  editNameAction(p),
  ...(!p.archived?[
   button(later?'Clear reply flag':'Reply later',()=>saveBook({...book,later:toggleMember(book.later,p.id)},tab,later?'Reply flag cleared':'Saved in Lists · Reply later'),'line','clock'),
   button('Organize in lists',()=>assignLists(p),'line','folder')]:[]),
  toggle(p.archived?'Unarchive chat':'Archive chat','archived','archive'),
  toggle(p.muted?'Unmute chat':'Mute chat','muted','bell'),
  button(isProtected(p)?'Remove chat lock':'Lock chat on device',()=>toggleChatLock(p),'line','lock'),
  button('Hide chat',()=>hideChat(p),'line','concealed'),
  button('Contact details',()=>contactInfo(p,verified),'line','users'));
}
{
 const list=$('list');let hold,suppress=0;
 const cancel=()=>{clearTimeout(hold?.timer);hold=null};
 const target=e=>contacts.find(p=>p.state==='friend'&&p.id===e.target.closest('.contact')?.dataset.person);
 function show(p){cancel();if(suppress>Date.now())return;suppress=Date.now()+850;quickActions(p)}
 list.addEventListener('contextmenu',e=>{const p=target(e);if(p){e.preventDefault();show(p)}});
 list.addEventListener('pointerdown',e=>{
  cancel();const p=target(e);if(!p||!e.isPrimary||e.button!==0)return;
  hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>show(p),480)};
 });
 list.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)cancel()});
 for(const type of ['pointerup','pointercancel','scroll','pointerleave'])list.addEventListener(type,cancel);
 list.addEventListener('click',e=>{if(Date.now()<suppress){e.stopImmediatePropagation();e.preventDefault()}},true);
 list.addEventListener('keydown',e=>{const p=target(e);if(p&&e.shiftKey&&e.key==='F10'){e.preventDefault();show(p)}});
}
function editNameAction(p){
 return button('Edit contact name',()=>editContactName(p),'line','ink');
}
function editContactName(person){
 const p=contacts.find(c=>c.id===person.id&&c.state==='friend');
 if(!p)return toast('Contact unavailable.');
 const original=p.profileName||p.name,previous=p.savedName||'';
 const fieldName=field('Name for this contact',p.name),input=fieldName.controlEl;
 input.maxLength=48;input.enterKeyHint='done';input.dir='auto';
 const form=el('form','renameContact'),error=el('p','detail');error.setAttribute('role','alert');
 const save=button('Save name',null,'primary wide');save.type='submit';
 const reset=button('Use profile name',()=>commit(''),'plain wide');
 reset.hidden=!p.profileName&&!previous;
 const cancel=button('Cancel',close,'plain wide');
 async function commit(name){
  if(save.disabled)return;
  if(offline||!navigator.onLine){error.textContent=t('Reconnect to save this contact name.');return}
  error.textContent='';save.disabled=reset.disabled=input.disabled=true;
  try{
   const box=name?await seal((await crypt(me)).key,contactContext(me.id,p.id),name):'';
   const result=await api('contactName',{peer:p.id,box,previous});
   if(!result.saved)throw Error('Could not save this name. Try again.');
   nameVersion++;syncStamp='';
   const current=contacts.find(c=>c.id===p.id&&c.state==='friend');
   if(current){
    const profile=current.profileName||current.name;
    current.profileName=name?profile:undefined;current.name=name||profile;
    current.savedName=box;delete current.nameError;
    if(peer?.id===current.id){peer=current;refreshPeer();if(threadLoaded)renderRows()}
    renderList();cacheDirectory().catch(()=>{});
   }
   if(form.isConnected){close();toast(name?'Contact name saved':'Profile name restored')}
   sync();
  }catch(e){
   if(e.status===409){syncStamp='';sync()}
   error.textContent=e.message||t('Could not save this name. Try again.');
  }finally{save.disabled=reset.disabled=input.disabled=false}
 }
 form.onsubmit=e=>{
  e.preventDefault();const name=cleanName(input.value);
  if(!name){error.textContent=t('Enter a name.');input.focus();return}
  commit(name===original?'':name);
 };
 form.append(fieldName,error,save,reset,cancel);
 open('Edit contact name',el('strong','',original+' · @'+p.handle),
  el('p','detail',t('Only you see this name. It syncs across your devices.')),form);
 input.focus();input.select();
}
function reportAbuse(kind,target,label,message){
 const note=field('Note (optional)','','textarea');note.controlEl.maxLength=500;
 const reason=picker('Reason',{'':'Choose',spam:'Spam',harassment:'Harassment',impersonation:'Impersonation',scam:'Scam',unsafe:'Unsafe content',other:'Other'},'',()=>{});
 const block=toggle('Also block',false,()=>{}),attach=toggle('Attach this message. The Heshlynk owner will be able to read it.',false,()=>{});
 const send=button('Send report',async()=>{
  const choice=reason.querySelector('select').value;
  if(!choice)return toast('Choose a reason');
  send.disabled=true;
  try{
   await api('report',reportPayload(kind,target,choice,note.controlEl.value,block.querySelector('input').checked,message,attach.querySelector('input').checked));
   if(send.isConnected)close();
   toast('Report sent');syncStamp='';sync();
  }catch(e){send.disabled=false;report(e)}
 },'primary wide');
 open('Report',el('h3','',label),reason,note,el('p','detail',t('The Heshlynk owner receives your account ID, reason and note.')),
  ...(message?[el('blockquote','reportPreview',message.text),attach]:[el('p','detail',t('No messages included. To attach one, choose Report on a received text.'))]),
  ...(kind==='user'?[block]:[]),send);
}
function verifiedBadge(){
 const badge=el('span','verifiedBadge',t('Verified'));icon(badge,'shield');return badge;
}
function contactInfo(p,verified=false){
 const id=p.id;
 if(p.state==='friend'&&isProtected(p)&&peer?.id!==id&&!verified)return verifyChat(()=>contactInfo(p,true));
 const items=[avatar(p),el('strong','','@'+p.handle),el('p','',p.bio||'')];
 if(p.photo)items.push(button('View profile photo',()=>showPortrait(p,p.photo),'line','photo'));
 if(p.state==='received')items.push(button('Accept',async()=>{await act('respond',{peer:id,accept:true});pages(0)},'primary'),button('Decline',()=>act('respond',{peer:id})));
 if(p.state==='sent')items.push(button('Cancel request',()=>act('respond',{peer:id})));
 if(p.state==='friend'){
  const hero=el('section','friendHero'),actions=el('div','friendActions');
  const photo=avatar(p);
  if(p.photo){
   const view=button('',()=>showPortrait(p,p.photo),'portraitButton');
   view.setAttribute('aria-label','View profile photo');view.append(photo);hero.append(view);
  }else hero.append(photo);
  hero.append(el('h3','',p.name),el('p','detail','@'+p.handle));
  if(p.verified&&!pins.issue(id))hero.append(verifiedBadge());
  const activity=presence(p,offline,stamp);
  if(activity)hero.append(el('small',p.online?'nowOnline':'',activity));
  if(p.mood)hero.append(el('span','profileMood',p.mood));
  const current=()=>contacts.find(c=>c.id===id&&c.state==='friend');
  const go=action=>{const person=current();if(!person)return toast('Contact unavailable.');close();action(person)};
  const mute=button(p.muted?'Unmute':'Mute',async()=>{
   if(mute.disabled)return;
   const person=current();if(!person)return;
   mute.disabled=true;
   try{
    const value=!person.muted;
    await api('side',{peer:id,key:'muted',value});
    person.muted=value;mute.replaceChildren(document.createTextNode(value?'Unmute':'Mute'));icon(mute,'bell');
    mute.setAttribute('aria-pressed',String(value));syncStamp='';sync();
   }finally{mute.disabled=false}
  },'friendAction','bell');
  mute.setAttribute('aria-pressed',String(!!p.muted));
  actions.append(button('Message',()=>go(person=>{if(peer?.id!==id)choose(person,true);$('draft').focus()}),'friendAction','chat'),
   button('Audio',()=>go(person=>phone.start(person,false)),'friendAction','phone'),
   button('Video',()=>go(person=>phone.start(person,true)),'friendAction','video'),mute);
  items.splice(0,items.length,hero,actions);
  if(p.bio)items.push(el('p','friendBio',p.bio));
  if(p.profileName)items.push(el('p','detail',t('Profile name · ')+p.profileName));
  items.push(editNameAction(p));
  if(!isHidden(p))items.push(button(isProtected(p)?'Remove chat lock':'Lock chat on device',()=>toggleChatLock(p),'line','lock'),button('Hide chat',()=>hideChat(p),'line','concealed'));
  const details=el('details','friendSafety'),code=el('p','code');
  details.append(el('summary','',t('Compare security code')),el('p','detail',t('Compare this safety code with your contact on another channel.')),code);
  crypt(p).then(x=>code.textContent=x.code).catch(()=>code.textContent=t('Code unavailable.'));
  if(!p.verified||pins.issue(id))details.append(button('Scan QR in person',scanFriend,'outline wide','qr'));
  items.push(details);
 }
 items.push(button('Report',()=>reportAbuse('user',id,p.name),'line','shield'));
 items.push(button('Block contact',()=>confirmIt('Block '+p.name+'?','This stops messages and calls. Scheduled messages between you will be cancelled.',async()=>{await api('block',{peer:id,on:true});await sync()}),'danger wide'));
 open(p.state==='friend'?'Contact details':p.name,...items);
}
$('person').onclick=()=>contactInfo(peer);
let signature='',ticket=0;
let threadLoaded=false,unreadCount=0,unreadStart;
let searchKind='all',searchLimit=60,searchRunning=false;
function searchControls(){
 const panel=$('searchKinds');
 const options=[['all','All'],['photos','Photos'],['links','Links'],['voice','Voice'],['files','Files'],['saved','Saved']];
 panel.replaceChildren(...options.map(([kind,label])=>{
  const option=button(label,()=>{
   searchKind=kind;searchLimit=60;
   for(const choice of panel.children)choice.setAttribute('aria-pressed',String(choice===option));
   option.scrollIntoView({inline:'nearest',block:'nearest'});renderRows();reveal(log,'tab');
  },'plain');
  option.setAttribute('aria-pressed',String(kind===searchKind));return option;
 }));
 panel.scrollLeft=0;
}
function choose(p,verified=false){
 emojis.close();
 clearSelection();
 if(p&&isProtected(p)&&!verified)return verifyChat(()=>choose(p,true));
 if(!p&&peer&&!filter&&threadLoaded&&!locking&&!isProtected(peer)&&!isHidden(peer)&&!document.hidden){
  markVisible(peer);warm.remember(peer,rows,Date.now());
 }
 if(p){queueMicrotask(armBack);lastInteraction=Date.now()}
 releaseVoice(log);
 unreadCount=p?.unread||0;unreadStart=undefined;$('searchStrip').hidden=true;searchRunning=false;
 threadLoaded=false;unseen=0;$('latest').hidden=true;confirmed.clear();outgoingMotion.clear();
 if(peer&&!editing)drafts.set(peer.id,$('draft').value);
 draftTranslation.clear();directView?.close();directView=p?makeView(log,linked):null;
 cancelRecording();ticket++;rows=[];peer=p;filter='';signature='';more=true;
 log.replaceChildren();$('bar').hidden=true;$('query').value='';
 $('room').hidden=!p;$('welcome').hidden=!!p;main.classList.toggle('focus',!!p);
 typingAt=0;cancelReply();$('draft').value=drafts.get(p?.id)||'';compose();renderList();appearance();
 applyLook();
 reveal(p?$('room'):innerWidth<=740?document.querySelector('aside'):$('welcome'),'chat',p?1:-1);
 if(p){
  refreshPeer();drawQueue();
  const recent=!isProtected(p)&&!isHidden(p)&&!pins.issue(p.id)&&warm.take(p,Date.now());
  if(recent){rows=recent;more=rows.length===36;renderRows();log.scrollTop=log.scrollHeight}
  if(!offline)historyPage().catch(()=>connection(true));if(innerWidth>740)$('draft').focus()
 }
}
$('back').onclick=()=>choose(null);
const side=(key,value)=>api('side',{peer:peer.id,key,value});
const context=m=>'letter/'+m.author;
const summary=m=>m.onceonly&&m.viewed?'Opened':m.data.type?.startsWith('audio/')?'Voice message':m.data.text||m.data.name||'File';
async function fetchPage(p,cursor,mode='',stamp,timeline=false){
 const res=await api('history',{peer:p.id,stamp,timeline,before:cursor?.at,prev:cursor?.id,mode,ranges:mode==='memories'?anniversaries(new Date()):undefined});
 if(res.unchanged)return null;
 const {data}=res;
 const decrypt=await pins.reader(p);
 const known=new Map((cursor?[]:rows).map(m=>[m.id,m]));
 const items=await Promise.all(data.map(async m=>{
  if(m.caller)return m;
  stampDelivery(m,res.now);
  const old=known.get(m.id);
  if(old&&old.body===m.body){m.data=old.data;m.unreadable=old.unreadable;return m}
  try{m.data=await decrypt(context(m),m.body);if(!m.data||typeof m.data!=='object'||!['text','name','reply','type','ref'].every(k=>m.data[k]===undefined||typeof m.data[k]==='string')||(m.data.tasks&&(!Array.isArray(m.data.tasks)||!m.data.tasks.every(t=>typeof t==='string'))))throw Error()}
  catch{m.unreadable=true;m.data={text:'Unable to decrypt this message.'}}
  return m;
 }));
 items.stamp=res.stamp;return items;
}
async function allRows(p,mode='',timeline=false){
 let cursor,items=[];
 do{
  const a=await fetchPage(p,cursor,mode,undefined,timeline);items.push(...a);cursor=a.at(-1);
  if(a.length<36)break;
 }while(cursor);
 return items;
}
let fetching=false,refreshPending=false;
async function markVisible(p){
 if(!p.unread||peer?.id!==p.id||pins.issue(p.id))return;
 const at=visibleReceipt(rows,me.id,{
  covered:!!(emojis.open||phone.expanded||document.hidden||!document.hasFocus()||locking||document.querySelector('dialog[open]')||document.documentElement.hasAttribute('data-covered')),
  filtered:!!filter,height:log.clientHeight,bottom:log.scrollHeight-log.scrollTop-log.clientHeight
 });
 if(!at||p.latest>at&&!rows.some(m=>m.at===p.latest))return;
 const mark=Math.max(at,p.latest||0),was=p.unread;
 readState.mark(p.id,mark);p.unread=0;readState.reconcile(contacts);renderList();
 api('side',{peer:p.id,key:'opened',value:at},AbortSignal.timeout(9000)).catch(()=>{
  readState.undo(p.id,mark);
  if(!ready||locking)return;
  const current=contacts.find(c=>c.id===p.id);
  if(current&&current.latest<=mark){current.unread=was;renderList()}
  syncStamp='';setTimeout(wakeInbox,1600);
 });
}
function visibleNow(){if(peer&&threadLoaded&&ready&&!locking)markVisible(peer)}
window.addEventListener('focus',visibleNow);
modal.addEventListener('close',visibleNow);
async function historyPage(older=false){
 if(!peer||filter||offline||pins.issue(peer.id))return;
 if(fetching){if(!older)refreshPending=true;return}
 const p=peer,id=ticket;
 fetching=true;
 try{
  const started=Date.now();
  const markers='.'+p.read+'.'+p.got;
  const compare=signature.endsWith(markers)&&!rows.some(m=>m.expires&&m.expires<=Date.now())?signature.slice(0,-markers.length):'';
  const a=await fetchPage(p,older?rows.at(-1):null,'',older?undefined:compare,true);
  if(id!==ticket||p.id!==peer?.id||filter)return;
  if(!older)lastThreadCheck=started;
  if(!a){
   await markVisible(p);
   return;
  }
  const sig=(a.stamp||JSON.stringify(a.map(m=>[m.id,m.body,m.ra,m.rb,m.saved,m.pinned,m.flags])))+markers;
  if(!older&&sig===signature&&!rows.some(m=>m.expires&&m.expires<=Date.now())){await markVisible(p);return}
  const initial=!threadLoaded&&!older;
  const fresh=older||initial?null:arrivals(rows,a);
  threadLoaded=true;
  if(older){more=a.length===36;rows.push(...a)}
  else{
   const end=a.at(-1);
   const extra=a.length===36?rows.filter(m=>m.at<end.at||m.at===end.at&&(!!m.caller===!!end.caller?m.id<end.id:!!m.caller)):[];
   if(!extra.length)more=a.length===36;
   rows=a.concat(extra);signature=sig;
  }
  rows=rows.filter(x=>!x.expires||x.expires>Date.now());
  if(!older)for(const [nonce,sent] of confirmed)if(a.some(m=>!m.caller&&m.id>=sent.id))confirmed.delete(nonce);
  if(initial||older&&!unreadStart)unreadStart=firstUnread(rows,me.id,unreadCount);
  renderRows(older,fresh);
  if(initial){
   const marker=log.querySelector('.unreadBreak');
   if(marker&&log.scrollHeight>log.clientHeight)log.scrollTop+=marker.getBoundingClientRect().top-log.getBoundingClientRect().top-12;
   else if(!marker&&unreadCount&&more)log.scrollTop=0;
   revealThread(log);
  }
  await markVisible(p);
 }finally{
  fetching=false;
  const follow=refreshPending||ticket!==id;refreshPending=false;
  if(follow&&peer&&!filter&&!offline)historyPage().catch(()=>connection(true));
 }
}
function writeMoment(){
 const note=field('Share a song, a quote or a thought','','textarea');
 note.controlEl.maxLength=500;note.controlEl.placeholder='What do you want to remember?';
 open('New moment',note,button('Share moment',()=>{
  const text=note.controlEl.value.trim();
  if(text)transmit({text},{moment:true});else note.controlEl.focus();
 },'primary wide','moment'));
 note.controlEl.focus();
}
function showMoment(message,controls=[]){
 if(message.expires&&message.expires<=Date.now()){close();toast('This moment expired.');return}
 const card=el('article','momentCard'),author=message.author===me.id?me:peer;
 card.append(avatar(author),el('strong','',author.name),el('small','',day(message.at)+' · '+time(message.at)),linked(el('p','body',summary(message))));
 open('Moment',card,...controls,button('Close moment',close,'outline wide','x'));
 if(message.expires){
  const timer=setTimeout(()=>{if(card.isConnected)close()},Math.max(0,message.expires-Date.now()));
  overlayCleanup=()=>clearTimeout(timer);
 }
}
async function moments(){
 const person=peer,id=ticket,list=[],next=button('Older',()=>show(index+1)),previous=button('Newer',()=>show(index-1));
 const nav=el('div','momentNav'),add=button('Share a moment',writeMoment,'primary wide','plus');
 nav.append(previous,next);
 let index=0,end=false;
 async function show(target){
  if(target<0||ticket!==id)return;
  if(target>=list.length&&!end){
   const loading=el('p','',t('Loading moments…'));
   open('Moments',add,loading);
   try{
    const items=await fetchPage(person,list.at(-1),'moments');
    if(!loading.isConnected||ticket!==id||!modal.open)return;
    list.push(...items);end=items.length<36;
   }catch(e){
    if(loading.isConnected)loading.textContent=t('Reconnect to see past moments.');
    return;
   }
  }
  if(!list.length)return open('Moments',el('p','',t('Share a song, a quote or a thought with ')+person.name+'.'),add);
  index=Math.min(target,list.length-1);previous.disabled=index===0;next.disabled=end&&index===list.length-1;
  showMoment(list[index],list.length>1?[nav,add]:[add]);
 }
 await show(0);
}
function showCall(row){
 const info=callDetails(row,me.id);
 const tile=el('article','callEvent'+(info.mine?' outgoing':'')+(info.missed?' missed':''));
 const badge=info.live?el('span','callBadge'):button('',()=>phone.start(peer,!!row.video),'callBadge redial');
 icon(badge,row.video?'video':'phone');
 if(!info.live){
  badge.title=t(info.mine?'Call again':'Call back')+' · '+info.kind+' · '+peer.name;
  badge.setAttribute('aria-label',badge.title);
 }
 const details=el('div','callDetails');
 const title=el('strong','',info.kind);
 const sub=el('small','',info.direction+' · '+info.status);
 details.append(title,sub);
 const top=el('div','callOverview');top.append(badge,details,el('time','',time(row.at)));tile.append(top);
 return tile;
}
function updateJump(){
 const hidden=!!filter||log.scrollHeight-log.clientHeight-log.scrollTop<175;
 $('latest').hidden=hidden;
 const label=$('latest').querySelector('span');
 const text=!hidden&&unseen?unseen+(language==='id'?' baru':' new'):'';
 if(label.textContent!==text)label.textContent=text;
 if(hidden)unseen=0;
}
let unseen=0;
keepComposerFocus($('latest'),$('draft'));
$('latest').onclick=()=>{
 log.scrollTo({top:log.scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.hasAttribute('data-still')?'instant':'smooth'});
};
watchThread(log,()=>!!peer&&!filter,updateJump);
let scrollFrame;
log.onscroll=()=>{
 visibleNow();
 if(scrollFrame)return;
 scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;updateJump();if(!filter&&more&&rows.length&&log.scrollTop<40)historyPage(true).catch(report)});
};
let quoteSession;
function renderQuotes(){
 const p=peer,id=ticket,known=new Map(rows.map(m=>[m.id,m]));
 if(quoteSession?.id!==id)quoteSession={id,load:quoteLoader(async(target,at)=>{
  if(id!==ticket)return;
  // Seek just past the exact timestamp and id, even for scheduled messages.
  const {data}=await api('history',{peer:p.id,before:at,prev:target+1});
  const m=data.find(r=>r.id===target);
  if(!m||id!==ticket)return;
  m.data=await pins.openLetter(p,context(m),m.body);
  return m;
 })};
 for(const block of log.querySelectorAll('.replyCopy')){
  const m=known.get(Number(block.closest('article').dataset.letter));
  if(!m)continue;
  const original=known.get(m.data.replyId);
  if(block.loaded&&block.original===original)continue;
  block.loaded=true;block.original=original;
  directQuote(m,known,quoteSession.load,me,p,summary).catch(()=>null).then(result=>{
   if(ticket!==id||!block.isConnected||block.original!==original)return;
   const near=log.scrollHeight-log.scrollTop-log.clientHeight<60;
   paintQuote(block,result,el,log,m.data.replyId);
   if(near&&!filter)log.scrollTop=log.scrollHeight;
  });
 }
}
function renderRows(older=false,fresh){
 const translatePair=peer&&activePair(directScope(peer.id));
 const dist=log.scrollHeight-log.scrollTop,near=dist-log.clientHeight<110;
 const frag=[],existing=new Map([...log.querySelectorAll('article[data-letter]')].map(node=>[node.dataset.letter,node]));
 const now=Date.now(),query=$('query').value.toLowerCase();
 let prev='';
 if(filter==='memories'){
  const strip=el('section','keepsake memoryHead');
  strip.append(el('strong','',t('On this day')),el('span','',new Date().toLocaleDateString(uiLocale,{day:'numeric',month:'long'})+' · '+peer.name));
  frag.push(strip);
 }
 if(!filter&&more)frag.push(button(!unreadStart&&unreadCount>rows.filter(m=>!m.caller&&m.author!==me.id).length?'Load earlier unread messages':'Load earlier messages',()=>historyPage(true),'center plain'));
 const voices=new Map([...log.querySelectorAll('.voiceStrip')].map(node=>[node.closest('article').dataset.letter,node]));
 const matches=filter?rows.filter(m=>searchMatch(m,filter==='search'?searchKind:'all',query.trim(),summary)):rows;
 const list=filter==='search'?matches.slice(0,searchLimit):matches;
 if(filter==='search'){
  $('matchCount').textContent=matches.length+' '+(matches.length===1?'match':'matches')+(searchRunning?' · Searching…':'');
  if(list.length<matches.length)frag.push(button('Show earlier matches',()=>{searchLimit+=60;renderRows(true)},'center plain'));
 }
 if(!list.length)frag.push(el('p','empty',filter==='memories'&&!$('query').value?t('Nothing from this date in earlier years yet. Come back another day.'):filter==='search'&&searchRunning?t('Looking through earlier messages…'):filter?t('No matching messages'):t('Start the conversation with ')+peer.name+'.'));
 const recent=near&&!older&&!filter?new Set(list.slice(0,5).map(m=>m.id)):null;
 for(const m of [...list].reverse()){
  if(day(m.at)!==prev){prev=day(m.at);frag.push(chatDate(el,m.at,now))}
  if(m.caller){frag.push(showCall(m));continue}
  if(!filter&&m.id===unreadStart)frag.push(el('span','unreadBreak',t('New messages')));
  const mine=m.author===me.id,stampKey=rowStamp(m,peer,mine,filter,now),old=existing.get(String(m.id));
  if(old&&unchanged(old.renderStamp,stampKey)){voices.delete(String(m.id));frag.push(old);continue}
  const b=el('article','bubble'+(mine?' mine':''));b.renderStamp=stampKey;
  b.dataset.letter=m.id;b.letter=m;
  const d=m.data;
  if(mine&&outgoingMotion.has(m.nonce)){
   queueArrival(b,m.nonce);outgoingMotion.delete(m.nonce);
  }else if(recent?.has(m.id)&&fresh?.has(m.id))arrive(b,mine);
  b.setAttribute('aria-label',mine?'You':peer.name);
  if(d.forwarded===true)b.append(el('small','tag',t('Forwarded')));
  if(m.pinned||m.saved)b.append(el('small','tag',[m.pinned?'Pinned':'',m.saved?'Saved':''].filter(Boolean).join(' · ')));
  if(Number.isSafeInteger(d.capsule)){
   b.classList.add('letterCard');
   b.append(el('small','tag',(filter==='planned'?t('Time capsule · Opens ')+day(m.at):t('Time capsule · Written ')+day(d.capsule))));
  }
  if((d.replyId!==undefined||d.reply)&&!m.moment)b.append(el('blockquote','replyCopy',unavailable));
  if(m.moment){
   b.classList.add('momentBubble');
   b.append(button('View moment',()=>showMoment(m,[button('Browse moments',moments,'plain wide')]),'viewMoment','moment'));
  }else if(typeof d.game==='string'&&/^[a-zA-Z0-9_-]{15,50}$/.test(d.game)){
   if(d.relay===2){
    b.append(el('strong','','Ink Relay'),el('span','relayInvite',Number(d.rounds)+(d.rounds===1?' round · ':' rounds · ')+Number(d.seconds)+'s per drawing'),
     button('Open match',()=>playMatch(d.game).catch(report),'outline wide','ink'));
   }else b.append(el('strong','','Ink Relay'),button(mine?'Return to drawing':'Guess the sketch',()=>playInk(d.game),'outline wide','ink'));
  }else if(d.text){
   const body=linked(el('div','body',d.text));b.append(body);if(!m.unreadable)directView?.show(body,d,mine,translatePair,m);
  }
  if(Array.isArray(d.tasks))d.tasks.slice(0,10).forEach((task,i)=>{
   const check=button(task,async()=>{await api('check',{id:m.id,peer:peer.id,bit:i});await reloadMessages()},'task');
   check.setAttribute('aria-pressed',!!(m.flags&(1<<i)));b.append(check);
  });
  if(m.media){
   const slot=el('div','attachment');
   const retained=voices.get(String(m.id));
   if(retained){b.append(retained);voices.delete(String(m.id))}
   else{b.append(slot);mediaButton(slot,m,peer)}
  }
  const ticks=mine&&m.at<=Date.now()?(m.deliveredAt||peer.got>=m.at)?'✓✓':'✓':'';
  const meta=el('small','meta',(m.edited?t('edited')+' · ':'')+(m.expires?(language==='id'?'kedaluwarsa ':'expires ')+stamp(m.expires)+' · ':'')+time(m.at));
  if(ticks){const s=el('span',peer.read>=m.at?'read':'',ticks);s.title=peer.read>=m.at?'Read':ticks.length>1?'Delivered':'Sent';meta.append(s);
   if(old&&recent?.has(m.id)&&old.querySelector('.meta span')?.title!==s.title)reveal(s,'tick');
  }
  if(m.ra||m.rb){
   const reactions=el('div','messageReaction',m.ra+' '+m.rb);
   b.append(reactions);
   if(old&&old.querySelector('.messageReaction')?.textContent!==reactions.textContent)reveal(reactions,'tick');
  }
  const menu=button('',()=>messageActions(m),'msgMenu','more');
  menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-label','Message actions');b.append(meta,menu);frag.push(b);
 }
 const scroll=log.scrollTop;
 if(!near&&!filter&&fresh)unseen+=list.filter(m=>fresh.has(m.id)&&m.author!==me.id).length;
 for(const unused of voices.values())unused.dispose();
 reconcile(log,frag);renderQuotes();drawQueue();paintSelection();
 if(older)log.scrollTop=log.scrollHeight-dist;
 else if(filter==='memories')log.scrollTop=0;else if(near||filter)log.scrollTop=log.scrollHeight;else log.scrollTop=scroll;
 updateJump();
}
async function reloadMessages(){
 if(filter){
  const id=++ticket,items=await allRows(peer,filter);
  if(id===ticket){rows=items;renderRows()}
  return;
 }
 const n=rows.length;signature='';
 if(n>36){
  const p=peer,id=++ticket,a=await allRows(p,'',true);
  if(ticket!==id)return;const fresh=arrivals(rows,a);rows=a;more=false;renderRows(false,fresh);
 }else await historyPage();
}
async function view(mode){
 clearSelection();
 releaseVoice(log);
 close();threadLoaded=false;const id=++ticket;filter=mode;signature='';
 searchKind='all';searchLimit=60;searchRunning=mode==='search';$('searchStrip').hidden=!searchRunning;
 if(searchRunning){searchControls();$('matchCount').textContent=t('Searching…')}
 $('latest').hidden=true;$('bar').hidden=!mode;$('query').value='';
 $('query').placeholder={saved:'Saved messages',pinned:'Pinned messages',planned:'Scheduled messages',memories:'Search on this day',search:'Search all messages'}[mode]||'Search';
 releaseVoice(log);rows=[];log.replaceChildren(el('p','empty',t('Loading…')));
 if(!mode){log.replaceChildren();drawQueue();if(!offline)return historyPage();return}
 if(mode==='search')$('query').focus();
 try{
  if(mode==='search'){
   const person=peer;
   let painted=false,last=0;
   await searchPages(cursor=>fetchPage(person,cursor,mode),()=>ticket===id,(batch,more)=>{
    rows.push(...batch);searchRunning=more;
    if(!painted||!more||performance.now()-last>450){
     const keep=painted&&log.scrollHeight-log.scrollTop-log.clientHeight>50;
     renderRows(keep);last=performance.now();
     if(!painted)reveal(log,'page');
     painted=true;
    }
   });
   return;
  }
  const items=await allRows(peer,mode);
  if(id===ticket){rows=items;renderRows();reveal(log,'page')}
 }catch(e){
  if(id!==ticket)return;
  searchRunning=false;
  if(mode==='search')$('matchCount').textContent=t('Search interrupted');
  log.replaceChildren(button('Reconnect and retry',()=>view(mode),'plain center'));toast(e.message)
 }
}
$('query').oninput=()=>{searchLimit=60;renderRows()};$('done').onclick=()=>view('');
let selected=null;
const sheet=$('messageSheet'),tools=$('messageTools');
function clearSelection(restore=false){
 endSelection();
 if(!selected)return;
 const {node,restoreLog}=selected;clearTimeout(selected.expiry);selected=null;
 node.classList.remove('messagePicked');restoreLog?.();
 sheet.classList.remove('messageActions','outgoingActions');
 sheet.close();tools.replaceChildren();
 if(restore)node.querySelector('.msgMenu')?.focus({preventScroll:true});
}
sheet.oncancel=e=>{e.preventDefault();clearSelection(true)};
let pressedBackdrop=false;
sheet.onpointerdown=e=>{pressedBackdrop=e.target===sheet};
sheet.onclick=e=>{if(pressedBackdrop&&e.target===sheet)clearSelection(true);pressedBackdrop=false};
function messageSheet(node,title,actions,extra=[]){
 if(!node?.isConnected)return;
 if(selected&&selected.node!==node)clearSelection();
 selected?.restoreLog?.();
 clearTimeout(selected?.expiry);
 pressedBackdrop=false;selected={node,peer:log.contains(node)?peer.id:null};
 const options=actions.some(([name])=>name==='multiple');
 sheet.classList.toggle('messageActions',options);
 sheet.classList.toggle('outgoingActions',options&&node.classList.contains('mine'));
 sheet.setAttribute('aria-label',t(title));
 node.classList.add('messagePicked');
 const head=el('div','sheetTitle'),grid=el('div','messageGrid');
 head.append(el('strong','',t(title)),button('Back',()=>clearSelection(true),'plain','back'));
 for(const [name,label,ico,run,until] of actions){
  const item=button('',()=>{
   clearSelection();
   if(until&&Date.now()>=until)return toast('The 10-minute deletion window has closed.');
   if(node.isConnected)return run();
   toast('Message unavailable.');
  },'messageTool',ico);
  item.append(el('span','',t(label)));item.dataset.action=name;
  if(until)selected.expiry=setTimeout(()=>{
   if(item.isConnected)clearSelection(true);
  },Math.max(0,until-Date.now()));
  item.setAttribute('aria-label',t(label));grid.append(item);
 }
 tools.replaceChildren(head,...extra,grid);
 if(!sheet.open)sheet.showModal();
 else{reveal(tools,'panel');head.querySelector('button').focus({preventScroll:true})}
 sheet.scrollTop=0;
 if(options)selected.restoreLog=frameSelection(node,sheet);
}
function confirmRemoval(node,run,everyone=false,planned=false,until){
 const label=planned?'Cancel scheduled message':everyone?'Delete for everyone':'Delete for me';
 const question=planned?'Cancel this scheduled message?':everyone?'Delete for everyone? Saved files, quotes and forwarded copies may remain.':'Delete for me? Others will still see it.';
 messageSheet(node,label,[['delete',label,'trash',run,until],['cancel','Cancel','back',()=>{}]],[el('p','detail',question)]);
}
function currentMessage(id){
 return rows.find(m=>!m.caller&&m.id===id&&(!m.expires||m.expires>Date.now()));
}
function selectMessage(id){
 const m=currentMessage(id);
 const node=m&&log.querySelector('[data-letter="'+m.id+'"]');
 if(peer&&node&&!modal.open&&!phone.active&&!rec&&!busy&&!locking)messageActions(m);
}
function paintSelection(){
 if(!selected?.peer)return;
 const id=Number(selected.node.dataset.letter);
 if(!currentMessage(id)||selected.peer!==peer?.id||!selected.node.isConnected)clearSelection();
}
function messageInfo(m,p){
 const mine=m.author===me.id;
 const details=el('div','messageDetails');
 const add=(label,value)=>{const line=el('div','');line.append(el('small','',t(label)),el('strong','',label==='From'&&!mine?value:t(value)));details.append(line)};
 const date=at=>new Date(at).toLocaleString(uiLocale,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 add('From',mine?'You':p.name);
 add('Status',messageStatus(m,p,mine));
 add(m.at>Date.now()?'Scheduled for':'Sent',date(m.at));
 if(m.edited)add('Edited',date(m.edited));
 if(m.expires)add('Disappears',date(m.expires));
 if(m.onceonly)add('View once',m.viewed?'Opened':'View once photo');
 if(m.pinned)add('Pinned','For both of you');
 if(m.saved)add('Saved','In your saved messages');
 open('Message info',details,button('Done',close,'primary wide'));
}
async function changeMessage(m,p,op,value){
 if(peer?.id!==p.id||!currentMessage(m.id))return toast('Message unavailable.');
 await api(op,{id:m.id,peer:p.id,value});
 if(op==='delete'||op==='hide'){
  if(m.media)await local('delete',mediaId(p,m.id)).catch(()=>{});
  syncStamp='';
  if(peer?.id===p.id){
   if(reply?.id===m.id||editing?.id===m.id)cancelReply();
   if(op==='hide'&&peer===p)peer.hiddenRevision=(peer.hiddenRevision||0)+1;
   rows=rows.filter(row=>row.id!==m.id);
   renderRows();
  }
 }
 if(peer?.id!==p.id)return;
 await reloadMessages();
 if(op==='delete'||op==='hide')sync();
}
async function perform(name,m){
 const p=peer;
 if(!p||!currentMessage(m.id))return toast('Message unavailable.');
 if(name==='reply'){close();startReply(m,false)}
 if(name==='pin'){close();await changeMessage(m,p,'pin',!m.pinned);toast(m.pinned?'Message unpinned':'Pinned for both')}
 if(name==='info')messageInfo(m,p);
 if(name==='forward')forwardPicker(m,p);
 if(name==='copy'){
  const text=copyText(m);if(!text)return;
  try{await navigator.clipboard.writeText(text);close();toast('Copied')}
  catch{const box=field('Message',text,'textarea');box.controlEl.readOnly=true;open('Copy text',box);box.controlEl.select()}
 }
}
function forwardPicker(m,source){
 if(!(Array.isArray(m)?m:[m]).every(item=>forwardable(item)&&item.at<=Date.now()))return toast('This message cannot be forwarded.');
 const search=el('input'),list=el('div','forwardPeople');
 search.type='search';search.placeholder='Search contacts';search.setAttribute('aria-label','Search contacts');
 function draw(){
  const query=search.value.trim().toLowerCase();
  list.replaceChildren();
  for(const p of contacts){
   if(p.id===source.id||p.state!=='friend'||isHidden(p)||!(p.name+' @'+p.handle).toLowerCase().includes(query))continue;
   const go=()=>forwardConfirm(m,source,p);
   list.append(contactRow(p,'@'+p.handle,()=>isProtected(p)?verifyChat(go):go()));
  }
  if(!list.childElementCount)list.append(el('p','detail',query?t('No matching contacts.'):t('No other contacts available.')));
 }
 search.oninput=draw;draw();open('Forward to',search,list);
}
async function forwardFile(m,source){
 const decrypt=await pins.reader(source),id=mediaId(source,m.id);
 let box=await local('get',id);
 const download=!box&&m.author!==me.id;
 if(download)box=(await api('file',{peer:source.id,id:m.id})).file;
 if(!box)throw Error('Forward this attachment from the device that saved it.');
 const file=box.parts?await readUpload(decrypt,'file/'+m.data.ref,box):await decrypt('file/'+m.data.ref,box);
 if(download){
  await storeMedia(id,box,m.expires);
  api('ack',{peer:source.id,id:m.id}).catch(()=>{});
 }
 return file;
}
function forwardConfirm(m,source,to){
 const batch=Array.isArray(m)?m:[m];
 const send=button('Forward',async()=>{
  if(send.disabled)return;
  send.disabled=true;
  try{
   const p=contacts.find(c=>c.id===to.id&&c.state==='friend'&&!isHidden(c));
   const fresh=()=>peer?.id===source.id&&batch.every(item=>currentMessage(item.id)?.body===item.body&&forwardable(item));
   if(!p||!fresh())throw Error('The message or contact changed. Please try again.');
   const {key}=await crypt(p);
   for(const item of batch){
    if(!send.isConnected||!modal.open||!fresh())return;
    const file=item.media?await forwardFile(item,source):null;
    const request=await forwardPacket(item,me.id,p.id,key,Number(me.prefs.ttl||0),file);
    if(!send.isConnected||!modal.open||!fresh())return;
    if(file)uploads.set(request,uploadMeter({...item.data,size:file.size},el,t));
    await deliveries.add(request);deliveries.flush();
   }
   if(send.isConnected)close();
   toast('Queued for '+p.name);
  }catch(e){toast(e.message)}finally{send.disabled=false}
 },'primary wide','forward');
 open('Forward message',el('h3','',to.name+' · @'+to.handle),el('blockquote','forwardPreview',batch.map(item=>summary(item).slice(0,110)).join('\n').slice(0,400)),
  el('p','detail',t('Only the content is shared. The original sender and quoted messages stay private.')),
  send,button('Back to contacts',()=>forwardPicker(m,source),'plain wide'));
}
function selectDirect(node,p){
 const mutate=(op,value=true)=>async nodes=>{
  const owner=me.id,valid=()=>ready&&!locking&&me?.id===owner&&peer?.id===p.id;
  const done=await runBatch(nodes,async b=>{
   const m=b.letter;
   if(currentMessage(m.id)?.body!==m.body)throw Error('Message unavailable.');
   await api(op,{id:m.id,peer:p.id,value});
   if(op!=='save'&&m.media&&valid())await local('delete',mediaId(p,m.id)).catch(()=>{});
   if(op!=='save'&&reply?.id===m.id&&valid())cancelReply();
  },valid);
  if(!valid())return;
  if(done!==nodes.length)toast('Some messages could not be updated.');
  syncStamp='';await reloadMessages();sync();
 };
 selectMany({log,head:$('room').querySelector('header'),node,el,button,t,toast,messageSheet,
  more:b=>messageActions(b.letter),reactions:b=>directReactions(b.letter,p),actions:[
  ['Reply','quote',b=>!b.letter.unreadable,([b])=>startReply(b.letter,false)],
  ['Save message','saved',()=>true,nodes=>mutate('save',nodes.length!==1||!nodes[0].letter.saved)(nodes)],
  ['Copy text','copy',b=>!!copyText(b.letter),async nodes=>{
   await navigator.clipboard.writeText(nodes.map(b=>b.querySelector('.body')?.innerText||copyText(b.letter)).join('\n'));toast('Copied')
  }],
  ['Forward','forward',b=>forwardable(b.letter)&&b.letter.at<=Date.now(),nodes=>forwardPicker(nodes.map(b=>b.letter),p)],
  ['Delete for me','trash',b=>b.letter.at<=Date.now(),mutate('hide'),'Delete for me? Others will still see it.'],
  ['Delete for everyone','trash',b=>b.letter.author===me.id&&canRecall(b.letter),mutate('delete'),'Delete for everyone? Saved files, quotes and forwarded copies may remain.']
 ]});
}
function directReactions(m,p){
 return reactionPicker(el,button,m[me.id<p.id?'ra':'rb'],value=>{
  clearSelection();changeMessage(m,p,'react',value).catch(report);
 });
}
function messageActions(m){
 const mine=m.author===me.id,p=peer,planned=m.at>Date.now();
 const node=log.querySelector('[data-letter="'+m.id+'"]');
 const run=(op,value)=>{clearSelection();return changeMessage(m,p,op,value)};
 const react=directReactions(m,p);
 const items=[['multiple','Select multiple','multiple',()=>selectDirect(node,p)]];
 const attachment=node.querySelector('.mediaFrame,.fileTile');
 if(!m.onceonly&&attachment?.saveFile)items.push(['download','Save to device','saveMedia',attachment.saveFile]);
 for(const [name,label,ico] of [['reply','Reply','quote'],['pin',m.pinned?'Unpin':'Pin for both','pin'],['forward','Forward','forward'],['copy','Copy text','copy'],['info','Message info','info']]){
  if(m.unreadable&&['copy','reply','forward'].includes(name))continue;
  if(name==='copy'&&!copyText(m)||name==='forward'&&(!forwardable(m)||planned))continue;
  items.push([name,label,ico,()=>perform(name,m)]);
 }
 items.push(['save',m.saved?'Remove from saved':'Save message','saved',()=>run('save',!m.saved)]);
 if(!m.unreadable&&m.data.text&&!m.expires&&!m.onceonly)items.push(['notes','Add to private notes','note',()=>privateNotes(m.data.text)]);
 if(!m.unreadable&&mine&&!m.media&&!m.data.tasks&&!m.data.game)items.push(['edit','Edit message','ink',()=>startReply(m,true)]);
 if(!planned)items.push(['hide','Delete for me','trash',()=>confirmRemoval(node,()=>run('hide'))]);
 if(mine&&canRecall(m))items.push(['delete','Delete for everyone','trash',()=>confirmRemoval(node,()=>run('delete'),true,false,m.deleteUntil),m.deleteUntil]);
 else if(mine&&planned)items.push(['delete','Cancel scheduled message','trash',()=>confirmRemoval(node,()=>run('delete'),true,true)]);
 else if(mine&&!m.deliveredAt&&!(p.got>=m.at))items.push(['delete','Cancel send','trash',()=>{if(confirm(t('Cancel send?')))return run('delete')}]);
 if(!mine&&!m.unreadable&&!m.media&&!m.onceonly&&m.data.text)items.push(['report','Report','shield',()=>reportAbuse('user',p.id,p.name,{id:m.id,text:m.data.text})]);
 messageSheet(node,'Message',items,[react]);
}
installSwipe(id=>{
 const message=currentMessage(id);
 if(message&&!editing&&!busy&&!rec&&!modal.open){clearSelection();startReply(message,false)}
},selectMessage);
function startReply(m,edit){
 if(!editing)drafts.set(peer.id,$('draft').value);
 if(editing&&!edit)$('draft').value=drafts.get(peer.id);
 reply=edit?null:m;editing=edit?m:null;
 $('reply').hidden=false;$('reply').firstChild.textContent=(edit?t('Editing · '):t('Reply · '))+summary(m);
 reveal($('reply'),'page');
 if(edit)$('draft').value=originalText(m.data)||m.data.text;
 compose();$('draft').focus();
}
function cancelReply(){
 if(editing)$('draft').value=drafts.get(peer?.id);
 reply=null;editing=null;$('reply').hidden=true;compose();
}
$('cancel').onclick=cancelReply;
function compose(){
 const empty=!$('draft').value.trim(),changed=$('send').hidden!==empty;
 $('send').hidden=empty;$('mic').hidden=!empty;
 if(changed)reveal($(empty?'mic':'send'),'button');
}
const emojis=composerEmoji({el,button,toast});
let typingAt=0;
$('draft').oninput=()=>{
 compose();
 if(peer)prepareText(directScope(peer.id),$('draft'));
 if(!editing&&peer)drafts.set(peer.id,$('draft').value);
 if(!offline&&!pins.issue(peer?.id)&&me.prefs.typing!==false&&Date.now()-typingAt>2800){side('typing').catch(()=>{});typingAt=Date.now()}
};
$('draft').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&innerWidth>740){e.preventDefault();$('composer').requestSubmit()}};
// Keep Android's IME attached to the editor through the send-button swap.
$('send').addEventListener('pointerdown',e=>{if(document.activeElement===$('draft'))e.preventDefault()});
$('composer').onsubmit=e=>{e.preventDefault();$('draft').focus({preventScroll:true});sendText()};
const mediaId=(p,id)=>me.id+'/'+p.id+'/'+id;
async function transmit(data,extra={},file,meter){
 if(busy||!peer||!deliveries)return;
 const p=peer,edit=editing,original=$('draft').value,target=ticket,quote=reply;
 busy=true;$('send').disabled=true;
 try{
  const {key}=await crypt(p);
  if(peer?.id!==p.id||target!==ticket)return;
  if(data.text&&!data.tasks&&!data.game&&!file){
   data=await translated(data,18500,directScope(p.id),()=>peer?.id===p.id&&target===ticket);
   if(!data||peer?.id!==p.id||target!==ticket||!ready||locking)return;
  }
  if(quote)Object.assign(data,directRef(quote));
  const body=await seal(key,'letter/'+me.id,data);
  const ttl=Number(me.prefs.ttl||0);
  if(edit){
   await api('edit',{peer:p.id,id:edit.id,body});
  }else{
   meter?.prepare(0);
   const payload=file?await sealUpload(key,'file/'+data.ref,file,meter?.prepare):undefined;
   if(file&&(target!==ticket||peer?.id!==p.id||!ready||locking))return;
   const nonce=crypto.randomUUID();
   if(ticket===target&&!filter&&!(extra.at>Date.now())){
    outgoingMotion.set(nonce,performance.now());
    if(outgoingMotion.size>16)outgoingMotion.delete(outgoingMotion.keys().next().value);
   }
   optimistic.set(nonce,extra.moment?'Moment':summary({data}));
   const request={peer:p.id,body,nonce,ttl,file:payload,...extra};
   if(file)uploads.set(request,meter||uploadMeter(data,el,t));
   try{await deliveries.add(request)}
   catch(error){optimistic.delete(nonce);throw Error('Could not save to this device. Free up browser storage and retry.')}
   deliveries.flush();
  }
  const fromDraft=!edit&&data.text&&!data.tasks&&!extra.moment&&!extra.independent;
  if(fromDraft&&drafts.get(p.id)===original)drafts.set(p.id,'');
  if(peer?.id!==p.id||ticket!==target)return;
  if(fromDraft&&$('draft').value===original)$('draft').value='';
  if(modal.open)close();
  if(editing===edit&&reply===quote)cancelReply()
  compose();byteSend();
  if(filter&&!edit)await view('');else if(edit)await reloadMessages();
  log.scrollTop=log.scrollHeight;
 }finally{busy=false;keyBanner()}
}
function sendText(extra={}){
 const text=$('draft').value.trim();if(!text)return toast('Type a message first.');
 return transmit(editing?{...editing.data,text}:{text},extra);
}
function field(label,value='',type='text'){
 const l=el('label','',t(label)),i=el(type==='textarea'?'textarea':'input');
 if(type!=='textarea')i.type=type;i.value=value;i.autocomplete='off';l.append(i);l.controlEl=i;return l;
}
function picker(title,choices,val,onchange){
 const l=el('label','setting',t(title)),sel=el('select');sel.setAttribute('aria-label',title);
 for(const [v,name] of Object.entries(choices)){const opt=el('option','',t(name));opt.value=v;sel.append(opt)}
 sel.value=val;sel.onchange=async()=>{sel.disabled=true;try{await onchange(sel.value);val=sel.value}catch(e){sel.value=val;report(e)}finally{sel.disabled=false}};l.append(sel);return l;
}
function toggle(label,on,fn){
 const l=el('label','setting',t(label)),i=el('input');i.type='checkbox';i.checked=!!on;i.onchange=async()=>{i.disabled=true;try{await fn(i.checked)}catch(e){i.checked=!i.checked;report(e)}finally{i.disabled=false}};l.append(i);return l;
}
async function playInk(game){
 if(!peer||busy||editing||!navigator.onLine)return toast('Open a connected chat and finish any edits first.');
 const current=peer,valid=()=>peer?.id===current.id;
 const [{relay},{key}]=await Promise.all([import('./ink.js'),crypt(current)]);
 if(!valid()||busy)return;
 await relay({el,button,open,report,api,read,seal,key,peer:current.id,id:me.id,game,valid,
  send:transmit,save:(game,word)=>personal('ink/'+current.id,{game,word}),
  restore:async game=>{const saved=await personal('ink/'+current.id);return saved?.game===game?saved.word:null},
  cleanup:fn=>overlayCleanup=fn});
}
let joiningMatch=false;
async function playMatch(game,options,root){
 if(joiningMatch)return;
 if(!peer||busy||editing||!navigator.onLine)return toast('Open a connected chat and finish any edits first.');
 const current=peer,valid=()=>peer?.id===current.id&&!!me;
 joiningMatch=true;
 try{
  const [{match},{key}]=await Promise.all([import('./match.js'),crypt(current)]);
  if(!valid()||busy||editing)return;
  if(filter&&game)await view('');
  if(!valid())return;
  const chat={
   log,read:matchId=>valid()?rows.filter(m=>m.data?.relayChat===matchId&&!m.unreadable&&!m.onceonly&&!m.media&&
    (!m.expires||m.expires>Date.now())&&typeof m.data.text==='string').slice(0,40).reverse()
    .map(m=>({id:m.id,nonce:m.nonce,mine:m.author===me.id,text:m.data.text.slice(0,400)})):[],
   async post(matchId,text){
    const available=()=>valid()&&ready&&!locking&&modal.open&&modal.classList.contains('relayShell');
    if(!available()||!text.trim()||text.length>400)throw Error('Message unavailable.');
    const nonce=crypto.randomUUID(),pinned=await crypt(current);
    const body=await seal(pinned.key,'letter/'+me.id,{text,relayChat:matchId});
    if(!available())throw Error('Message unavailable.');
    await deliveries.add({peer:current.id,body,nonce,ttl:Number(me.prefs.ttl||0)});
    deliveries.flush();return nonce;
   }
  };
  await match({el,button,open,send:transmit,api,read,seal,key,chat,immersive:saveOnPhone?.fullscreen,peer:current.id,id:me.id,name:current.name,
   game,options,root,valid,modal,another:offerGame,cleanup:fn=>overlayCleanup=fn});
 }finally{joiningMatch=false}
}
async function offerGame(){
 if(!peer)return;
 const current=peer;
 try{
  const {configure}=await import('./match.js');
  if(peer?.id!==current.id||!modal.open)return;
  configure({el,button,open,report,name:current.name,start:(options,root)=>playMatch(null,options,root)});
 }catch(e){report(e)}
}
$('helper').onclick=async()=>{const {assistant}=await import('./desk.js');assistant({account:me.id,el,button,open,api,toast,cleanup:fn=>overlayCleanup=fn})};
$('attach').onclick=()=>{
 if(editing)return toast('Finish your edit first.');
 const upload=(photos,once=false)=>{
  const f=el('input');f.hidden=true;f.type='file';f.accept=photos?'image/*':'';content.append(f);
  const active=ticket;
  f.onchange=async()=>{
   const file=f.files[0];f.remove();if(!file||ticket!==active)return;
   if(originalPhoto(file,fileLimit))return review(file,once,undefined,true);
   if(!photos||(!once&&!photoType(file.type)&&file.size<=fileLimit))return review(file,once);
   if(file.size>fileLimit&&!confirm(t('Over 500 MiB · Edit to send a smaller copy.')))return;
   const blob=await editImage(file,'photo');
   if(blob&&active===ticket&&modal.open)review(new File([blob],blob.type==='image/webp'?'Photo.webp':'Photo.jpg',{type:blob.type}),once);
  };f.oncancel=()=>f.remove();f.click();
 };
 const tiles=el('div','toolGrid');
 const tool=(label,ico,fn)=>button(label,fn,'tool',ico);
 tiles.append(tool('Photo','photo',()=>upload(true)),tool('File','file',()=>upload(false)),tool('View once','eye',()=>upload(true,true)),
  tool('Moments','moment',moments),tool('Time capsule','clock',composeCapsule),tool('Memory Lane','memory',()=>view('memories')),
  tool('Shared space','board',sharedSpace),tool('Checklist','checklist',()=>{
   const a=field('One item per line, up to 10','','textarea');
   open('Shared checklist',a,button('Send checklist',()=>{const tasks=a.controlEl.value.split('\n').map(t=>t.trim().slice(0,120)).filter(Boolean).slice(0,10);if(tasks.length)transmit({text:'Checklist',tasks})},'primary wide'));
  }),tool('Offline exchange','qr',async()=>{const p=peer;(await nearbyTools()).exchange(p)}),tool('Quiet send','quiet',()=>sendText({silent:true})),tool('Ink Relay','ink',offerGame));
 open('Chat tools',tiles,button('Auto translate',chatTranslation,'line','translate'),button('Search messages',()=>view('search'),'line','search'),button('Saved messages',()=>view('saved'),'line','saved'));
};
function mediaNode(file,name,src,once=false,meta={}){
 const type=file.type,photo=photoType(type),voice=/^audio\/(webm|ogg|mp4|mpeg|wav)/.test(type);
 const box=el('div','media');
 if(photo){const img=el('img');img.src=src;img.alt=name;box.append(img)}
 if(/^video\/(mp4|webm)(?:;|$)/i.test(type)){
  const film=el('video');film.controls=true;film.playsInline=true;film.preload='metadata';film.src=src;box.append(film);
 }
 if(voice){box.append(player(el('div'),async()=>file,{...meta,downloaded:!meta.composing},report));return box}
 if(!photo&&!once&&!meta.composing){
  const a=el('a','plain attachmentSave',t('Save to device'));icon(a,'saveMedia');a.href=src;a.download=name;a.rel='noopener';
  box.append(el('strong','fileTitle',name));
  if(saveOnPhone)a.onclick=e=>{e.preventDefault();return meta.onSave?meta.onSave():saveOnPhone(name,file)};
  box.append(a);
 }
 return box;
}
function review(file,once=false,seconds,original=false){
 if(file.size>fileLimit||!file.size)return toast('Choose a file up to 500 MiB.');
 if(once&&!photoType(file.type))return toast('Choose a JPEG, PNG or WebP.');
 const src=URL.createObjectURL(file),name=(file.name||'Voice message').slice(0,125);
 const meta={name,size:file.size,seconds,type:file.type.slice(0,80)},meter=uploadMeter(meta,el,t);
 open(once?'View once':file.type.startsWith('audio/')?'Voice message':photoType(file.type)?'Send photo':'Send attachment',mediaNode(file,name,src,once,{composing:true,seconds,size:file.size}),meter.node,
 el('small','',(original?t('Original quality · May include location data. '):'')+(once?t('The first open removes the server copy. Screenshots are possible.'):t('The receiver has three days to download. Save a copy outside this browser to keep it.'))),
 button('Send',async e=>{
  const send=e.currentTarget;if(send.disabled||busy)return;
  send.disabled=true;
  try{await transmit({...meta,ref:crypto.randomUUID()},{once},file,meter)}
  finally{if(send.isConnected&&modal.open&&content.contains(meter.node)){send.disabled=false;meter.state('')}}
 },'primary wide'));
 if(photoType(file.type)){
  const active=ticket;
  const edit=button('Edit photo',async()=>{
   const blob=await editImage(file,'photo');
   if(blob&&active===ticket&&edit.isConnected)review(new File([blob],blob.type==='image/webp'?'Photo.webp':'Photo.jpg',{type:blob.type}),once);
  },'outline wide','photo');
  content.lastElementChild.before(edit);
 }
 overlayCleanup=()=>URL.revokeObjectURL(src);
}
// Only the logged-in recipient may opt into a separate, device-visible copy.
const attachmentNodes=new Map();
new MutationObserver(()=>{
 for(const [slot,clean] of attachmentNodes)if(!log.contains(slot)){
  clean();attachmentNodes.delete(slot);
 }
}).observe(log,{childList:true,subtree:true});
function viewChatPhoto(blob,source,list,expires,once=false,onSave){
 const viewer=$('chatPhoto');
 if(!ready||locking||viewer.open||!source.isConnected)return;
 chatPhoto(viewer,blob,{el,button,immersive:saveOnPhone?.fullscreen,source,list,expires,once,onSave});
 armBack();
}
function showAttachment(slot,meta,id,own,expires,at,person,list,load,view){
 const account=user.id;
 const auto=info=>!!saveOnPhone?.album&&user?.id===account&&ready&&!locking&&
  canExport(info,deviceExports,{own,expires,at,protectedChat:!!person&&(lockUnknown||isProtected(person)||isHidden(person))});
 const save=(name,blob)=>saveAttachment({id,meta,name,blob,phone:saveOnPhone,copy:copyToPhone,
  allowed:()=>user?.id===account&&ready&&!locking,download:exportFile,toast});
 return attachmentCard({slot,id,meta,own,stored:key=>local('getKey',key),load,save,auto,el,button,icon,t,log:list,
  view:(blob,onSave)=>photoType(blob.type)?viewChatPhoto(blob,slot,list,expires,false,onSave):view(blob,onSave),
  exportCopy:(info,blob)=>copyToPhone(id,info,blob,saveOnPhone.album,()=>auto(info))});
}
async function mediaButton(slot,m,p){
 const keyId=mediaId(p,m.id),own=m.author===me.id;
 if(m.onceonly&&m.viewed){slot.textContent=t('Opened');return}
 if(!m.onceonly&&!/^audio\/(webm|ogg|mp4|mpeg|wav)/.test(m.data.type)){
  const clean=showAttachment(slot,m.data,keyId,own,m.expires,m.at,p,log,async()=>{
   const decrypt=await pins.reader(p);
   let box=await local('get',keyId);
   if(own&&!box)throw Error('Available on sending device');
   const download=!box;
   if(download)box=(await api('file',{peer:p.id,id:m.id})).file;
   const type=photoType(m.data.type)||/^video\/(mp4|webm)$/i.test(m.data.type)?m.data.type:'application/octet-stream';
   const blob=await readUpload(decrypt,'file/'+m.data.ref,box,type);
   if(download&&peer?.id===p.id&&mediaId(p,m.id)===keyId&&currentMessage(m.id)){
    try{await storeMedia(keyId,box,m.expires);api('ack',{peer:p.id,id:m.id}).catch(()=>{})}
    catch{toast('Storage full. Save a copy before it expires.')}
   }
   return blob;
  },(blob,onSave)=>{
   const src=URL.createObjectURL(blob);
   open('Attachment',mediaNode(blob,m.data.name,src,false,{onSave}));
   overlayCleanup=()=>URL.revokeObjectURL(src);
  });
  attachmentNodes.set(slot,clean);return;
 }
 // Reserve the waveform height before the log calculates its bottom edge.
 if(!m.onceonly)slot.classList.add('voiceSlot');
 let box=!m.onceonly&&await local('get',keyId);
 if(own&&!box){
  slot.classList.remove('voiceSlot');
  const status=m.onceonly?t('View-once photo sent'):t('On sending device');
  slot.textContent=status;return;
 }
 if(!m.onceonly&&/^audio\/(webm|ogg|mp4|mpeg|wav)/.test(m.data.type)){
  player(slot,async()=>{
   const decrypt=await pins.reader(p);
   const payload=box||(await api('file',{peer:p.id,id:m.id})).file;
   const blob=await readUpload(decrypt,'file/'+m.data.ref,payload,m.data.type);
   if(!own&&!box){await storeMedia(keyId,payload,m.expires);box=payload;api('ack',{peer:p.id,id:m.id}).catch(()=>{})}
   return blob;
  },{...m.data,downloaded:!!box},report);return;
 }
 const b=button(m.onceonly?'View photo once':(box?'Open ':'Download ')+m.data.name,async()=>{
  b.disabled=true;
  try{
   const decrypt=await pins.reader(p);
   if(!box)box=(await api('file',{peer:p.id,id:m.id})).file;
   const type=/^(image\/(jpeg|webp|png|gif|avif|bmp)|audio\/(webm|ogg|mp4|mpeg|wav))(;.*)?$/.test(m.data.type)?m.data.type:'application/octet-stream';
   const blob=await readUpload(decrypt,'file/'+m.data.ref,box,type);
   if(!own&&!m.onceonly){
    await storeMedia(keyId,box,m.expires);await api('ack',{peer:p.id,id:m.id});b.textContent=t('Open ')+m.data.name;
   }
   if(peer?.id!==p.id)return;
   if(photoType(blob.type))viewChatPhoto(blob,slot,log,m.expires,!!m.onceonly);
   else{
    const src=URL.createObjectURL(blob);
    open(m.onceonly?'View once':'Attachment',mediaNode(blob,m.data.name,src,m.onceonly));
    overlayCleanup=()=>URL.revokeObjectURL(src);
   }
   if(m.onceonly){box=null;slot.textContent=t('Opened');m.viewed=1;signature=''}
  }finally{b.disabled=false}
 },'outline');
 slot.append(b);
 if(m.onceonly&&fileSize(m.data.size))slot.append(el('small','mediaBytes',fileSize(m.data.size)));
}
let rec,interval;
function cancelRecording(){
 clearInterval(interval);
 if(rec){rec.onstop=null;rec.stream.getTracks().forEach(t=>t.stop());rec=null}
 $('recording').hidden=true;$('composer').hidden=false;
}
$('mic').onclick=async()=>{
 const id=peer.id;
 if(!navigator.mediaDevices||!window.MediaRecorder)return toast('Recording requires a supported browser and HTTPS.');
 stopVoice();const stream=await navigator.mediaDevices.getUserMedia({audio:true});
 if(rec||peer?.id!==id){stream.getTracks().forEach(t=>t.stop());return}
 try{
  rec=new MediaRecorder(stream,{audioBitsPerSecond:48000});
  const list=[],start=Date.now();
  rec.ondataavailable=e=>list.push(e.data);
  rec.onstop=()=>{const v=new Blob(list,{type:rec.mimeType});cancelRecording();review(v,false,(Date.now()-start)/1000)};
  rec.start();$('recording').hidden=false;$('composer').hidden=true;$('timer').textContent=t('Recording…');
  interval=setInterval(()=>{const n=Math.floor((Date.now()-start)/1000);$('timer').textContent=t('Recording · ')+n+'s';if(n>=120&&rec.state==='recording')rec.stop()},300);
 }catch(e){stream.getTracks().forEach(t=>t.stop());cancelRecording();throw e}
};
$('discard').onclick=cancelRecording;$('stop').onclick=()=>{if(rec?.state==='recording')rec.stop()};
const accents={iris:'Iris',jade:'Jade',blue:'Blue',plum:'Plum',rust:'Rust'};
const timers={0:'Keep forever',3600000:'1 hour',86400000:'1 day',604800000:'7 days'};
function exportFile(name,value){
 const file=value instanceof Blob?value:new Blob([JSON.stringify(value,null,2)],{type:'application/json'});
 if(saveOnPhone)return saveOnPhone(name,file);
 const src=URL.createObjectURL(file),a=el('a');
 a.href=src;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(src),30000);
}
function backup(p){
 const pw=field('Backup password (12+ characters)','','password');
 open('Encrypted backup',el('p','',t('Includes this conversation and attachments available on this device. Disappearing messages and view-once files are excluded.')),pw,
 button('Download backup',async e=>{
  if(pw.controlEl.value.length<12)return toast('Choose a longer password.');
  e.target.disabled=true;
  try{
   const items=(await allRows(p)).filter(m=>!m.expires),decrypt=await pins.reader(p);
   const salt=crypto.randomUUID(),{key}=await credentials(salt,pw.controlEl.value),stream={parts:[],length:0};
   for(const item of items){
    if(item.media&&!item.onceonly&&!item.expires){
     const file=await local('get',mediaId(p,item.id));
     if(file)item.attachment=file.parts?await appendBackupFile(stream,file,'file/'+item.data.ref,decrypt,key):await decrypt('file/'+item.data.ref,file);
    }
    delete item.body;
   }
   const index={salt,box:await seal(key,'backup',{owner:me.handle,contact:p.handle,items})};
   exportFile('Heshlynk-'+p.handle+(stream.length?'.hlb':'.json'),stream.length?backupBlob(index,stream):index);close();
  }finally{e.target.disabled=false}
 },'primary wide'));
}
function openBackup(){
 const input=field('Backup file','','file'),pw=field('Backup password','','password');
 open('Read a backup',input,pw,button('Unlock backup',async()=>{
  const f=input.controlEl.files[0];if(!f)return;
  const {index:{salt,box},stream}=await backupIndex(f),{key}=await credentials(salt,pw.controlEl.value);
  const d=await read(key,'backup',box);
  const children=[],urls=[];
  for(const m of d.items.reverse()){
   children.push(el('small','',stamp(m.at)),el('p','body',summary(m)));
   if(m.attachment){
    const a=el('a','plain',t('Download attachment'));a.download=m.data.name;
    const file=typeof m.attachment==='string'?new Blob([un64(m.attachment)],{type:'application/octet-stream'}):
     await readUpload((name,body)=>read(key,name,body),'file/'+m.data.ref,backupFile(stream,m.attachment));
    if(saveOnPhone)a.onclick=e=>{e.preventDefault();saveOnPhone(a.download,file)};
    a.href=URL.createObjectURL(file);urls.push(a.href);children.push(a);
   }
  }
  open('Backup · @'+d.contact,...children);overlayCleanup=()=>urls.forEach(x=>URL.revokeObjectURL(x));
 },'primary wide'));
}
// Three lightweight ways to keep a conversation going beyond today.
function composeCapsule(){
 const p=peer;
 const draft=field('Message for '+p.name,$('draft').value,'textarea');
 const initial=draft.controlEl.value;
 draft.controlEl.maxLength=3200;draft.controlEl.placeholder='Something to remember when this opens…';
 const when=field('Deliver on','','datetime-local');
 const options=el('div','periods'),hero=el('div','keepsake');
 const head=el('strong'),sub=el('span');
 hero.append(head,sub);
 const localDate=d=>new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
 const now=new Date();
 when.controlEl.min=localDate(now);when.controlEl.max=localDate(capsuleDate(now,'year'));
 function preview(){
  const at=new Date(when.controlEl.value);
  head.textContent=Number.isFinite(+at)?at.toLocaleDateString(uiLocale,{month:'long',day:'numeric',year:'numeric'}):t('Pick a date');
  sub.textContent=Number.isFinite(+at)?t('Opens at ')+time(+at):'';
 }
 for(const period of ['week','month','year']){
  const b=button('1 '+period,()=>{
   when.controlEl.value=localDate(capsuleDate(now,period));
   for(const opt of options.children)opt.setAttribute('aria-pressed',opt===b);
   preview();
  });
  options.append(b);
 }
 options.firstChild.click();
 when.controlEl.oninput=()=>{for(const b of options.children)b.setAttribute('aria-pressed','false');preview()};
 const send=button('Seal time capsule',async()=>{
  const at=+new Date(when.controlEl.value),value=draft.controlEl.value.trim();
  if(!value)return draft.controlEl.focus();
  if(!when.controlEl.checkValidity()||!(at>Date.now()))return toast('Pick a future date within a year.');
  if(p.id!==peer?.id||busy||editing)return;
  send.disabled=true;
  try{
   await transmit({text:value,capsule:Date.now()},{at,independent:true});
   if(!modal.open&&p.id===peer?.id&&$('draft').value===initial&&initial.trim()===value){$('draft').value='';drafts.set(p.id,'');compose()}
  }finally{send.disabled=false}
 },'primary wide','clock');
 open('Time capsule',hero,draft,options,when,el('small','detail',t('Only you can see it in Scheduled messages until delivery. If offline, it will send once you reconnect. Your chat timer starts at delivery.')),send,button('Scheduled messages',()=>view('planned'),'plain wide'));
}
let onRevision;
async function sharedSpace(){
 const p=peer,session=ticket;
 const result=await api('space',{peer:p.id});
 const {key}=await crypt(p);
 const context='space/'+[me.id,p.id].sort().join('.');
 const source=result.body?await read(key,context,result.body):{};
 if(session!==ticket||!peer)return;
 const note=field('Shared note',typeof source.note==='string'?source.note:'','textarea');
 note.controlEl.maxLength=1400;note.controlEl.placeholder='A plan, a place, an idea…';
 const date=field('Countdown',typeof source.date==='string'?source.date:'','date');
 const tasks=el('div','spaceTasks'),intro=el('div','keepsake'),headline=el('strong');
 intro.append(headline,el('span','',t('Shared with ')+p.name));
 const notice=el('p','detail');
 notice.setAttribute('role','status');
 function countdown(){
  const target=Date.parse(date.controlEl.value),d=new Date();
  const left=Math.round((target-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/86400000);
  headline.textContent=!Number.isFinite(left)?t('Our plans'):left===0?t('Today'):Math.abs(left)+(Math.abs(left)===1?' day':' days')+(left>0?' to go':' ago');
 }
 countdown();date.controlEl.oninput=countdown;
 const add=button('Add a task',()=>row({}),'plain','plus');
 function row(value){
  const line=el('div','spaceTask'),box=el('input'),input=el('input');
  box.type='checkbox';box.checked=!!value?.done;box.setAttribute('aria-label','Task complete');
  input.maxLength=120;input.placeholder='Add a task';input.setAttribute('aria-label','Task');
  input.value=typeof value?.text==='string'?value.text:'';
  const remove=button('',()=>{line.remove();add.hidden=false},'plain','x');remove.setAttribute('aria-label','Remove task');
  line.append(box,input,remove);tasks.append(line);add.hidden=tasks.childElementCount>=8;
  if(tasks.isConnected)input.focus();
 }
 if(Array.isArray(source.tasks))source.tasks.slice(0,8).forEach(row);
 if(!tasks.children.length)row({});
 const reload=button('Load latest and discard local edits',sharedSpace,'plain wide');reload.hidden=true;
 const save=button('Save for both',async()=>{
  const data={note:note.controlEl.value.trim(),date:date.controlEl.value,tasks:[...tasks.children].map(line=>({done:line.children[0].checked,text:line.children[1].value.trim()})).filter(t=>t.text)};
  save.disabled=true;
  try{
   const body=data.note||data.date||data.tasks.length?await seal(key,context,data):null;
   const saved=await api('space',{peer:p.id,body,revision:result.revision});
   if(session===ticket&&save.isConnected){peer.revision=saved.revision;close();toast('Shared space updated');sync()}
  }catch(e){
   if(e.status===409)conflict();else throw e;
  }finally{save.disabled=!reload.hidden}
 },'primary wide');
 function conflict(){
  notice.textContent=t('Your contact saved a newer version. Copy any edits you want to keep before reloading.');
  save.disabled=true;reload.hidden=false;
 }
 open('Shared space',intro,note,el('h3','taskTitle',t('Checklist')),tasks,add,date,el('small','detail',t('You can both edit this encrypted board. It stays until you clear the fields and save.')),notice,reload,save);
 onRevision=rev=>{if(rev>result.revision)conflict()};
 overlayCleanup=()=>{onRevision=null};
}
function chatTimer(p){
 return picker('Disappearing messages',{inherit:'Personal defaults',...timers},p.ttl??'inherit',async v=>{
  const value=v==='inherit'?null:Number(v);
  await api('timer',{peer:p.id,value});
  if(peer?.id===p.id){peer.ttl=value;refreshPeer();toast('New timer applies to both people');sync()}
 });
}
$('more').onclick=()=>{
 const p=peer;
 open('Chat settings',
 editNameAction(p),
 button(p.favorite?'Remove from favorites':'Add to favorites',async()=>{
  const favorite=!p.favorite;await api('side',{peer:p.id,key:'favorite',value:favorite});
  if(peer?.id===p.id){peer.favorite=favorite;renderList();close();toast(favorite?'Added to favorites':'Removed from favorites')}
  sync();
 },'line','favorite'),
 button('Moments',moments,'line','moment'),
 chatTimer(p),el('small','detail',t('Changes the timer for both people on new messages.')),
 button('Offline exchange',async()=>{(await nearbyTools()).exchange(p)},'line','qr'),
 button('Private notes',()=>privateNotes(),'line','note'),
 button('Chat Theme',()=>themeSettings(p),'line','theme'),
 button('Search messages',()=>view('search'),'line','search'),
 button('Pinned messages',()=>view('pinned'),'line'),
 button('Saved messages',()=>view('saved'),'line','saved'),
 button('Scheduled messages',()=>view('planned'),'line','clock'),
 picker('Chat color',{'':'Default',...accentNames()},p.theme||'',async v=>{await side('theme',v);peer.theme=v;appearance()}),
 toggle('Mute chat',p.muted,async v=>{await side('muted',v);sync()}),
 button(p.archived?'Unarchive chat':'Archive chat',async()=>{await side('archived',!p.archived);close();choose(null);pages(0);sync()},'line'),
 button('Back up this chat',()=>backup(p),'line'),
 button('Clear chat for me',()=>confirmIt('Clear chat?','This hides earlier messages on all your devices. Your contact keeps their copy.',async()=>{await side('cleared');choose(p);sync()}),'danger line'),
 button('Contact details',()=>contactInfo(p),'line'));
};
let saving=Promise.resolve(),profileVersion=0,confirmedProfile=null;
const pendingEdits=[];
function overlayProfile(base,change){
 return {...base,...change.fields,prefs:{...base.prefs,...change.prefs}};
}
function update(fields={},prefs={}){
 if(!me?.email||!navigator.onLine||offline)return Promise.reject(Error('Reconnect to save settings.'));
 if(!pendingEdits.length)confirmedProfile=me;
 const change={fields,prefs};
 pendingEdits.push(change);profileVersion++;syncStamp='';
 me=overlayProfile(me,change);appearance();
 const commit=async()=>{
  try{
   await api('profile',{patch:true,...fields,prefs});
   confirmedProfile=overlayProfile(confirmedProfile,change);
  }finally{
   pendingEdits.shift();profileVersion++;syncStamp='';
   me=pendingEdits.reduce(overlayProfile,confirmedProfile);appearance();
   if(!pendingEdits.length){confirmedProfile=null;cacheDirectory().catch(()=>{})}
  }
 };
 saving=saving.catch(()=>{}).then(commit);return saving;
}
function restoreSettings(){
 const notice=el('div','restoreNotice');
 notice.append(el('h3','',t('What will change')),
  el('p','',t('Restore system appearance, default sounds, all chat colors and mutes, and the default message timer. Clear this browser’s custom wallpaper and turn off push notifications on all devices.')),
  el('p','',t('Online status, last seen, typing and read receipts will be off. Contacts can see your photo and bio and call you. Anyone who knows your username can request to connect.')),
  el('h3','',t('What stays')),
  el('p','',t('Your profile, chats, media, contacts, favorites, notes, PIN, blocked users and shared chat timers stay in place.')));
 const resetButton=button('Restore defaults',async()=>{
  if(offline||!navigator.onLine)return toast('Reconnect to restore settings.');
  resetButton.disabled=cancel.disabled=true;
  const wasLocked=modal.oncancel;
  modal.oncancel=e=>e.preventDefault();$('close').disabled=true;
  try{
   await saving.catch(()=>{});await loadingLook;
   profileVersion++;
   const result=await api('restoreDefaults',{confirm:true});
   if(directAndroid)saveOnPhone.alerts('stop').catch(()=>{});
   profileVersion++;syncStamp='';me=result.me;
   for(const person of contacts){person.theme='';person.muted=0}
   if(peer){peer.theme='';peer.muted=0}
   look=defaults;applyLook();
   appearance();renderList();
   deviceTone=null;
   const resetLists=bookError||savingBook?Promise.resolve():personal('inbox-lists',{...book,hidePreviews:false,hideArchive:false}).then(()=>{book.hidePreviews=false;book.hideArchive=false});
   deviceExports={};
   const localResult=await Promise.allSettled([personal('auto-save',null),personal('call-tone',null),personal('wallpaper',null),cacheDirectory(),resetLists]);
   renderList();
   settings();
   toast(localResult.some(x=>x.status==='rejected')?'Account reset. Some local preferences could not be cleared.':'Default settings restored');
   sync();
  }finally{
   modal.oncancel=wasLocked;$('close').disabled=false;resetButton.disabled=cancel.disabled=false;
  }
 },'primary wide');
 const cancel=button('Cancel',settings,'plain wide');
 open('Restore default settings?',notice,resetButton,cancel);
}
function privatePresence(){
 const hidden=me.prefs.last==='nobody'&&me.prefs.online==='nobody'&&me.prefs.read===false&&me.prefs.typing===false;
 const panel=el('section','privacyPanel');
 const title=el('strong','',hidden?t('Activity hidden'):t('Private presence'));icon(title,'shield');
 panel.append(title,el('p','',hidden?t('Contacts can’t see your online status, last seen, typing or read receipts.'):t('Hide online status, last seen, typing and read receipts together.')));
 if(!hidden)panel.append(button('Hide my activity',async e=>{
  const b=e.currentTarget;b.disabled=true;
  try{await update({},{last:'nobody',online:'nobody',read:false,typing:false});if(b.isConnected)privacySettings()}
  finally{b.disabled=false}
 },'outline'));
 return panel;
}
const set=(k,v)=>update({},{[k]:k==='lockAfter'?Number(v):v});
const selectPref=(k,title,choices,fallback)=>picker(title,choices,me.prefs[k]??fallback,v=>set(k,v));
const togglePref=(key,title)=>toggle(title,me.prefs[key]!==false,v=>set(key,v));
const defaults={palette:'',photo:'',blur:0,dim:25};
let look=defaults,loadingLook;
async function personal(path,value){
 const {key}=pins.self;
 return privateRecord(key,user.id+'/'+path,value);
}
function showTheme(container,theme){
 const paper=container.querySelector('.paper'),img=paper.querySelector('img');
 if(theme.palette)container.dataset.palette=theme.palette;else delete container.dataset.palette;
 paper.hidden=!theme.photo;
 if(theme.photo){
  if(img.getAttribute('src')!==theme.photo)img.src=theme.photo;
  paper.style.setProperty('--blur',theme.blur+'px');
  paper.style.setProperty('--shade',theme.dim/100);
 }else img.removeAttribute('src');
}
async function loadLook(){
 try{
  look=await personal('wallpaper')||defaults;
  applyLook();
 }catch{toast('Could not load your theme on this device.')}
}
function applyLook(){showTheme($('room'),activeLook(look,peer?.id))}
const palettes={ocean:'Coast',matcha:'Matcha',ember:'Rose',denim:'Denim',tide:'Lagoon',grove:'Fern',iris:'Lilac',apricot:'Clay'};
async function themeSettings(target){
 await loadingLook;
 const draft={...activeLook(look,target?.id)},preview=el('section','sample'),paper=el('div','paper'),img=el('img');
 img.alt='';paper.append(img);
 preview.setAttribute('aria-label','Live chat preview');
 preview.append(paper,el('article','bubble','A walk by the lake?'),el('article','bubble mine',t('Meet you at six!')),el('span','sampleAccent',t('Live preview')));
 const choices=el('div','swatches'),photoTools=el('div','photoTools');
 const refresh=()=>{
  preview.dataset.wall=me.prefs.wall||'plain';
  showTheme(preview,draft);photoTools.hidden=!draft.photo;
  for(const b of choices.children)b.setAttribute('aria-pressed',b.dataset.palette===draft.palette);
 };
 for(const [key,name] of Object.entries(palettes)){
  const b=button(name,()=>{draft.palette=key;draft.photo='';refresh();reveal(preview,'tab')});
  b.dataset.palette=key;b.prepend(el('span','chip'));choices.append(b);
 }
 const file=el('input');file.type='file';file.accept='image/*';file.hidden=true;
 const upload=button('Choose background photo',()=>file.click(),'outline wide','photo');
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f)return;
  const blob=await editImage(f,'wallpaper');
  if(!blob||!file.isConnected)return;
  const photo=await dataURL(blob);
  const palette=await matchPhoto(photo);
  Object.assign(draft,{photo,palette});refresh();
 };
 const remove=button('Remove photo',()=>{draft.photo='';refresh()},'plain');
 const match=button('Match colors',async()=>{draft.palette=await matchPhoto(draft.photo);refresh()},'plain');
 const tools=el('div','row');tools.append(match,remove);
 photoTools.append(slider('Blur',0,22,draft.blur,1,' px',v=>{draft.blur=v;refresh()}),
  slider('Dim',0,85,draft.dim,1,'%',v=>{draft.dim=v;refresh()}),tools);
 async function persist(reset){
  save.disabled=clear.disabled=true;
  try{
   const next=saveLook(look,draft,target?.id,reset,defaults);
   await personal('wallpaper',next.palette||next.photo||next.chats?next:null);
   look=next;applyLook();
   if(save.isConnected){close();toast(reset?'Default chat theme restored':'Chat theme saved')}
  }finally{save.disabled=clear.disabled=false}
 }
 const save=button('Save theme',()=>persist(false),'primary wide');
 const clear=button(target?'Use app theme':'Reset to default',()=>persist(true),'plain wide');
 refresh();
 open('Chat Theme',el('small','detail',target?t('Only your chat with ')+target.name+' on this device':t('Default for chats on this device')),preview,choices,...(target?[]:[upload,file,photoTools]),
  el('small','detail',target?t('Choose a color set or follow the app theme.'):t('Choosing a preset replaces the current photo when saved. Individual chat themes stay in place.')),
  save,clear);
}
async function privateNotes(text=''){
 const current=peer,id='notes/'+current.id,previous=await personal(id);
 if(peer?.id!==current.id)return;
 const note=field('Notes for '+current.name,[previous,text].filter(Boolean).join('\n\n'),'textarea');
 note.controlEl.rows=7;
 const save=button('Save notes',async()=>{
  save.disabled=true;
  try{
   const value=note.controlEl.value;
   await personal(id,value.trim()?value:null);
   if(save.isConnected){close();toast(value.trim()?'Notes saved on this device':'Notes removed')}
  }finally{save.disabled=false}
 },'primary wide');
 open('Private notes',el('p','detail',t('Only you can see these notes. They stay encrypted in this browser, separate from your message history. Clear the text and save to delete them.')),note,save);
 note.controlEl.focus();note.controlEl.setSelectionRange(note.controlEl.value.length,note.controlEl.value.length);
}
function renderProfile(list){
 const p=me.prefs,stamp=[me.name,me.handle,me.photo,me.bio,p.mood,p.photo,p.bio,p.online,p.last,!!me.email,offline];
 if(unchanged(list.profileState,stamp))return;
 list.profileState=stamp;
 const root=el('section','profileHub'),card=el('div','identityCard'),shortcuts=el('div','profileShortcuts');
 const handle=button('@'+me.handle,copyUsername,'handleCopy','copy');
 handle.title='Copy username';
 const pic=avatar(me);
 if(me.photo){
  const view=button('',()=>showPortrait(me,me.photo),'ownPortrait');
  view.setAttribute('aria-label','View profile photo');view.append(pic);card.append(view);
 }else card.append(pic);
 card.append(el('h2','',me.name),handle);
 if(me.bio)card.append(el('p','profileBio',me.bio));
 const edit=button('Edit profile',()=>profileSettings(true),'primary','ink');
 const qr=button('My QR',shareCode,'outline','qr');
 shortcuts.append(edit,qr);card.append(shortcuts);
 const actions=el('div','profileLinks');
 const row=(title,caption,fn,ico)=>{
  const action=button('',fn,'profileLink',ico);
  action.append(nameBox({name:title},caption));actions.append(action);return action;
 };
 const mood=row('Mood',p.mood||'Set a status for contacts',moodSheet,'moment');
 const preview=row('View as','Check what others can see',profilePreview,'eye');
 const privacy=row('Privacy settings','Activity, photo and read receipts',privacySettings,'shield');
 const style=row('Appearance','Mode, accent and text size',styleSettings,'theme');
 if(!me.email||offline){
  for(const b of [edit,mood,preview,privacy,style])b.disabled=true;
  card.append(el('small','',t('Reconnect to edit or preview your profile.')));
 }
 root.append(card,actions);list.replaceChildren(root);
}
function moodSheet(){
 const input=field('Visible to contacts',me.prefs.mood||'');
 input.controlEl.maxLength=24;input.controlEl.placeholder='What are you up to?';
 const chips=el('div','moodChips');
 for(const title of ['Studying','In focus','Free to talk','On the move','Away','Clear']){
  chips.append(button(title,()=>{input.controlEl.value=title==='Clear'?'':title},'outline'));
 }
 const save=button('Save mood',async()=>{
  save.disabled=true;
  try{await set('mood',input.controlEl.value.trim());if(save.isConnected)close();renderList()}
  finally{save.disabled=false}
 },'primary wide');
 open('Mood',input,chips,save);
}
function profilePreview(){
 const selector=el('div','viewAs'),card=el('div','identityCard'),info=el('div','visibilityRows');
 function show(contact){
  const visible=previewIdentity(me,contact);
  for(const [i,b] of [...selector.children].entries())b.setAttribute('aria-pressed',String(contact===(i===0)));
  if(!contact&&me.prefs.discoverable===false){
   card.replaceChildren(el('h3','',t('Hidden from search')));
   info.replaceChildren(el('p','detail',t('New people cannot find you by username or QR. Existing contacts and pending requests stay connected.')));
   return;
  }
  card.replaceChildren(avatar(visible),el('h2','',visible.name),el('p','','@'+visible.handle));
  if(visible.mood)card.append(el('strong','',visible.mood));
  if(visible.bio)card.append(el('p','profileBio',visible.bio));
  info.replaceChildren();
  for(const [title,value] of [['Online status',visible.sharesOnline],['Last seen',visible.sharesLast]]){
   const row=el('div','',title);row.append(el('strong','',value?t('Visible'):t('Hidden')));info.append(row);
  }
 }
 selector.append(button('Contact',()=>show(true)),button('Non-contact',()=>show(false)));
 show(true);open('View as',selector,card,info,button('Privacy settings',privacySettings,'outline wide','shield'));
}
function profileSettings(fromTab=false){
 const direct=fromTab===true;
 const name=field('Display name',me.name),mood=field('Mood · visible to contacts',me.prefs.mood||''),bio=field('Bio',me.bio,'textarea');
 const file=el('input');file.type='file';file.accept='image/*';file.hidden=true;
 const card=el('div','profileCard'),pic=avatar(me),actions=el('div','studioTools');
 const edit=button('Crop',()=>crop(photo)),remove=button('Remove',()=>submitPhoto(''),'danger');
 let photo=me.photo;
 const change=button('Choose photo',()=>file.click(),'outline','photo');
 async function submitPhoto(value){
  actions.inert=true;
  try{
   await update({photo:value});photo=value;
   pic.replaceChildren(...avatar({...me,photo}).childNodes);
   edit.hidden=remove.hidden=!photo;toast(photo?'Profile photo saved':'Photo removed');
  }finally{actions.inert=false}
 }
 async function crop(source){
  const blob=await editImage(source,'profile');
  if(blob&&file.isConnected)await submitPhoto(await dataURL(blob));
 }
 file.onchange=()=>{const f=file.files[0];file.value='';if(f)return crop(f)};
 edit.hidden=remove.hidden=!photo;
 actions.append(change,edit,remove);card.append(pic,el('strong','','@'+me.handle),el('small','',me.email),actions);
 mood.controlEl.maxLength=24;mood.controlEl.placeholder='Studying, sleepy, excited…';
 open(direct?'Edit my profile':'Profile',card,file,name,mood,bio,
 button('Save profile',async()=>{await update({name:name.controlEl.value,bio:bio.controlEl.value},{mood:mood.controlEl.value.trim()});renderList();if(direct)close();else settings()},'primary wide'),direct?button('Cancel',close,'plain wide'):backSettings());
}
const who={everyone:'Everyone',contacts:'Contacts',nobody:'Nobody'};
function privacySettings(){
 open('Privacy',privatePresence(),toggle('Hide inbox and Android message previews',book.hidePreviews,async value=>{
  if(bookError||savingBook)throw Error('Local settings are busy. Try again.');
  const next={...book,hidePreviews:value};savingBook=true;
  try{
   await personal('inbox-lists',next);book=next;
   if(value)for(const p of contacts)clearSnippet(p);
   noticeStamp='';syncStamp='';renderList();await updateNotices();sync();
  }finally{savingBook=false}
 }),togglePref('shield','Hide app when in background'),...Object.entries({last:'Last seen',online:'Online status',photo:'Profile photo',bio:'Bio'}).map(([k,l])=>selectPref(k,l,who,'contacts')),
 button('Hidden chats',hiddenChats,'line','concealed'),
 toggle('Hide archived chats shortcut',book.hideArchive,async value=>{
  if(bookError||savingBook)throw Error('Chat lists are busy. Please retry.');
  const next={...book,hideArchive:value};savingBook=true;
  try{await personal('inbox-lists',next);book=next;renderList()}finally{savingBook=false}
 }),
 el('small','detail',t('Archived chats remain available under Lists. Hidden chats require your PIN on this device.')),
 togglePref('discoverable','Let new people find me by username or QR'),
 selectPref('requests','Contact requests',{everyone:'Everyone',nobody:'Nobody'},'everyone'),
 selectPref('calls','Who can call',{contacts:'Contacts',nobody:'Nobody'},'contacts'),
 togglePref('read','Read receipts'),togglePref('typing','Typing indicator'),
 button('Blocked users',async()=>{
  const {people}=await api('blocked');
  open('Blocked users',...(people.length?people.map(c=>button('Unblock @'+c.handle,()=>act('block',{peer:c.id,on:false}),'line')):[el('p','',t('No blocked users.'))]));
 },'line'),button('How privacy works',$('privacy').onclick,'line'),backSettings());
}
function accentNames(){return me.prefs.mode==='byte'?byteColors:accents}
function styleSettings(){
 const accent=selectPref('accent','Accent color',accents,'jade');
 accent.classList.add('standardAccent');
 const theme=picker('App mode',{system:'System',light:'Light',dark:'Dark',night:'Night (OLED)',byte:'Byte'},me.prefs.mode||'system',async value=>{
  const nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<110;
  const save=set('mode',value);
  renderList();
  if(nearEnd)requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight});
  await save;
 });
 const motion=togglePref('byteMotion','Byte animations');motion.classList.add('byteMotion');
 const colors=selectPref('byteScene','Byte colors',byteColors,me.prefs.accent||'jade');
 colors.classList.add('byteAccent');
 open('Appearance',theme,byteBanner(),colors,motion,button('Chat Theme',()=>themeSettings(),'line','theme'),
  accent,selectPref('wall','Wallpaper',{plain:'Plain',linen:'Fine grid',soft:'Soft tint'},'plain'),
 selectPref('font','Message size',{small:'Small',medium:'Medium',large:'Large'},'medium'),backSettings());
}
function inviteSetting(){
 let hidden=false;
 try{hidden=localStorage.getItem('alerts-skip/'+me?.id)==='1'}catch{}
 $('enableNotices').textContent=directAndroid?t('Get alerts directly from Heshlynk'):t('Get alerts when Heshlynk is closed');
 $('alertInvite').hidden=!!(hidden||page||!ready||offline||(directAndroid?me?.nativeAlerts:me?.subscribed)||(!nativeAndroid&&!('PushManager' in window)));
}
$('skipNotices').onclick=()=>{
 try{localStorage.setItem('alerts-skip/'+me.id,'1')}catch{}
 $('alertInvite').hidden=true;
};
$('enableNotices').onclick=()=>directAndroid?androidSound():notifications();
function alertPanel(slot){
 const connected=!!me.subscribed;
 slot.dataset.connected=String(connected)+'/'+!!me.nativeAlerts;
 const state=el('strong','',connected?t('Alerts on'):t('Alerts off'));
 const feedback=el('small','detail');feedback.setAttribute('role','status');
 function run(label,action,cls='outline wide'){
  return button(label,async e=>{
   const b=e.currentTarget;b.disabled=true;feedback.textContent='';
   try{await action()}catch(err){feedback.textContent=err.message||t('Please try again.')}
   finally{b.disabled=false}
  },cls);
 }
 async function change(subscription){
  await api('subscribe',subscription);
  if(directAndroid&&!subscription.endpoint)await saveOnPhone.alerts('stop').catch(()=>{});
  me.subscribed=!!subscription.endpoint;me.nativeAlerts=false;syncStamp='';
  if(!me.subscribed)try{localStorage.setItem('alerts-skip/'+me.id,'1')}catch{}
  inviteSetting();if(slot.isConnected)alertPanel(slot);sync();
 }
 async function setup(){
  if(nativeAndroid){
   const {ticket,pub}=await api('startAlerts');
   if(!slot.isConnected)return;
   const link=el('a','primary wide',t('Continue in browser'));
   link.href='/alerts.html#'+ticket+'.'+pub;link.rel='noreferrer';link.referrerPolicy='no-referrer';
   slot.replaceChildren(el('strong','',t('Connect this phone')),el('p','',t('Tap Continue, then Allow notifications in your browser. Return here to send a test. The setup link expires in five minutes. Keep it private.')),link,run('Start over',setup,'plain'),feedback);
   return;
  }
  if(!('Notification' in window)||!('PushManager' in window)||!navigator.serviceWorker)throw Error('Open Heshlynk in a browser with push support.');
  if(await Notification.requestPermission()!=='granted')throw Error('Allow notifications in your browser’s site settings, then try again.');
  const {pub}=await api('pushKey');
  await change(await self.heshAlerts.registerAlerts(pub));
 }
 const test=run('Send test alert',async()=>{
  if(directAndroid)await saveOnPhone.alerts('allow');
  const response=await api('testAlert');
  if(response.native){feedback.textContent=t('Look for a Heshlynk notification in a few seconds. If it’s missing, reconnect direct alerts.');return}
  feedback.textContent=t('Test sent. Check for a Heshlynk alert on this device. If missing, check browser and system permissions.');
 },'primary wide');
 slot.replaceChildren(state);
 if(connected)slot.append(test);
 slot.append(run(connected?'Reconnect':'Enable notifications',setup,connected?'outline wide':'primary wide'));
 if(connected)slot.append(run('Turn off on this device',()=>change({endpoint:null}),'plain'));
 slot.append(feedback);
}
function ringtoneOptions(){
 const panel=el('section','ringOptions'),file=el('input'),name=el('strong'),detail=el('small','detail');
 file.type='file';file.accept='audio/*';file.hidden=true;
 let chosen=deviceTone,stopPreview,timeout;
 const stop=()=>{
  clearTimeout(timeout);stopPreview?.();stopPreview=null;
  preview.textContent=t('Preview');icon(preview,'phone');
 };
 const preview=button('Preview',()=>{
  if(phone.active)return toast('Finish your call first.');
  if(stopPreview){stop();return}
  if(!chosen&&nativeTone){
   if(saveOnPhone.ring(true))stopPreview=()=>saveOnPhone.ring(false);
  }else{
   const ctx=readySound();
   if(!ctx)return toast('Enable message and call sounds to preview.');
   stopPreview=chosen?loopTone(ctx,chosen):chord(true);
  }
  if(!stopPreview)return toast('Sound unavailable. Try again.');
  preview.textContent=t('Stop preview');timeout=setTimeout(stop,!chosen&&!nativeTone?1700:6000);
 },'outline','phone');
 const choose=button('Choose audio file',()=>{stop();file.click()},'line','file');
 const reset=button(nativeTone?'Use Android sound':'Use default tone',()=>{stop();chosen=null;draw()},'plain');
 const save=button('Save ringtone',async()=>{
  stop();save.disabled=true;
  const next=chosen;
  try{
   await personal('call-tone',next);deviceTone=next;
   if(panel.isConnected)notifications();
   toast('Ringtone saved on this device');
  }catch{toast('Could not save the ringtone. Check device storage.')}
  finally{save.disabled=false}
 },'primary wide');
 function draw(){
  name.textContent=chosen?.name||(nativeTone?t('Android call sound'):t('Heshlynk chime'));
  detail.textContent=chosen?t('On this device'):'8 MB max · First 25 seconds';
  reset.hidden=!chosen;save.hidden=chosen===deviceTone;
 }
 file.onchange=async()=>{
  const source=file.files[0];if(!source)return;
  file.value='';choose.disabled=save.disabled=true;stop();
  try{
   const next=await importTone(source);
   if(panel.isConnected){stop();chosen=next;draw()}
  }catch{toast('Choose a playable audio file up to 8 MB.')}
  finally{choose.disabled=save.disabled=false}
 };
 const row=el('div','toneChoice');row.append(name,preview);
 panel.append(row,detail,file,choose,reset,save);draw();
 const pause=()=>{if(document.hidden)stop()};
 document.addEventListener('visibilitychange',pause);
 overlayCleanup=()=>{stop();document.removeEventListener('visibilitychange',pause)};
 return panel;
}
async function androidSound(kind){
 if(!directAndroid)return;
 try{
  await saveOnPhone.alerts('allow');
  let linked=me.nativeAlerts&&me.prefs.push!==false;
  if(linked&&nativeAlertsV2)linked=await saveOnPhone.alerts('check');
  if(!linked){
   const proof=b64(crypto.getRandomValues(new Uint8Array(32)));
   await api('enableNative',{proof});
   try{await saveOnPhone.alerts('start:'+proof)}
   catch(e){await api('subscribe',{endpoint:null}).catch(()=>{});syncStamp='';throw e}
   me.nativeAlerts=me.subscribed=true;noticeStamp='';syncStamp='';
   await updateNotices();inviteSetting();sync();
  }
  if(!kind&&me.prefs.sound!==false)return toast('Notifications on');
  if(me.prefs.sound===false){
   if(!confirm(t('Turn message and call sounds back on?')))return;
   await update({},{sound:true});
  }
  if(!kind)return toast('Notifications on');
  if(kind==='ringTest'){
   if(phone.active)return toast('Finish your call first');
   const result=await api('testAlert',{ringTest:true});
   return toast(result.ringTest?'Lock your phone now. Test ring in 6 seconds.':'Test unavailable. Try again later.');
  }
  await saveOnPhone.alerts(kind==='messages'&&nativeAlertsV2?'messages':kind==='calls'&&nativeTone?'ringtone':'settings');
 }catch(e){
  if(e.message.startsWith('Allow notifications'))return saveOnPhone.alerts('settings').catch(()=>toast(e.message));
  toast(e.message);
 }
}
function notifications(){
 const messages=button('Message notifications',()=>{
  if(directAndroid)return androidSound('messages');
  const panel=el('section','alertSetup');
  open('Message notifications',panel,togglePref('sound','Sounds'),button('Back',notifications,'plain wide','back'));
  alertPanel(panel);
 },'line','bell');
 const calls=button('Call ringtone',()=>{
  if(directAndroid)return androidSound('calls');
  open('Call ringtone');
  content.append(ringtoneOptions(),button('Back',notifications,'plain wide','back'));
 },'line','phone');
 const hours=button('Quiet hours',()=>{
  const from=field('Start',me.prefs.start,'time'),to=field('End',me.prefs.end,'time');
  const save=async(start,end)=>{
   if(!!start!==!!end)return toast('Choose both times.');
   try{await update({},{start,end,offset:new Date().getTimezoneOffset()});notifications()}
   catch(e){report(e)}
  };
  open('Quiet hours',from,to,button('Save quiet hours',()=>save(from.controlEl.value,to.controlEl.value),'primary wide'),
   button('Turn off',()=>save('',''),'plain wide'));
 },'line','quiet');
 const choices=[messages,calls,hours];
 if(nativeChannels)choices.push(button('Delivery status',()=>saveOnPhone.alerts('delivery').catch(report),'line','bell'));
 for(const row of choices){
  row.classList.add('soundChoice');
  const end=el('span','soundEnd');icon(end,'back');row.append(end);
 }
 open('Notifications',...choices);
 if(nativeAlertsV2&&Number(navigator.userAgent.match(/HeshlynkBuild\/(\d+)/)?.[1])>=25){
  const test=button('Test background ring',async()=>{
   test.disabled=true;
   try{await androidSound('ringTest')}finally{setTimeout(()=>test.disabled=false,15000)}
  },'plain wide','bell');
  content.append(test);
 }
}
function securitySettings(){
 open('Security',button(user.pin?'Turn off PIN':'Set app PIN',async()=>{
  if(user.pin)return removePin();
  const input=field('Device PIN (6–12 digits)','','password');input.controlEl.inputMode='numeric';
  open('App lock',el('p','',t('This PIN protects the saved session on this device. You can sign out and sign back in if you forget it.')),input,button('Enable PIN',async()=>{
   const pin=input.controlEl.value;if(!/^\d{6,12}$/.test(pin))return toast('Choose 6–12 digits.');
   const salt=crypto.randomUUID(),{key}=await credentials(salt,pin);
   const saved={salt,box:await seal(key,'pin',user)};await local('put','session',saved);user.pin=saved;updateNotices();locks?.postMessage('lock');
   $('lock').hidden=false;settings();
  },'primary wide'));
 },'line','lock'),
 ...(user.pin?[selectPref('lockAfter','Lock in background',{0:'Manually',30:'30 seconds',60:'1 minute',300:'5 minutes',900:'15 minutes'},60)]:[]),
 button('Active sessions',async()=>{
  const x=await api('devices');
  open('Sessions',...x.devices.map(d=>d.id===x.current?el('p','',d.label+' · This device'):button('Sign out '+d.label+' · '+stamp(d.active),()=>act('revoke',{device:d.id}),'line')),
   button('Sign out everywhere',()=>logout(true),'danger line'),backSettings());
 },'line'),button('Change password',()=>passwordForm(false),'line'),
 ...(mailEnabled?[button('Reset by email',()=>passwordForm(false,true),'line','shield')]:[]),
 button(me.recovery?'Replace recovery key':'Set up recovery key',recoverySettings,'line','lock'),
 button('Delete account and data',()=>passwordForm(true),'line danger'),backSettings());
}
function passwordForm(erase,byMail=false){
 const current=field('Current password','','password'),next=field('New password','','password');
 const otp=field('Email code');
 otp.controlEl.inputMode='numeric';otp.controlEl.maxLength=8;
 const get=button('Email me a code',()=>sendCode(me.email,false,get),'outline wide');
 open(erase?'Delete account?':byMail?'Reset by email':'Change password',el('p','',erase?t('Your account and shared message history will be permanently removed. Exported or downloaded copies may still exist.'):t('Other sessions will be signed out. Create a fresh recovery key afterward.')),...(byMail?[get,otp]:[current]),...(erase?[]:[next]),
 button(erase?'Permanently delete':'Change password',async()=>{
  if(byMail&&!/^\d{8}$/.test(otp.controlEl.value.trim()))return toast('Enter the eight-digit code sent to your email.');
  const {proof}=byMail?{}:await credentials(me.email,current.controlEl.value);
  if(erase){
   await drafts.flush();await api('erase',{proof});
   for(const k of await local('getAllKeys'))if(k.startsWith(me.id+'/'))await local('delete',k);
   return reset();
  }
  if(next.controlEl.value.length<12)return toast('Use at least 12 characters.');
  const k=await credentials(me.email,next.controlEl.value);
  await api(byMail?'deviceReset':'password',{proof,otp:byMail?otp.controlEl.value.trim():undefined,next:k.proof,alias:await aliasProof(me.handle,next.controlEl.value),wrapped:await seal(k.key,me.pub,user.privateKey)});
  me.recovery=false;close();toast('Password updated');
 },erase?'red wide':'primary wide'));
}
const backSettings=()=>button('Back to settings',settings,'plain wide');
function modePicker(){
 const group=el('div','modes');
 group.setAttribute('role','group');group.setAttribute('aria-label','App mode');
 for(const [mode,name,ico] of [['byte','Byte','pixel'],['night','Night (OLED)','moon'],['system','System','auto']]){
  const b=button(name,async()=>{
   group.inert=true;
   try{
    const saved=set('mode',mode);
    for(const item of group.children)item.setAttribute('aria-pressed',item===b);
    renderList();await saved;
   }finally{group.inert=false}
  },'modeOption',ico);
  b.dataset.option=mode;b.setAttribute('aria-pressed',(me.prefs.mode||'system')===mode);
  group.append(b);
 }
 return group;
}
function renderOutbox(){
 const list=$('outboxRows');
 list.replaceChildren();
 for(const {id,request,sending,failed,error} of deliveries.ordered()){
  const item=el('section'),buttons=el('div','row');
  const recipient=contacts.find(c=>c.id===request.peer);
  const who=recipient&&isProtected(recipient)?'Locked chat':recipient?.name||'Unavailable contact';
  item.append(el('strong','',who),el('small','',sending?t('Sending…'):failed?error:offline?t('Waiting for connection'):t('Waiting to send')));
  if(!sending){
   const cancel=button('Cancel send',async()=>{await deliveries.cancel(id);optimistic.delete(request.nonce)},'danger');
   buttons.append(cancel);
   if(!offline)buttons.append(button('Retry',()=>deliveries.retry(id),'plain'));
  }
  item.append(buttons);list.append(item);
 }
 if(!list.children.length)list.append(el('p','',t('Your outbox is empty.')));
}
function showOutbox(){
 const list=el('div');list.id='outboxRows';
 open('Outbox',list,backSettings());renderOutbox();
}
function showUpdates(){
 const status=el('p','detail'),android=el('section','appVersion'),check=button('Check now',refresh,'outline wide');
 android.hidden=!nativeAndroid;
 async function refresh(){
  check.disabled=true;status.textContent=t('Checking…');
  const ok=await releases.check(true);
  if(!check.isConnected)return;
  check.disabled=false;render(ok);
 }
 function render(ok){
  status.textContent=ok===false?t('Can’t check for updates right now. Check your connection and try again.'):
   releases.available?t('Web update ready. Return to the chat list and leave it idle for a few seconds.'):
   releases.lastCheck?t('Web app up to date · Checked ')+time(releases.lastCheck):t('Checking for updates…');
  if(!nativeAndroid)return;
  const info=androidUpdate(navigator.userAgent,releases.android);
  if(packaged&&ok!==false&&info.known)status.textContent=t('Checked')+' '+time(releases.lastCheck);
  const title=el('strong','',info.available?'Android '+info.latest+' available':info.known?t('Android app up to date'):t('Android app'));
  const installed=el('p','detail',t('Installed version ')+info.installed);
  android.replaceChildren(title,installed);
  if(!info.available)return;
  if(info.code>=23&&location.hostname!=='heshlynk.heshlynk.workers.dev'){
   android.append(el('p','detail',t('Heshlynk is moving to Cloudflare. Back up important chats and files, save drafts and check your password before updating. Sign in again and restore your PIN and chat locks afterward.')));
  }
  if(info.inApp){
   const update=button('Update Heshlynk',async()=>{
    if(busy||rec||phone.active||pendingEdits.length||deliveries?.ordered().length)return toast('Finish calls, recordings and outgoing messages first.');
    update.disabled=true;
    try{
     await drafts.flush();
     if(!update.isConnected||!modal.open||draftError){if(draftError)toast('Save your draft before updating.');return}
     saveOnPhone.installUpdate();
    }catch(error){report(error)}
    finally{setTimeout(()=>{update.disabled=false},900)}
   },'primary wide','down');
   android.append(el('p','detail',t('Heshlynk verifies the download. Android will ask you to confirm the update.')),update);
  }else{
   const link=el('a','primary wide',t('Download Heshlynk ')+info.latest);
   link.href='/Heshlynk.apk?v='+info.code;link.rel='noreferrer';
   android.append(el('p','detail',t('Open the completed download and tap Update. Future versions can update here once you install 1.8 or newer.')),link);
  }
 }
 render();
 open('App updates',android,el('h3','',t(packaged?'Installed app':'Automatic web updates')),status,check,
  el('p','detail',t(packaged?'The interface is installed on this device. Update the signed APK here to get new features.':'Web changes load when the chat list is idle. Open conversations, calls, recordings and unsent messages delay a refresh.')),backSettings());
 const listener=()=>{if(check.isConnected)render()};
 releases.onCheck=listener;
 overlayCleanup=()=>{if(releases.onCheck===listener)releases.onCheck=null};
 refresh();
}
function settingsSearch(){
 const current=$('settingQuery');
 if(current){current.value='';current.oninput();current.closest('label').remove();$('settingEmpty')?.remove();$('settingsFind').setAttribute('aria-expanded','false');$('settingsFind').focus();return}
 const search=el('label','settingsQuery'),input=el('input'),empty=el('p','detail',t('No matching settings'));
 icon(search,'search');input.type='search';input.id='settingQuery';input.placeholder='Search settings';input.setAttribute('aria-label','Search settings');
 empty.id='settingEmpty';empty.hidden=true;
 const keywords={
  'Privacy':'online last seen read receipts typing requests photo bio blocked users hide archived hidden chats lock discovery QR',
  'Security':'pin password login active sessions delete account recovery devices app lock',
  'Chat Theme':'wallpaper background colors bubbles blur',
  'Appearance':'dark light system byte night motion text size font color',
  'Notifications':'alerts message sound ringtone call tone quiet hours do not disturb',
  'Storage':'media cache files downloads gallery auto-save photos documents videos',
  'Heshlynk Assistant':'help ask ai',
  'Help':'issues feedback support message owner',
  'Owner inbox':'ban suspend reports support',
  'My new messages':'timer disappear expiry',
  'Restore default settings':'reset preferences'
 };
 const rows=[...content.children].filter(x=>!x.hidden),headings=rows.filter(x=>x.matches('h3'));
 input.oninput=()=>{
  const words=input.value.trim().toLowerCase().split(/\s+/);
  let count=0,section='';
  for(const row of rows){
   if(headings.includes(row)){section=row.textContent;continue}
   const title=row.textContent.trim(),extra=Object.keys(keywords).find(k=>title.startsWith(t(k)));
   const terms=[title,section,keywords[extra],row.matches('.contact')?'my profile picture name bio edit':''].join(' ').toLowerCase();
   row.hidden=!words.every(word=>terms.split(/[^\p{L}\p{N}]+/u).some(part=>part.startsWith(word)));if(!row.hidden)count++;
  }
  for(const h of headings){
   let item=h.nextElementSibling;
   while(item&&item!==empty&&!headings.includes(item)&&item.hidden)item=item.nextElementSibling;
   h.hidden=!item||item===empty||headings.includes(item);
  }
  empty.hidden=count!==0;modal.scrollTop=0;
 };
 search.append(input);content.prepend(search);content.append(empty);modal.scrollTop=0;
 $('settingsFind').setAttribute('aria-expanded','true');input.focus();
}
$('settingsFind').onclick=settingsSearch;
const support=supportDesk({api,open,button,el,icon,field,picker,stamp,toast,settings,modal,refresh:()=>{syncStamp='';sync()}});
function settings(){
 open('Settings',contactRow(me,me.prefs.mood||'@'+me.handle,profileSettings),modePicker(),el('h3','sectionTitle',t('Account & privacy')),
 ...(deliveries?.ordered().length?[button('Outbox',showOutbox,'line','send')]:[]),
 button('Heshlynk Assistant',$('helper').onclick,'line','desk'),button('Privacy',privacySettings,'line','shield'),button('Security',securitySettings,'line','lock'),
 el('h3','sectionTitle',t('Chat & appearance')),languagePicker(picker,async()=>{await drafts.flush();return !draftError&&!busy&&!rec&&!phone.active}),button('Automatic translation',translationSettings,'line','translate'),button('Chat Theme',()=>themeSettings(),'line','theme'),button('Appearance',styleSettings,'line','eye'),button('Notifications',notifications,'line','bell'),
 selectPref('ttl','My new messages',timers,0),button('Open encrypted backup',openBackup,'line','saved'),
 ...(oldCopies.length?[button('Open saved Orbit chats',oldChats,'line')]:[]),
 el('h3','sectionTitle',t('This device')),button('Storage',storageSettings,'line','file'),button(androidUpdate(navigator.userAgent,releases.android).available?'App updates · New version':releases.available?'App updates · Ready':'App updates',showUpdates,'line','restore'),...(!nativeAndroid?[button('Get Heshlynk',installOptions,'line','down')]:[]),
 ...support.entries(),button('Privacy notice',()=>location.assign(language==='id'?'/privacy-id.html':'/privacy.html'),'line','shield'),
 button('Restore default settings',restoreSettings,'line','restore'),
 button('Sign out',()=>logout(),'line danger'));
}
const shortcuts=$('shortcuts'),moreButton=$('inboxMore');
function anchorShortcuts(){
 const edge=moreButton.getBoundingClientRect();
 if(!edge.width){shortcuts.close();return}
 shortcuts.style.setProperty('--menu-top',Math.round(edge.bottom+3)+'px');
 shortcuts.style.setProperty('--menu-right',Math.max(8,Math.round(innerWidth-edge.right))+'px');
}
moreButton.onclick=()=>{
 shortcuts.showModal();anchorShortcuts();shortcuts.scrollTop=0;
 moreButton.setAttribute('aria-expanded',String(shortcuts.open));
};
shortcuts.onclose=()=>moreButton.setAttribute('aria-expanded','false');
shortcuts.onclick=e=>{
 if(e.target!==shortcuts)return;
 const r=shortcuts.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)shortcuts.close();
};
shortcuts.onkeydown=e=>{
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
 const items=[...shortcuts.querySelectorAll('button:enabled')],at=items.indexOf(document.activeElement);
 e.preventDefault();
 const next=e.key==='Home'?0:e.key==='End'?items.length-1:(at+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;
 items[next].focus();
};
window.addEventListener('resize',()=>{if(shortcuts.open)anchorShortcuts()});
function jumpToList(view){
 if(page)pages(0);
 clearSearch();switchList(view);
}
for(const [id,action] of Object.entries({
 catchUp:hub.catchUp,newGroup:()=>openGroups('create'),scanContact:scanFriend,shareCode,
 hiddenChats,flaggedChats:()=>jumpToList(4),archivedChats:()=>jumpToList(3),
 updateApp:showUpdates,settings
})){
 $(id).onclick=()=>{shortcuts.close();return action()};
}
const phone=calling({nativeCall:state=>saveOnPhone?.call?.(state),api,crypt,ding,quiet,toast,avatar,refresh:wakeInbox,me:()=>me});
if(nativeAlertsV2)saveOnPhone.onInbox(()=>{liveThread();wakeInbox()});
if(nativeAlertsV2)saveOnPhone.onAnswer(id=>{reconnectAt=0;phone.answerFromAlert(id,!!user?.token&&!locking);wakeInbox()});
$('voiceCall').onclick=()=>phone.start(peer,false);$('videoCall').onclick=()=>phone.start(peer,true);
// Keep one browser step above the inbox. Back always unwinds visible layers,
// including dialogs opened by a button instead of a route.
function nested(){
 return shortcuts.open||modal.open||document.querySelector('.studio[open],.portrait[open],#chatPhoto[open]')||peer||page||tab||$('filter').value||authMode||phone.active;
}
function armBack(){
 if(nativeAndroid)return;
 if(nested()&&!history.state?.lynk)history.pushState({lynk:true},'');
}
function stepBack(){
 returning=true;try{return goBack()}finally{returning=false}
}
function goBack(){
 if(phone.expanded)return phone.minimize();
 if($('chatPhoto').open)return $('chatPhoto').photoBack();
 if(endSelection())return;
 if(selected)return clearSelection(true);
 if(shortcuts.open){shortcuts.close();return}
 const studio=document.querySelector('.portrait[open],.studio[open]');
 if(studio)studio.close();
 else if(modal.open){
  const groupPreferences=modal.querySelector('.groupPreferences');
  if(groupPreferences)return groupPreferences.back();
  if(content.querySelector('.groupAttachments .translationPanel'))return content.querySelector('.groupAttach').click();
  if($('groupEmojiPanel')?.hidden===false)return $('groupEmoji').click();
  if($('settingQuery'))return settingsSearch();
  if(modal.exitRelay?.())return;
  if(modal.listBack)return modal.listBack();
  if($('close').disabled)return;
  const title=modal.sectionTitle||modal.querySelector('h2').textContent;
  if(title==='Class Board')return content.querySelector('.boardBack')?.click();
  if(title==='Group chat'&&content.querySelector('.groupSearch:not([hidden])'))return content.querySelector('.groupSearchClose').click();
  if(['Create group','Group chat','Group details'].includes(title))return showGroups();
  if(title==='Call ringtone'||title==='Message notifications'||title==='Quiet hours')return notifications();
  if(['Automatic translation','Security','Privacy settings','Privacy','Notifications','Chat Theme','Appearance','Storage','App updates','Edit profile','Profile','Restore default settings?'].includes(title)&&ready)settings();
  else if(['Sessions','App lock','Change password','Recovery key','Delete account?'].includes(title))securitySettings();
  else if(['Auto translate','Time capsule','Shared space','Shared checklist','New moment','Send attachment','Send photo'].includes(title)&&peer)$('attach').onclick();
  else close();
 }
 else if(emojis.open)return emojis.close(true);
 else if(rec)cancelRecording();
 else if(reply||editing)cancelReply();
 else if(filter)view('');
 else if(peer)choose(null);
 else if($('filter').value)clearSearch();
 else if(tab||page)pages(0);
 else if(authMode&&!$('submit').disabled){if(joinStep===2)joinPage(1);else if(google)location.replace('/');else auth(false)}
 else if(phone.active)phone.expand();
}
if(nativeAndroid)window.heshlynkBack=()=>{
 if(!nested())return false;
 stepBack();return true;
};
window.addEventListener('popstate',()=>{stepBack();armBack()});
modal.oncancel=e=>{e.preventDefault();stepBack()};
document.addEventListener('click',()=>queueMicrotask(armBack),true);
new MutationObserver(armBack).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
$('filter').addEventListener('input',armBack);

window.addEventListener('pagehide',()=>{$('chatPhoto').close();stopVoice();drafts.flush();cancelRecording();phone.stop()});
if(packaged){
 // An upgraded installation may still have the old web-only worker.
 navigator.serviceWorker?.getRegistration().then(r=>r?.unregister()).catch(()=>{});
}else if('serviceWorker'in navigator){
 navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
 const shareLanguage=()=>navigator.serviceWorker.controller?.postMessage('ui:'+language);
 navigator.serviceWorker.addEventListener('controllerchange',shareLanguage);
 navigator.serviceWorker.ready.then(reg=>reg.active?.postMessage('ui:'+language)).catch(()=>{});
}
const releases=autoUpdates({
 packaged,
 state:()=>({
  ready:ready&&!offline&&!locking&&!document.documentElement.hasAttribute('data-covered'),
  busy:!!(nested()||rec||busy||editing||reply||draftError||pendingEdits.length||deliveries?.ordered().length||
   $('draft').value||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,[contenteditable=true]'))
 }),
 flush:()=>drafts.flush(),
 announce:()=>{if(ready&&!document.querySelector('dialog[open]'))toast('Update ready. It will apply when the chat list is idle.')}
});
init().catch(report);poll();
requestAnimationFrame(()=>setTimeout(()=>$('launch')?.remove(),350));

// A share is a request to review, never permission to send. No file URI,
// recipient or message supplied by another app is trusted.
let photoQueue=[],photoLoading=false;
if(packaged){
 saveOnPhone.onPhotos(ids=>{photoQueue=ids;offerPhotos()});
 modal.addEventListener('close',()=>setTimeout(offerPhotos,250));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(offerPhotos,300)});
}
async function offerPhotos(){
 if(!packaged||!photoQueue.length||!ready||locking||document.hidden||phone.active||
    photoLoading||document.querySelector('dialog[open]')||rec||busy||editing)return;
 const queue=photoQueue,who=user.id;
 photoLoading=true;
 try{
  const photo=await sharedPhoto(queue[0],fileLimit);
  if(who!==user?.id||locking||photoQueue!==queue)return;
  queue.shift();
  const preview=el('img','sharedPreview');preview.alt=t('Photo');
  const src=URL.createObjectURL(photo);preview.src=src;
  const search=el('input'),list=el('div','photoTargets');
  search.type='search';search.placeholder=t('Search chats');search.setAttribute('aria-label',search.placeholder);
  function populate(){
   const q=search.value.trim().toLocaleLowerCase();
   const targets=[...contacts.filter(p=>p.state==='friend'&&!isHidden(p)&&!isProtected(p)&&!pins.issue(p.id)),
    ...roomRows.filter(p=>p.joined&&p.trusted)];
   list.replaceChildren();
   for(const p of targets.filter(p=>p.name.toLocaleLowerCase().includes(q))){
    const pick=async()=>{
     if(!ready||locking||user?.id!==who||!modal.open)return;
     if(p.group){
      const {groups}=await import('./groups.js');
      if(!preview.isConnected||locking||user?.id!==who)return;
      close();return groups({...toolContext(),showGroups},{room:p.id,photo});
     }
     const next=contacts.find(c=>c.id===p.id&&c.state==='friend');
     if(!next||isHidden(next)||isProtected(next)||pins.issue(next.id))return toast('Contact unavailable.');
     close();choose(next);
     if(peer?.id===next.id)review(photo,false,undefined,true);
    };
    list.append(p.group?button(p.name,pick,'line','users'):contactRow(p,'',pick));
   }
   if(!list.children.length)list.append(el('p','detail',t('No chats found')));
  }
  search.oninput=populate;populate();
  open('Share photo',preview,search,list,button('Cancel',()=>{photoQueue=[];close()},'plain wide'));
  overlayCleanup=()=>URL.revokeObjectURL(src);
 }catch(e){photoQueue=[];toast(e.message||'Photo unavailable.')}
 finally{photoLoading=false}
}
