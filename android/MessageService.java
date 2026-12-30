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
 private static final int ONGOING=401, MESSAGE=402, RING=403, TEST=404, GROUP=405;
 private static final String STORE="direct_messages";
 private static final class Revoked extends IOException {}
 private volatile Thread receiver;
 private volatile HttpsURLConnection inFlight;
 private String current;
 static SharedPreferences store(Context c){return c.getSharedPreferences(STORE,MODE_PRIVATE);}
 private static NotificationManager manager(Context c){return c.getSystemService(NotificationManager.class);}
 private static void channels(Context c){
  if(Build.VERSION.SDK_INT<26)return;
  NotificationManager nm=manager(c);
  NotificationChannel service=new NotificationChannel(STATUS,Launcher.ui(c,"Delivery status","Status pengiriman"),NotificationManager.IMPORTANCE_LOW);
  service.setSound(null,null);service.setShowBadge(false);service.enableVibration(false);
  nm.createNotificationChannel(service);
  NotificationChannel quiet=new NotificationChannel(QUIET,Launcher.ui(c,"Silent messages","Pesan senyap"),NotificationManager.IMPORTANCE_LOW);
  quiet.setSound(null,null);quiet.enableVibration(false);nm.createNotificationChannel(quiet);
  // Reuse channel IDs so existing silent, custom and disabled settings survive upgrades.
  NotificationChannel messages=new NotificationChannel(MESSAGES,Launcher.ui(c,"Messages","Pesan"),NotificationManager.IMPORTANCE_HIGH);
  messages.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
   new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
  messages.enableVibration(true);nm.createNotificationChannel(messages);
  NotificationChannel calls=new NotificationChannel(CALLS,Launcher.ui(c,"Incoming calls","Panggilan masuk"),NotificationManager.IMPORTANCE_HIGH);
  calls.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
   new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
  calls.enableVibration(true);nm.createNotificationChannel(calls);
 }
 static Intent deliverySettings(Context c){
  channels(c);
  return new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
   .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,c.getPackageName())
   .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,STATUS);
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
  store(c).edit().putString("proof",proof).remove("marker").remove("groupRegistration").apply();
  try{start(c);}catch(RuntimeException ex){disable(c);throw ex;}
 }
 static void resume(Context c){
  if(!store(c).contains("proof")||!allowed(c))return;
  MessageService service=instance;
  Thread active=service==null?null:service.receiver;
  if(active!=null&&active.isAlive()&&store(c).getString("proof","").equals(service.current))return;
  try{start(c);}catch(RuntimeException ignored){}
 }
 private static void start(Context c){
  Intent service=new Intent(c,MessageService.class);
  if(Build.VERSION.SDK_INT>=26)c.startForegroundService(service);else c.startService(service);
 }
 static void clearMessages(Context c){
  MessageService s=instance;
  if(s!=null)s.timer.post(s::stopRing);
  manager(c).cancel(MESSAGE);manager(c).cancel(RING);manager(c).cancel(GROUP);
 }
 static void disable(Context c){
  store(c).edit().clear().apply();
  c.stopService(new Intent(c,MessageService.class));clearMessages(c);manager(c).cancel(TEST);
 }
 // Only rearm delivery for an existing opt-in. Never start capture at boot.
 public static final class Restart extends BroadcastReceiver {
  @Override public void onReceive(Context c,Intent intent){
   if(Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())||Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction()))resume(c);
  }
 }
 private static volatile MessageService instance;
 private final HandlerThread player=new HandlerThread("Heshlynk-ring");
 private Handler timer;
 // A parked HTTPS request can be stuck on the old network after Wi-Fi drops.
 private final android.net.ConnectivityManager.NetworkCallback network=new android.net.ConnectivityManager.NetworkCallback(){
  private android.net.Network previous;
  @Override public void onAvailable(android.net.Network next){
   android.net.Network last=previous;previous=next;
   if(last==null||last.equals(next))return;
   new Handler(Looper.getMainLooper()).post(()->{
    if(instance==MessageService.this&&current!=null&&current.equals(store(MessageService.this).getString("proof",null)))
     listen(current);
   });
  }
 };
 private android.media.Ringtone tone;
 private Vibrator vibration;
 private volatile String ringing="",dismissed="";
 private boolean quietRing;
 private long deadline;
 @Override public void onCreate(){
  super.onCreate();player.start();timer=new Handler(player.getLooper());instance=this;
  try{getSystemService(android.net.ConnectivityManager.class).registerDefaultNetworkCallback(network);}catch(RuntimeException ignored){}
 }
 private void stopRing(){
  timer.removeCallbacks(expireRing);timer.removeCallbacks(maintain);
  ringing="";
  if(tone!=null){try{tone.stop();}catch(RuntimeException ignored){}tone=null;}
  if(vibration!=null){try{vibration.cancel();}catch(RuntimeException ignored){}vibration=null;}
  manager(this).cancel(RING);
 }
 private final Runnable expireRing=this::stopRing;
 private boolean audible(){
  android.media.AudioManager audio=getSystemService(android.media.AudioManager.class);
  if(!allowed(this)||manager(this).getCurrentInterruptionFilter()!=NotificationManager.INTERRUPTION_FILTER_ALL||
   audio==null||audio.getRingerMode()!=android.media.AudioManager.RINGER_MODE_NORMAL||
   audio.getStreamVolume(android.media.AudioManager.STREAM_RING)==0)return false;
  if(Build.VERSION.SDK_INT<26)return true;
  NotificationChannel ch=manager(this).getNotificationChannel(CALLS);
  return ch!=null&&ch.getImportance()>=NotificationManager.IMPORTANCE_DEFAULT&&ch.getSound()!=null;
 }
 private final Runnable maintain=new Runnable(){
  @Override public void run(){
   if(instance!=MessageService.this||Launcher.visible||ringing.equals(dismissed)||SystemClock.elapsedRealtime()>=deadline){stopRing();return;}
   if(tone==null)return;
   try{
    if(!audible()){tone.stop();if(vibration!=null)vibration.cancel();return;}
    // Some Android versions and ringtone providers ignore looping.
    if(!tone.isPlaying())tone.play();
    timer.postDelayed(this,750);
   }catch(RuntimeException ignored){}
  }
 };
 private void vibrateIfEnabled(){
  if(Build.VERSION.SDK_INT<26)return;
  NotificationChannel ch=manager(this).getNotificationChannel(CALLS);
  if(ch==null||!ch.shouldVibrate())return;
  long[] pattern=ch.getVibrationPattern();
  if(pattern==null||pattern.length<2)pattern=new long[]{0,400,350,400,1750};
  vibration=getSystemService(Vibrator.class);
  if(vibration!=null)vibration.vibrate(VibrationEffect.createWaveform(pattern,0),
   new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
 }
 private void updateRing(Thread source,JSONObject frame,boolean silent,JSONObject people,long received){
  if(instance!=this||receiver!=source)return;
  String id=frame.optString("ring","");
  long remaining=Math.min(55000L,frame.optLong("ringMs",0));
  if(!frame.has("ring")&&frame.optBoolean("call")){id=frame.optString("marker","");remaining=45000L;}
  if(frame.optBoolean("testRing")&&id.isEmpty()&&!silent){id="test";remaining=8000;}
  remaining-=SystemClock.elapsedRealtime()-received;
  if(Launcher.visible||remaining<=0||id.equals(dismissed))id="";
  if(id.equals(ringing)&&(id.isEmpty()||quietRing==silent))return;
  stopRing();quietRing=silent;
  if(id.isEmpty())return;
  deadline=SystemClock.elapsedRealtime()+remaining;
  String channel=silent?QUIET:CALLS,caller=NoticeText.name(people,frame.optString("caller",""));
  boolean video=frame.optBoolean("video");
  try{if(!silent&&audible())tone=incomingTone(this);}catch(RuntimeException ignored){}
  if(Launcher.visible||receiver!=source||id.equals(dismissed)){stopRing();return;}
  ringing=id;
  if(tone!=null){
   try{tone.play();}catch(RuntimeException failure){try{tone.stop();}catch(RuntimeException ignored){}tone=null;}
   if(tone!=null){
    try{vibrateIfEnabled();}catch(RuntimeException ignored){}
    timer.postDelayed(maintain,750);
   }
  }
  timer.postDelayed(expireRing,Math.max(1,deadline-SystemClock.elapsedRealtime()));
  // Do not let an unsupported vendor CallStyle prevent ringing or answering.
  for(int attempt=0;attempt<2;attempt++){
   try{
    Notification call=incoming(channel,caller,id,video,remaining,tone!=null,attempt==0);
    if(!silent&&tone==null)call.flags|=Notification.FLAG_INSISTENT;
    manager(this).notify(RING,call);return;
   }catch(RuntimeException ignored){}
  }
  stopRing();
 }
 private Notification notice(String channel,String title,String text,boolean ongoing){
  return base(channel,title,text,ongoing,0).build();
 }
 private Notification.Builder base(String channel,String title,String text,boolean ongoing,long timeout){
  return base(this,new Intent(this,Launcher.class),channel,title,text,ongoing,timeout);
 }
 private static Notification.Builder base(Context context,Intent open,String channel,String title,String text,boolean ongoing,long timeout){
  boolean silent=ongoing||QUIET.equals(channel);
  open.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent tap=PendingIntent.getActivity(context,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,channel):new Notification.Builder(context);
  int icon=context.getResources().getIdentifier("notice","drawable",context.getPackageName());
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
 static void groupNotice(Context c,String proof,JSONObject frame){
  int count=frame.optInt("groups",0);
  if(count<1||!proof.equals(store(c).getString("proof",""))||!allowed(c))return;
  if(Launcher.visible){Launcher.inboxChanged();return;}
  channels(c);
  NotificationManager nm=manager(c);
  boolean silent=frame.optBoolean("quiet")||frame.optBoolean("call");
  if(Build.VERSION.SDK_INT>=26){
   NotificationChannel messages=nm.getNotificationChannel(MESSAGES);
   if(messages==null||messages.getImportance()==NotificationManager.IMPORTANCE_NONE)return;
  }
  String title=Launcher.ui(c,count==1?"New group message":"New group messages","Pesan grup baru");
  try{
   nm.notify(GROUP,base(c,new Intent(c,Launcher.class),silent?QUIET:MESSAGES,"Heshlynk",title,false,0).build());
  }catch(SecurityException ignored){} // Permission can change while the wake is in flight.
 }
 private void singleSound(Notification.Builder b){
  // Keep the user's original channel for sound selection without two players.
  if(Build.VERSION.SDK_INT>=26)b.setGroup("incoming").setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);
  else b.setSound(null);
 }
 private Notification incoming(String channel,String caller,String id,boolean video,long timeout,boolean manual,boolean styled){
  if("test".equals(id)){
   Notification.Builder test=base(channel,"Heshlynk",Launcher.ui(this,"Test ring · Tap to stop","Uji dering · Ketuk untuk berhenti"),false,timeout);
   if(manual)singleSound(test);
   return test.build();
  }
  String label=video?Launcher.ui(this,"Incoming video call","Panggilan video masuk"):Launcher.ui(this,"Incoming voice call","Panggilan suara masuk");
  int flags=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
  PendingIntent answer=PendingIntent.getActivity(this,0,new Intent(this,AnswerActivity.class)
   .setAction("answer:"+id).putExtra("ring",id),flags);
  PendingIntent decline=PendingIntent.getService(this,0,new Intent(this,MessageService.class).setAction("decline:"+id),flags);
  Notification.Builder b=base(channel,caller,label,false,timeout);
  b.setPublicVersion(base(channel,"Heshlynk",label,false,timeout).build());
  if(manual)singleSound(b);
  if(styled&&Build.VERSION.SDK_INT>=31){
   android.app.Person person=new android.app.Person.Builder().setName(caller).setImportant(true).build();
   b.setStyle(Notification.CallStyle.forIncomingCall(person,decline,answer).setIsVideo(video));
  }else{
   b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,Launcher.ui(this,"Decline","Tolak"),decline).build());
   b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_call,Launcher.ui(this,"Answer","Jawab"),answer).build());
  }
  return b.build();
 }
 private Notification message(String channel,JSONObject people,JSONObject frame,JSONArray packets)throws Exception{
  JSONObject last=packets.getJSONObject(packets.length()-1);
  String sender=last.optString("author","");
  String title=NoticeText.name(people,sender),body=NoticeText.preview(people,frame,last);
  if(body.isEmpty())body=Launcher.ui(this,"New message","Pesan baru");
  if(packets.length()>1)body=packets.length()+Launcher.ui(this," new messages · "," pesan baru · ")+title+" · "+body;
  return base(channel,packets.length()>1?"Heshlynk":title,body,false,0)
   .setStyle(new Notification.BigTextStyle().bigText(body))
   .setPublicVersion(base(channel,"Heshlynk",Launcher.ui(this,"New message","Pesan baru"),false,0).build()).build();
 }
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int id){
  final String proof=store(this).getString("proof",null);
  if(proof==null||!allowed(this)){stopSelf();return START_NOT_STICKY;}
  String action=intent==null?null:intent.getAction();
  if(action!=null&&action.matches("decline:[A-Za-z0-9_-]{22}")&&action.substring(8).equals(ringing)){
   final String declined=action.substring(8);
   dismissed=declined;timer.post(()->{if(declined.equals(ringing))stopRing();});
   new Thread(()->{
    try{post(new JSONObject().put("op","alertDecline").put("proof",proof).put("ring",declined),true);}
    catch(Exception ignored){}
   },"Heshlynk-decline").start();
  }
  if(proof.equals(current)&&receiver!=null&&receiver.isAlive())return START_STICKY;
  channels(this);
  Notification.Builder running=base(STATUS,"Heshlynk",Launcher.ui(this,"Delivery status","Status pengiriman"),true,0)
   .setVisibility(Notification.VISIBILITY_SECRET);
  if(Build.VERSION.SDK_INT>=26){
   PendingIntent manage=PendingIntent.getActivity(this,ONGOING,deliverySettings(this),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   running.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,
    Launcher.ui(this,"Manage this notice","Atur notifikasi ini"),manage).build());
  }
  Notification status=running.build();
  if(Build.VERSION.SDK_INT>=34)startForeground(ONGOING,status,ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING);
  else startForeground(ONGOING,status);
  timer.post(this::stopRing);listen(proof);
  return START_STICKY;
 }
 private void listen(String proof){
  stopReceiver();current=proof;
  receiver=new Thread(()->receive(proof),"Heshlynk-delivery");
  receiver.start();
 }
 private void stopReceiver(){
  Thread old=receiver;receiver=null;
  if(old!=null)old.interrupt();
  HttpsURLConnection pending=inFlight;
  if(pending!=null)new Thread(pending::disconnect).start();
 }
 @Override public void onDestroy(){
  instance=null;
  try{getSystemService(android.net.ConnectivityManager.class).unregisterNetworkCallback(network);}catch(RuntimeException ignored){}
  stopReceiver();timer.post(this::stopRing);player.quitSafely();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
 }
 private boolean active(){return Thread.currentThread()==receiver&&!Thread.currentThread().isInterrupted();}
 private JSONObject post(JSONObject data)throws Exception{return post(data,false);}
 private JSONObject post(JSONObject data,boolean decline)throws Exception{
  return request(data,decline?null:this,false);
 }
 static JSONObject groupRequest(JSONObject data)throws Exception{return request(data,null,true);}
 private static JSONObject request(JSONObject data,MessageService receiver,boolean wake)throws Exception{
  HttpsURLConnection c=(HttpsURLConnection)new URL(Launcher.HOME+"api").openConnection();
  if(receiver!=null){if(!receiver.active())throw new InterruptedException();receiver.inFlight=c;}
  try{
   c.setRequestMethod("POST");c.setInstanceFollowRedirects(false);c.setUseCaches(false);
   c.setConnectTimeout(wake?2500:6500);c.setReadTimeout(wake?3500:data.optBoolean("wait")?36500:9000);c.setRequestProperty("Content-Type","application/json");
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
  }finally{if(receiver!=null&&receiver.inFlight==c)receiver.inFlight=null;c.disconnect();}
 }
 private void receive(String proof){
  String marker=store(this).getString("marker","initial");
  int backoff=1000;boolean drain=true,following=false;String lastBatch="",lastCall="";
  while(active()){
   int delay=150;
   try{
    if(!allowed(this)){new Handler(Looper.getMainLooper()).post(()->{if(proof.equals(current))stopSelf();});return;}
    JSONObject frame=post(new JSONObject().put("op","alertInbox").put("proof",proof).put("since",marker).put("ringState",true).put("previews",true).put("groups",true).put("wait",!drain&&!following));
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
    if(frame.optBoolean("test"))nm.notify(TEST,notice(MESSAGES,"Heshlynk",Launcher.ui(this,"Direct notifications are working","Notifikasi langsung berfungsi"),false));
    following=!frame.optString("ring","").isEmpty();
    String call=frame.optString("ring","");
    if(Launcher.visible&&(!call.equals(lastCall)||!next.equals(marker)||ids.length()>0&&!ids.toString().equals(lastBatch)))Launcher.inboxChanged();
    lastCall=call;
    long received=SystemClock.elapsedRealtime();
    Thread source=Thread.currentThread();
    JSONObject people=!Launcher.visible&&(following||ids.length()>0)?NoticeText.people(this,frame):null;
    timer.post(()->updateRing(source,frame,silent,people,received));
    if(frame.optInt("groups",0)>0)groupNotice(this,proof,frame);
    if(!Launcher.visible&&ids.length()>0&&!ids.toString().equals(lastBatch)){
     nm.notify(MESSAGE,message(silent||following?QUIET:MESSAGES,people,frame,packets));
    }
    if(ids.length()>0){
     lastBatch=ids.toString();
     post(new JSONObject().put("op","alertAck").put("proof",proof).put("ids",ids));
    }
    if(!active())return;
    if(!next.equals(marker)){marker=next;store(this).edit().putString("marker",marker).apply();}
    drain=ids.length()==12;backoff=1000;
    if(following)delay=650;
    if(drain)delay=50;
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
