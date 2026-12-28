import {t as uiText} from './i18n.js';
import {colors,prompts,safeLines} from './ink.js';
import {b64,un64} from './crypto.js';
// Draw from different categories without repeating a prompt in the match.
const groups=[
 'dosa,idli,samosa,pani puri,pav bhaji,jalebi,rasgulla,dal,paratha,biryani,pizza,sushi,ice cream,burger,cake,sandwich,donut,momos,popcorn,fries,taco,noodles,pancakes,gulab jamun,waffle,pasta,roti,kulfi,kachori,dhokla,hot dog,pakora',
 'India,Japan,Italy,France,Brazil,Canada,Egypt,Nepal,China,Australia,Mexico,Germany,South Korea,USA,Spain,Bhutan,Sri Lanka,South Africa,Thailand,Greece,New Zealand,Argentina,Portugal,Indonesia,Switzerland,United Kingdom,Kenya,Vietnam',
 'Andhra Pradesh,Arunachal Pradesh,Assam,Bihar,Chhattisgarh,Goa,Gujarat,Haryana,Himachal Pradesh,Jharkhand,Karnataka,Kerala,Madhya Pradesh,Maharashtra,Manipur,Meghalaya,Mizoram,Nagaland,Odisha,Punjab,Rajasthan,Sikkim,Tamil Nadu,Telangana,Tripura,Uttar Pradesh,Uttarakhand,West Bengal',
 'Taj Mahal,India Gate,Red Fort,Golden Temple,Charminar,Eiffel Tower,Great Wall of China,Statue of Liberty,Big Ben,Mount Everest,London,Paris,Mumbai,Delhi,Jaipur,Kolkata,Hyderabad,Tokyo,Dubai,New York,Agra,Chennai,Sydney,Bengaluru,Leaning Tower of Pisa,Gateway of India,Hawa Mahal,Lotus Temple',
 'beach,airport,library,hospital,school,train station,bus stop,playground,bakery,zoo,museum,farm,market,cinema,stadium,island,desert,jungle,volcano,waterfall,campsite,cave,water park,swimming pool,mountain,factory,garage,restaurant,park,hotel,harbour',
 'dolphin,penguin,crocodile,monkey,tiger,elephant,giraffe,rabbit,whale,parrot,cat,snail,snake,panda,owl,peacock,octopus,rhino,camel,shark,frog,horse,zebra,butterfly,fish,bee,kangaroo,turtle,ant,dog,spider,duck,bat,crab,lion,squirrel',
 'cricket,football,tennis,swimming,running,cycling,badminton,chess,skipping,singing,dancing,painting,sleeping,fishing,cooking,boxing,reading,climbing,skiing,yoga,skating,diving,bowling,basketball,volleyball,archery,kite flying,gardening,drumming',
 'rainbow,thunderstorm,lightning,snowflake,planet,moon,sun,cloud,tree,leaf,rose,sunflower,cactus,apple,cherry,banana,pineapple,watermelon,coconut,grapes,carrot,mango,strawberry,pumpkin,mushroom,lemon,broccoli,pear,wave,comet,palm tree,bamboo'
].map(s=>s.split(','));
const known=new Set(groups.flat().map(x=>x.toLowerCase().replaceAll(' ','')));
groups.push([...new Set(prompts)].filter(x=>!known.has(x)));
function shuffled(values){
 const pool=values.slice();
 for(let i=pool.length-1;i>0;i--){
  const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 return pool;
}
export function wordMenu(turns){
 const pools=groups.map(shuffled),menus=[];
 // Each hand has a geographic prompt and three different everyday categories.
 let places=[],everyday=[];
 for(let i=0;i<turns;i++){
  if(!places.length)places=shuffled([1,2,3]);
  if(!everyday.length)everyday=shuffled([0,4,5,6,7,8]);
  const ids=[places.pop(),...everyday.splice(0,3)];
  menus.push(shuffled(ids.map(n=>pools[n].pop())));
 }
 return menus;
}
const context=(game,turn)=>'ink2/'+game+'/'+turn;
const clamp=(v,max)=>Math.max(0,Math.min(v,max));
export function clockLabel(ms){
 const s=Math.max(0,Math.ceil(ms/1000));
 return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
export function phase(f,now){
 if(f.done)return 'done';
 if(!f.start)return 'waiting';
 if(now<f.start)return 'between';
 if(f.picking)return 'pick';
 if(now>=f.until)return 'sync';
 return 'live';
}
// The match secret is shared only inside the encrypted contact channel.
// Scope comparisons to a single turn. Typed guesses never leave as plain text.
export async function importSeed(seed){
 return crypto.subtle.importKey('raw',un64(seed),{name:'HMAC',hash:'SHA-256'},false,['sign']);
}
export async function guessTag(secret,turn,text){
 const normalized=text.normalize('NFKC').toLowerCase().replace(/[\s-]/g,'');
 return b64(await crypto.subtle.sign('HMAC',secret,new TextEncoder().encode(turn+'/'+normalized)));
}
export async function makeDeck(game,rounds,key,seal,choices=1){
 const raw=b64(crypto.getRandomValues(new Uint8Array(32))),secret=await importSeed(raw);
 const pool=choices===1?shuffled([...new Set(prompts)]).slice(0,rounds*2):wordMenu(rounds*2).flat();
 const cards=await Promise.all(pool.map(async(word,i)=>{
  const turn=Math.floor(i/choices);
  return {word:await seal(key,context(game,turn)+'/word',word),length:word.replaceAll(' ','').length,tag:await guessTag(secret,turn,word)};
 }));
 const deck=choices===1?cards:Array.from({length:rounds*2},(_,i)=>cards.slice(i*choices,(i+1)*choices));
 return {seed:await seal(key,'ink2/'+game+'/seed',raw),deck};
}
export function configure({el,button,open,start,name,report}){
 const root=el('section','relaySetup'),description=el('p','detail',uiText('Take turns drawing with ')+name+uiText('. Choose from foods, places, animals, sports and more. Each correct guess earns one point.')),
  rounds=el('div','relayChoices'),seconds=el('div','relayChoices'),duration=el('input'),summary=el('small','relaySummary');
 let count=3;
 duration.type='number';duration.inputMode='numeric';duration.min=15;duration.max=300;duration.step=1;duration.value='90';duration.required=true;
 duration.setAttribute('aria-label','Seconds per drawing, 15 to 300');
 const label=el('label','relayCustom',uiText('Custom seconds'));label.append(duration);
 function refresh(){
  for(const b of rounds.children)b.setAttribute('aria-pressed',Number(b.value)===count);
  for(const b of seconds.children)b.setAttribute('aria-pressed',Number(b.value)===duration.valueAsNumber);
  send.disabled=!duration.checkValidity();
  summary.textContent=send.disabled?uiText('Enter a whole number from 15 to 300 seconds.'):count*2+uiText(' drawings · ')+count+uiText(' each · ')+clockLabel(duration.valueAsNumber*1000)+uiText(' per drawing');
 }
 for(const n of [1,2,3,4,5,6,7,8,9,10]){
  const b=button(String(n),()=>{count=n;refresh()},'plain');b.value=n;rounds.append(b);
 }
 for(const n of [30,60,90,100,120]){
  const b=button(n+'s',()=>{duration.value=String(n);refresh()},'plain');b.value=n;seconds.append(b);
 }
 const send=button('Send game invite',async()=>{
  if(!duration.reportValidity())return;
  root.inert=true;send.textContent=uiText('Creating match…');
  try{await start({seconds:duration.valueAsNumber,rounds:count},root)}catch(e){report(e)}
  finally{root.inert=false;send.textContent=uiText('Send game invite')}
 },'primary wide','ink');
 duration.oninput=refresh;
 root.append(description,el('strong','',uiText('Rounds')),rounds,el('strong','',uiText('Time per drawing')),seconds,label,summary,send,
  el('small','detail',uiText('The timer starts when you pick a word. A new match replaces any game already in this chat.')));
 refresh();open('Ink Relay',root);
}
// Repaint just the new path segments. Replayed boards from the other device
// have new array identities, so clear once on a snapshot, undo or reset.
export function boardPainter(c){
 let last=null,count=0,end=0;
 return lines=>{
  let start=count-1;
  if(!last||count>lines.length||lines[start]!==last||last.length<end){
   c.fillStyle=colors[5];c.fillRect(0,0,640,400);start=0;last=null;
  }
  for(let n=start;n<lines.length;n++){
   const s=lines[n],offset=s===last?end:3;
   if(s===last&&s.length===end)continue;
   c.strokeStyle=colors[s[0]];c.lineWidth=s[0]===5?28:5;
   c.beginPath();c.moveTo(s[offset-2],s[offset-1]);
   if(s.length===3)c.lineTo(s[1]+.01,s[2]);
   for(let i=offset;i<s.length;i+=2)c.lineTo(s[i],s[i+1]);
   c.stroke();
  }
  count=lines.length;last=lines.at(-1);end=last?.length||0;
 };
}
export function sketchBook(){
 let lines=[],cleared=null,points=0;
 const count=()=>{points=lines.reduce((n,s)=>n+s.length,0)};
 return {
  get lines(){return lines},
  get full(){return points>=4900||lines.length>=180},
  get canUndo(){return !!(lines.length||cleared)},
  set(data){lines=safeLines(data);cleared=null;count()},
  begin(color,x,y){if(this.full)return null;const stroke=[color,x,y];lines.push(stroke);points+=3;return stroke},
  move(stroke,x,y){
   if(points>=4900||stroke!==lines.at(-1)||Math.hypot(x-stroke.at(-2),y-stroke.at(-1))<2)return false;
   stroke.push(x,y);points+=2;return true;
  },
  clear(){if(lines.length){cleared=lines;lines=[];points=0}},
  undo(){if(lines.length)lines.pop();else if(cleared){lines=cleared;cleared=null}count()}
 };
}
// Match conversation uses the same encrypted outbox as the personal chat.
// Guesses stay on the separate scoring channel and never enter the chat log.
export function relayFeed(history,queued){
 const known=new Set(history.map(m=>m.nonce));
 for(const key of queued.keys())if(known.has(key))queued.delete(key);
 return [...history,...queued.values()].slice(-40);
}
function matchChat({card,info,game,chat,name,button,el}){
 const pane=el('section','matchChat'),stream=el('div','matchStream'),compose=el('form','matchComposer');
 const input=el('input'),send=button('Send',null,'primary','send'),queued=new Map();
 const badge=button('Chat',toggle,'relayChatButton','chat');
 const hint=el('small','',uiText('Also appears in your chat'));
 const title=el('strong','',uiText('Match chat'));
 const back=button('Back',toggle,'plain','back'),heading=el('div','matchHeader');
 heading.append(title,back);
 stream.setAttribute('role','log');stream.setAttribute('aria-live','polite');
 input.placeholder=uiText('Message your teammate');input.maxLength=400;input.autocomplete='off';
 input.setAttribute('aria-label',uiText('Match chat'));input.enterKeyHint='send';
 send.type='submit';send.setAttribute('aria-label',uiText('Send'));
 send.onpointerdown=e=>{if(document.activeElement===input)e.preventDefault()};
 compose.append(input,send);pane.append(heading,stream,hint,compose);
 pane.hidden=true;card.append(pane);info.append(badge);
 let last,closed=false;
 function toggle(){
  pane.hidden=!pane.hidden;card.classList.toggle('chatting',!pane.hidden);
  badge.setAttribute('aria-expanded',String(!pane.hidden));badge.classList.remove('news');
  if(!pane.hidden){stream.scrollTop=stream.scrollHeight;input.focus({preventScroll:true})}
  else{input.blur();badge.focus({preventScroll:true})}
 }
 function refresh(){
  if(closed)return;
  const messages=relayFeed(chat.read(game),queued),latest=messages.at(-1);
  if(pane.hidden&&last!==undefined&&latest&&!latest.mine&&latest.id!==last)badge.classList.add('news');
  last=latest?.id??0;
  const near=stream.scrollHeight-stream.scrollTop-stream.clientHeight<45;
  const nodes=messages.map(item=>{
   const line=el('p',item.mine?'myLine':'');
   line.append(el('b','',item.mine?uiText('You'):name),el('span','',item.text));
   if(!item.id)line.append(el('small','','…'));
   return line;
  });
  stream.replaceChildren(...nodes);
  if(near||latest?.mine)stream.scrollTop=stream.scrollHeight;
 }
 compose.onsubmit=async e=>{
  e.preventDefault();
  const text=input.value.trim();if(!text||send.disabled||closed)return;
  send.disabled=true;input.focus({preventScroll:true});
  try{
   const nonce=await chat.post(game,text);
   if(closed)return;
   if(input.value.trim()===text)input.value='';
   if(queued.size>=40)queued.delete(queued.keys().next().value);
   queued.set(nonce,{mine:true,text,nonce});hint.textContent=uiText('Also appears in your chat');refresh();
  }catch{hint.textContent=uiText('Message unavailable.')}
  finally{send.disabled=false}
 };
 const observer=new MutationObserver(refresh);
 observer.observe(chat.log,{childList:true});refresh();
 return {back(){if(pane.hidden)return false;toggle();return true},close(){closed=true;observer.disconnect();queued.clear()}};
}
function sizeMode(modal,toggle,immersive){
 let wide=false,native=false,disposed=false;
 const root=document.documentElement;
 function set(value){
  wide=value;modal.classList.toggle('relayWide',value);immersive?.(value);
  toggle.textContent=value?uiText('Exit full screen'):uiText('Full screen');
  toggle.setAttribute('aria-pressed',value);
 }
 function leave(){
  if(!wide)return false;
  set(false);
  if(native&&document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
  native=false;return true;
 }
 function change(){if(native&&!document.fullscreenElement){native=false;set(false)}}
 toggle.onclick=async()=>{
  if(leave())return;
  // WebView and browsers without the Fullscreen API fill the app viewport.
  set(true);
  if(immersive||!root.requestFullscreen||document.fullscreenElement)return;
  try{
   await root.requestFullscreen();
   if(disposed||!wide){if(document.fullscreenElement===root)await document.exitFullscreen();return}
   native=true;
  }catch{/* Keep the viewport-filling layout. */}
 };
 if(immersive)set(true);
 modal.exitRelay=leave;document.addEventListener('fullscreenchange',change);
 return ()=>{disposed=true;leave();delete modal.exitRelay;document.removeEventListener('fullscreenchange',change)};
}

export async function match({el,button,open,send,api,read,seal,key,chat,immersive,peer,id,name,game,options,valid,cleanup,modal,another,root}){
 const creating=!game;
 game||=crypto.randomUUID();
 const request=args=>api('inkMatch',{peer,game,...args},AbortSignal.timeout(10000));
 if(creating){
  const pack=await makeDeck(game,options.rounds,key,seal,4);
  if(!valid()||!modal.open||!root.isConnected)return;
  await request({action:'create',...options,...pack});
  if(!valid()||!modal.open||!root.isConnected)return;
  await send({game,relay:2,...options,text:'Ink Relay · '+options.rounds+(options.rounds===1?' round · ':' rounds · ')+options.seconds+'s'},{independent:true});
 }
 if(!valid()||modal.open)return;
 const initial=await request({action:'join'});
 const secret=await importSeed(await read(key,'ink2/'+game+'/seed',initial.seed));
 const card=el('section','relayMatch'),top=el('div','relayTop'),round=el('strong'),clock=el('b','relayClock'),
  expand=button('Full screen',null,'plain'),info=el('div','relayInfo'),role=el('strong'),score=el('span'),
  stage=el('div','relayStage'),canvas=el('canvas'),cover=el('div','relayCover'),
  headline=el('strong'),detail=el('span'),again=button('New match',another,'primary'),
  status=el('small','relayStatus'),tools=el('div','relayTools'),pens=el('div','relayPens'),
  form=el('form','relayGuess'),input=el('input'),submit=button('Guess',null,'primary');
 clock.setAttribute('aria-label','Time left');
 headline.setAttribute('aria-live','polite');role.setAttribute('aria-live','polite');
 input.placeholder='Type your guess';input.setAttribute('aria-label','Your guess');
 input.autocomplete='off';input.maxLength=30;input.enterKeyHint='send';input.required=true;
 submit.type='submit';form.append(input,submit);
 top.append(round,clock,expand);info.append(role,score);
 canvas.width=960;canvas.height=600;canvas.setAttribute('aria-label','Drawing board');
 const picker=el('div','relayWords');
 picker.setAttribute('role','group');picker.setAttribute('aria-label','Words to draw');
 cover.append(headline,detail,again,picker);stage.append(canvas,cover);card.append(top,info,stage,status,tools,form);
 const book=sketchBook(),c=canvas.getContext('2d');
 c.scale(1.5,1.5);c.lineCap='round';c.lineJoin='round';
 let frame,offset=0,answer='',previous='',hint='',pen=0,color=0,stroke=null,pointer=null,raf=0;
 let stopped=false,failed='',busy=false,retry=0,dirty=false,pending='',next=0,pick=null;
 const now=()=>performance.now()+offset;
 const drawing=()=>frame.artist===id;
 const live=()=>!stopped&&!failed&&phase(frame,now())==='live';
 const show=(node,value)=>{if(node.textContent!==value)node.textContent=value};
 const draw=boardPainter(c);
 function redraw(){raf=0;draw(book.lines)}
 function repaint(){if(!raf)raf=requestAnimationFrame(redraw)}
 function update(){
  const time=now(),p=failed?'failed':phase(frame,time),active=p==='live',mine=drawing();
  const idx=frame.host===id?0:1,a=frame.points[idx],b=frame.points[1-idx],reveal=previous?(frame.solved?'Correct · ':'Time up · ')+previous:'';
  const result=a===b?'Draw':a>b?'You won':name+' won';
  show(round,uiText('Round ')+Math.min(frame.rounds,1+Math.floor(frame.turn/2))+' / '+frame.rounds);
  show(score,'You '+a+' – '+b+' '+name);
  show(clock,clockLabel(active?frame.until-time:p==='sync'||frame.done?0:frame.seconds*1000));
  clock.classList.toggle('urgent',active&&frame.until-time<=10000);
  show(role,active?(mine?uiText('Draw ')+answer:uiText('Guess · ')+frame.length+uiText(' letters')):frame.done?uiText('Final score'):'Ink Relay');
  tools.hidden=!active||!mine;form.hidden=!active||mine;
  cover.hidden=active;again.hidden=p!=='done'&&p!=='failed';submit.disabled=!!pending;
  canvas.classList.toggle('canDraw',active&&mine);
  picker.hidden=p!=='pick'||!mine;
  if(!picker.hidden)for(const b of picker.children)b.disabled=pick!==null;
  if(p==='pick'){
   show(headline,mine?uiText('Choose a word'):name+uiText(' is choosing a word'));
   show(detail,pick!==null?uiText('Starting your drawing…'):mine?uiText('Tap a word to start the timer.'):uiText('Get ready to guess.'));
  }else if(!active){
   const wait=frame.joined?'Waiting for '+name+' to return':'Waiting for '+name;
   show(headline,p==='failed'?uiText('Match unavailable'):p==='done'?result:p==='waiting'?wait:p==='between'?reveal||uiText('Get ready'):uiText('Time’s up'));
   show(detail,failed||(p==='done'?reveal+' · '+a+' – '+b:p==='waiting'?uiText('Open the invitation on both devices to begin.'):p==='between'?
    (mine?(frame.picking?uiText('Choose a word'):uiText('You draw')):(frame.picking?name+' chooses':uiText('You guess')))+' in '+Math.ceil((frame.start-time)/1000):uiText('Checking the next turn…')));
  }
  undo.disabled=!book.canUndo;clear.disabled=!book.lines.length;
  show(status,failed?'':!navigator.onLine||retry?(active?uiText('Reconnecting · The clock keeps running'):uiText('Reconnecting…')):active?
   (mine&&book.full?uiText('Board full · Undo or clear to keep drawing'):hint?uiText('Last guess · ')+hint:mine?uiText('Draw here for ')+name:uiText('Watch the drawing and guess the word')):'');
 }
 function change(){
  dirty=true;next=Math.min(next,performance.now()+100);repaint();
  undo.disabled=!book.canUndo;clear.disabled=!book.lines.length;
 }
 function lift(){stroke=null;pointer=null}
 function choose(i){
  if(i!==5)pen=i;color=i;
  [...pens.children].forEach((b,n)=>b.setAttribute('aria-pressed',n===color));
  erase.setAttribute('aria-pressed',color===5);
  canvas.classList.toggle('erasing',color===5);
 }
 for(const [i,label] of ['Ink','Green','Blue','Red','Orange'].entries()){
  const b=button('',()=>choose(i),'relayPen');b.style.setProperty('--pen',colors[i]);b.title=label;b.setAttribute('aria-label',label);pens.append(b);
 }
 const erase=button('Erase',()=>choose(color===5?pen:5),'plain'),
  undo=button('Undo',()=>{if(live()&&drawing()){lift();book.undo();change()}},'plain'),
  clear=button('Clear',()=>{if(live()&&drawing()){lift();book.clear();change()}},'plain');
 const actions=el('div','relayActions');actions.append(erase,undo,clear);tools.append(pens,actions);choose(0);
 function xy(e,r=canvas.getBoundingClientRect()){
  return [clamp(Math.round(640*(e.clientX-r.left)/r.width),640),clamp(Math.round(400*(e.clientY-r.top)/r.height),400)];
 }
 canvas.onpointerdown=e=>{
  if(!live()||!drawing()||pointer!==null||e.button!==0)return;
  stroke=book.begin(color,...xy(e));if(!stroke)return;
  pointer=e.pointerId;canvas.setPointerCapture(pointer);change();
 };
 function sample(e){
  if(!stroke||pointer!==e.pointerId||!live())return;
  const rect=canvas.getBoundingClientRect();
  let moved=false;
  for(const point of e.getCoalescedEvents?.()||[])if(book.move(stroke,...xy(point,rect)))moved=true;
  if(book.move(stroke,...xy(e,rect))||moved)change();
 }
 canvas.onpointermove=sample;
 canvas.onpointerup=e=>{if(e.pointerId===pointer){sample(e);lift();next=0;pump()}};
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===pointer)lift()};
 form.onsubmit=e=>{
  e.preventDefault();
  if(!live()||drawing()||pending||!input.value.trim())return;
  pending=input.value.trim();submit.disabled=true;input.value='';input.focus();next=0;pump();
 };
 async function accept(f,rtt=0){
  offset=f.now+Math.min(500,rtt/2)-performance.now();
  if(f.same)return;
  const turnChanged=!frame||frame.turn!==f.turn,ctx=context(game,f.turn);
  const [word,reveal,guess,board,options]=await Promise.all([
   f.word&&read(key,ctx+'/word',f.word),f.reveal&&read(key,context(game,f.turn-1)+'/word',f.reveal),
   f.guess&&read(key,ctx+'/guess',f.guess),f.board&&(turnChanged||f.artist!==id)?read(key,ctx+'/board',f.board):null,
   Promise.all((f.options||[]).map(cipher=>read(key,ctx+'/word',cipher)))
  ]);
  if(stopped)return;
  if(turnChanged){
   lift();dirty=false;pending='';input.value='';input.blur();choose(0);
  }
  if(turnChanged||!f.picking)pick=null;
  if(f.options||picker.children.length){
   picker.replaceChildren(...options.map((label,index)=>button(label,()=>{
    if(stopped||frame.turn!==f.turn||phase(frame,now())!=='pick'||pick!==null)return;
    pick=index;next=0;update();pump();
   },'relayWord')));
  }
  if(turnChanged||board){book.set(board||[]);repaint()}
  frame=f;answer=word||'';previous=reveal||'';hint=guess||'';
 }
 async function pump(){
  if(stopped||busy||frame.done||failed||document.hidden||!navigator.onLine||performance.now()<next)return;
  if(!valid()){dispose();if(modal.open&&card.isConnected)modal.close();return}
  busy=true;
  const {turn,revision}=frame,ctx=context(game,turn),guess=live()&&pending,draw=live()&&drawing()&&dirty;
  try{
   const args={turn,revision,action:'poll'};
   if(pick!==null){args.action='pick';args.index=pick}
   else if(draw){dirty=false;args.action='draw';args.board=await seal(key,ctx+'/board',book.lines)}
   else if(guess){
    args.action='guess';args.guess=await seal(key,ctx+'/guess',guess);
    args.tag=await guessTag(secret,turn,guess);
   }
   const started=performance.now(),f=await request(args);
   if(stopped)return;
   await accept(f,performance.now()-started);
   if(guess)pending='';
   retry=0;
   next=performance.now()+(pending||pick!==null?0:dirty?95:!frame.start?1050:live()&&!drawing()?310:600);
  }catch(e){
   if(stopped)return;
   if(draw)dirty=true;
   if([400,403,410].includes(e.status)){failed=e.message;lift()}
   else{retry=Math.min(5,retry+1);next=performance.now()+Math.max(e.retryMs||0,Math.min(8000,300*2**retry))}
  }finally{busy=false;if(!stopped)update()}
 }
 await accept(initial);
 if(!valid()||modal.open){stopped=true;cancelAnimationFrame(raf);return}
 open('Ink Relay',card);modal.classList.add('relayShell');
 const cleanSize=sizeMode(modal,expand,immersive);
 const discussion=chat&&matchChat({card,info,game,chat,name,button,el});
 const leaveWide=modal.exitRelay;
 modal.exitRelay=()=>discussion?.back()||leaveWide();
 function fit(){
  const w=Math.min(stage.clientWidth,stage.clientHeight*1.6);
  canvas.style.width=w+'px';canvas.style.height=w/1.6+'px';
 }
 // Some Android keyboards reduce the visual viewport without resizing the layout.
 const viewport=window.visualViewport;
 function sizeForKeyboard(){
  const keyboard=viewport&&viewport.scale===1&&window.innerHeight-viewport.height>100;
  modal.style.setProperty('--relay-height',keyboard?Math.floor(viewport.height)+'px':'100dvh');
  modal.classList.toggle('relayKeyboard',!!keyboard);
 }
 viewport?.addEventListener('resize',sizeForKeyboard);sizeForKeyboard();
 const observer=new ResizeObserver(fit);observer.observe(stage);update();fit();
 const resume=()=>{next=0;pump()};
 document.addEventListener('visibilitychange',resume);window.addEventListener('online',resume);
 let tick='';
 const timer=setInterval(()=>{
  if(document.hidden||stopped||failed||frame.done)return;
  const time=now(),label=phase(frame,time)+'/'+Math.ceil((frame.start>time?frame.start-time:frame.until-time)/1000)+'/'+navigator.onLine;
  if(label!==tick){tick=label;update()}
  pump();
 },85);
 function dispose(){
  if(stopped)return;
  stopped=true;clearInterval(timer);cancelAnimationFrame(raf);observer.disconnect();discussion?.close();cleanSize();
  document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume);
  viewport?.removeEventListener('resize',sizeForKeyboard);modal.style.removeProperty('--relay-height');
  modal.classList.remove('relayShell','relayKeyboard');
 }
 cleanup(dispose);
}
