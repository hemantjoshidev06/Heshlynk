package app.heshlynk.messenger;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.*;

public final class CallService extends Service {
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int id){
  if(intent==null){stopSelf(id);return START_NOT_STICKY;}
  try{
   boolean video=intent.getBooleanExtra("video",false);
   String channel="active_call";
   Notification.Builder b;
   if(Build.VERSION.SDK_INT>=26){
    getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(channel,Launcher.ui(this,"Active calls","Panggilan aktif"),NotificationManager.IMPORTANCE_LOW));
    b=new Notification.Builder(this,channel);
   }else b=new Notification.Builder(this);
   Notification notice=b.setSmallIcon(getApplicationInfo().icon).setContentTitle(video?Launcher.ui(this,"Video call","Panggilan video"):Launcher.ui(this,"Voice call","Panggilan suara"))
    .setContentText(Launcher.ui(this,"Return to Heshlynk","Kembali ke Heshlynk")).setOngoing(true).setCategory(Notification.CATEGORY_CALL)
    .setContentIntent(PendingIntent.getActivity(this,412,new Intent(this,Launcher.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT)).build();
   if(Build.VERSION.SDK_INT>=30)startForeground(412,notice,ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE|(video?ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA:0));
   else startForeground(412,notice);
  }catch(RuntimeException e){stopSelf(id);android.widget.Toast.makeText(this,"Keep Heshlynk open for this call.",android.widget.Toast.LENGTH_SHORT).show();}
  return START_NOT_STICKY;
 }
}
