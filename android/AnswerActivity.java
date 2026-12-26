package app.heshlynk.messenger;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;

// Only a private, immutable Answer action can supply a call ID.
public final class AnswerActivity extends Activity {
 private static String pending;
 private static long deadline;
 static String take(){
  String id=pending;pending=null;
  return SystemClock.elapsedRealtime()<deadline?id:null;
 }
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  String id=getIntent().getStringExtra("ring");
  if(state==null&&id!=null&&id.matches("[A-Za-z0-9_-]{22}")){
   pending=id;deadline=SystemClock.elapsedRealtime()+30000;
   startActivity(new Intent(this,Launcher.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP));
  }
  finish();
 }
}
