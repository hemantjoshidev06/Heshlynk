package app.heshlynk.messenger;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import org.json.JSONObject;

// This service cannot read a chat. Firebase supplies only a wake hint and
// cannot choose an API endpoint, notification text, room or Android action.
public final class GroupPush extends FirebaseMessagingService {
 @Override public void onRegistered(String fid){
  String proof=MessageService.store(this).getString("proof",null);
  if(proof==null||!MessageService.allowed(this))return;
  try{
   JSONObject result=MessageService.groupRequest(new JSONObject().put("op","groupRegister").put("proof",proof).put("fid",fid));
   if(result.optBoolean("linked")&&proof.equals(MessageService.store(this).getString("proof","")))
    MessageService.store(this).edit().putLong("groupRegistration",System.currentTimeMillis()).apply();
  }catch(Exception ignored){} // The next SDK refresh or launch retries registration.
 }
 @Override public void onMessageReceived(RemoteMessage message){
  if(!"group".equals(message.getData().get("wake")))return;
  String proof=MessageService.store(this).getString("proof",null);
  if(proof==null||!MessageService.allowed(this))return;
  try{
   JSONObject batch=MessageService.groupRequest(new JSONObject().put("op","groupInbox").put("proof",proof));
   MessageService.groupNotice(this,proof,batch);
  }catch(Exception ignored){} // Fail closed. The existing stream can drain pending alerts.
 }
}
