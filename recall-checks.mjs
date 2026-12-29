import test from 'node:test';
import assert from 'node:assert/strict';
import {database,relay} from './preview.mjs';
import {channel,credentials,createKeys,read} from './heshlynk/crypto.js';
import {createCircle,postBox,unlockRoom} from './heshlynk/groups.js';
import {canRecall,stampDelivery} from './heshlynk/gestures.js';
import {attachmentCard,saveAttachment,autoExports} from './heshlynk/attachments.js';

async function setup(t){
 const DB=database(':memory:'),server=relay({env:{DB},loopbackOnly:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>{server.closeAllConnections();server.close();DB.close()});
 const origin='http://127.0.0.1:'+server.address().port;
 async function req(op,data,user,status=200){
  const res=await fetch(origin+'/api',{method:'POST',headers:{origin,'content-type':'application/json',Authorization:user?.token||''},body:JSON.stringify({op,...data})});
  const result=await res.json();assert.equal(res.status,status,op+' '+(result.error||''));return result;
 }
 async function account(handle){
  const email=handle+'@example.test',{key,proof}=await credentials(email,'test password for '+handle);
  const r=await req('register',{email,proof,handle,...await createKeys(key)});
  return {...r.me,token:r.token,privateKey:await read(key,r.me.pub,r.wrapped)};
 }
 const a=await account('olive'),b=await account('fern');
 async function connect(p){await req('request',{peer:p.id},a);await req('respond',{peer:a.id,accept:true},p)}
 await connect(b);
 return {DB,req,a,b,account,connect};
}
test('recall is available only for the ten minutes after the delivery tick, including clock skew',()=>{
 const real=Date.now();
 const m=stampDelivery({deliveredAt:100000},160000);
 assert.equal(canRecall({}),false);assert.equal(canRecall(m,real),true);
 assert.equal(canRecall(m,m.deleteUntil-1),true);
 assert.equal(canRecall(m,m.deleteUntil),false);
 assert.equal(canRecall(stampDelivery({deliveredAt:1},real)),false);
});
test('direct delivery by sync or history starts once and cannot be extended by edits, reads or new messages',async t=>{
 const {DB,req,a,b}=await setup(t);
 const send=()=>req('send',{peer:b.id,body:'a'.repeat(64)},a);
 const history=async()=> (await req('history',{peer:b.id},a)).data;
 const first=await send();
 assert.equal((await history())[0].deliveredAt,null);
 DB.prepare('UPDATE letters SET at=at-900000 WHERE id=?').bind(first.id).run();
 // Use SQLite's clock on both sides of the trigger. Host clocks can
 // have different resolution on Windows.
 const clock=()=>DB.prepare("SELECT CAST(round((julianday('now')-2440587.5)*86400000) AS INTEGER) ms").first().ms;
 const before=clock();
 await req('sync',{},b);
 const [row]=await history();
 assert.ok(row.deliveredAt>=before&&row.deliveredAt<=clock());
 await req('delete',{peer:a.id,id:first.id},b,403);
 await req('edit',{peer:b.id,id:first.id,body:'b'.repeat(64)},a);
 const second=await send();
 await req('history',{peer:a.id},b);
 const page=await history();
 assert.ok(page[0].deliveredAt);assert.equal(page[1].deliveredAt,row.deliveredAt);
 await req('delete',{peer:b.id,id:first.id},a);
 DB.prepare('UPDATE letters SET delivered_at=? WHERE id=?').bind(Date.now()-600000,second.id).run();
 const third=await send();await req('sync',{},b);
 await req('delete',{id:second.id,peer:b.id,deliveredAt:Date.now()},a,403);
 await req('hide',{id:second.id,peer:b.id},a);
 assert.deepEqual((await history()).map(m=>m.id),[third.id]);
 assert.ok((await req('history',{peer:a.id},b)).data.some(m=>m.id===second.id));
});
test('first other group member starts the deadline, later readers and sender polls never restart it',async t=>{
 const {DB,req,a,b,account,connect}=await setup(t);
 const c=await account('mint');await connect(c);
 const plan=await createCircle('Class',[a,b,c],p=>channel(a,p)),room=plan.room;
 await req('circleCreate',plan,a);
 for(const p of [b,c])await req('circleJoin',{room},p);
 const group=await unlockRoom((await req('circles',{},a)).rooms[0],a,p=>channel(a,p));
 const send=async()=>req('circleSend',await postBox(group,a,'hello'),a);
 const {seq}=await send();
 assert.equal((await req('circleHistory',{room},a)).data[0].deliveredAt,null);
 await req('circleHistory',{room,deferSeen:true},b);
 const poll=async()=> (await req('circleHistory',{room,after:seq,deliveryFor:[seq]},a)).deliveries[0].deliveredAt;
 const time=await poll();assert.ok(time);
 await req('circleHistory',{room},c);assert.equal(await poll(),time);
 await req('circleDelete',{room,seq},b,403);
 DB.prepare('UPDATE circle_posts SET delivered_at=? WHERE seq=?').bind(Date.now()-600000,seq).run();
 await req('circleDelete',{room,seq},a,403);
 await req('circleHide',{room,seq},a);
 const fresh=await send();
 await req('circleHistory',{room},b);
 await req('circleDelete',{room,seq:fresh.seq},a);
});
test('byte size disappears on download and stays hidden for local or sent attachments',async()=>{
 const el=(tag,cls)=>({tag,cls,dataset:{},children:[],isConnected:true,setAttribute(){},removeAttribute(){},
  classList:{add(){},remove(){}},append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs}});
 function card(own,stored){
  const slot=el(),file=new Blob(['test']);
  const clean=attachmentCard({id:'one',slot,meta:{name:'Guide.pdf',type:'application/pdf',size:file.size},own,stored,
   el,t:s=>s,button:(_,click,cls)=>({...el('button',cls),click}),auto:()=>false,load:async()=>file,view:()=>{}});
  const main=slot.children[0].children[0];
  return {main,clean,stats:main.children[1].children[1]};
 }
 const sent=card(true),received=card(false),cached=card(false,async()=>true);
 assert.equal(received.stats.textContent,'4 B · PDF');assert.equal(sent.stats.textContent,'PDF');
 await received.main.click();assert.equal(received.stats.textContent,'PDF');assert.equal(cached.stats.textContent,'PDF');
 sent.clean();received.clean();cached.clean();
});
test('explicit photo save uses the Android album once, keeping documents and browser downloads separate',async()=>{
 const files=new Map(),album=[],picks=[],web=[],messages=[];
 const phone=name=>picks.push(name);
 phone.album=async(name,file,ext,check)=>{assert.ok(check());album.push([name,file,ext]);return 'done'};
 const copy=autoExports(async(op,k,v)=>op==='put'?files.set(k,v):files.get(k));
 const blob=new Blob(['photo bytes'],{type:'image/png'});
 const photo={name:'Photo.png',type:'image/png'};
 const save={id:'account/chat/1',name:photo.name,meta:photo,blob,phone,copy,allowed:()=>true,download:name=>web.push(name),toast:s=>messages.push(s)};
 await Promise.all([saveAttachment(save),saveAttachment(save)]);
 await saveAttachment(save);
 assert.deepEqual(album,[[photo.name,blob,'png']]);assert.deepEqual(picks,[]);
 assert.equal(messages[0],'Saved to your device');
 await saveAttachment({...save,id:'account/chat/2',allowed:()=>false});
 assert.equal(album.length,1);
 await saveAttachment({...save,name:'note.pdf',meta:{type:'application/pdf',name:'note.pdf'}});
 await saveAttachment({...save,phone:null});
 assert.deepEqual(picks,['note.pdf']);assert.deepEqual(web,[photo.name]);
});
