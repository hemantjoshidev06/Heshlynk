// Private Google Apps Script project. Set MAIL_KEY under Script Properties.
function authorize(){
 return MailApp.getRemainingDailyQuota();
}
function doPost(e){
 function result(ok){return ContentService.createTextOutput(JSON.stringify({ok})).setMimeType(ContentService.MimeType.JSON)}
 try{
  const body=e.postData.contents;
  if(body.length>2048)return result(false);
  const {payload,signature}=JSON.parse(body);
  const key=PropertiesService.getScriptProperties().getProperty('MAIL_KEY');
  if(!key||key.length<32||typeof payload!=='string'||typeof signature!=='string'||signature.length!==43)return result(false);
  const mac=Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload,key,Utilities.Charset.UTF_8)).replace(/=+$/,'');
  let diff=0;
  for(let i=0;i<43;i++)diff|=mac.charCodeAt(i)^signature.charCodeAt(i);
  if(diff)return result(false);
  const {email,code,time,purpose,nonce}=JSON.parse(payload);
  if(!Number.isSafeInteger(time)||Math.abs(Date.now()-time)>90000||!/^[\w-]{20,64}$/.test(nonce))return result(false);
  if(purpose==='probe')return result(authorize()>0);
  if(!['signup','login','reset'].includes(purpose)||!/^\d{8}$/.test(code)||
    typeof email!=='string'||email.length>254||!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))return result(false);
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(3000))return result(false);
  try{
   const cache=CacheService.getScriptCache();
   if(cache.get(nonce))return result(false);
   cache.put(nonce,'1',200);
  }finally{lock.releaseLock()}
  MailApp.sendEmail({to:email,name:'Heshlynk',subject:'Heshlynk '+purpose+' code',
   body:'Your '+purpose+' code is '+code+'. It expires in 10 minutes. Never share it. Ignore this email if you did not request it.'});
  return result(true);
 }catch(error){return result(false)}
}
