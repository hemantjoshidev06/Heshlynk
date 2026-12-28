import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {translator,languages} from './heshlynk/translation.js';
import {phraseEngine} from './heshlynk/phrases.js';
import {pixelPack,pixelParts,pixelOnly} from './heshlynk/pixels.js';
import {emojiMatches,insertEmoji} from './heshlynk/composer-emoji.js';

const pair={from:'en',to:'id'};
test('missing Android packs enable private phrases, preserve originals, and never send a partial translation',async()=>{
 const calls=[];
 const engine=translator({native:()=>async(...args)=>{calls.push(args);throw Error('Unavailable')},browser:()=>null,fallback:phraseEngine});
 assert.equal((await engine.check(pair)).limited,true);
 const text='Hello, how are you? @rani\nAre you free tomorrow? '+pixelPack[3].emoji+' https://example.org/a';
 const value=await engine.convert({text,reply:{seq:8}},pair);
 assert.equal(value.text,'Halo, Apa kabar? @rani\nApakah kamu senggang besok? '+pixelPack[3].emoji+' https://example.org/a');
 assert.equal(value.original,text);assert.deepEqual(value.reply,{seq:8});
 assert.deepEqual(calls,[['en','id','Hello']]);
 assert.equal((await engine.convert({text:"Let's meet at 3:15 pm!"},pair)).text,'Ayo bertemu pukul 15:15!');
 await assert.rejects(engine.convert({text:"Let's meet at 25:90"},pair));
 const draft={text:'Hello, complex unknown example'};
 await assert.rejects(engine.convert(draft,pair));
 assert.deepEqual(draft,{text:'Hello, complex unknown example'});
 assert.equal((await engine.convert({text:'Hai! Kamu lagi apa?'},{from:'id',to:'en'})).text,'Hello! What are you doing?');
});
test('system translation wins when available and retries after language pack installation',async()=>{
 let installed=false;
 const engine=translator({native:()=>async()=>installed?'Device result':'',browser:()=>null,fallback:phraseEngine});
 assert.equal((await engine.check(pair)).limited,true);installed=true;
 assert.equal((await engine.check(pair)).limited,false);
 assert.equal((await engine.convert({text:'An arbitrary sentence'},pair)).text,'Device result');
 installed=false;
 assert.equal((await engine.convert({text:'Good morning'},pair)).text,'Selamat pagi');
 const browser=translator({native:()=>async()=>{throw Error()},browser:()=>({availability:async()=>'available',create:async()=>({translate:async()=>'Browser'})}),fallback:phraseEngine});
 assert.equal((await browser.check(pair)).limited,false);
 assert.equal((await browser.convert({text:'Text'},pair)).text,'Browser');
});
test('each supported language has offline greetings without confusing identical source and target pairs',()=>{
 for(const from of Object.keys(languages))for(const to of Object.keys(languages)){
  const entry=phraseEngine({from,to});
  if(from===to){assert.equal(entry,null);continue}
  const hello={en:'Hello',id:'Halo',de:'Hallo',es:'Hola',hi:'नमस्ते',ne:'नमस्ते'};
  assert.equal(entry.translate(hello[from]),hello[to]);
  assert.throws(()=>entry.translate('gibberish'));
 }
});
test('Byte choices round trip as text and never replace ordinary emoji',()=>{
 assert.equal(new Set(pixelPack.map(v=>v.emoji)).size,16);
 assert.equal(emojiMatches('Byte').length,16);
 assert.equal(emojiMatches('Faces','pixel').length,16);
 for(const {emoji} of pixelPack){
  const base=emoji.slice(0,-2);
  const draft={value:'a',selectionStart:1,selectionEnd:1,maxLength:5,setRangeText(s){this.value+=s},dispatchEvent(){}};
  assert.ok(insertEmoji(draft,emoji));
  assert.deepEqual(pixelParts(JSON.parse(JSON.stringify(draft.value+base))),['a',emoji,base]);
  assert.ok(pixelOnly(emoji+' '+emoji));assert.ok(!pixelOnly(base));assert.ok(!pixelOnly('a'+emoji));
 }
});
test('the Android delivery action targets only the existing status channel',()=>{
 const src=readFileSync('android/MessageService.java','utf8');
 const target=src.slice(src.indexOf('static Intent deliverySettings'),src.indexOf('static Intent soundSettings'));
 assert.match(target,/ACTION_CHANNEL_NOTIFICATION_SETTINGS/);
 assert.match(target,/EXTRA_CHANNEL_ID,STATUS/);
 assert.doesNotMatch(target,/CALLS|MESSAGES|stopService/);
 assert.match(src,/ONGOING,deliverySettings\(this\),PendingIntent.FLAG_IMMUTABLE/);
 assert.match(src,/startForeground\(ONGOING,status,ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING\)/);
 assert.ok(!src.includes('Background delivery is on'));
});

import {pixelGrid} from './heshlynk/pixels.js';
test('Byte sprites remain distinct on a 16 pixel grid and every legacy code still resolves',()=>{
 const legacy=Array.from('😊😂😍😎😭😴😮😡😉😛🤖🐱💗👻🌱🎮',glyph=>glyph+'\u{E0100}');
 assert.deepEqual(pixelPack.map(p=>p.emoji),legacy);
 const images=new Set();
 for(let i=0;i<legacy.length;i++){
  const grid=pixelGrid(i);
  assert.equal(grid.length,16);
  for(const row of grid)assert.match(row,/^[.xoswprtbg]{16}$/);
  const pixels=grid.join('');
  assert.ok(pixels.split('x').length>32);
  assert.ok(pixels.replaceAll('.','').length>=80);
  images.add(pixels);
 }
 assert.equal(images.size,16);
});
