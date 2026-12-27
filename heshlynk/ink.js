import {t as uiText} from './i18n.js';
// Single-board compatibility for invitations sent before timed matches.
// Coordinates use a fixed 640×400 space. Draw locally without waiting for the network.
export const colors=['#142e36','#077966','#2458b5','#cb4244','#e99a25','#fafbf6'];
export const prompts='bicycle pillow envelope rainbow cactus headphones umbrella rocket zebra popcorn toaster waterfall giraffe kite mountain compass camera turtle candle mango burger castle guitar clock bridge robot basketball airplane pineapple ladder dolphin train sunflower microphone pencil elephant scissors magnet violin monkey teapot suitcase mushroom boot helmet telescope watermelon keyboard dinosaur butterfly volcano coconut pizza skateboard submarine lighthouse tractor kangaroo whistle rainbow snowman diamond sneaker windmill donut bee tent sock feather pineapple laptop spaceship dinosaur sandwich scissors cherry basketball headphones crocodile compass octopus spider planet pineapple watermelon banana penguin train mushroom cloud watch carrot guitar spoon apple airplane boat clock cup train key dolphin turtle chair badminton dragon candle tree leaf owl scarf notebook telephone teacup fox cherry dog rabbit backpack watermelon snowflake mermaid fish hat pineapple sun moon cookie piano whale lamp ladder bicycle camel guitar glasses icecream binoculars tractor toaster peacock frog pumpkin sunflower car drum house ship umbrella screwdriver parrot tornado panda book duck violin table clock anchor seashell chocolate lemon robot crown football staircase unicorn'.split(' ');
export function safeLines(data){
 if(!Array.isArray(data))return [];
 return data.slice(0,180).filter(s=>Array.isArray(s)&&s.length>=3&&s.length%2===1&&s.length<=5001&&Number.isInteger(s[0])&&colors[s[0]]&&s.every(v=>Number.isInteger(v)&&v>=0&&v<=640));
}
export async function relay({el,button,open,report,send,api,seal,read,key,peer,id,game,save,restore,cleanup,valid}){
 const creating=!game;
 game||=crypto.randomUUID();
 const ctx='ink/'+game,request=args=>api('ink',{peer,game,...args});
 let word=creating?prompts[crypto.getRandomValues(new Uint16Array(1))[0]%prompts.length]:await restore(game);
 let board={lines:[],length:word?.length||0,answer:''},revision=0,artist=false,dirty=false,sending=false,ended=false,disposed=false,last='',guess='',retry=0;
 if(creating){
  await save(game,word);
  await request({start:true,board:await seal(key,ctx,board)});
  if(!valid())return;
  await send({text:'Ink Relay · Guess my drawing',game},{independent:true});
 }
 const initial=await request({});
 if(!valid())return;
 artist=initial.artist===id;revision=initial.revision;
 board=await read(key,ctx,initial.board);board.lines=safeLines(board.lines);
 const card=el('section','inkGame'),heading=el('strong'),canvas=el('canvas'),hint=el('small'),tools=el('div','inkTools'),form=el('form','row'),input=el('input');
 canvas.width=960;canvas.height=600;canvas.setAttribute('aria-label','Ink Relay drawing');
 const c=canvas.getContext('2d');c.scale(1.5,1.5);c.lineCap=c.lineJoin='round';
 let color=0,stroke,pointer,n=0;
 function paint(s,i=1){
  c.strokeStyle=colors[s[0]];c.lineWidth=s[0]===5?25:6;c.beginPath();
  c.moveTo(s[i],s[i+1]);c.lineTo(s[i]+.01,s[i+1]);
  for(let j=i+2;j<s.length;j+=2)c.lineTo(s[j],s[j+1]);
  c.stroke();
 }
 function draw(){
  c.fillStyle=colors[5];c.fillRect(0,0,640,400);n=0;
  for(const s of board.lines){paint(s);n+=s.length}
 }
 function status(){
  const answer=String(board.answer||'').slice(0,24);
  heading.textContent=answer?uiText('Solved · ')+answer:artist?uiText('Draw “')+(word||'…')+'”':uiText('Guess the sketch · ')+Number(board.length)+' letters';
  hint.textContent=answer?uiText('Your turn to start the next round.'):artist&&!word?uiText('Open the original drawing device.'):last?uiText('Last guess · ')+last:artist?uiText('Your friend can join from the chat.'):uiText('Send a guess while your friend draws.');
  tools.hidden=!artist||!!answer||!word;form.hidden=artist||!!answer;
 }
 card.append(heading,canvas,tools,form,hint);
 if(artist&&word){
  canvas.style.touchAction='none';
  const palette=[];
  for(const [i,label] of ['Ink','Teal','Blue','Red','Gold','Eraser'].entries()){
   const b=button(i===5?'⌫':'',()=>{color=i;palette.forEach((x,k)=>x.setAttribute('aria-pressed',k===i))},'paintColor');
   b.style.background=colors[i];b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',i===0);palette.push(b);tools.append(b);
  }
  tools.append(button('Undo',()=>{board.lines.pop();draw();dirty=true},'plain'));
  function point(e){
   const r=canvas.getBoundingClientRect();
   return [Math.round(Math.min(640,Math.max(0,(e.clientX-r.left)*640/r.width))),Math.round(Math.min(400,Math.max(0,(e.clientY-r.top)*400/r.height)))];
  }
  canvas.onpointerdown=e=>{
   if(ended||pointer!=null||board.answer)return;
   if(n>=4900||board.lines.length>=180){hint.textContent=uiText('Canvas full. Undo a stroke to keep drawing.');return}
   pointer=e.pointerId;canvas.setPointerCapture(pointer);stroke=[color,...point(e)];board.lines.push(stroke);n+=3;paint(stroke);dirty=true;
  };
  canvas.onpointermove=e=>{
   if(e.pointerId!==pointer||n>=4900||board.answer)return;
   const [x,y]=point(e);if(Math.hypot(x-stroke.at(-2),y-stroke.at(-1))<3)return;
   stroke.push(x,y);n+=2;paint(stroke,stroke.length-4);dirty=true;
  };
  canvas.onlostpointercapture=()=>{pointer=null};
 }else{
  input.placeholder='Your guess';input.setAttribute('aria-label','Your guess');input.maxLength=28;input.autocomplete='off';
  const submit=button('Guess',null,'primary');submit.type='submit';form.append(input,submit);
  form.onsubmit=e=>{e.preventDefault();if(input.value.trim()&&!guess&&!ended){guess=input.value.trim();input.value='';last=guess;status();pump()}};
 }
 let timer;
 async function pump(){
  if(disposed||sending||ended)return;
  clearTimeout(timer);
  if(document.hidden||!navigator.onLine){timer=setTimeout(pump,1800);return}
  sending=true;
  const write=artist&&dirty,attempt=guess;
  if(write)dirty=false;
  try{
   const payload={revision};
   if(write)payload.board=await seal(key,ctx,board);
   if(attempt)payload.guess=await seal(key,ctx+'/guess',attempt);
   const f=await request(payload);
   if(disposed)return;
   if(attempt)guess='';
   if(f.revision!==revision||retry||last===''){
    if(artist&&f.guess){
     last=String(await read(key,ctx+'/guess',f.guess)).slice(0,28);
     if(word&&last.toLowerCase()===word&&!board.answer){board.answer=word;dirty=true}
    }
    if(!artist&&f.board){board=await read(key,ctx,f.board);board.lines=safeLines(board.lines);draw()}
    revision=f.revision;status();
   }
   if(board.answer&&!dirty)ended=true;
   retry=0;
  }catch(e){
   if(write)dirty=true;
   ended=[403,410].includes(e.status);retry=Math.min(5000,retry+900);
   hint.textContent=ended?uiText('This round has ended.'):uiText('Reconnecting…');
  }finally{
   sending=false;if(!disposed&&!ended)timer=setTimeout(pump,retry||(dirty?220:artist?680:480));
  }
 }
 open('Ink Relay',card,el('small','detail',uiText('Rounds last up to 10 minutes. Only one round runs per conversation.')));
 draw();status();pump();
 cleanup(()=>{disposed=true;clearTimeout(timer);if(artist&&dirty)seal(key,ctx,board).then(board=>request({board})).catch(()=>{})});
}
