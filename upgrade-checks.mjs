import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {setTimeout as pause} from 'node:timers/promises';
import {selectionRows,runBatch} from './heshlynk/gestures.js';
import {sketchBook,boardPainter,relayFeed} from './heshlynk/match.js';
import {translator} from './heshlynk/translation.js';
import {fastPhrase,draftTranslations,translationQueue} from './heshlynk/chat-translation.js';
import {attachmentCard} from './heshlynk/attachments.js';

test('multi-select respects display order, receipt repaints, edits, expired messages and group membership in the log',()=>{
 const picked=new Map([['3','b'],['1','a'],['2','c']]);
 const first={dataset:{letter:'1'},letter:{body:'a'}};
 const second={dataset:{letter:'2'},post:{body:'c',expires:20}};
 const third={dataset:{letter:'3'},post:{body:'b'}};
 const log=[first,second,third];
 assert.deepEqual(selectionRows(log,picked,1),log);
 first.letter={body:'a',read:true};third.post.body='edit';
 assert.deepEqual(selectionRows(log,picked,21),[first]);
 first.hidden=true;assert.deepEqual(selectionRows(log,picked,21),[]);
});
test('batch operations limit concurrency and stop dispatching after a failure or leaving the thread',async()=>{
 let running=0,peak=0;
 const run=async()=>{peak=Math.max(peak,++running);await pause(1);running--};
 assert.equal(await runBatch(Array(20),run,()=>true),20);assert.equal(peak,3);
 assert.equal(await runBatch([1,2],run,()=>false),0);
 assert.equal(await runBatch([1,2,3,4,5],i=>{if(i===1)throw Error()},()=>true),0);
});
test('document card has no inline Save, can open, and long-press saves the same bytes',async()=>{
 const el=(tag,cls)=>({tag,cls,dataset:{},children:[],isConnected:true,setAttribute(){},removeAttribute(){},
  classList:{add(){},remove(){}},append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items}});
 const slot=el(),blob=new Blob(['%PDF-1.4 payload']);
 let opened,saved,fetches=0;
 const close=attachmentCard({slot,meta:{name:'Paper.pdf',type:'application/pdf'},id:'one',auto:()=>false,
  load:async()=>{fetches++;return blob},save:(name,b)=>{assert.equal(name,'Paper.pdf');saved=b},
  view:b=>opened=b,el,button:(_,click,cls)=>({...el('button',cls),click}),t:s=>s});
 const [card]=slot.children;
 assert.deepEqual(card.children.filter(n=>n.tag==='button').map(n=>n.cls),['openFile']);
 await card.children[0].click();assert.equal(opened,blob);assert.equal(saved,undefined);
 await card.saveFile();assert.equal(saved,blob);assert.equal(fetches,1);close();
});
test('Ink Relay paints just new segments, clearing on undo and on remote board replacement',()=>{
 let clears=0,lines=0;
 const paint=boardPainter({beginPath(){},moveTo(){},lineTo(){lines++},stroke(){},fillRect(){clears++}});
 const book=sketchBook(),stroke=book.begin(2,0,0);
 book.move(stroke,8,8);paint(book.lines);
 book.move(stroke,10,10);paint(book.lines);paint(book.lines);
 assert.equal(clears,1);assert.equal(lines,2);
 book.begin(5,52,52);paint(book.lines);assert.equal(clears,1);
 book.undo();paint(book.lines);assert.equal(clears,2);
 book.set([[2,3,4]]);paint(book.lines);assert.equal(clears,3);
});
test('match chat reconciles queued messages once and bounds the visible conversation',()=>{
 const q=new Map([['a',{nonce:'a',text:'hello'}]]);
 assert.equal(relayFeed([],q)[0].text,'hello');
 assert.deepEqual(relayFeed([{nonce:'a',id:1}],q),[{nonce:'a',id:1}]);assert.equal(q.size,0);
 assert.equal(relayFeed(Array.from({length:70},(_,id)=>({id})),q).length,40);
});
test('fast translation skips unknown or protected text, preserves original, reuses only a matching local draft',async()=>{
 const p={from:'en',to:'hi'};
 assert.equal((await fastPhrase('hii!',p,translator)).text,'नमस्ते!');
 assert.equal(await fastPhrase('hey @ada 19:30',p,translator),null);
 assert.equal(await fastPhrase('unfamiliar sentence',p,translator),null);
 const queue=translationQueue(()=>({close(){}}));
 let calls=0;
 const drafts=draftTranslations({queue,translator,delay:0,installed:async()=>({local:true,translate:async()=>{calls++;return 'किताब'}})});
 drafts.prepare('chat/a','Library',p,()=>true);await pause(35);
 assert.equal(await drafts.take('chat/b','Library',p),null);
 assert.equal(await drafts.take('chat/a','Library',{...p,style:'standard'}),null);
 assert.equal(await drafts.take('chat/a','Changed',p),null);
 assert.equal((await drafts.take('chat/a','Library',p)).original,'Library');
 assert.equal(await drafts.take('chat/a','Library',p),null);
 drafts.prepare('chat/a','Library',p,()=>true);drafts.clear();await pause(20);
 assert.equal(calls,1);queue.close();
});
test('only versioned shell resources use cache first, API, releases and model downloads bypass it',async()=>{
 const events={},origin='https://app.test';
 const self={location:{origin},addEventListener:(k,fn)=>events[k]=fn};
 const caches={match:async(req,options)=>{assert.ok(options.cacheName.startsWith('heshlynk-'));return 'cache'}};
 runInNewContext(readFileSync('heshlynk/sw.js','utf8'),{self,caches,URL,importScripts(){},fetch:async()=> 'network'});
 const read=(path,cache='default')=>{
  let reply;events.fetch({request:{url:origin+path,method:'GET',cache},respondWith:p=>reply=p});return reply;
 };
 assert.equal(await read('/app.js'),'cache');assert.equal(await read('/app.js','no-store'),'network');
 assert.equal(await read('/'),'network');assert.equal(await read('/release.json'),undefined);
 assert.equal(await read('/languages/one.bin'),undefined);assert.equal(await read('/api'),'network');
});
test('native immersive controls are confined to the existing checked port and restore system bars',()=>{
 const android=readFileSync('android/Launcher.java','utf8');
 assert.ok(android.indexOf('if(port!=channel||!inside())return;')<android.indexOf('"relay:full".equals'));
 assert.match(android,/bars\.hide\(WindowInsets\.Type\.systemBars\(\)\)/);
 assert.match(android,/void disconnect\(\)\{\s+if\(relayFull\)\{relayFull=false;relayBars\(false\)/);
 assert.match(readFileSync('heshlynk/android.js','utf8'),/build>=29\)save\.fullscreen=active=>\{if\(trusted\(\)\)/);
});

import {selectionShift,frameSelection} from './heshlynk/gestures.js';

test('selection stays in the visible chat and tall photos keep the checkmark in view',()=>{
 assert.equal(selectionShift(100,150,60,300),0);
 assert.equal(selectionShift(600,660,60,310),366);
 assert.equal(selectionShift(60,460,60,310),-12);
 assert.equal(selectionShift(200,550,60,310),128);
 assert.equal(selectionShift(200,230,60,70),0);
});

test('mobile message sheet follows resizing and restores chat scroll on close',t=>{
 let resize,disconnected=false;
 const mocks={
  matchMedia:()=>({matches:true}),
  document:{documentElement:{clientHeight:780}},
  ResizeObserver:class{
   constructor(fit){resize=fit}
   observe(){}
   disconnect(){disconnected=true}
  }
 };
 for(const [key,value] of Object.entries(mocks)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
  Object.defineProperty(globalThis,key,{value,configurable:true});
 }
 const styles=new Map(),classes=new Set();
 const list={scrollTop:40,getBoundingClientRect:()=>({top:60,bottom:710}),
  style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)},
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}};
 const node={parentElement:list,isConnected:true,getBoundingClientRect:()=>({top:640-list.scrollTop,bottom:700-list.scrollTop})};
 const sheet={open:true,offsetHeight:470};
 const restore=frameSelection(node,sheet);
 assert.equal(node.getBoundingClientRect().bottom,294);
 assert.equal(styles.get('--action-space'),'420px');
 assert.ok(classes.has('selectionSpace'));
 sheet.offsetHeight+=50;resize();
 assert.equal(node.getBoundingClientRect().bottom,244);
 restore();
 assert.equal(list.scrollTop,40);
 assert.equal(styles.size+classes.size,0);
 assert.ok(disconnected);
});
