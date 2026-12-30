import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import worker from './dist/server/index.js';
export function database(filename=process.env.NODE_TEST_CONTEXT?':memory:':process.env.HESH_DB||':memory:'){
 const db=new DatabaseSync(filename);
 const migrate=name=>db.exec(readFileSync(new URL('./drizzle/'+name,import.meta.url),'utf8'));
 try{
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='rooms'").get())
  migrate('0000_orbit.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='members'").get())migrate('0001_heshlynk.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('letters') WHERE name='nonce'").get())migrate('0002_delivery.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('calls') WHERE name='connected'").get())migrate('0003_call_time.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('sides') WHERE name='favorite'").get())migrate('0004_preferences.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('letters') WHERE name='viewed'").get())migrate('0005_chat.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='file_relay'").get())migrate('0006_relay.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('ink') WHERE name='match_state'").get())migrate('0007_ink_matches.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='alert_queue'").get())migrate('0008_alerts.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('devices') WHERE name='native_signal'").get())migrate('0009_android_alerts.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='circles'").get())migrate('0010_groups.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('sides') WHERE name='saved_name'").get())migrate('0011_contact_names.sql');
  migrate('0012_incoming_index.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('circles') WHERE name='ttl'").get())migrate('0013_group_expiry.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('circles') WHERE name='version'").get())migrate('0014_group_keys.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('letters') WHERE name='hidden_a'").get())migrate('0015_message_visibility.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('circle_posts') WHERE name='edited'").get())migrate('0016_group_actions.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('alert_queue') WHERE name='preview'").get())migrate('0017_alert_previews.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='abuse_reports'").get())migrate('0018_abuse_reports.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('circle_posts') WHERE name='media'").get())migrate('0019_group_media.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='circle_board'").get())migrate('0020_class_board.sql');
  if(!db.prepare("SELECT name FROM pragma_table_info('letters') WHERE name='delivered_at'").get())migrate('0021_delivery_window.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='help_threads'").get())migrate('0022_support.sql');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='circle_alerts'").get())migrate('0023_group_alerts.sql');
  db.exec('COMMIT');
 }catch(e){if(db.isTransaction)db.exec('ROLLBACK');db.close();throw e}
 return {
  // Only the local SQLite adapter supports offline account creation.
  localPreview:true,
  close:()=>db.close(),
  prepare(sql){
   const stmt=db.prepare(sql);
   let params=[];
   return {
    bind(...args){params=args;return this},
    first:()=>stmt.get(...params),
    run:()=>({meta:stmt.run(...params)}),
    all:()=>({results:stmt.all(...params)})
   };
  },
  batch(batch){
   db.exec('BEGIN');
   try{const result=batch.map(s=>s.all());db.exec('COMMIT');return result}
   catch(e){db.exec('ROLLBACK');throw e}
  }
 };
}
export function relay({env,loopbackOnly=false,bodyLimit=10*1024*1024,context}={}){
 env??={DB:database(),GOOGLE_ID:process.env.GOOGLE_ID,GOOGLE_SECRET:process.env.GOOGLE_SECRET};
 return createServer(async(req,res)=>{
  const reject=(status,message)=>{
   req.resume();
   if(res.headersSent)return res.destroy();
   res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Connection':'close'});res.end(message);
  };
  try{
   const host=loopbackOnly?'127.0.0.1:'+req.socket.localPort:req.headers.host;
   const base='http://'+host;
   if(loopbackOnly&&(req.headers.host!==host||req.headers.origin&&req.headers.origin!==base||
     !req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')))return reject(403,'Local requests only');
   if(!['GET','HEAD','POST'].includes(req.method))return reject(405,'Method not supported');
   if(Number(req.headers['content-length'])>bodyLimit)return reject(413,'Request too large');
   const chunks=[];let size=0;
   for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;if(size>bodyLimit)return reject(413,'Request too large');chunks.push(chunk);
   }
   if(size&&req.method!=='POST')return reject(400,'Unexpected request body');
   if(req.method==='GET'&&/^\/languages\/(?:[a-f0-9]{64}\.bin|LICENSE\.txt)$/.test(req.url)){
    let bytes;
    try{bytes=readFileSync(new URL('./dist'+req.url,import.meta.url))}catch{return reject(404,'Run node prepare-languages.mjs')}
    res.writeHead(200,{'Content-Type':req.url.endsWith('.txt')?'text/plain':'application/octet-stream','Content-Length':bytes.length,'X-Content-Type-Options':'nosniff'});
    res.end(bytes);return;
   }
   const request=new Request(base+req.url,{method:req.method,headers:req.headers,body:size?Buffer.concat(chunks,size):undefined});
   const out=await worker.fetch(request,env,context);
   const payload=await out.arrayBuffer();
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(payload));
  }catch{if(!res.destroyed)reject(500,'Unable to process request')}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT||8794);
 process.env.HESH_DB||='heshlynk.sqlite';
 const {diskBucket}=await import('./personal.mjs');
 const env={DB:database(),BUCKET:diskBucket(process.env.HESH_DB+'.sqlite-files'),GOOGLE_ID:process.env.GOOGLE_ID,GOOGLE_SECRET:process.env.GOOGLE_SECRET};
 relay({env}).listen(port,'127.0.0.1',()=>console.log('Heshlynk preview http://127.0.0.1:'+port+'/'));
}
