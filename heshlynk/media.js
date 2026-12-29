import {fileSize} from './attachments.js';
import {appendPixels,pixelOnly} from './pixels.js';
// Linkify text nodes without parsing message content as markup or fetching previews.
export function parts(value){
 const result=[];let offset=0;
 for(const m of value.matchAll(/(?<![\p{L}\d_@:/.-])(?:https?:\/\/[^\s<>"'`]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b(?::\d+)?(?:[/?#][^\s<>"']*)?)/giu)){
  let label=m[0].replace(/[.,!?:;…\]}]+$/,'');
  while(label.endsWith(')')&&label.split(')').length>label.split('(').length)label=label.slice(0,-1);
  try{
   const url=new URL(/^https?:/i.test(label)?label:'https://'+label);
   if(!['https:','http:'].includes(url.protocol)||url.username||url.password||/[\u202a-\u202e\u2066-\u2069\\]/.test(label))continue;
   result.push({text:value.slice(offset,m.index)},{text:label,href:url.href});offset=m.index+label.length;
  }catch{}
 }
 result.push({text:value.slice(offset)});return result;
}
export function linked(node){
 const value=node.textContent;node.classList?.toggle('pixelsOnly',pixelOnly(value));node.textContent='';
 for(const part of parts(value)){
  if(!part.href){appendPixels(node,part.text);continue}
  const link=document.createElement('a');link.rel='noopener noreferrer nofollow';link.target='_blank';
  link.href=part.href;link.className='chatURL';link.textContent=part.text;node.append(link);
 }
 return node;
}
export function peaks(samples,n=38){
 return Array.from({length:n},(_,i)=>{
  let max=0;
  for(let j=Math.floor(samples.length*i/n);j<Math.floor(samples.length*(i+1)/n);j++)max=Math.max(max,Math.abs(samples[j]));
  return Math.min(100,Math.round(10+90*Math.sqrt(max)));
 });
}
const timer=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
let active,decoder;
export function stopVoice(){active?.pause();active=null}
export function player(root,load,meta={},error){
 const node=(tag,cls,label)=>{const x=document.createElement(tag);x.className=cls;if(label)x.textContent=label;root.append(x);return x};
 root.classList.add('voiceStrip');
 const play=node('button','voicePlay','▶'),wave=node('div','voiceWave'),track=node('input','voiceSeek'),time=node('small','voiceTime'),speed=node('button','voiceSpeed','1×');
 play.type=speed.type='button';play.setAttribute('aria-label','Play voice message');speed.setAttribute('aria-label','Playback speed');
 track.type='range';track.min=0;track.max=1000;track.value=0;track.disabled=true;track.setAttribute('aria-label','Seek voice message');
 const bars=Array.from({length:38},(_,i)=>{
  const bar=document.createElement('i');bar.style.height=(12+Math.abs(Math.sin(i*.35)*Math.sin(i*1.2))*64)+'%';bar.style.animationDelay=(-i*53)+'ms';wave.append(bar);return bar;
 });
 let duration=Number.isFinite(meta.seconds)&&meta.seconds<86400&&meta.seconds>0?meta.seconds:0;
 let audio,url,rate=1,disposed=false,bytes=meta.downloaded?'':fileSize(meta.size);
 const paint=()=>{
  const pos=audio?.currentTime||0;
  time.textContent=[pos||duration?timer(pos||duration):'–:––',bytes].filter(Boolean).join(' · ');
  track.disabled=!duration||!audio;track.value=duration?1000*pos/duration:0;
  for(let i=0;i<bars.length;i++)bars[i].classList.toggle('played',i<bars.length*track.value/1000);
 };
 paint();
 const sync=()=>{
  const live=audio&&!audio.paused;
  root.classList.toggle('playing',live);play.textContent=live?'Ⅱ':'▶';
  play.setAttribute('aria-label',live?'Pause voice message':'Play voice message');
  if(live){if(active!==audio)stopVoice();active=audio}
 };
 play.onclick=async()=>{
  if(audio&&!audio.paused)return audio.pause();
  play.disabled=true;
  try{
   if(!audio){
    const file=await load();if(disposed||!root.isConnected)return;
    bytes='';paint();
    url=URL.createObjectURL(file);audio=new Audio(url);
    audio.onloadedmetadata=()=>{if(Number.isFinite(audio.duration))duration=audio.duration;paint()};
    audio.ontimeupdate=paint;audio.onpause=audio.onplay=sync;
    audio.onended=()=>{audio.currentTime=0;paint();sync()};
    if(file.size<3200000&&window.OfflineAudioContext){
     decoder??=new OfflineAudioContext(1,1,8000);
     file.arrayBuffer().then(data=>decoder.decodeAudioData(data)).then(buffer=>{
      if(disposed)return;
      duration=buffer.duration;
      peaks(buffer.getChannelData(0)).forEach((h,i)=>bars[i].style.height=h+'%');paint();
     }).catch(()=>{});
    }
   }
   audio.playbackRate=rate;await audio.play();
  }catch(e){if(!disposed)error(e.name==='NotSupportedError'?Error('This browser cannot play this recording.'):e)}
  finally{play.disabled=false}
 };
 track.oninput=()=>{if(audio&&duration)audio.currentTime=duration*track.value/1000};
 speed.onclick=()=>{rate=rate===1?1.5:rate===1.5?2:1;speed.textContent=rate+'×';if(audio)audio.playbackRate=rate};
 root.dispose=()=>{disposed=true;if(active===audio)stopVoice();if(audio){audio.pause();audio.removeAttribute('src');audio.load()}if(url)URL.revokeObjectURL(url)};
 return root;
}

export const photoType=type=>/^image\/(?:png|jpeg|webp|gif|avif|bmp)$/i.test(type);
export const originalPhoto=(file,limit=5*1024*1024)=>photoType(file.type)&&file.size>0&&file.size<=limit;

export function reactionPicker(el,button,current,choose){
 const panel=el('div','reactionPanel'),quick=el('div','reactions'),more=el('div','allEmoji');
 const add=(target,value)=>{
  const b=button(value,()=>choose(current===value?'':value));
  b.setAttribute('aria-pressed',String(value===current));target.append(b);
 };
 for(const r of ['👍','❤️','😂','😮','😢','🙏'])add(quick,r);
 more.hidden=true;
 const toggle=button('+',()=>{
  more.hidden=!more.hidden;
  toggle.textContent=more.hidden?'+':'−';
  toggle.setAttribute('aria-expanded',String(!more.hidden));
  if(more.childElementCount)return;
  const entry=el('div','emojiEntry'),input=el('input');
  input.placeholder='Type or paste any emoji';input.setAttribute('aria-label',input.placeholder);
  input.maxLength=48;input.autocomplete='off';
  const send=()=>{
   const value=input.value.trim();
   if(!value)return;
   if(typeof Intl.Segmenter==='function'&&[...new Intl.Segmenter().segment(value)].length!==1||
    !/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value)){
    input.setCustomValidity('Choose one emoji');input.reportValidity();return;
   }
   choose(value===current?'':value);
  };
  input.oninput=()=>input.setCustomValidity('');
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();send()}};
  entry.append(input,button('React',send,'primary'));
  const grid=el('div','emojiGrid'),tabs=el('div','emojiTabs');
  const groups=[
   ['Faces','😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😋 😜 🤪 🤗 🤭 🫢 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵‍💫 🤯 🥳 😎 🤓 🧐 😕 🥺 🥹 😭 😱 😤 😡 🤬 💀 🤡 👻 😹 🙈'],
   ['Love','❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 💋 💌 🫂 🫶 🌹 🌻 🌸 💐 🦋 🥀 ✨'],
   ['Hands','👍 👎 👋 🤚 ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 🫵 👏 🙌 🙏 🤝 💪 👊 ✊ 🤛 🤜 🤲 💅 ✍️ 🤦 🤷 👀 🧠'],
   ['More','🔥 💯 ✅ ❌ 💥 💫 🎉 🎊 🥇 🏆 🎯 ⚡ 🌈 ☀️ 🌙 🌊 🐶 🐱 🐼 🦊 🐣 🐸 🐍 🐐 🍕 🍔 🍟 🍿 🍫 🎂 ☕ 🫖 🎵 🎧 🎮 ⚽ 🏏 🚀 📸 💡 🫡 🧿 🇮🇳']
  ];
  // Build the rest of the standalone emoji from the device's Unicode support.
  const catalog=new Set(groups.flatMap(([,items])=>items.split(' ')));
  const extra=[];
  for(const [first,last] of [[0xa9,0x3299],[0x1f000,0x1faff]]){
   for(let cp=first;cp<=last;cp++){
    const char=String.fromCodePoint(cp);
    if(!/\p{Emoji}/u.test(char)||/\p{Emoji_Component}/u.test(char))continue;
    const value=/\p{Emoji_Presentation}/u.test(char)?char:char+'\uFE0F';
    if(!catalog.has(value))extra.push(value);
   }
  }
  groups.push(['All',[...catalog,...extra].join(' ')]);
  function show(tab,items){
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b===tab));
   grid.replaceChildren();grid.scrollTop=0;
   const values=items.split(' ');
   let index=0;
   const page=()=>{
    const end=Math.min(index+84,values.length);
    while(index<end)add(grid,values[index++]);
   };
   grid.onscroll=()=>{if(grid.scrollHeight-grid.scrollTop-grid.clientHeight<160)page()};
   page();
  }
  for(const [name,items] of groups){
   const tab=button(name,()=>show(tab,items));tabs.append(tab);
  }
  more.append(entry,tabs,grid);
  if(current)more.append(button('Remove '+current,()=>choose(''),'plain wide'));
  show(tabs.firstChild,groups[0][1]);
 },'moreEmoji');
 toggle.setAttribute('aria-label','More emojis');toggle.setAttribute('aria-expanded','false');
 quick.append(toggle);panel.append(quick,more);return panel;
}
