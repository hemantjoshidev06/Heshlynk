package app.heshlynk.messenger;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.*;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

// User-enabled, cross-device transfer of encrypted envelopes. The scoped
// credential has neither the app session nor any chat decryption keys.
public final class MessageService extends Service {
 private static final String STATUS="delivery", MESSAGES="messages", QUIET="quiet_messages", CALLS="calls";
 private static final int ONGOING=401, MESSAGE=402, RING=403, TEST=404;
 private static final String STORE="direct_messages";
 private static final class Revoked extends IOException {}
 private volatile Thread receiver;
 private volatile HttpsURLConnection inFlight;
 private String current;
 private static SharedPreferences store(Context c){return c.getSharedPreferences(STORE,MODE_PRIVATE);}
 private static NotificationManager manager(Context c){return c.getSystemService(NotificationManager.class);}
 private static void channels(Context c){
  if(Build.VERSION.SDK_INT<26)return;
  NotificationManager nm=manager(c);
  NotificationChannel service=new NotificationChannel(STATUS,"Delivery status",NotificationManager.IMPORTANCE_LOW);
  service.setSound(null,null);service.setShowBadge(false);service.enableVibration(false);
  nm.createNotificationChannel(service);
  NotificationChannel quiet=new NotificationChannel(QUIET,"Silent messages",NotificationManager.IMPORTANCE_LOW);
  quiet.setSound(null,null);quiet.enableVibration(false);nm.createNotificationChannel(quiet);
  // Reuse channel IDs so existing silent, custom and disabled settings survive upgrades.
  NotificationChannel messages=new NotificationChannel(MESSAGES,"Messages",NotificationManager.IMPORTANCE_HIGH);
  messages.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
   new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
  messages.enableVibration(true);nm.createNotificationChannel(messages);
  NotificationChannel calls=new NotificationChannel(CALLS,"Incoming calls",NotificationManager.IMPORTANCE_HIGH);
  calls.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
   new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
  calls.enableVibration(true);nm.createNotificationChannel(calls);
 }
 static Intent soundSettings(Context c,boolean calls){
  if(Build.VERSION.SDK_INT<26)return new Intent(android.provider.Settings.ACTION_SOUND_SETTINGS);
  channels(c);
  return new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
   .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,c.getPackageName())
   .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,calls?CALLS:MESSAGES);
 }
 static android.media.Ringtone incomingTone(Context c){
  android.media.AudioManager audio=c.getSystemService(android.media.AudioManager.class);
  if(audio==null||audio.getRingerMode()!=android.media.AudioManager.RINGER_MODE_NORMAL)return null;
  android.net.Uri sound=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
  if(Build.VERSION.SDK_INT>=26){
   channels(c);
   NotificationChannel calls=manager(c).getNotificationChannel(CALLS);
   if(calls==null||calls.getImportance()<NotificationManager.IMPORTANCE_DEFAULT)return null;
   sound=calls.getSound();
  }
  if(sound==null)return null;
  android.media.Ringtone tone=RingtoneManager.getRingtone(c,sound);
  if(tone!=null){
   tone.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
   if(Build.VERSION.SDK_INT>=28)tone.setLooping(true);
  }
  return tone;
 }
 static void playMessage(Context c){
  try{
   if(!Launcher.visible||c.getSystemService(android.media.AudioManager.class).getRingerMode()!=android.media.AudioManager.RINGER_MODE_NORMAL)return;
   android.net.Uri sound=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
   if(Build.VERSION.SDK_INT>=26){
    channels(c);
    NotificationChannel messages=manager(c).getNotificationChannel(MESSAGES);
    if(messages==null||messages.getImportance()<NotificationManager.IMPORTANCE_DEFAULT)return;
    sound=messages.getSound();
   }
   if(sound==null)return;
   android.media.Ringtone tone=RingtoneManager.getRingtone(c,sound);
   if(tone!=null){
    tone.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
    tone.play();new Handler(Looper.getMainLooper()).postDelayed(tone::stop,4000);
   }
  }catch(RuntimeException ignored){}
 }
 static boolean allowed(Context c){
  // One silenced or disabled channel must not stop delivery on the other.
  return manager(c).areNotificationsEnabled();
 }
 static void enable(Context c,String proof){
  if(!proof.matches("[A-Za-z0-9_-]{43}")||!allowed(c))throw new IllegalStateException();
  channels(c);
  store(c).edit().putString("proof",proof).remove("marker").apply();
  try{start(c);}catch(RuntimeException ex){disable(c);throw ex;}
 }
 static void resume(Context c){
  if(!store(c).contains("proof")||!allowed(c))return;
  try{start(c);}catch(RuntimeException ignored){}
 }
 private static void start(Context c){
  Intent service=new Intent(c,MessageService.class);
  if(Build.VERSION.SDK_INT>=26)c.startForegroundService(service);else c.startService(service);
 }
 static void clearMessages(Context c){manager(c).cancel(MESSAGE);manager(c).cancel(RING);}
 static void disable(Context c){
  store(c).edit().clear().apply();
  c.stopService(new Intent(c,MessageService.class));clearMessages(c);manager(c).cancel(TEST);
 }
 private final Handler timer=new Handler(Looper.getMainLooper());
 private final Runnable expireRing=()->manager(this).cancel(RING);
 private volatile String ringing="",dismissed="";
 private boolean quietRing;
 private void updateRing(NotificationManager nm,JSONObject frame,boolean silent,JSONObject people){
  String id=frame.optString("ring","");
  long remaining=Math.min(55000L,frame.optLong("ringMs",0));
  // Support the previous server during a rolling update.
  if(!frame.has("ring")&&frame.optBoolean("call")){id=frame.optString("marker","");remaining=45000L;}
  if(Launcher.visible||remaining<=0||id.equals(dismissed))id="";
  if(id.equals(ringing)&&(id.isEmpty()||quietRing==silent))return;
  timer.removeCallbacks(expireRing);nm.cancel(RING);
  ringing="";quietRing=silent;
  if(id.isEmpty())return;
  Notification call=incoming(silent?QUIET:CALLS,NoticeText.name(people,frame.optString("caller","")),id,frame.optBoolean("video"),remaining);
  if(!silent)call.flags|=Notification.FLAG_INSISTENT;
  nm.notify(RING,call);ringing=id;
  timer.postDelayed(expireRing,remaining);
 }
 private Notification notice(String channel,String title,String text,boolean ongoing){
  return base(channel,title,text,ongoing,0).build();
 }
 private Notification.Builder base(String channel,String title,String text,boolean ongoing,long timeout){
  boolean silent=ongoing||QUIET.equals(channel);
  Intent open=new Intent(this,Launcher.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent tap=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channel):new Notification.Builder(this);
  int icon=getResources().getIdentifier("notice","drawable",getPackageName());
  b.setSmallIcon(icon).setColor(Color.rgb(8,117,100)).setContentTitle(title).setContentText(text)
   .setContentIntent(tap).setAutoCancel(!ongoing&&timeout==0).setOngoing(ongoing||timeout>0).setShowWhen(!ongoing)
   .setCategory(ongoing?Notification.CATEGORY_SERVICE:timeout>0?Notification.CATEGORY_CALL:Notification.CATEGORY_MESSAGE)
   .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(ongoing);
  if(Build.VERSION.SDK_INT<26){
   b.setPriority(silent?Notification.PRIORITY_LOW:timeout>0?Notification.PRIORITY_MAX:Notification.PRIORITY_HIGH);
   if(!silent){
    b.setDefaults(Notification.DEFAULT_VIBRATE);
    b.setSound(RingtoneManager.getDefaultUri(timeout>0?RingtoneManager.TYPE_RINGTONE:RingtoneManager.TYPE_NOTIFICATION),
     new AudioAttributes.Builder().setUsage(timeout>0?AudioAttributes.USAGE_NOTIFICATION_RINGTONE:AudioAttributes.USAGE_NOTIFICATION).build());
   }
  }else if(timeout>0)b.setTimeoutAfter(timeout);
  return b;
 }
 private Notification incoming(String channel,String caller,String id,boolean video,long timeout){
  String label=video?"Incoming video call":"Incoming voice call";
  int flags=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
  PendingIntent answer=PendingIntent.getActivity(this,0,new Intent(this,AnswerActivity.class)
   .setAction("answer:"+id).putExtra("ring",id),flags);
  PendingIntent decline=PendingIntent.getService(this,0,new Intent(this,MessageService.class).setAction("decline:"+id),flags);
  Notification.Builder b=base(channel,caller,label,false,timeout);
  b.setPublicVersion(base(channel,"Heshlynk",label,false,timeout).build());
  if(Build.VERSION.SDK_INT>=31){
   android.app.Person person=new android.app.Person.Builder().setName(caller).setImportant(true).build();
   b.setStyle(Notification.CallStyle.forIncomingCall(person,decline,answer).setIsVideo(video));
  }else{
   b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"Decline",decline).build());
   b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_call,"Answer",answer).build());
  }
  return b.build();
 }
 private Notification message(String channel,JSONObject people,JSONObject frame,JSONArray packets)throws Exception{
  JSONObject last=packets.getJSONObject(packets.length()-1);
  String sender=last.optString("author","");
  String title=NoticeText.name(people,sender),body=NoticeText.preview(people,frame,last);
  if(body.isEmpty())body="New message";
  if(packets.length()>1)body=packets.length()+" new messages · "+title+" · "+body;
  return base(channel,packets.length()>1?"Heshlynk":title,body,false,0)
   .setStyle(new Notification.BigTextStyle().bigText(body))
   .setPublicVersion(base(channel,"Heshlynk","New message",false,0).build()).build();
 }
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int id){
  final String proof=store(this).getString("proof",null);
  if(proof==null||!allowed(this)){stopSelf();return START_NOT_STICKY;}
  String action=intent==null?null:intent.getAction();
  if(action!=null&&action.matches("decline:[A-Za-z0-9_-]{22}")&&action.substring(8).equals(ringing)){
   final String declined=action.substring(8);
   dismissed=declined;timer.removeCallbacks(expireRing);manager(this).cancel(RING);
   new Thread(()->{
    try{post(new JSONObject().put("op","alertDecline").put("proof",proof).put("ring",declined),true);}
    catch(Exception ignored){}
   },"Heshlynk-decline").start();
  }
  if(proof.equals(current)&&receiver!=null&&receiver.isAlive())return START_STICKY;
  channels(this);
  Notification status=notice(STATUS,"Heshlynk","Background delivery is on",true);
  if(Build.VERSION.SDK_INT>=34)startForeground(ONGOING,status,ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING);
  else startForeground(ONGOING,status);
  stopReceiver();current=proof;
  receiver=new Thread(()->receive(proof),"Heshlynk-delivery");
  receiver.start();
  return START_STICKY;
 }
 private void stopReceiver(){
  Thread old=receiver;receiver=null;
  if(old!=null)old.interrupt();
  HttpsURLConnection pending=inFlight;
  if(pending!=null)new Thread(pending::disconnect).start();
 }
 @Override public void onDestroy(){stopReceiver();timer.removeCallbacks(expireRing);manager(this).cancel(RING);stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
 private boolean active(){return Thread.currentThread()==receiver&&!Thread.currentThread().isInterrupted();}
 private JSONObject post(JSONObject data)throws Exception{return post(data,false);}
 private JSONObject post(JSONObject data,boolean decline)throws Exception{
  HttpsURLConnection c=(HttpsURLConnection)new URL(Launcher.HOME+"api").openConnection();
  if(!decline){if(!active())throw new InterruptedException();inFlight=c;}
  try{
   c.setRequestMethod("POST");c.setInstanceFollowRedirects(false);c.setUseCaches(false);
   c.setConnectTimeout(10000);c.setReadTimeout(36500);c.setRequestProperty("Content-Type","application/json");
   byte[] payload=data.toString().getBytes(StandardCharsets.UTF_8);
   c.setDoOutput(true);c.setFixedLengthStreamingMode(payload.length);
   try(OutputStream out=c.getOutputStream()){out.write(payload);}
   int code=c.getResponseCode();
   if(code==410)throw new Revoked();
   if(code!=200)throw new IOException();
   try(BufferedReader in=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
    char[] buf=new char[8192];StringBuilder text=new StringBuilder();int n;
    while((n=in.read(buf))!=-1){if(text.length()+n>400000)throw new IOException();text.append(buf,0,n);}
    return new JSONObject(text.toString());
   }
  }finally{if(inFlight==c)inFlight=null;c.disconnect();}
 }
 private void receive(String proof){
  String marker=store(this).getString("marker","initial");
  int backoff=3000;boolean drain=true,following=false;String lastBatch="";
  while(active()){
   int delay=1200;
   try{
    if(!allowed(this)){new Handler(Looper.getMainLooper()).post(()->{if(proof.equals(current))stopSelf();});return;}
    JSONObject frame=post(new JSONObject().put("op","alertInbox").put("proof",proof).put("since",marker).put("ringState",true).put("previews",true).put("wait",!drain&&!following));
    if(!active())return;
    if(!frame.optBoolean("native"))throw new Revoked();
    String next=frame.getString("marker");
    boolean silent=frame.optBoolean("quiet");
    JSONArray packets=frame.getJSONArray("packets"),ids=new JSONArray();
    for(int i=0;i<packets.length();i++){
     JSONObject packet=packets.getJSONObject(i);
     if(packet.getString("body").length()>36)ids.put(packet.getLong("id"));
    }
    if(!active())return;
    NotificationManager nm=manager(this);
    if(frame.optBoolean("test"))nm.notify(TEST,notice(MESSAGES,"Heshlynk","Direct notifications are working",false));
    following=!frame.optString("ring","").isEmpty();
    JSONObject people=!Launcher.visible&&(following||ids.length()>0)?NoticeText.people(this,frame):null;
    if(!Launcher.visible&&ids.length()>0&&!ids.toString().equals(lastBatch)){
     nm.notify(MESSAGE,message(silent||following?QUIET:MESSAGES,people,frame,packets));
    }
    updateRing(nm,frame,silent,people);
    if(ids.length()>0){
     lastBatch=ids.toString();
     post(new JSONObject().put("op","alertAck").put("proof",proof).put("ids",ids));
    }
    if(!active())return;
    if(!next.equals(marker)){marker=next;store(this).edit().putString("marker",marker).apply();}
    drain=ids.length()==12;backoff=3000;
    if(drain)delay=100;
   }catch(Revoked revoked){
    new Handler(Looper.getMainLooper()).post(()->{
     if(proof.equals(store(this).getString("proof","")))disable(this);
    });return;
   }catch(InterruptedException stopped){return;}
   catch(Exception offline){drain=true;delay=backoff;backoff=Math.min(10000,backoff*2);}
   if(!active())return;
   try{Thread.sleep(delay);}catch(InterruptedException stopped){return;}
  }
 }
}
