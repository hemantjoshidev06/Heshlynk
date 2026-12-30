package app.heshlynk.messenger;

import android.content.*;
import android.media.*;
import android.os.*;
import org.json.*;
import java.util.*;
import java.util.function.Consumer;

// Main looper only. No Bluetooth names, addresses or media data cross the port.
final class CallAudio {
 private final Context context;
 private final AudioManager audio;
 private final Handler main=new Handler(Looper.getMainLooper());
 private final boolean modern=Build.VERSION.SDK_INT>=31;
 private final boolean voice;
 private final int previousMode;
 private final boolean previousSpeaker;
 private boolean sco,closed,beforeSco;
 private PowerManager.WakeLock near;
 private Consumer<Boolean> pending;
 private final Runnable timeout=()->complete(false);
 private Runnable cancelSelection;
 // An accepted request can still fail during Bluetooth negotiation.
 @android.annotation.TargetApi(31) // Only constructed by the Android 12+ routing branch.
 private static final class Selection implements AudioManager.OnCommunicationDeviceChangedListener {
  final AudioManager audio;
  final Handler handler;
  final int wanted;
  Consumer<Boolean> result;
  final Runnable timeout=()->finish(false);
  Selection(AudioManager a,Handler h,int id,Consumer<Boolean> callback){
   audio=a;handler=h;wanted=id;result=callback;
  }
  void start(){
   try{
    audio.addOnCommunicationDeviceChangedListener(handler::post,this);
    handler.postDelayed(timeout,25000);
    onCommunicationDeviceChanged(audio.getCommunicationDevice());
   }catch(RuntimeException e){finish(false);}
  }
  @Override public void onCommunicationDeviceChanged(AudioDeviceInfo device){
   if(device!=null&&device.getId()==wanted)finish(true);
  }
  void finish(boolean ok){
   if(result==null)return;
   Consumer<Boolean> reply=result;result=null;
   handler.removeCallbacks(timeout);
   try{audio.removeOnCommunicationDeviceChangedListener(this);}catch(RuntimeException ignored){}
   if(!ok)try{audio.clearCommunicationDevice();}catch(RuntimeException ignored){}
   reply.accept(ok);
  }
 }
 CallAudio(Context c,boolean video){
  context=c;voice=!video;audio=c.getSystemService(AudioManager.class);
  previousMode=audio.getMode();previousSpeaker=!modern&&audio.isSpeakerphoneOn();
  audio.setMode(AudioManager.MODE_IN_COMMUNICATION);
  if(voice)main.post(monitor);
 }
 private static String label(int type){
  switch(type){
   case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE:return "Earpiece";
   case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER:return "Speaker";
   case AudioDeviceInfo.TYPE_WIRED_HEADSET:case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
   case AudioDeviceInfo.TYPE_USB_HEADSET:return "Wired headset";
   case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:case AudioDeviceInfo.TYPE_BLE_HEADSET:
   case AudioDeviceInfo.TYPE_BLE_SPEAKER:case AudioDeviceInfo.TYPE_HEARING_AID:return "Bluetooth";
   default:return null;
  }
 }
 private List<AudioDeviceInfo> devices(){
  return modern?audio.getAvailableCommunicationDevices():Arrays.asList(audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS));
 }
 private boolean wired(){
  for(AudioDeviceInfo d:devices())if("Wired headset".equals(label(d.getType())))return true;
  return false;
 }
 String list(){
  JSONArray out=new JSONArray();
  boolean skipEar=!modern&&wired();
  for(AudioDeviceInfo d:devices()){
   String name=label(d.getType());
   if(name==null||(skipEar&&"Earpiece".equals(name)))continue;
   try{out.put(new JSONObject().put("id",Integer.toString(d.getId())).put("label",name));}
   catch(JSONException ignored){}
  }
  return out.toString();
 }
 void select(String id,Consumer<Boolean> result){
  if(closed||pending!=null||cancelSelection!=null){result.accept(false);return;}
  for(AudioDeviceInfo d:devices()){
   if(!id.equals(Integer.toString(d.getId()))||label(d.getType())==null)continue;
   if(modern){
    if(!audio.setCommunicationDevice(d)){result.accept(false);return;}
    Selection selection=new Selection(audio,main,d.getId(),ok->{cancelSelection=null;result.accept(ok);});
    cancelSelection=()->selection.finish(false);
    selection.start();return;
   }
   String route=label(d.getType());
   if("Bluetooth".equals(route)){
    if(!audio.isBluetoothScoAvailableOffCall()){result.accept(false);return;}
    if(sco&&audio.isBluetoothScoOn()){result.accept(true);return;}
    beforeSco=audio.isSpeakerphoneOn();pending=result;
    try{
     audio.setSpeakerphoneOn(false);
     context.registerReceiver(receiver,new IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED));
     sco=true;audio.startBluetoothSco();main.postDelayed(timeout,7000);
    }catch(RuntimeException e){complete(false);}
    return;
   }
   if("Earpiece".equals(route)&&wired()){result.accept(false);return;}
   stopSco();
   boolean speaker="Speaker".equals(route);
   audio.setSpeakerphoneOn(speaker);
   result.accept(audio.isSpeakerphoneOn()==speaker);return;
  }
  result.accept(false);
 }
 private final BroadcastReceiver receiver=new BroadcastReceiver(){
  public void onReceive(Context c,Intent intent){
   if(intent.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE,-1)==AudioManager.SCO_AUDIO_STATE_CONNECTED)complete(true);
  }
 };
 private void stopSco(){
  if(!sco)return;
  sco=false;
  try{audio.setBluetoothScoOn(false);audio.stopBluetoothSco();}catch(RuntimeException ignored){}
 }
 private void complete(boolean ok){
  if(pending==null)return;
  main.removeCallbacks(timeout);
  try{context.unregisterReceiver(receiver);}catch(RuntimeException ignored){}
  Consumer<Boolean> send=pending;pending=null;
  try{if(ok)audio.setBluetoothScoOn(true);}catch(RuntimeException e){ok=false;}
  if(!ok){
   stopSco();
   try{audio.setSpeakerphoneOn(beforeSco);}catch(RuntimeException ignored){}
  }
  send.accept(ok);
 }
 private final Runnable monitor=new Runnable(){
  public void run(){
   if(closed)return;
   try{
    AudioDeviceInfo d=modern?audio.getCommunicationDevice():null;
    boolean ear=modern?d!=null&&d.getType()==AudioDeviceInfo.TYPE_BUILTIN_EARPIECE:
     !audio.isSpeakerphoneOn()&&!audio.isBluetoothScoOn()&&!wired();
    if(ear&&!sco){
     PowerManager pm=context.getSystemService(PowerManager.class);
     if(near==null&&pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)){
      near=pm.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK,"Heshlynk:earpiece");near.setReferenceCounted(false);
     }
     if(near!=null)near.acquire(5000);
    }else releaseNear();
    main.postDelayed(this,1200);
   }catch(RuntimeException e){releaseNear();}
  }
 };
 private void releaseNear(){if(near!=null&&near.isHeld())near.release();}
 void close(){
  if(closed)return;
  closed=true;
  if(cancelSelection!=null)cancelSelection.run();
  main.removeCallbacks(monitor);complete(false);stopSco();releaseNear();
  try{if(modern)audio.clearCommunicationDevice();else audio.setSpeakerphoneOn(previousSpeaker);}catch(RuntimeException ignored){}
  try{if(audio.getMode()==AudioManager.MODE_IN_COMMUNICATION)audio.setMode(previousMode);}catch(RuntimeException ignored){}
 }
}
