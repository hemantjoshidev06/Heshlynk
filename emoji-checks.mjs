import test from 'node:test';
import assert from 'node:assert/strict';
import {emojiMatches,insertEmoji} from './heshlynk/composer-emoji.js';

test('emoji search spans groups, supports multiple terms, aliases and emoji text',()=>{
 const matches=query=>emojiMatches('Faces',query).map(item=>item.emoji);
 assert.deepEqual(matches('  BLUE   light '),['🩵']);
 assert.ok(matches('heart').includes('❤️'));
 assert.ok(matches('❤').includes('❤️'));
 assert.deepEqual(matches('namaste'),['🙏']);
 assert.deepEqual(matches('cricket'),['🏏']);
 assert.deepEqual(matches('unmatched'),[]);
 const faces=emojiMatches('Faces');
 assert.ok(faces.length>10&&faces.every(item=>item.group==='Faces'));
 assert.ok(!matches('').includes('🏏'));
});

function editor(value,start,end=start,maxLength=3200){
 return {value,selectionStart:start,selectionEnd:end,maxLength,events:[],
  setRangeText(text,from,to,mode){
   assert.equal(mode,'end');
   this.value=this.value.slice(0,from)+text+this.value.slice(to);
   this.selectionStart=this.selectionEnd=from+text.length;
  },
  dispatchEvent(e){this.events.push([e.type,e.bubbles])}
 };
}
test('emoji insertion replaces the selected text and advances the caret through a sequence',()=>{
 const draft=editor('See you today!',8,13);
 assert.equal(insertEmoji(draft,'❤️‍🔥'),true);
 assert.equal(insertEmoji(draft,'🇮🇳'),true);
 assert.equal(draft.value,'See you ❤️‍🔥🇮🇳!');
 assert.equal(draft.selectionStart,draft.value.length-1);
 assert.deepEqual(draft.events,[['input',true],['input',true]]);
});
test('a full or locked draft never loses text or fires a typing event',()=>{
 const draft=editor('a'.repeat(3200),3199);
 assert.equal(insertEmoji(draft,'😂'),false);
 draft.selectionStart=3198;draft.selectionEnd=3200;draft.readOnly=true;
 assert.equal(insertEmoji(draft,'😂'),false);
 assert.equal(draft.value,'a'.repeat(3200));assert.deepEqual(draft.events,[]);
 draft.readOnly=false;
 assert.equal(insertEmoji(draft,'😂'),true);
 assert.equal(draft.value.length,3200);
});
