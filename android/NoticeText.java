package app.heshlynk.messenger;

import android.app.KeyguardManager;
import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;

// Only notification subkeys are provisioned. No session, message or identity key.
final class NoticeText {
 private static final String ALIAS="heshlynk.notice.v1", FIELD="notice-directory";
 private static final int FLAGS=Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING;
 private static SecretKey storageKey()throws Exception{
  KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
  SecretKey key=(SecretKey)store.getKey(ALIAS,null);
  if(key!=null)return key;
  KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
   .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
  return gen.generateKey();
 }
 private static byte[] bytes(String s){return s.getBytes(StandardCharsets.UTF_8);}
 static synchronized void save(Context c,String json){
  android.content.SharedPreferences prefs=c.getSharedPreferences("direct_messages",Context.MODE_PRIVATE);
  prefs.edit().remove(FIELD).apply();
  try{
   if(json.length()>160000||new JSONObject(json).getJSONObject("people").length()==0)return;
   Cipher aes=Cipher.getInstance("AES/GCM/NoPadding");aes.init(Cipher.ENCRYPT_MODE,storageKey());
   String sealed=Base64.encodeToString(aes.getIV(),FLAGS)+Base64.encodeToString(aes.doFinal(bytes(json)),FLAGS);
   prefs.edit().putString(FIELD,sealed).apply();
  }catch(Exception ignored){}
 }
 private static byte[] open(SecretKey key,String box,String context)throws Exception{
  Cipher aes=Cipher.getInstance("AES/GCM/NoPadding");
  aes.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(box.substring(0,16),FLAGS)));
  if(context!=null)aes.updateAAD(bytes(context));
  return aes.doFinal(Base64.decode(box.substring(16),FLAGS));
 }
 static synchronized JSONObject people(Context c,JSONObject frame){
  try{
   KeyguardManager guard=c.getSystemService(KeyguardManager.class);
   if(guard==null||guard.isKeyguardLocked()||guard.isDeviceLocked())return null;
   String box=c.getSharedPreferences("direct_messages",Context.MODE_PRIVATE).getString(FIELD,null);
   if(box==null)return null;
   JSONObject dir=new JSONObject(new String(open(storageKey(),box,null),StandardCharsets.UTF_8));
   if(frame.getString("owner").equals(dir.getString("owner")))return dir.getJSONObject("people");
  }catch(Exception ignored){}
  return null;
 }
 private static String clean(String text){
  return text.replaceAll("[\\p{Cc}\\p{Cf}]+"," ").trim();
 }
 static String name(JSONObject people,String id){
  JSONObject who=people==null?null:people.optJSONObject(id);
  String name=who==null?"":clean(who.optString("name",""));
  return name.isEmpty()?"Heshlynk":name;
 }
 static String preview(JSONObject people,JSONObject frame,JSONObject packet){
  try{
   String author=packet.getString("author");
   if(people==null||packet.isNull("preview"))return "";
   SecretKey key=new SecretKeySpec(Base64.decode(people.getJSONObject(author).getString("key"),FLAGS),"AES");
   String context="notice/"+author+"/"+frame.getString("owner")+"/"+packet.getString("nonce")+"/"+packet.getString("body");
   byte[] plain=open(key,packet.getString("preview"),context);
   Object value=new org.json.JSONTokener(new String(plain,StandardCharsets.UTF_8)).nextValue();
   if(value instanceof String&&((String)value).length()<=220)return clean((String)value);
  }catch(Exception ignored){}
  return "";
 }
}
