import {test} from 'node:test';
import assert from 'node:assert/strict';
import {instantAnswer} from './heshlynk/help.js';
import {requestAnswer,assistWait,contextFor} from './heshlynk/desk.js?assist-checks';
const signal=()=>new AbortController().signal;
test('offline answers give maths, splits and conversions without AI or permission',async()=>{
 const expected=new Map([
  ['What is 18% of 450?', '18% of 450 = 81'],
  ['2.5 hours in minutes','2.5 h = 150 min'],
  ['Convert 2 GB to MB','2 GB = 2000 MB'],
  ['2 GiB to MiB','2 GiB = 2048 MiB'],
  ['-40 °C in °F','-40 °C = -40 °F'],
  ['(-2+3)*4^2','(-2+3)*4^2 = 16'],
  ['split 720 between 4 people','720 ÷ 4 = 180 each'],
  ['1 / 0','Division by zero is undefined.']
 ]);
 for(const [question,reply] of expected){
  const res=await requestAnswer({api:()=>assert.fail(),turns:[question],consent:false,signal:signal()});
  assert.deepEqual(res,{reply,local:true});
 }
 for(const unsafe of ['1 + process.exit()', '15 km to kg', '2(3+5)', '3 + 1 2','2^99999','3 + 2; alert(1)','How does division work?'])assert.equal(instantAnswer(unsafe),'');
});
test('only four previous exchanges fit the online context',()=>{
 const history=Array.from({length:7},(_,i)=>({ask:'q'+i,reply:'a'+i}));
 assert.deepEqual(contextFor(history,'last'),['q3','a3','q4','a4','q5','a5','q6','a6','last']);
 assert.deepEqual(contextFor([{ask:'a'.repeat(16000),reply:'too big'}],'last'),['last']);
});
test('a pause affects only that account and never retries automatically',async()=>{
 let n=0;
 const req={turns:['Help me plan my day'],consent:true,account:'a',signal:signal(),api:async()=>{n++;throw Object.assign(Error('busy'),{status:429,retryMs:10000})}};
 await assert.rejects(requestAnswer(req),e=>e.status===429);
 await assert.rejects(requestAnswer(req),e=>e.status===429);assert.equal(n,1);
 assert.ok(assistWait('a')>0);assert.equal(assistWait('b'),0);
 assert.equal((await requestAnswer({...req,turns:['2*6']})).local,true);
});
test('cancelled requests never submit and unrelated fields stay private',async()=>{
 const control=new AbortController();control.abort();
 const req={account:'b',consent:true,turns:['Plan a class'],contact:'friend',api:async(op,body)=>{
  assert.equal(op,'ask');assert.deepEqual(body,{turns:['Plan a class'],consent:true,provider:'workers'});return {reply:'Done'};
 }};
 await assert.rejects(requestAnswer({...req,signal:control.signal}),/Cancelled/);
 assert.deepEqual(await requestAnswer({...req,signal:signal()}),{reply:'Done'});
});
test('consecutive sends go to a single provider',async()=>{
 const routes=[];
 const ask=turns=>requestAnswer({turns,signal:signal(),consent:true,account:'c',api:async(op,x)=>{routes.push(x.provider);return {reply:'OK'}}});
 await ask(['Help me plan a trip']);await ask(['Help me plan a trip','OK','Tomorrow']);
 assert.deepEqual(routes,['workers','workers']);
});
