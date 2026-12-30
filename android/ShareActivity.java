package app.heshlynk.messenger;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.widget.Toast;

// Receive OS grants separately. Never forward caller-controlled actions,
// flags, paths, nested intents, URLs or extras to the exported launcher.
public final class ShareActivity extends Activity {
 private static BundledClient pending;
 private static long until;
 static void deliver(BundledClient client){
  BundledClient p=pending;pending=null;
  if(p!=null&&SystemClock.elapsedRealtime()<until)client.adopt(p);
 }
 @Override protected void onCreate(Bundle saved){
  super.onCreate(saved);
  try{
   BundledClient photos=new BundledClient(this);
   if(saved!=null)return;
   photos.receive(getIntent());
   ClipData grants=null;
   for(Uri u:photos.grants()){
    if(grants==null)grants=ClipData.newRawUri("Photo",u);
    else grants.addItem(new ClipData.Item(u));
   }
   if(grants==null){
    Toast.makeText(this,Launcher.ui(this,"Choose up to 10 photos in Gallery.","Pilih hingga 10 foto di Galeri."),Toast.LENGTH_SHORT).show();
    return;
   }
   Intent show=new Intent(this,Launcher.class);
   show.setClipData(grants);
   show.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_GRANT_READ_URI_PERMISSION);
   pending=photos;until=SystemClock.elapsedRealtime()+30000;
   startActivity(show);
  }catch(RuntimeException ignored){pending=null;}
  finally{finish();}
 }
}
