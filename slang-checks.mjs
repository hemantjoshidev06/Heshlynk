import test from 'node:test';
import assert from 'node:assert/strict';
import {slangText,phraseEngine} from './heshlynk/phrases.js';
import {reviewMessage,translator} from './heshlynk/translation.js';
import {received,fastPhrase,translationPrefs,translationView} from './heshlynk/chat-translation.js';

const pair={from:'id',to:'en'};
test('reviewed Indonesian chat expressions keep punctuation and exact originals',async()=>{
 for(const [text,meaning] of [
  ['semangat','You can do it'],['Semngatt','You can do it'],['semangattt','You can do it'],
  ['SEMAANGAAATT YA!!','You can do it!!'],['semnagat','You can do it'],['semangxt','You can do it'],
  ['semangbat','You can do it'],['mantap','Awesome'],['mantaap','Awesome'],
  ['santai','Take it easy'],['gapapa','No worries'],['otw',"I'm on my way"],['wkwk','Haha'],
  ['wkwkwk','Haha'],['@Lia Semngatt!!! 💪','@Lia You can do it!!! 💪'],
  ['  semangat ya 💫 https://example.test/123  ','  You can do it 💫 https://example.test/123  ']
 ]){
  const value={text:meaning,original:text,...pair};
  assert.deepEqual(reviewMessage(text,pair),value,text);
  assert.deepEqual(await fastPhrase(text,pair,translator),value,text);
 }
 assert.equal(phraseEngine(pair).translate('Semngatt!'),'You can do it!');
});

test('whole phrases, Roman Hindi and native aliases work across all 20 directions',()=>{
 const langs=['en','id','hi','de','es'];
 const rows=[
  ['You can do it','Semangat','तुमसे हो जाएगा','Du schaffst das','Tú puedes'],
  ['No worries','Gapapa','कोई बात नहीं','Kein Problem','No pasa nada'],
  ['Awesome','Mantap','कमाल है','Super','Genial'],
  ['Take it easy','Santai','आराम से','Ganz entspannt','Con calma']
 ];
 for(const row of rows)for(const [i,from] of langs.entries())for(const [j,to] of langs.entries()){
  if(i!==j)assert.equal(slangText(row[i],from,to),row[j],from+to);
 }
 for(const [from,text,expected] of [['hi','koi baat nhi','No worries'],['hi','tumse ho jayega','You can do it'],
  ['hi','mast','Awesome'],['hi','bilkul','Sure'],['de','wirklich?','Really?'],['es','tranqui','Take it easy'],
  ['es','¡Ánimo!','You can do it!'],['de','Du schaffst dass!','You can do it!']]){
  assert.equal(slangText(text,from,'en'),expected,text);
 }
});

test('a tie, a short typo and unknown one or two word messages stay literal',()=>{
 // mantaq is equally close to mantap and mantan.
 for(const text of ['mantaq','mantaz','semxngxt','otx','wkwj','Mira Lane','xylophonic','@semangat','🧡','Zed_2027','Semangat River','https://semangat.test','@Lia Qwerty ⚡']){
  assert.deepEqual(reviewMessage(text,pair),{text},text);
 }
 assert.equal(reviewMessage('Besok kita ke perpustakaan',pair),null);
 assert.equal(slangText('bukan semangat ya','id','en'),undefined);
 assert.equal(reviewMessage('hii!',{from:'en',to:'hi'}).text,'नमस्ते!');
 assert.equal(reviewMessage('kya hua?',{from:'hi',to:'en'}).text,'What happened?');
});

test('all chat providers bypass model startup for slang and unlisted short texts in both directions',async()=>{
 const storage=new Map(),prefs=translationPrefs({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},'user');
 for(const scope of ['chat/fern','group/math'])for(const style of ['standard','casual']){
  prefs.set(scope,{...pair,style});
  const p=prefs.active(scope);
  let starts=0;
  const run=()=>{starts++;return 'Unexpected model call'};
  for(const provider of [
   {native:()=>{starts++;return run}},
   {browser:()=>{starts++;return {availability:async()=>'available',create:async()=>({translate:run})}}},
   {installed:async()=>{starts++;return {local:true,translate:run}}},
   {browser:()=>null,fallback:p=>{starts++;return phraseEngine(p)}}
  ]){
   const engine=translator({...provider,chat:true});
   const original={text:'Semngatt',reply:{seq:8}};
   const sent=await engine.convert(original,p);
   assert.deepEqual(sent,{...original,...pair,text:'You can do it',original:'Semngatt'});
   const reverse={from:'en',to:'id',style};
   const incoming=await received({text:'semangattt'},reverse,engine,()=>assert.fail());
   assert.equal(incoming.text,'You can do it');assert.equal(incoming.original,'semangattt');
   const unknown={text:'Mira Lane'};
   assert.equal(await received(unknown,reverse,engine,()=>assert.fail()),unknown);
   assert.deepEqual(await engine.convert(unknown,p),unknown);
   assert.equal(await received(sent,reverse,engine),sent);
   engine.close();
  }
  assert.equal(starts,0);
 }
});
test('unlisted longer chat still reaches the selected engine',async()=>{
 let calls=0;
 const engine=translator({chat:true,native:()=>async()=>{calls++;return 'Let’s go to the library tomorrow'}});
 const result=await engine.convert({text:'Besok kita ke perpustakaan'},pair);
 assert.equal(result.text,'Let’s go to the library tomorrow');assert.equal(calls,1);
});

test('a short incoming chat bypasses queued history and still toggles to the exact spelling',async()=>{
 const log={scrollHeight:100,clientHeight:100,scrollTop:0};
 let jobs=0;
 const view=translationView({log,queue:{request(){jobs++;throw Error('Model busy')}},
  button:(_,onclick)=>({onclick,setAttribute(){}}),paint(){},notify:assert.fail,t:s=>s});
 const body={isConnected:true,textContent:'Semngatt',after(node){this.toggle=node}};
 const other={isConnected:true,textContent:'Mira Lane'};
 for(const row of [body,other])view.show(row,{text:row.textContent},false,{from:'en',to:'id'});
 await new Promise(resolve=>setTimeout(resolve,25));
 assert.equal(jobs,0);
 assert.equal(body.textContent,'You can do it');
 body.toggle.onclick();assert.equal(body.textContent,'Semngatt');
 assert.equal(other.textContent,'Mira Lane');assert.equal(other.toggle,undefined);
 view.close();
});
