package app.heshlynk.messenger;

import android.app.Application;
import android.content.SharedPreferences;
import com.google.firebase.messaging.FirebaseMessaging;

// Only an Android notification opt-in can start Firebase registration.
// Listen for subscription replacement as well as upgrades from older APKs.
public final class GroupPushApp extends Application implements SharedPreferences.OnSharedPreferenceChangeListener {
 @Override public void onCreate(){
  super.onCreate();
  SharedPreferences prefs=MessageService.store(this);
  prefs.registerOnSharedPreferenceChangeListener(this);
  update(prefs,false);
 }
 @Override public void onSharedPreferenceChanged(SharedPreferences prefs,String key){
  if(key==null||"proof".equals(key))update(prefs,true);
 }
 private void update(SharedPreferences prefs,boolean changed){
  try{
   FirebaseMessaging client=FirebaseMessaging.getInstance();
   if(!prefs.contains("proof")||!MessageService.allowed(this)){
    if(client.isAutoInitEnabled()){
     client.setAutoInitEnabled(false);
     client.unregister();
    }
    return;
   }
   if(!client.isAutoInitEnabled())client.setAutoInitEnabled(true);
   // FCM can start this process for a wake. Do not register on every wake.
   if(changed||System.currentTimeMillis()-prefs.getLong("groupRegistration",0)>86400000L)client.register();
  }catch(RuntimeException ignored){} // Devices without Play services retain native delivery.
 }
}
