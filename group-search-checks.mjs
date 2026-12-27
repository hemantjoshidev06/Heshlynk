import test from 'node:test';
import assert from 'node:assert/strict';
import {groupMatches,groupSearch,visibleGroupPost} from './heshlynk/groups.js';

const post=(seq,text,expires)=>({post:{seq,expires},content:text?{text}:undefined});
test('group search only includes live, decrypted bodies and treats query characters literally',()=>{
 const rows=[post(1,'Café (Monday)'),post(2,'café',200),post(3,'tomorrow'),post(4)];
 rows[2].content.reply={text:'Café'};
 rows[3].post.body='café';
 assert.deepEqual(groupMatches(rows,'  CAFE\u0301 ',200),[rows[0]]);
 assert.deepEqual(groupMatches(rows,'(',201),[rows[0]]);
 assert.deepEqual(groupMatches(rows,'café',199),rows.slice(0,2));
 assert.deepEqual(groupMatches(rows,'  ',199),[]);
});
test('group seen cursor needs a decrypted, visible, unexpired post at the end of the log',()=>{
 const visible={covered:false,height:400,bottom:0,now:200};
 const node=post(82,'Hello');
 assert.equal(visibleGroupPost(node,visible),82);
 for(const state of [{covered:true},{height:0},{bottom:90}])
  assert.equal(visibleGroupPost(node,{...visible,...state}),undefined);
 for(const blocked of [null,post(81),post(82,'Expired',200)])
  assert.equal(visibleGroupPost(blocked,visible),undefined);
});
test('group search navigates original bubbles, loads older results only on request and clears on close',async()=>{
 const el=()=>({value:'',children:[],append(...items){this.children.push(...items)},setAttribute(){},focus(){}});
 const button=(label,action)=>({...el(),label,click:action});
 const top=el(),rows=[];let requests=0;
 function add(seq){
  const node={...post(seq,'Meeting'),scrollIntoView(){this.scrolled=true}};
  node.classList={add(){node.focused=true},remove(){node.focused=false}};
  rows.unshift(node);
 }
 add(4);add(3);
 const log={querySelectorAll:()=>rows};
 const search=groupSearch({el,button,top,log,now:()=>0,older:async()=>{requests++;add(2);search.refresh(false,true)}});
 const [close,input,previous,next,state]=search.bar.children;
 const [status,earlier]=state.children;
 search.refresh(true);top.children[0].click();
 input.value='meeting';input.oninput();
 assert.equal(status.textContent,'2 of 2');assert.equal(rows[1].focused,true);
 previous.click();assert.equal(rows[0].focused,true);
 next.click();assert.equal(rows[1].focused,true);assert.equal(requests,0);
 await earlier.click();assert.equal(requests,1);assert.equal(earlier.hidden,true);
 assert.equal(rows[0].scrolled,true);assert.equal(status.textContent,'1 of 3');
 const hidden=rows.shift();search.refresh();
 assert.equal(hidden.focused,false);assert.equal(status.textContent,'2 of 2');
 close.click();assert.equal(search.bar.hidden,true);assert.equal(top.hidden,false);
 assert.equal(input.value,'');assert.ok(rows.every(n=>!n.focused));
});
