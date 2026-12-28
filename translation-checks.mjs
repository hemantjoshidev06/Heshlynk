import test from 'node:test';
import assert from 'node:assert/strict';
import {translationPrefs,translationQueue,received,translationView,unavailableText} from './heshlynk/chat-translation.js';
import {translator,sentences} from './heshlynk/translation.js';
import {phraseEngine} from './heshlynk/phrases.js';
import {seal,read} from './heshlynk/crypto.js';
import {postBox,postContent} from './heshlynk/groups.js';

const pair={from:'en',to:'id'},reverse={from:'id',to:'en'};
test('per-account defaults, direct and group choices, explicit off and reset survive reload independently',()=>{
 const records=new Map(),storage={
  getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)
 };
 const prefs=translationPrefs(storage,'a');
 records.set('heshlynk-translate/a',JSON.stringify(pair));
 assert.deepEqual(prefs.read('chat/7'),pair);
 prefs.set('chat/7',reverse);prefs.set('group/7',null);
 const restored=translationPrefs(storage,'a');
 assert.deepEqual(restored.read('chat/7'),reverse);
 assert.deepEqual(restored.read('chat/8'),pair);
 assert.equal(restored.read('group/7'),null);
 assert.equal(translationPrefs(storage,'b').read('chat/7'),null);
 restored.set(null,{from:'de',to:'es'});
 assert.equal(restored.read('group/7'),null);
 restored.set('group/7',undefined);
 assert.deepEqual(restored.read('group/7'),{from:'de',to:'es'});
 assert.throws(()=>restored.set('chat/7',{from:'en',to:'en'}));
 restored.set(null,undefined);assert.equal(restored.read('chat/8'),null);
 assert.deepEqual(restored.read('chat/7'),reverse);
});
test('whole sentences keep literal handles, links, email, newlines and emoji across one translation call',async()=>{
 const inputs=[];
 const text='  Send @mina_2 the link https://example.org/a?x=3&y=4 and mail test@example.net today.  \r\n@mina_2 example.org';
 const value=await sentences(text,async line=>{
  inputs.push(line);return line.replace('Send','Kirim').replace('today','hari ini');
 });
 assert.deepEqual(inputs,['Send ⟦0⟧ the link ⟦1⟧ and mail ⟦2⟧ today.']);
 assert.equal(value,text.replace('Send','Kirim').replace('today','hari ini'));
 const offline=translator({browser:()=>null,fallback:phraseEngine});
 assert.equal((await offline.convert({text:'Hello @alex, how are you? https://example.test'},pair)).text,'Halo @alex, Apa kabar? https://example.test');
 const draft='Tell @sam to call me';
 for(const output of ['Lost token','Double ⟦0⟧ ⟦0⟧','Unknown ⟦1⟧'])await assert.rejects(sentences(draft,async()=>output));
});
test('incoming messages use the reverse direction only once and never overwrite stored plaintext',async()=>{
 const calls=[],engine=translator({native:()=>async(from,to,text)=>{
  calls.push([from,to,text]);return 'Good morning';
 }});
 const data=Object.freeze({text:'Selamat pagi'});
 const result=await received(data,pair,engine);
 assert.deepEqual(calls,[['id','en','Selamat pagi']]);
 assert.deepEqual(result,{text:'Good morning',original:'Selamat pagi',...reverse});
 assert.equal(await received(result,pair,engine),result);
 assert.equal(await received(data,null,engine),data);
 for(const text of ['Good morning','Please send the file today','@sam https://hello.com','😊']){
  const own={text};assert.equal(await received(own,pair,engine),own);
 }
 const detected={text:'Complicated unfamiliar words'};
 assert.equal(await received(detected,pair,engine,async()=> 'en'),detected);
 assert.deepEqual(await received({text:'Halo',original:'Hello',...pair},pair,engine),{text:'Hello'});
 assert.equal(calls.length,1);
});
test('translated direct messages and group posts carry original and translation only inside ciphertext',async()=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const engine=translator({browser:()=>null,fallback:phraseEngine});
 const value=await engine.convert({text:'Good morning',reply:{seq:5}},pair);
 const box=await seal(key,'letter/author',value);
 const room={id:'room',key,version:1},author={id:'author'};
 const post=await postBox(room,author,value);
 for(const wire of [box,post])for(const text of [value.text,value.original])assert.ok(!JSON.stringify(wire).includes(text));
 assert.deepEqual(await read(key,'letter/author',box),value);
 assert.deepEqual(await postContent(room,{...post,author:'author'}),value);
});
test('a stalled provider times out at 20 seconds including startup and releases the next request',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let closed=0;const q=translationQueue(()=>({close(){closed++}}));
 const job=q.request(()=>new Promise(()=>{}));await Promise.resolve();
 const failed=assert.rejects(job,{message:"Translation isn't available on this device"});
 t.mock.timers.tick(19999);assert.equal(closed,0);
 t.mock.timers.tick(1);await failed;assert.equal(closed,1);
 assert.equal(await q.request(()=>42),42);q.close();
});
test('native jobs run serially, sending has priority over older rows and closed conversations are ignored',async()=>{
 const q=translationQueue(()=>({close(){}})),seen=[];
 let finish;
 const first=q.request(()=>new Promise(r=>finish=r));
 const old=q.request(()=>seen.push('history'));
 const send=q.request(()=>seen.push('send'),true);
 const gone=assert.rejects(q.request(()=>seen.push('stale'),false,()=>false));
 await Promise.resolve();finish();await Promise.all([first,old,send,gone]);
 assert.deepEqual(seen,['send','history']);q.close();
});
test('the display keeps originals on failure, shows the exact status and toggles successful translations',async()=>{
 const messages=[],input={text:'Apa kabar?'},queue=translationQueue(()=>translator({browser:()=>null,fallback:phraseEngine}));
 const log={scrollHeight:100,scrollTop:0,clientHeight:100};
 const body={isConnected:true,textContent:input.text,after(node){this.toggle=node}};
 const view=translationView({log,queue,button:(_,onclick)=>({onclick,setAttribute(){}}),t:s=>s,notify:s=>messages.push(s),paint(){}});
 view.show(body,input,false,pair);
 await new Promise(r=>setTimeout(r,15));
 assert.equal(body.textContent,'How are you?');assert.match(body.toggle.textContent,/Show original/);
 body.toggle.onclick();assert.equal(body.textContent,input.text);
 body.toggle.onclick();assert.equal(body.textContent,'How are you?');
 const other={textContent:'Frasa tidak dikenal',isConnected:true};
 view.show(other,{text:other.textContent},false,pair);
 await new Promise(r=>setTimeout(r,15));
 assert.equal(other.textContent,'Frasa tidak dikenal');
 assert.deepEqual(messages,[unavailableText]);
 view.close();queue.close();
});

test('old settings only suggest languages, activation is isolated across contacts, groups, accounts and reloads',()=>{
 const records=new Map([['heshlynk-translate/me',JSON.stringify({...pair,limited:true})]]);
 const storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
 const prefs=translationPrefs(storage,'me');
 assert.equal(prefs.active('chat/friend'),null);
 assert.equal(prefs.read().from,'en');
 prefs.set('chat/friend',reverse);
 assert.equal(prefs.active('chat/second'),null);
 assert.equal(prefs.active('group/friend'),null);
 assert.equal(translationPrefs(storage,'another').active('chat/friend'),null);
 const reloaded=translationPrefs(storage,'me');
 assert.deepEqual(reloaded.active('chat/friend'),reverse);
 assert.equal(reloaded.active('chat/second'),null);
 reloaded.set('group/friend',{from:'de',to:'es'});
 reloaded.set('chat/second',null);
 reloaded.set(null,{...pair,allChats:true});
 assert.equal(reloaded.active('chat/second'),null);
 assert.equal(reloaded.active('chat/third').to,'id');
 assert.equal(reloaded.active('group/friend').from,'de');
 assert.equal(reloaded.active('chat/friend').to,'en');
 reloaded.set(null,{...pair,allChats:false});
 assert.equal(reloaded.active('chat/third'),null);
 assert.equal(reloaded.active('chat/friend').to,'en');
 assert.equal(reloaded.active('group/friend').from,'de');
 assert.equal(reloaded.active(undefined),null);
 assert.throws(()=>reloaded.set('',reverse));
});
test('a shared downloaded language pair does not activate another chat',async()=>{
 let calls=0;
 const engine=translator({installed:async()=>({local:true,translate:s=>{calls++;return 'New '+s}})});
 const records=new Map(),prefs=translationPrefs({getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)},'me');
 prefs.set('chat/first',pair);
 const data={text:'See you at school tomorrow.'};
 await engine.convert(data,prefs.active('chat/first'));
 assert.deepEqual(await engine.convert(data,prefs.active('chat/second')),data);
 assert.equal(await received(data,prefs.active('group/first'),engine),data);
 assert.equal(calls,1);
});
test('numeric details and codes stay intact across translation, with no ambiguous substitutions',async()=>{
 const before='Send ₹1,250.50 by 5 pm, ref AB-0094. Meet at 07:30 on 02/08/2026. Call +91 98765 43210 or message @fern_12.';
 const translated=await sentences(before,async input=>{
  for(const s of ['1,250','5 pm','AB-0094','07:30','02/08','98765','fern'])assert.ok(!input.includes(s));
  return input.replace('Send','Kirim');
 });
 assert.equal(translated,before.replace('Send','Kirim'));
 await assert.rejects(sentences('Room 402, then room 403.',async()=> 'Room ⟦0⟧, then room ⟦0⟧.'));
});
test('casual chat shortcuts and romanized Hindi are handled without modifying the saved original',async()=>{
 const engine=translator({browser:()=>null,fallback:phraseEngine});
 for(const [text,from,to,out] of [
  ['kamu lagi ngapain?','id','en','What are you doing?'],
  ['aku gk tau','id','en',"I don't know"],
  ['kya kar rahe ho?','hi','en','What are you doing?'],
  ['kal milte hain','hi','en','See you tomorrow'],
  ['Can u call me when ur free?','en','id','Bisa telepon aku saat kamu senggang?']
 ]){
  const data=await received({text},{from:to,to:from},engine);
  assert.equal(data.text,out);assert.equal(data.original,text);
 }
});

test('short pronouns stay in the target language and neutral words do not become a guess',async()=>{
 const engine=translator({browser:()=>null,fallback:phraseEngine});
 for(const [from,to,text,expected] of [
  ['en','es','she','Ella'],['en','es','he','Él'],['es','en','Ella','She'],
  ['en','de','She is here. He is there.','Sie ist hier. Er ist dort.'],
  ['en','hi',"She's my friend. He is my friend.",'वह मेरी दोस्त है। वह मेरा दोस्त है।'],
  ['hi','en','वह मेरी दोस्त है।','She is my friend.'],['hi','en','woh meri dost hai','She is my friend'],
  ['hi','en','kya kar rahi ho?','What are you doing?'],
  ['id','en','Dia','They'],['id','en','Dia sedang belajar.','They are studying.'],
  ['id','en','Dia tidak ada di sini.','They are not here.'],
  ['id','en','Aku kangen dia.','I miss them.'],
  ['hi','en','वह घर पर है।','They are at home.'],
  ['de','en','Sie kommt morgen.','She is coming tomorrow.'],
  ['en','es','Where is she?','¿Dónde está ella?'],
  ['en','ne','She is here.','ऊ यहाँ छ।']
 ]){
  const value=await engine.convert({text},{from,to});
  assert.equal(value.text,expected,text);assert.equal(value.original,text);
 }
 const translated=await engine.convert({text:'She is my friend.'},pair);
 assert.equal(translated.text,'Dia temanku.');
 assert.equal((await received(translated,pair,engine)).text,'She is my friend.');
 for(const text of ['she','he','She likes him.','She is here @he','She is my friend.']){
  const own={text};
  assert.equal(await received(own,pair,{convert:()=>assert.fail('already in English')}),own);
 }
});

test('a faulty device cannot swap the subject, change another person or silently drop a negative',async()=>{
 const outputs=new Map([
  ['Ella habló con él.','He spoke to him.'],['Él habló con ella.','She spoke to her.'],
  ['Sie fährt mit dem Bus.','It takes the bus.'],['Sie kommen morgen.','They are coming tomorrow.'],
  ['वह आज नहीं आएगी।','He will not come today.'],['वह नाच रही है।','He is dancing.'],
  ['She was walking.','वह चल रहा था।'],['He will ask her.','Sie wird sie fragen.'],
  ['Dia tidak suka kopi.','He does not like coffee.'],
  ['Dia akan membantu ⟦0⟧ besok.','He will help ⟦0⟧ tomorrow.'],
  ['Dia tidak bisa pergi.','He can go.'],['She is not joining.','Ella viene.']
 ]);
 const engine=translator({native:()=>async(from,to,s)=>outputs.get(s)});
 for(const [from,to,text,expected] of [
  ['es','en','Ella habló con él. Él habló con ella.','She spoke to him. He spoke to her.'],
  ['de','en','Sie fährt mit dem Bus.','She takes the bus.'],
  ['de','en','Sie kommen morgen.','They are coming tomorrow.'],
  ['hi','en','वह आज नहीं आएगी।','She will not come today.'],
  ['hi','en','वह नाच रही है।','She is dancing.'],
  ['en','hi','She was walking.','वह चल रही थी।'],
  ['en','de','He will ask her.','Er wird sie fragen.'],
  ['id','en','Dia tidak suka kopi.','They do not like coffee.'],
  ['id','en','Dia akan membantu @he besok. https://example.org/she','They will help @he tomorrow. https://example.org/she']
 ]){
  const result=await engine.convert({text},{from,to});
  assert.equal(result.text,expected);assert.equal(result.original,text);
 }
 for(const [from,to,text] of [['id','en','Dia tidak bisa pergi.'],['en','es','She is not joining.']]){
  const draft=Object.freeze({text});
  await assert.rejects(engine.convert(draft,{from,to}),/Missing negative/);
  assert.equal(draft.text,text);
 }
});

test('everyday wording stays friendly and keeps the source, mentions, links and times',async()=>{
 const engine=translator({native:()=>async()=> 'Harap beri tahu ⟦0⟧ untuk mengirimkan tautan ⟦1⟧ sebelum ⟦2⟧.'});
 for(const [text,from,to,out] of [
  ['Can we talk?','en','id','Bisa ngobrol?'],["I'm tired.",'en','id','Aku capek.'],
  ['Can I call you?','en','hi','कॉल करूँ?'],['Aku lagi di jalan.','id','en',"I'm on my way."],
  ['Let me know!','en','de','Sag mir Bescheid!'],['Can you help me?','en','es','¿Me ayudas?'],
  ['Please tell @fern to send the link https://example.org before 5 pm.','en','id','Tolong beri tahu @fern untuk kirim link https://example.org sebelum 5 pm.']
 ]){
  const value=await engine.convert({text},{from,to});
  assert.equal(value.text,out);assert.equal(value.original,text);
 }
});

import {savedTranslationPrefs} from './heshlynk/chat-translation.js';
import {privateRecord} from './heshlynk/crypto.js';
test('chat languages recover from encrypted records after browser settings disappear, including Off and group overrides',async()=>{
 const db=new Map(),data=new Map(),key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const store=(op,id,val)=>op==='put'?db.set(id,val):db.get(id);
 const record=(id,value)=>privateRecord(key,id,value,store);
 const storage={get length(){return data.size},key:i=>[...data.keys()][i],
  setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k)};
 const legacy=translationPrefs(storage,'me');
 legacy.set('chat/1',pair);legacy.set('group/1',reverse);legacy.set('chat/2',null);
 let prefs=await savedTranslationPrefs(storage,'me',db.keys(),record);
 assert.equal(db.size,3);
 assert.ok([...db.values()].every(box=>typeof box==='string'&&!box.includes('"from"')));
 data.clear();
 prefs=await savedTranslationPrefs(null,'me',db.keys(),record);
 assert.deepEqual(prefs.active('chat/1'),pair);
 assert.deepEqual(prefs.active('group/1'),reverse);
 assert.equal(prefs.active('chat/3'),null);
 await prefs.set(null,{from:'en',to:'de',allChats:true});
 await Promise.all([prefs.set('chat/1',null),prefs.set('chat/1',reverse)]);
 await prefs.set('group/1',undefined);
 prefs=await savedTranslationPrefs(storage,'me',db.keys(),record);
 assert.deepEqual(prefs.active('chat/1'),reverse);
 assert.equal(prefs.active('chat/2'),null);
 assert.equal(prefs.active('group/1').to,'de');
 assert.equal(prefs.custom('group/1'),false);
 const other=await savedTranslationPrefs(storage,'another',db.keys(),record);
 assert.equal(other.active('chat/1'),null);
});
test('failed translation preference writes keep the previous selection',async()=>{
 const prefs=await savedTranslationPrefs(null,'me',[],async(id,v)=>{if(!v.choice)throw Error('full')});
 await prefs.set('chat/1',pair);
 await assert.rejects(prefs.set('chat/1',null),/full/);
 assert.deepEqual(prefs.active('chat/1'),pair);
});

import {chatWording,chatPairs} from './heshlynk/phrases.js';
test('reviewed casual sentences leave uncertain text, names, numbers, links and negatives untouched',async()=>{
 const codes=['hi','en','id','de','es'];
 for(const lang of codes){
  assert.ok(chatPairs[lang].length>=10);
  for(const [before,after] of chatPairs[lang]){
   assert.notEqual(before,after);
   assert.equal(chatWording(before+'!',lang),after+'!');
   assert.equal(chatWording(after,lang),after);
   for(const suffix of [' @Mira',' https://example.test',' 07:30',' Sam',' — Ada']){
    assert.equal(chatWording(before+suffix,lang),before+suffix);
   }
  }
  for(const sentence of ["I will not go.",'Das ist nicht in Ordnung.','No estoy de camino.',
   'Saya tidak mau pergi.','मुझे यह पसंद नहीं है।','Saya Anda','Anda Lee','I will call May.','"Ich habe Zeit"']){
   assert.equal(chatWording(sentence,lang),sentence);
  }
 }
});
test('per-chat style reaches incoming and outgoing model results without entering the encrypted message',async()=>{
 const data=new Map(),prefs=translationPrefs({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},'a');
 prefs.set('group/2',{...pair,style:'standard'});prefs.set('chat/2',pair);
 const engine=translator({native:()=>async(from,to)=>to==='id'?'Saya sedang belajar.':'I am on my way.'});
 for(const scope of ['group/2','chat/2']){
  const p=prefs.active(scope),standard=p.style==='standard';
  const sent=await engine.convert({text:'My current activity is studying.'},p);
  assert.equal(sent.text,standard?'Saya sedang belajar.':'Aku lagi belajar.');
  assert.equal(sent.style,undefined);
  const message={text:'Aku menuju ke sana.'};
  const value=await received(message,p,engine,async()=>'id');
  assert.equal(value.text,standard?'I am on my way.':"I'm on my way.");
  assert.equal(value.original,message.text);
 }
 const literal=translator({native:()=>async()=> 'Saya sedang belajar.'});
 const s=await literal.convert({text:'@Ada Test phrase. https://example.org 12:15'},pair);
 assert.equal(s.text,'@Ada Aku lagi belajar. https://example.org 12:15');
});
