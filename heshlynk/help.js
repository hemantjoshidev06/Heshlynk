// This guide runs before network consent, quota checks and model requests.
// Keep these replies out of the online conversation, including future turns.
const topics=[
 ['Hidden chats',/\b(hide (a |my )?chat|hidden chats?|unhide|hide archived chats)\b/,'Set a PIN under Settings → Security. Hold a chat and tap Hide chat. Use ⋮ → Hidden chats and enter your PIN to open or unhide it. This applies on this device. Calls and alerts can still arrive.'],
 ['Archived chats',/\b(archive|archived|unarchive)\b/,'Hold a chat and choose Archive chat. Open Archived chats above the list or use Lists → Archived. Under Settings → Privacy you can hide the shortcut. Archiving alone does not lock a chat.'],
 ['Contact names',/\b(edit contact name|rename (a |my )?(friend|contact|chat)|nickname|save (a |my )?contact name|change (a |my )?(friend s|contact s) name)\b/,'Tap the name at the top of the chat and choose Edit contact name. Save a private name, or tap Use profile name to reset it. Only your devices see the saved name. You can still check the @username in Contact details.'],
 ['More options',/\b(three dots?|3 dots?|more options|inbox shortcuts|where (are|is) (the )?settings|how (do i |to )?(find|open) settings)\b/,'Tap ⋮ at the top right of the inbox, beside +. Choose Settings, New group, Scan QR, My QR, Reply later, Archived chats or App updates. The + button adds a contact.'],
 ['Ink Relay',/\b(ink ?relay|skribbl?|scribbl\w*|drawing game|draw and guess|word choices|guessing game)\b/,'Open a friend’s chat → + beside the message box → Ink Relay. Choose 1–10 rounds and 15–300 seconds, then send the invitation. Open it on both devices. Each artist picks one of four words before the timer starts. A correct guess or timeout swaps roles. Tap Full screen to expand the board.'],
 ['Chat theme',/\b(chat theme|chat wallpaper|chat background|bubble colo[u]?rs)\b/,'Open Settings → Chat Theme. Preview a preset or tap Choose background photo, adjust blur and dim, then tap Save theme.'],
 ['Appearance',/\b(byte mode|night mode|dark mode|light mode|app mode|amoled)\b/,'Go to Settings → Appearance → App mode. Pick Byte, Night (OLED), Dark, Light or System. Chat Theme controls chat backgrounds separately.'],
 ['Groups',/\b(group chat|new group|create (a )?group|join (a )?group|group invitation)\b/,'Tap ⋮ → New group or open Chats → Groups → New group. Give it a name and select 2–11 accepted contacts. Recipients can join or decline from Groups. Group chat supports encrypted text and needs an internet connection.'],
 ['Offline exchange',/\b(offline exchange|nearby (messages?|chat)|without internet|offline chat)\b/,'Open a chat with a synced contact and tap + → Offline exchange. Show your message QR to your contact. They open the same tool and tap Scan their message. You can exchange short notes in person without internet. The exchange clears when closed.'],
 ['Contact QR',/\b(scan (a )?qr|qr code|contact qr|my qr)\b/,'Tap ⋮ at the top right of your inbox. Choose My QR to show your username or Scan QR to look up a contact. Check the username before sending your request.'],
 ['Chat shortcuts',/\b(long press|lock (a |my )?chat|chat lock|pin (a |my )?chat|chat shortcuts)\b/,'Hold a contact in the chat list, or right-click on desktop. Pin to top also adds a favorite. You can archive, mute or lock the chat. First set a PIN in Settings → Security. Chat lock applies on this device.'],
 ['Add a friend',/\b(add (a |my )?(friend|contact|someone|people)|find (a |my )?(friend|contact|someone)|contact requests?|start a chat|add kaise|friend kaise)\b/,'Tap Add contact on the chat list. Search by your friend’s username, then tap Send contact request. Once they accept, open their name in Contacts to chat.'],
 ['Profile',/\b(profile (pic|picture|photo|bio)|change my name|edit profile|profile kaise)\b/,'Open Settings and tap your profile at the top. Choose photo to crop or replace the picture. Save your changes. To choose who sees it, use Settings → Privacy → Profile photo.'],
 ['Moments',/\b(share a moment|send a moment|open moments|close moment)\b/,'Open a chat → + → Moments. You can also find Moments in the chat settings. Tap Close moment to return to your conversation.'],
 ['Storage',/\b(pending uploads|attachment storage|file relay|app storage)\b/,'Settings → Storage shows pending attachments and their usage. Back up important chats and any attachments you need on this device before clearing app data.'],
 ['Private notes',/\b(private notes?)\b/,'Open a chat, tap the chat settings button at the top right and select Private notes. Use Shared space from the + menu for a note you both can edit.'],
 ['Time capsule',/\b(time ?capsules?|scheduled messages?|schedule (a |my )?message)\b/,'Open a chat → + → Time capsule. Write a message, choose a date and time, then tap Seal time capsule. Check Scheduled messages in the chat settings before it opens.'],
 ['Memory Lane',/\b(memory lane|on this day)\b/,'Open a friend’s chat → + → Memory Lane. It shows that date in earlier years. If nothing appears, the chat may not have saved messages from those dates.'],
 ['Shared space',/\b(shared space|shared notes?|shared checklist)\b/,'Open a chat → + → Shared space. Edit the shared note and tap Save for both. To share a task list instead, use + → Checklist.'],
 ['Voice notes',/\b(voice (notes?|messages?)|audio (msg|messages?)|record (a )?message)\b/,'In a chat, clear the message box to show the microphone. Tap it and allow microphone access. Tap Review to listen, then send or discard the recording.'],
 ['Calls',/\b(video call|voice call|audio call|call (a |my )?(friend|contact|someone)|make a call)\b/,'Open an accepted contact’s chat. Tap the phone or camera at the top. Allow microphone access and camera access for video. If a call fails, check Settings → Privacy → Who can call. Both people should keep the app open.'],
 ['View once',/\b(view once|one time photo)\b/,'Open a chat → + → View once and choose a photo. After it is viewed, the message shows Opened. A recipient can still capture the screen.'],
 ['Disappearing messages',/\b(disappearing (messages?|chats?)|message timer|auto delete)\b/,'Use the timer in chat settings for both people. For your own default, go to Settings → My new messages. This affects new messages you send. Existing messages keep their original expiry.'],
 ['Search & saved',/\b(search (a |my )?(messages|chat)|saved messages?|starred messages?|pinned messages?)\b/,'Open the chat and tap the top-right chat settings button. Choose Search messages, Saved messages or Pinned messages. Search and Saved messages are also in the + menu.'],
 ['Blocked contacts',/\b(unblock|blocked users|block (someone|a contact|a friend))\b/,'To block, open the chat settings → Contact details → Block contact. To unblock, go to Settings → Privacy → Blocked users.'],
 ['Privacy',/\b(read receipts?|last seen|online status|typing indicator|privacy settings|blue ticks?)\b/,'Go to Settings → Privacy. Change who sees your last seen, online status, profile photo and bio. Read receipts and Typing indicator have separate switches.'],
 ['App lock',/\b(app lock|app pin|lock (my |the )?app|device pin)\b/,'Go to Settings → Security → Set app PIN. Use 6–12 digits. This locks the saved session on this device. Never share a PIN, password or recovery key.'],
 ['Chat backup',/\b(chat backup|back ?up (my |a |this )?(messages|chat)|encrypted backup)\b/,'Open chat settings → Back up this chat. Keep the encrypted file and its password safe. Settings → Open encrypted backup lets you read the backup separately.'],
 ['Call ringtone',/\b(ringtones?|ring tones?|call sounds?)\b/,'Open Settings, Notifications, Call ringtone. In Android, tap Sound.'],
 ['Notifications',/\b(notifications?|alerts?|message sounds?|background notifications?)\b/,'Go to Settings, Notifications. Choose Message notifications or Call ringtone. Allow notifications when asked. In the Android app, choose Test background ring and lock your phone within six seconds.'],
 ['Updates',/\b(app updates?|update (the |this |my )?app|apk|android app|screen gaps?)\b/,'In Settings → App updates, tap Check now. On Android 1.8 and later, tap Update Heshlynk when a new Android version is available, then confirm Update in Android. Earlier versions need a one-time manual upgrade. Web changes apply automatically from the idle chat list.'],
 ['Assistant',/\b(heshlynk assistant|heshlynk assist|ai (service|busy)|assist (is )?(busy|not working))\b/,'I can explain Heshlynk, do calculations and convert units offline. Try “18% of 450” or “2 hours in minutes”. For other questions, type your question in Heshlynk Assistant and press Send. Free online capacity varies. Never include passwords, chat keys or private messages.']
];
export const guideTopics=topics.map(([title])=>title);
export function appAnswer(question){
 const q=question.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 if(!q||/\b(whatsapp|instagram|telegram|snapchat|discord|gmail|facebook)\b/.test(q))return '';
 const app=/\b(hesh ?lynk|heshlink|this app|is app|iss app)\b/.test(q);
 const topic=topics.find(([title])=>app&&q.endsWith(' '+title.toLowerCase().replace(/[^a-z0-9]+/g,' ')))||
  topics.find(([,re])=>re.test(q));
 if(topic)return topic[2];
 if(app&&/\b(free|cost|bill|paid|price)\b/.test(q))return 'Heshlynk has no in-app payment step. Heshlynk Assistant uses an online service with limited capacity. App help works on your device without using that allowance.';
 if(app&&/\b(friend|contacts?|add|dost)\b/.test(q))return topics.find(x=>x[0]==='Add a friend')[2];
 if(app&&/\b(privacy|private|safe|secure|security)\b/.test(q))return topics.find(x=>x[0]==='Privacy')[2]+' Settings → Security also lets you set a device PIN. I cannot inspect your account or messages.';
 if(app&&/\b(game|games|play|draw|drawing|guess|words|khel)\b/.test(q))return topics.find(x=>x[0]==='Ink Relay')[2];
 if(app&&/\b(install|download|update|android|version)\b/.test(q))return topics.find(x=>x[0]==='Updates')[2];
 if(/^(hesh ?lynk|heshlink|app help|help with heshlynk|how to use this app)$/.test(q)||app&&/\b(what is|about|features|what can|how to use|kya hai|kya kar|guide|help me use)\b/.test(q)){
  return 'Heshlynk is a private messaging app for one-to-one chats, voice notes and calls. Tap Add contact to find a friend by username. In a chat, + opens tools like Ink Relay, Time capsule, Shared space and Memory Lane. Settings controls appearance, privacy and app lock. Ask me about any of these.';
 }
 return '';
}

// Deliberately narrow grammar. Never evaluate pasted JavaScript and never
// send calculations online, including in subsequent conversation context.
const measures=[
 {km:1000,m:1,cm:.01,mm:.001,mi:1609.344,ft:.3048,in:.0254,yd:.9144},
 {kg:1000,g:1,mg:.001,lb:453.59237,oz:28.349523125},
 {l:1000,ml:1},
 {day:86400,h:3600,min:60,s:1,ms:.001},
 {gb:1e9,mb:1e6,kb:1000,b:1,gib:2**30,mib:2**20,kib:1024}
];
const names=new Map(Object.entries({
 km:'kilometer kilometre',m:'meter metre',cm:'centimeter centimetre',mm:'millimeter millimetre',mi:'mile',
 ft:'foot feet',in:'inch inches',yd:'yard',kg:'kilogram kilo',g:'gram',lb:'pound lbs',oz:'ounce',
 l:'liter litre',ml:'milliliter millilitre',h:'hr hour',s:'sec second',min:'minute',ms:'millisecond',
 c:'celsius',f:'fahrenheit',k:'kelvin',b:'byte',mb:'megabyte',gb:'gigabyte'
}).flatMap(([unit,words])=>words.split(' ').flatMap(word=>[[word,unit],[word+'s',unit]])));
const unit=x=>names.get(x)||x;
const formatNumber=n=>String(Number(n.toPrecision(12)));
function arithmetic(q){
 if(q.length>128||!/^[-+*/^().\d\s]+$/.test(q)||!/[+*/^-]/.test(q))return;
 const tokens=q.match(/\d+(?:\.\d*)?|\.\d+|[-+*/^()]/g);
 if(!tokens||tokens.join('')!==q.replace(/\s/g,'')||tokens.length>70)return;
 let i=0;
 function term(){
  if(tokens[i]==='('){
   i++;const v=sum();
   if(tokens[i++]!==')')throw Error();
   return v;
  }
  const n=Number(tokens[i++]);if(!Number.isFinite(n))throw Error();return n;
 }
 function unary(){
  if(tokens[i]==='-'||tokens[i]==='+')return (tokens[i++]==='-'?-1:1)*unary();
  const v=term();
  if(tokens[i]==='^'){i++;return v**unary()}
  return v;
 }
 function product(){
  let v=unary();
  while(tokens[i]==='*'||tokens[i]==='/'){
   const op=tokens[i++],rhs=unary();
   if(op==='/'&&rhs===0)throw Error('zero');
   v=op==='*'?v*rhs:v/rhs;
  }
  return v;
 }
 function sum(){
  let v=product();
  while(tokens[i]==='+'||tokens[i]==='-')v+= (tokens[i++]==='+'?1:-1)*product();
  return v;
 }
 try{
  const result=sum();
  if(i===tokens.length&&Number.isFinite(result))return q+' = '+formatNumber(result);
 }catch(e){if(e.message==='zero')return 'Division by zero is undefined.'}
}
export function instantAnswer(question){
 if(!question||question.length>180)return '';
 const q=question.toLowerCase().trim().replace(/^(?:what(?: is|’s|'s)|how much is|calculate|convert|solve|evaluate)\s+/,'')
  .replace(/[?=]$/,'').trim().replace(/[×]/g,'*').replace(/[÷]/g,'/').replace(/[−]/g,'-');
 let p=q.match(/^(-?\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:of|of a|ka)\s*(-?\d+(?:\.\d+)?)$/);
 if(p)return p[1]+'% of '+p[2]+' = '+formatNumber(+p[1]*+p[2]/100);
 p=q.match(/^split (\d+(?:\.\d+)?) (?:between|among|by|into) (\d+)(?: people| friends| parts| ways)?$/);
 if(p&&+p[2]>0)return p[1]+' ÷ '+p[2]+' = '+formatNumber(+p[1]/+p[2])+' each';
 p=q.match(/^(-?\d+(?:\.\d+)?)\s*°?([a-z]+)\s+(?:in|to|into)\s+°?([a-z]+)$/);
 if(p){
  const n=+p[1],from=unit(p[2]),to=unit(p[3]);
  if(['c','k','f'].includes(from)&&['c','k','f'].includes(to)){
   const c=from==='k'?n-273.15:from==='f'?(n-32)*5/9:n;
   if(c< -273.15)return 'This value is below absolute zero.';
   const result=to==='k'?c+273.15:to==='f'?c*9/5+32:c;
   const label=u=>u==='k'?'K':'°'+u.toUpperCase();
   return n+' '+label(from)+' = '+formatNumber(result)+' '+label(to);
  }
  const table=measures.find(m=>Object.hasOwn(m,from)&&Object.hasOwn(m,to));
  if(table){
   const label=u=>table.b?u.replace(/^\w/,c=>c.toUpperCase()).replace(/b$/,'B'):u;
   return n+' '+label(from)+' = '+formatNumber(n*table[from]/table[to])+' '+label(to);
  }
 }
 return arithmetic(q.replace(/(\d)\s*x\s*(?=\d)/g,'$1*'))||'';
}
