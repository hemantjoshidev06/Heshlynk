import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catchUpRows,initials,avatarTone,dayLabel,presence} from './heshlynk/overview.js';
import {paintQuote} from './heshlynk/quotes.js';

test('Catch up combines outstanding chats without exposing locked, hidden, archived or pending contacts',()=>{
 const contact=(id,extra)=>({id,state:'friend',latest:1,...extra});
 const people=[contact('stale'),contact('archive',{unread:4,archived:true}),
  contact('one',{unread:2,latest:10}),contact('two',{recentCall:20}),contact('three',{favorite:true}),
  contact('invite',{state:'received'}),contact('locked'),contact('hidden')];
 const book={later:['one','two','three','archive','invite','locked','hidden']};
 const rows=catchUpRows(people,book,p=>['locked','hidden'].includes(p.id),p=>{
  assert.ok(['one','two','three','stale'].includes(p.id));
  return p.id==='one';
 });
 assert.deepEqual(rows.map(x=>x.id),['three','two','one','stale']);
 assert.deepEqual(rows[2].reasons,['2 unread','Draft','Reply later']);
 assert.deepEqual(rows[3].reasons,[]);
});

test('the contact profile displays only server-visible activity while connected',()=>{
 const contact={state:'friend',seen:10,online:true};
 assert.equal(presence(contact,true,String),'');
 assert.equal(presence({...contact,state:'sent'},false,String),'');
 assert.equal(presence(contact,false,String),'Online');
 assert.equal(presence({...contact,online:false},false,String),'Last seen 10');
 assert.equal(presence({state:'friend'},false,String),'');
 assert.equal(initials('  rita   Van Kapoor '),'RK');
 assert.equal(initials('माया'),'म');
 assert.equal(avatarTone('r'),avatarTone('r'));
});

test('message dates follow local calendar boundaries and year changes',()=>{
 const now=new Date(2026,0,1,0,12);
 assert.equal(dayLabel(now,now,String),'Today');
 assert.equal(dayLabel(new Date(2025,11,31,23,59),now,String),'Yesterday');
 assert.equal(dayLabel(new Date(2025,11,30),now,()=> 'older'),'older');
});

test('only valid visible reply targets can be activated and navigation detaches on expiry',()=>{
 const block={replaceChildren(){},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}};
 let hits=0;
 const target={scrollIntoView(){hits++},classList:{add(){},remove(){}}};
 const log={querySelector:s=>s==='article[data-letter="3"]'?target:null};
 const quote={name:'Rita',text:'Hi'};
 for(const id of [undefined,-1,5,'3']){
  paintQuote(block,quote,()=>{},log,id);
  assert.equal(block.onclick,null);
 }
 paintQuote(block,quote,()=>{},log,3);
 block.onclick();block.onkeydown({key:'Enter',preventDefault(){}});
 clearTimeout(target.flashTimer);
 assert.equal(hits,2);
 paintQuote(block,{...quote,expires:Date.now()-5},()=>{},log,3);
 assert.equal(block.onclick,null);assert.equal(block.role,undefined);
});
