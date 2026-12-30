package app.heshlynk.messenger;

import android.content.Context;
import android.os.*;
import android.view.translation.*;
import java.util.Collections;
import java.util.function.Consumer;
import org.json.JSONObject;

// Loaded only on API 31+. No Intent, network fallback or persistence of text.
@android.annotation.TargetApi(31)
final class DeviceTranslation {
 static boolean settings(Context context){
  try{
   TranslationManager service=context.getSystemService(TranslationManager.class);
   android.app.PendingIntent settings=service==null?null:service.getOnDeviceTranslationSettingsActivityIntent();
   if(settings==null)return false;
   settings.send();return true;
  }catch(Exception unavailable){return false;}
 }
 private final Handler main=new Handler(Looper.getMainLooper());
 private final CancellationSignal cancel=new CancellationSignal();
 private final Consumer<String> done;
 private Translator engine;
 private boolean finished;
 private final Runnable timeout=()->finish("");
 DeviceTranslation(Consumer<String> done){this.done=done;}
 void close(){finish("");}
 private void finish(String value){
  if(finished)return;
  finished=true;main.removeCallbacks(timeout);
  try{cancel.cancel();}catch(RuntimeException ignored){}
  try{if(engine!=null)engine.destroy();}catch(RuntimeException ignored){}
  engine=null;done.accept(value);
 }
 void run(Context context,String request){
  try{
   JSONObject data=new JSONObject(request);
   String from=data.getString("from"),to=data.getString("to"),text=data.getString("text");
   if(!from.matches("hi|en|id|de|es|ne")||!to.matches("hi|en|id|de|es|ne")||
     from.equals(to)||text.isEmpty()||text.length()>10000){finish("");return;}
   TranslationManager service=context.getSystemService(TranslationManager.class);
   if(service==null){finish("");return;}
   main.postDelayed(timeout,18000);
   int format=TranslationSpec.DATA_FORMAT_TEXT;
   TranslationContext pair=new TranslationContext.Builder(
    new TranslationSpec(android.icu.util.ULocale.forLanguageTag(from),format),
    new TranslationSpec(android.icu.util.ULocale.forLanguageTag(to),format)).build();
   service.createOnDeviceTranslator(pair,context.getMainExecutor(),translator->{
    try{
     if(finished){if(translator!=null)translator.destroy();return;}
     if(translator==null){finish("");return;}
     engine=translator;
     TranslationRequest job=new TranslationRequest.Builder()
      .setTranslationRequestValues(Collections.singletonList(TranslationRequestValue.forText(text))).build();
     translator.translate(job,cancel,context.getMainExecutor(),response->{
      try{
       TranslationResponseValue translated=response.getTranslationStatus()==TranslationResponse.TRANSLATION_STATUS_SUCCESS?
        response.getTranslationResponseValues().get(0):null;
       CharSequence out=translated!=null&&translated.getStatusCode()==TranslationResponseValue.STATUS_SUCCESS?translated.getText():null;
       finish(out!=null&&out.length()<=16000?out.toString():"");
      }catch(RuntimeException ignored){finish("");}
     });
    }catch(RuntimeException ignored){finish("");}
   });
  }catch(Exception ignored){finish("");}
 }
}
