// Only the API Worker holds the service-account secret. Never forward it to a
// configurable URL, public asset, WebView or device. Cache only a short-lived grant.
let groupGrant;
async function firebaseGrant(account){
 const now=Math.floor(Date.now()/1000),url='https://oauth2.googleapis.com/token';
 const {client_email:iss,private_key:key,private_key_id:kid,project_id:project}=account;
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)||!iss||!key||!kid)throw Error('FCM configuration');
 if(groupGrant?.kid===kid&&groupGrant.iss===iss&&groupGrant.until>now+90)return groupGrant.access;
 const part=o=>pack(enc.encode(JSON.stringify(o)));
 const claim=part({alg:'RS256',typ:'JWT',kid})+'.'+part({iss,aud:url,iat:now,exp:now+3500,
  scope:'https://www.googleapis.com/auth/firebase.messaging'});
 const bytes=Uint8Array.from(atob(key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
 const signer=await crypto.subtle.importKey('pkcs8',bytes,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const assertion=claim+'.'+pack(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',signer,enc.encode(claim)));
 const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
  body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
 if(!r.ok)throw Error('FCM grant');
 const {access_token:access,expires_in:ttl}=await r.json();
 if(!access||!Number.isFinite(ttl))throw Error('FCM grant');
 groupGrant={access,iss,kid,until:now+Math.min(ttl,3600)};
 return access;
}
async function firebaseGroup(db,device,project,grant,ttl){
 const access=await grant;
 const r=await fetch('https://fcm.googleapis.com/v1/projects/'+project+'/messages:send',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
  headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
  body:JSON.stringify({message:{fid:device.group_fid,data:{wake:'group'},
   android:{priority:'high',ttl:ttl+'s',collapse_key:'group',restricted_package_name:'app.heshlynk.messenger'}}})});
 if(r.ok)return true;
 if(r.status===401&&groupGrant?.access===access)groupGrant=null;
 if(r.status===404&&(await r.json()).error?.details?.some(x=>x.errorCode==='UNREGISTERED'))
  await db.prepare('UPDATE devices SET group_fid=NULL WHERE id=? AND group_fid=?').bind(device.id,device.group_fid).run();
 return false;
}

// Reuse the room's visibility rules at both enqueue and delivery time. A group
// mute is personal. A direct mute also silences that author's group posts.
const groupVisible=`m.joined=1 AND m.muted=0 AND m.seen<p.seq AND p.author<>m.person
 AND (p.expires IS NULL OR p.expires>?) AND d.endpoint IS NOT NULL AND d.alert_hash IS NOT NULL AND d.expires>?
 AND (p.version=c.version OR EXISTS(SELECT 1 FROM circle_keys k WHERE k.room=p.room AND k.person=m.person AND k.version=p.version))
 AND NOT EXISTS(SELECT 1 FROM circle_hidden h WHERE h.room=p.room AND h.person=m.person AND h.seq=p.seq)
 AND NOT EXISTS(SELECT 1 FROM sides s WHERE s.owner=m.person AND s.peer=p.author AND s.muted=1)
 AND NOT EXISTS(SELECT 1 FROM circle_members other JOIN sides s ON
  (s.owner=m.person AND s.peer=other.person OR s.peer=m.person AND s.owner=other.person)
  WHERE other.room=m.room AND s.blocked=1)
 AND NOT EXISTS(SELECT 1 FROM account_bans b WHERE b.person=m.person AND (b.until_ms=0 OR b.until_ms>?))`;
async function wakeGroup(env,origin,seq){
 const db=env.DB,now=Date.now();
 const {results}=await db.prepare(`SELECT d.id,d.owner,d.endpoint,d.alert_hash,d.via_android,d.group_fid,u.prefs,p.room,p.expires
  FROM circle_posts p JOIN circles c ON c.id=p.room JOIN circle_members m ON m.room=p.room
  JOIN members u ON u.id=m.person JOIN devices d ON d.owner=m.person
  WHERE p.seq=? AND ${groupVisible}
  AND d.id IN (SELECT id FROM devices WHERE owner=m.person AND expires>? AND endpoint IS NOT NULL ORDER BY active DESC LIMIT 8)`)
  .bind(seq,now,now,now,now).all();
 const targets=results.filter(d=>{const prefs=getPrefs(d);return prefs.push&&!isQuiet(prefs,now)});
 if(!targets.length)return;
 const until=Math.min(now+day,targets[0].expires??Infinity);
 const ttl=Math.max(1,Math.floor((until-now)/1000));
 // One insert regardless of group size. Recheck the live subscription and
 // membership in case a device has signed out or left during the lookup.
 const queued=await db.prepare(`INSERT OR IGNORE INTO circle_alerts(device,proof,seq,room,person,expires)
  SELECT d.id,d.alert_hash,p.seq,p.room,m.person,? FROM circle_posts p
  JOIN circle_members m ON m.room=p.room AND m.joined=1 AND m.muted=0 AND m.seen<p.seq
  JOIN devices d ON d.owner=m.person WHERE p.seq=? AND d.alert_hash IN (SELECT value FROM json_each(?))
  RETURNING device`).bind(until,seq,JSON.stringify(targets.map(d=>d.alert_hash))).all();
 const pending=new Set(queued.results.map(r=>r.device));
 let keys,account,grant;
 async function dispatch(d){
  if(!pending.has(d.id))return;
  if(d.via_android!==2){
   keys??=vapid(db);
   return signalDevice(db,await keys,origin,d.endpoint,ttl);
  }
  if(d.group_fid&&env.FCM_SERVICE_ACCOUNT){
   try{
    account??=JSON.parse(env.FCM_SERVICE_ACCOUNT);
    grant??=firebaseGrant(account);
    if(await firebaseGroup(db,d,account.project_id,grant,ttl))return;
   }catch{/* Keep the opted-in native stream working if Google is unavailable. */}
  }
  const ready=await db.prepare(`UPDATE devices SET native_signal=? WHERE id=? AND alert_hash=? AND via_android=2
   AND EXISTS(SELECT 1 FROM circle_alerts WHERE device=? AND seq=?) RETURNING owner`)
   .bind('group:'+random(12),d.id,d.alert_hash,d.id,seq).first();
  if(ready)await notifyHub(env.HUB,[ready.owner],'n');
 }
 await Promise.allSettled(targets.map(dispatch));
}

// FCM and the native stream may arrive together. Read and consume the batch
// atomically, without touching direct receipts, room seen state or call markers.
async function takeGroupAlerts(db,device,proof,clock){
 const [eligible,removed]=await db.batch([
  db.prepare(`SELECT count(*) total FROM circle_alerts a JOIN devices d ON d.id=a.device AND d.alert_hash=a.proof
   JOIN circle_posts p ON p.seq=a.seq AND p.room=a.room JOIN circles c ON c.id=p.room
   JOIN circle_members m ON m.room=a.room AND m.person=a.person AND m.person=d.owner
   WHERE a.device=? AND a.proof=? AND a.expires>? AND ${groupVisible}`).bind(device.id,proof,clock,clock,clock,clock),
  db.prepare('DELETE FROM circle_alerts WHERE device=? AND proof=? RETURNING seq').bind(device.id,proof)
 ]);
 if(!removed.results.length)return {};
 const prefs=getPrefs(device);
 return {groups:prefs.push&&!isQuiet(prefs,clock)?eligible.results[0].total:0};
}
