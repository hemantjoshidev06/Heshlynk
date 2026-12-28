// Names, tags and searches stay on this device. No usage history is recorded.
import {pixelPack,pixelIcon,pixelParts} from './pixels.js';
const groups={
 Faces:[
  '😄 Smile happy khush','😂 Tears of joy laugh funny haha','🥹 Happy tears grateful','😍 Heart eyes love',
  '🥳 Party celebrate birthday','😊 Blush smile shy','🤣 Rolling laughing lol','😅 Sweat smile relieved',
  '😎 Cool sunglasses','🥰 In love hearts','😭 Crying sob sad','🫠 Melting embarrassed',
  '😉 Wink','😇 Angel innocent','🤔 Thinking curious','😴 Sleep tired sleepy',
  '🤗 Hug smiling','🙃 Upside down sarcasm','🫡 Salute respect','😘 Kiss love',
  '😔 Sad upset','🥺 Pleading please puppy eyes','🙄 Eye roll annoyed','😬 Awkward nervous',
  '😮 Surprised wow','😱 Screaming scared shock','🤯 Mind blown amazed','😡 Angry mad',
  '🤭 Giggle oops','🤫 Quiet secret','😜 Tongue wink silly','🤓 Nerd glasses',
  '😌 Peaceful relieved','😋 Yummy hungry','😷 Mask sick','🤒 Fever ill',
  '🤡 Clown','💀 Skull dead','👻 Ghost','🙈 See no evil shy'
 ],
 Byte:pixelPack.map(({emoji,name})=>emoji+' '+name+' pixel'),
 Hearts:[
  '❤️ Red heart love pyar pyaar','🩷 Pink heart love','🧡 Orange heart','💛 Yellow heart','💚 Green heart',
  '💙 Blue heart','💜 Purple heart','🤍 White heart','🖤 Black heart','🤎 Brown heart',
  '🩵 Light blue heart','🩶 Grey gray heart','💔 Broken heart sad','❤️‍🩹 Healing heart',
  '❤️‍🔥 Heart on fire','💕 Two hearts','💞 Spinning hearts','💖 Sparkling heart',
  '💗 Growing heart','💘 Cupid arrow heart','💝 Gift heart','🫶 Heart hands','🫂 Hug','💌 Love letter'
 ],
 Hands:[
  '👍 Thumbs up yes like','👎 Thumbs down no dislike','🙏 Thanks namaste pray please','👋 Wave hello hi bye',
  '👏 Clap applause','🤝 Handshake deal','👌 Okay perfect','🙌 High five celebrate',
  '💪 Strong muscle','🤞 Fingers crossed luck','✌️ Peace victory','🤟 Love you',
  '🤌 Pinched fingers','🤏 Little tiny','🫰 Finger heart','🤙 Call me',
  '👊 Fist bump','✊ Raised fist','✋ Stop high five','✍️ Write',
  '👆 Point up','👇 Point down','👈 Point left','👉 Point right',
  '🫵 You','💅 Nails','🤦 Facepalm','🤷 Shrug unsure'
 ],
 Life:[
  '🎉 Party celebrate congratulations','🎂 Birthday cake','🎁 Gift present','🎈 Balloon birthday',
  '🎧 Headphones music','🎵 Music song','🎮 Game controller','🏏 Cricket bat ball',
  '⚽ Football soccer','🏆 Trophy win','🎯 Target goal','🏅 Medal winner',
  '💻 Laptop computer coding','📱 Phone mobile','📸 Camera photo','📚 Books study exam',
  '🎓 Graduation college','💡 Idea light','⏰ Alarm clock time','📝 Note list',
  '✈️ Plane travel','🚂 Train travel','🚗 Car drive','🚀 Rocket launch',
  '🏠 Home house','📍 Location pin','🌍 Earth world','🇮🇳 India flag'
 ],
 Food:[
  '☕ Coffee chai tea','🫖 Teapot chai','🍫 Chocolate','🍦 Ice cream',
  '🍕 Pizza','🍔 Burger','🍟 Fries','🍿 Popcorn movie',
  '🍜 Noodles ramen','🍛 Curry rice','🫓 Flatbread roti naan','🥟 Dumpling momo',
  '🍎 Apple fruit','🥭 Mango fruit','🍉 Watermelon','🍓 Strawberry',
  '🍪 Cookie','🍩 Donut doughnut','🍰 Cake slice','🧁 Cupcake'
 ],
 Nature:[
  '🌹 Rose love','🌻 Sunflower','🌷 Tulip flower','🌸 Blossom flower',
  '💐 Bouquet flowers','🌱 Seedling plant','🍀 Clover luck','🌳 Tree',
  '☀️ Sun morning','🌙 Moon night','🌈 Rainbow','☔ Rain umbrella',
  '🌊 Wave ocean','❄️ Snow cold','🦋 Butterfly','🐶 Dog puppy',
  '🐱 Cat kitten','🐼 Panda','🐣 Chick','🐐 Goat',
  '🐸 Frog','🦊 Fox','🐝 Bee','🐘 Elephant'
 ],
 Symbols:[
  '🔥 Fire hot','💯 Hundred perfect','✅ Check yes done','❌ Cross no wrong',
  '✨ Sparkles','⚡ Lightning energy','💥 Boom explosion','👀 Eyes look',
  '💬 Chat message','🤖 Robot','🔒 Lock private','🧿 Evil eye nazar',
  '♾️ Infinity forever','❓ Question','❗ Exclamation important','🔔 Bell alert'
 ]
};
const normal=value=>value.toLowerCase().replace(/\uFE0F/g,'').trim();
const catalog=Object.entries(groups).flatMap(([group,items])=>items.map(item=>{
 const [emoji,...words]=item.split(' ');
 return {group,emoji,name:words.join(' '),terms:normal(group+' '+item)};
}));
export function emojiMatches(group,query=''){
 const terms=normal(query).split(/\s+/).filter(Boolean);
 return catalog.filter(item=>terms.length?terms.every(word=>item.terms.includes(word)):item.group===group);
}

export function insertEmoji(draft,value){
 const {selectionStart:start,selectionEnd:end,maxLength}=draft;
 if(draft.readOnly||draft.disabled||maxLength>=0&&draft.value.length-(end-start)+value.length>maxLength)return false;
 draft.setRangeText(value,start,end,'end');
 // Use the same draft, typing and send controls as ordinary keyboard input.
 draft.dispatchEvent(new Event('input',{bubbles:true}));
 return true;
}

export function composerEmoji({el,button,toast,draft=document.getElementById('draft'),thread=document.getElementById('thread'),room=false}){
 const picker=el('div'),toggle=button('',e=>picker.hidden?open(e.detail===0):close(true));
 picker.id=room?'groupEmojiPanel':'composerEmojiPanel';picker.hidden=true;
 picker.setAttribute('role','region');picker.setAttribute('aria-label','Insert emoji');
 toggle.id=room?'groupEmoji':'composeEmoji';toggle.title='Insert emoji';toggle.setAttribute('aria-label',toggle.title);
 toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',picker.id);
 const ns='http://www.w3.org/2000/svg',face=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 face.setAttribute('viewBox','0 0 24 24');face.setAttribute('aria-hidden','true');
 path.setAttribute('d','M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9 9.7v.4m6-.4v.4M8.5 14q3.5 4 7 0');
 face.append(path);toggle.append(face);draft.after(toggle);thread.append(picker);
 // Show the last pixel at the caret in the composer. A textarea itself uses system glyphs.
 function preview(){
  const tail=draft.value.slice(Math.max(0,draft.selectionEnd-6),draft.selectionEnd);
  const last=pixelIcon(pixelParts(tail).at(-1));
  toggle.replaceChildren(last||face);
 }
 draft.addEventListener('input',preview);draft.addEventListener('select',preview);
 draft.form.addEventListener('submit',()=>toggle.replaceChildren(face));
 preview();
 const top=el('div','emojiFind'),search=el('input'),done=button('Done',()=>close(true));
 search.type='search';search.autocomplete='off';search.spellcheck=false;search.maxLength=50;
 search.enterKeyHint='search';search.placeholder='Search emoji';search.setAttribute('aria-label',search.placeholder);
 top.append(search,done);
 const tabs=el('div','emojiCategories'),grid=el('div','emojiChoices'),empty=el('p','','No matching emoji');
 tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Emoji categories');
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Emoji');
 empty.setAttribute('role','status');empty.hidden=true;
 picker.append(top,tabs,grid,empty);
 let group='Faces';
 function insert(value){
  if(!insertEmoji(draft,value))toast('Message too long to add this emoji.');
 }
 function render(){
  const values=emojiMatches(group,search.value);
  tabs.hidden=!!search.value.trim();empty.hidden=!!values.length;grid.hidden=!values.length;
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.group===group));
  grid.replaceChildren(...values.map(({emoji,name},i)=>{
   const b=button(emoji,()=>insert(emoji)),pixel=pixelIcon(emoji);
   if(pixel)b.replaceChildren(pixel);
   b.title=name;b.setAttribute('aria-label',name);b.tabIndex=i?-1:0;
   return b;
  }));
  grid.scrollTop=0;
 }
 for(const name of Object.keys(groups)){
  const b=button(name,()=>{
   group=name;b.scrollIntoView({block:'nearest',inline:'nearest'});render();
  });
  b.dataset.group=name;tabs.append(b);
 }
 function focusChoice(b){
  if(!b)return;
  grid.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1');
  b.tabIndex=0;b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'});
 }
 grid.onkeydown=e=>{
  const choices=grid.children,index=Array.prototype.indexOf.call(choices,e.target);
  if(index<0)return;
  const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const next={ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index-columns,ArrowDown:index+columns,Home:0,End:choices.length-1}[e.key];
  if(typeof next!=='number')return;
  e.preventDefault();
  if(next<0&&e.key==='ArrowUp')search.focus({preventScroll:true});
  else focusChoice(choices[next]);
 };
 search.oninput=render;
 search.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='ArrowDown'){e.preventDefault();focusChoice(grid.firstChild)}
  if(e.key==='Enter'){e.preventDefault();grid.firstChild?.click()}
 };
 function outside(e){
  if(e.target!==draft&&!toggle.contains(e.target)&&!picker.contains(e.target))close();
 }
 function escape(e){
  if(e.key==='Escape'&&!e.isComposing){e.preventDefault();close(true)}
 }
 function open(keyboard){
  picker.hidden=false;toggle.setAttribute('aria-expanded','true');render();
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside,true);
  document.addEventListener('keydown',escape,true);
  if(keyboard)search.focus({preventScroll:true});
 }
 function close(restore=false){
  if(picker.hidden)return;
  picker.hidden=true;toggle.setAttribute('aria-expanded','false');
  document.removeEventListener('pointerdown',outside,true);
  document.removeEventListener('focusin',outside,true);
  document.removeEventListener('keydown',escape,true);
  search.value='';group='Faces';tabs.scrollLeft=0;
  if(restore)draft.focus({preventScroll:true});
 }
 // Pointer selection should not dismiss the Android keyboard between inserts.
 function hold(e){
  if(e.target.closest('button')&&[draft,search].includes(document.activeElement))e.preventDefault();
 }
 picker.onpointerdown=toggle.onpointerdown=hold;
 draft.form.addEventListener('submit',()=>close());
 draft.addEventListener('pointerdown',()=>close());
 return {close,get open(){return !picker.hidden}};
}
