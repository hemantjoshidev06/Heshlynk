import test from 'node:test';
import assert from 'node:assert/strict';
import {translator} from './heshlynk/translation.js';
import {translationView,readingKey,received} from './heshlynk/chat-translation.js';
import {phraseEngine} from './heshlynk/phrases.js';

function harness(){
 const log={scrollHeight:100,scrollTop:0,clientHeight:100},shown=[],jobs=[];
 const view=translationView({log,paint(){},notify:assert.fail,button:(_,onclick)=>({onclick,setAttribute(){}}),
  queue:{request:async()=>{jobs.push('unexpected')}},display:(...args)=>shown.push(args),t:x=>x});
 const row=()=>({isConnected:true,after(b){this.toggle=b}});
 return {row,view,shown,jobs};
}
const pair={from:'en',to:'hi'};
const message=Object.freeze({text:'Bisa ketemu besok?',original:'Can we meet tomorrow?',from:'en',to:'id'});
test('a shared source language keeps both versions, preview and toggle through receipt repaints',async()=>{
 const {row,view,shown,jobs}=harness(),el=row(),m={id:9};
 view.show(el,message,false,pair,m);
 assert.equal(el.textContent,message.original);
 assert.match(el.toggle.textContent,/Original \(English\).*Show translation/);
 assert.deepEqual(shown.at(-1),[m,message.original,readingKey(pair)]);
 el.toggle.onclick();
 assert.equal(el.textContent,message.text);
 assert.deepEqual(shown.at(-1),[m,message.text,readingKey(pair)]);
 assert.match(el.toggle.textContent,/Show original/);
 const repaint=row();
 view.show(repaint,message,false,pair,m);
 assert.equal(repaint.textContent,message.text);
 repaint.toggle.onclick();assert.equal(repaint.textContent,message.original);
 await new Promise(r=>setTimeout(r,10));assert.equal(jobs.length,0);
 view.close();
});
test('sender, group recipient, and a chat with translation off can always read the encrypted original',()=>{
 for(const [mine,p] of [[true,pair],[false,{from:'id',to:'en'}],[false,null]]){
  const {row,view}=harness(),el=row();
  view.show(el,message,mine,p);
  assert.equal(el.textContent,message.text);
  el.toggle.onclick();assert.equal(el.textContent,message.original);
  el.toggle.onclick();assert.equal(el.textContent,message.text);
  view.close();
 }
});
test('per-chat engine preference works both ways, can switch back and falls back to the pack',async()=>{
 const preferred={...pair,preferDevice:true},calls=[];
 const installed=async()=>({local:true,translate:async()=>{calls.push('pack');return 'पुस्तकालय'}});
 const engine=translator({installed,native:()=>async(from,to)=>{
  calls.push(from+to);return to==='hi'?'पुस्तकालय':'Library';
 }});
 for(const p of [pair,preferred,pair]){
  const out=await engine.convert({text:'Library'},p);
  assert.equal(out.preferDevice,undefined);
  assert.equal(out.original,'Library');
 }
 assert.equal((await received({text:'पुस्तकालय'},preferred,engine)).text,'Library');
 assert.deepEqual(calls,['pack','enhi','pack','hien']);
 for(const options of [{native:()=>async()=>{throw Error()}},{browser:()=>({
  availability:async()=>'available',create:async()=>({translate:async()=>{throw Error()}})
 })}]){
  const backup=translator({...options,installed,fallback:phraseEngine});
  assert.equal((await backup.convert({text:'Library'},preferred)).text,'पुस्तकालय');
  assert.equal(calls.at(-1),'pack');
 }
});
test('Hindi and Nepali chat spelling and repeated greetings keep exact original punctuation and links',async()=>{
 const engine=translator({browser:()=>null,fallback:phraseEngine});
 for(const [from,to,text,expected] of [
  ['en','hi','hii! @Sam','नमस्ते! @Sam'],
  ['en','id','heyyy!','Halo!'],
  ['hi','en','kya hua?','What happened?'],
  ['hi','en','mujhe nhi pta',"I don't know"],
  ['ne','en','timi kata chau?','Where are you?'],
  ['ne','en','khana khayau?','Have you eaten?'],
  ['ne','en','ma gharma chu https://example.org','I am at home https://example.org'],
  ['en','ne','Where should we meet?','हामी कहाँ भेटौँ?']
 ]){
  const out=await received({text},{from:to,to:from},engine);
  assert.equal(out.original,text,text);
  assert.equal(out.text,expected,text);
 }
});
