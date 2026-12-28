import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {packages} from './heshlynk/model-index.js';
import {directions,downloadSize,install,verify,readPack} from './heshlynk/language-packs.js';
import {localModel,translateLine} from './heshlynk/local-model.js';
import {translator} from './heshlynk/translation.js';
import {phraseEngine} from './heshlynk/phrases.js';

const pair={from:'en',to:'id'};
test('offline directions cover five languages, no invented Nepali model, exact greetings take priority',async()=>{
 assert.deepEqual(directions(pair),['enid']);
 assert.deepEqual(directions({from:'de',to:'hi'}),['deen','enhi']);
 assert.deepEqual(directions({from:'en',to:'ne'}),[]);
 assert.deepEqual(directions({from:'en',to:'en'}),[]);
 const calls=[];
 const engine=translator({installed:async()=>({local:true,translate:text=>{calls.push(text);return 'Neural result'}}),
  native:()=>async()=>assert.fail('Downloaded pack must take priority'),fallback:phraseEngine});
 assert.equal((await engine.check(pair)).limited,false);
 assert.equal((await engine.convert({text:'Hello'},pair)).text,'Halo');
 assert.equal((await engine.convert({text:'We can visit the museum today.'},pair)).text,'Neural result');
 assert.deepEqual(calls,['Hello','We can visit the museum today.']);
 assert.equal((await engine.convert({text:'Saya sedang belajar bahasa Inggris.'},{from:'id',to:'en'})).text,'I am learning English.');
 assert.equal(phraseEngine({from:'en',to:'ne'}).translate('Can we meet tomorrow?'),'के हामी भोलि भेट्न सक्छौँ?');
});
test('model output can reorder protected content but cannot lose or duplicate a slot',()=>{
 const sample='Tell ⟦0⟧ to read ⟦1⟧ now';
 assert.equal(translateLine(()=> 'ZXQ001 an ZXQ000 senden',sample,'ende'),'⟦1⟧ an ⟦0⟧ senden');
 for(const out of ['lost','ZXQ000 twice ZXQ000','loop loop loop loop loop loop loop loop loop loop'])
  assert.throws(()=>translateLine(()=>out,sample,'enid'));
});
test('a damaged download is never stored or executed, and requests only contain fixed filenames',async t=>{
 const map=new Map(),urls=[];
 const cache={match:async x=>map.get(x)?.clone(),keys:async()=>[],put:async(k,v)=>map.set(k,v),delete:async k=>map.delete(k)};
 for(const [name,value] of Object.entries({Worker:class{},caches:{open:async()=>cache},fetch:async(url,options)=>{
  urls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
  return new Response(new Uint8Array(17));
 }})){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{value,configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
 }
 const size=await downloadSize(pair);assert.ok(size>43000000&&size<45000000);
 await assert.rejects(install({...pair,text:'my private text'},()=>{},new AbortController().signal));
 assert.equal(map.size,0);assert.equal(urls.length,1);assert.match(urls[0],/^\/languages\/[a-f0-9]{64}\.bin$/);
 const [hash]=packages.enid[0],key='/languages/'+hash+'.bin';
 map.set(key,new Response('bad'));await assert.rejects(readPack('enid'));assert.equal(map.has(key),false);
});
const disk=hash=>'dist/languages/'+hash+'.bin';
const available=existsSync(disk(packages.enid[0][0]));
test('real tiny models translate all 20 directions offline with readable source, mentions and links',
 {skip:available?false:'Run node prepare-languages.mjs to install models'},async()=>{
 const inputs={en:'Can you help me with my homework tomorrow?',id:'Bisakah kamu membantuku dengan pekerjaan rumah besok?',
  de:'Kannst du mir morgen bei meinen Hausaufgaben helfen?',es:'¿Puedes ayudarme con mis tareas mañana?',hi:'क्या आप कल मेरे होमवर्क में मेरी मदद कर सकते हैं?'};
 const expected={en:/homework/i,id:/pekerjaan rumah/i,de:/Hausaufgaben/i,es:/tarea/i,hi:/होमवर्क|गृहकार्य/};
 const models={};
 for(const [id,description] of Object.entries(packages)){
  const values=[];
  for(const [hash,size] of description){
   const bytes=new Uint8Array(readFileSync(disk(hash))).buffer;
   assert.equal(await verify(bytes,hash,size),true);values.push(bytes);
  }
  models[id]=localModel(...values);
 }
 const engine=translator({installed:async pair=>({local:true,translate:input=>directions(pair).reduce((s,id)=>translateLine(models[id],s,id),input)})});
 for(const from in inputs)for(const to in inputs)if(from!==to){
  const result=await engine.convert({text:inputs[from]},{from,to});
  assert.match(result.text,expected[to]);assert.equal(result.original,inputs[from]);
 }
 const text='Please tell @fern to check the link https://example.org/quiz before class.';
 const result=await engine.convert({text},pair);
 assert.match(result.text,/@fern.*https:\/\/example.org\/quiz.*kelas/);assert.equal(result.original,text);
});

test('real offline models keep pronouns and negatives in sentences outside the phrase table',
 {skip:available?false:'Run node prepare-languages.mjs to install models'},async()=>{
 const models=new Map(),ran=new Set();
 const engine=translator({installed:async pair=>({local:true,translate:input=>directions(pair).reduce((text,id)=>{
  if(!models.has(id))models.set(id,localModel(...packages[id].map(([hash])=>new Uint8Array(readFileSync(disk(hash))).buffer)));
  return translateLine(s=>{ran.add(id);return models.get(id)(s)},text,id);
 },input)})});
 for(const [from,to,text,expected] of [
  ['id','en','Dia tidak suka kopi.',/^(They (?:do not|don't)|That person (?:does not|doesn't)).*coffee/i],
  ['hi','en','वह कल नहीं आएगी।',/^She (?:will not|won't) come tomorrow/i],
  ['hi','en','वह जा रहा है।',/^He(?: is|'s) going/i],
  ['de','en','Sie fährt mit dem Bus.',/^She .*bus/i],
  ['de','en','Sie kommen morgen.',/^They .*tomorrow/i],
  ['es','en','Ella habla con él.',/^She .*him/i],
  ['en','hi','She is reading a book.',/किताब.*रही/],
  ['de','es','Sie fährt mit dem Bus.',/^(?:Ella )?.*(?:autobús|bus)/i]
 ]){
  ran.clear();
  const value=await engine.convert({text},{from,to});
  assert.deepEqual([...ran],directions({from,to}),text);
  assert.match(value.text,expected,text);assert.equal(value.original,text);
 }
});

test('installed offline models run Standard and Casual across all 20 directions without sending text', {skip:available?false:'Install language files first'},async()=>{
 const models=new Map(),inputs={en:'The train arrives at',de:'Der Zug kommt um',es:'El tren llega a las',id:'Kereta tiba pukul',hi:'ट्रेन पहुँचने का समय है'};
 const engine=translator({installed:async pair=>({local:true,translate:input=>directions(pair).reduce((text,id)=>{
  if(!models.has(id))models.set(id,localModel(...packages[id].map(([hash])=>new Uint8Array(readFileSync(disk(hash))).buffer)));
  return translateLine(models.get(id),text,id);
 },input)})});
 let count=0;
 for(const from in inputs)for(const to in inputs)if(from!==to){
  for(const style of ['standard','casual']){
   const text='@Ari '+inputs[from]+' 07:45 https://example.org/t';
   const r=await engine.convert({text},{from,to,style});
   assert.equal(r.original,text,from+' to '+to+' '+style);
   assert.match(r.text,/^@Ari .+ 07:45 https:\/\/example\.org\/t$/);
   assert.equal(r.to,to);
   count++;
  }
 }
 assert.equal(count,40);
});
