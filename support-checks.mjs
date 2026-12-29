import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {database} from './preview.mjs';
import worker from './dist/server/index.js';
import {credentials,createKeys} from './heshlynk/crypto.js';

const origin='https://example.com';
async function setup(t){
 const DB=database(':memory:'),key=randomBytes(32).toString('base64url');
 const env={DB,OWNER_KEY_HASH:createHash('sha256').update(key).digest('base64url')};
 t.after(()=>DB.close());
 async function req(op,x={},user,expected=200){
  const r=await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:user?.token||''},body:JSON.stringify({op,...x})}),env);
  const data=await r.json();
  assert.equal(r.status,expected,op+': '+(data.error||r.status));return data;
 }
 async function account(handle){
  const email=handle+'@example.test';
  const {key,proof}=await credentials(email,'a long test password');
  const r=await req('register',{email,handle,proof,...await createKeys(key)});
  return {id:r.me.id,token:r.token,login:{email,proof}};
 }
 const a=await account('ownername');env.OWNER_ID=a.id;
 return {DB,req,a,env,account,key};
}

test('Help is private to the requester and unlocked owner session, with unread replies and closing',async t=>{
 const {req,a,account,key}=await setup(t),b=await account('student'),c=await account('another');
 const body='I need help with calls',topic='call',box='mine';
 await req('helpNew',{topic,body},null,401);
 await req('helpNew',{topic,body:' '},b,400);
 await req('helpNew',{topic,body:'x'.repeat(1501)},b,400);
 const {id}=await req('helpNew',{topic,body},b);
 await req('deskRead',{box,id},c,403);
 await req('helpReply',{box,id,body},c,403);
 await req('ownerUnlock',{key},b,403);
 await req('ownerUnlock',{key:'wrong'},a,403);
 await req('deskList',{box:'help'},a,403);
 await req('ownerUnlock',{key},a);
 await req('deskList',{box:'help'},await req('login',a.login),403);
 assert.equal((await req('sync',{desk:true},a)).desk.requests,1);
 assert.equal((await req('deskList',{box:'help'},a)).rows[0].preview,body);
 assert.equal((await req('deskRead',{box:'help',id},a)).messages[0].body,body);
 await req('helpReply',{box:'help',id,body:'Which phone?'},a);
 assert.equal((await req('sync',{desk:true},b)).desk.replies,1);
 assert.equal((await req('deskRead',{box,id},b)).messages[1].staff,1);
 assert.equal((await req('sync',{desk:true},b)).desk.replies,0);
 await req('deskResolve',{box:'help',id,closed:true},a);
 await req('helpReply',{box,id,body},b,403);
 await req('deskResolve',{box:'help',id,closed:false},a);
 await req('helpReply',{box,id,body},b);
 await req('ownerLock',{},a);
 await req('deskList',{box:'reports'},a,403);
});

test('Report alerts, bound targets, all session revocation, expiry, permanent ban and guarded reversal',async t=>{
 const {req,a,account,key,DB}=await setup(t),b=await account('reporter'),c=await account('subject');
 const second=await req('login',c.login),box='reports';
 await req('ownerUnlock',{key},a);
 await req('report',{kind:'user',target:c.id,reason:'spam',note:'Please check'},b);
 assert.equal((await req('sync',{desk:true},a)).desk.reports,1);
 const {id}=(await req('deskList',{box},a)).rows[0];
 await req('deskRead',{box,id},b,403);
 const entry=await req('deskRead',{box,id},a);
 assert.equal(entry.account.id,c.id);assert.equal(entry.canBan,true);
 const action={box,id,person:c.id,days:3};
 const addGroup=DB.prepare("INSERT INTO abuse_reports(created,reporter,kind,target,reason) VALUES(?,?,'group','room','spam') RETURNING id").bind(Date.now(),b.id).first();
 assert.equal((await req('deskRead',{box,id:addGroup.id},a)).canBan,false);
 await req('deskBan',{...action,id:addGroup.id},a,403);
 await req('sync',{},c);
 await req('deskBan',action,b,403);
 await req('deskBan',{...action,person:b.id},a,403);
 await req('deskBan',{...action,days:0},a,400);
 const until=(await req('deskBan',action,a)).untilMs;
 assert.ok(Math.abs(until-Date.now()-3*86400000)<5000);
 for(const session of [c,second])await req('sync',{},session,401);
 await req('login',c.login,null,403);
 DB.prepare('UPDATE account_bans SET until_ms=1').run();
 const restored=await req('login',c.login);
 await req('deskBan',{...action,days:'permanent'},a);
 await req('sync',{},restored,401);
 await req('login',c.login,null,403);
 const ban=(await req('deskList',{box:'bans'},a)).rows[0];
 assert.equal(ban.untilMs,0);
 const lift={box:'bans',action:ban.action};
 await req('deskUnban',lift,b,403);
 await req('deskUnban',lift,a);
 await req('deskUnban',lift,a,409);
 await req('login',c.login);
});

test('Gmail sender accepts only signed one-time payloads and login requires a fresh code even after verification',async t=>{
 const {req,a,env}=await setup(t);
 const secret=randomBytes(32).toString('hex'),sent=[],cache=new Map();
 Object.assign(env,{OTP_SECRET:randomBytes(32).toString('hex'),GOOGLE_MAIL_URL:'https://script.google.com/macros/s/test/exec',GOOGLE_MAIL_SECRET:secret,LOGIN_REQUIRE_CODE:'1'});
 const script=runInNewContext(readFileSync('gmail/Code.gs','utf8')+'\ndoPost',{
  MailApp:{sendEmail:m=>sent.push(m)},PropertiesService:{getScriptProperties:()=>({getProperty:()=>secret})},
  Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(s,k)=>createHmac('sha256',k).update(s).digest(),base64EncodeWebSafe:v=>v.toString('base64url')},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}
 });
 const call=contents=>script({postData:{contents}});
 let result,packet;
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(url===env.GOOGLE_MAIL_URL){
   packet=init.body;result=call(packet);
   return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/test'}});
  }
  assert.equal(url,'https://script.googleusercontent.com/test');assert.equal(init.body,undefined);
  return Response.json(result);
 });
 assert.equal((await req('config')).mail,true);
 assert.equal((await req('login',a.login,null,401)).stepUp,true);
 await req('mailCode',{email:'unknown@example.test',login:true});
 assert.equal(sent.length,0);
 await req('mailCode',{email:a.login.email,login:true});
 assert.equal(sent.length,1);assert.equal(call(packet).ok,false);
 assert.equal(call(packet.replace('ownername','someone')).ok,false);
 const otp=sent[0].body.match(/\d{8}/)[0];
 await req('login',{...a.login,otp});
 assert.equal((await req('login',a.login,null,401)).stepUp,true);
 await req('login',{...a.login,otp},null,401);
});
