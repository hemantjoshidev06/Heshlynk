package app.heshlynk.messenger;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.provider.MediaStore;
import java.io.IOException;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// A single, fixed-origin WebView. Nothing supplied in the launcher Intent is loaded.
public final class Launcher extends Activity {
 static String ui(android.content.Context c,String en,String id){
  return "id".equals(c.getSharedPreferences("interface",MODE_PRIVATE).getString("language","en"))?id:en;
 }
 private static final String HOST="heshlynk.heshlynk.workers.dev";
 static volatile boolean visible;
 private static volatile Launcher foreground;
 // Send only a wake-up. The page must fetch and authenticate its own inbox.
 static void inboxChanged(){
  Launcher a=foreground;
  if(a!=null)a.runOnUiThread(()->{
   if(foreground==a&&visible&&a.channel!=null&&a.inside())a.notifyPage(a.channel,"inbox:changed");
  });
 }
 static final String HOME="https://"+HOST+"/";
 private static final int PICK=101, MEDIA=102, SAVE=103, NOTICES=104;
 private WebMessagePort permissionPort;
 private WebView web;
 private BundledClient client;
 private int topInset,bottomInset;
 // Extend the web surface behind the system bars. Keep only the keyboard and
 // side cutouts outside the viewport, then move interactive controls in CSS.
 private void publishInsets(){
  if(!inside())return;
  float scale=getResources().getDisplayMetrics().density;
  int top=(int)Math.ceil(topInset/scale),bottom=(int)Math.ceil(bottomInset/scale);
  web.evaluateJavascript("(()=>{const d=document.documentElement;d.style.setProperty('--phone-top','"+top+"px');d.style.setProperty('--phone-bottom','"+bottom+"px');d.setAttribute('data-phone-edges','')})()",null);
 }
 private boolean relayFull;
 private void relayBars(boolean hide){
  Window w=getWindow();
  if(Build.VERSION.SDK_INT>=30){
   WindowInsetsController bars=w.getInsetsController();
   if(bars==null)return;
   if(hide){
    bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    bars.hide(WindowInsets.Type.systemBars());
   }else{
    bars.show(WindowInsets.Type.systemBars());
    bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_DEFAULT);
   }
  }else{
   View decor=w.getDecorView();
   int flags=View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
   int current=decor.getSystemUiVisibility();
   decor.setSystemUiVisibility(hide?current|flags:current&~flags);
  }
 }
 @Override public void onWindowFocusChanged(boolean focused){
  super.onWindowFocusChanged(focused);
  if(focused&&visible&&relayFull&&channel!=null&&inside())relayBars(true);
 }
 private void edgeColors(int upper,int lower){
  Window w=getWindow();
  boolean lightTop=Color.luminance(upper)>.42f,lightBottom=Color.luminance(lower)>.42f;
  if(Build.VERSION.SDK_INT>=30){
   WindowInsetsController bars=w.getInsetsController();
   if(bars!=null){
    int a=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS,b=WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
    bars.setSystemBarsAppearance((lightTop?a:0)|(lightBottom?b:0),a|b);
   }
  }else{
   w.setStatusBarColor(upper);
   w.setNavigationBarColor(Build.VERSION.SDK_INT>=26?lower:Color.BLACK);
   int flags=w.getDecorView().getSystemUiVisibility();
   flags=lightTop?flags|View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR:flags&~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
   if(Build.VERSION.SDK_INT>=26)flags=lightBottom?flags|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:flags&~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
   w.getDecorView().setSystemUiVisibility(flags);
  }
 }
 private FrameLayout root;
 private LinearLayout error;
 private ProgressBar loading;
 private ValueCallback<Uri[]> chooser;
 private PermissionRequest capture;
 private boolean requesting;
 private WebMessagePort channel;
 private Runnable cancelTranslation;
 private boolean choosingDestination;
 private final ExecutorService io=Executors.newSingleThreadExecutor();
 private OutputStream stream; // accessed only on io
 private Uri pendingMedia;
 private long remaining;
 private String pendingType;

 private static boolean trusted(Uri u){
  return u!=null && "https".equals(u.getScheme()) && HOST.equals(u.getEncodedAuthority());
 }
 private static boolean page(Uri u){
  return trusted(u) && (u.getPath()==null||u.getPath().isEmpty()||"/".equals(u.getPath()));
 }
 private boolean inside(){
  return web!=null&&web.getUrl()!=null&&page(Uri.parse(web.getUrl()));
 }
 private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}

 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  client=new BundledClient(this);
  root=new FrameLayout(this);
  root.setBackgroundColor(Color.rgb(244,248,246));
  setContentView(root);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   getWindow().setStatusBarColor(Color.TRANSPARENT);
   getWindow().setNavigationBarColor(Color.TRANSPARENT);
   getWindow().setNavigationBarContrastEnforced(false);
   getWindow().setStatusBarContrastEnforced(false);
   WindowManager.LayoutParams layout=getWindow().getAttributes();
   layout.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
   getWindow().setAttributes(layout);
   root.setOnApplyWindowInsetsListener((v,insets)->{
    android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
    int keyboard=insets.getInsets(WindowInsets.Type.ime()).bottom;
    v.setPadding(i.left,0,i.right,keyboard);
    int bottom=Math.max(0,i.bottom-keyboard);
    if(topInset!=i.top||bottomInset!=bottom){
     topInset=i.top;bottomInset=bottom;publishInsets();
    }
    return WindowInsets.CONSUMED;
   });
   root.requestApplyInsets();
  }
  edgeColors(Color.rgb(6,61,57),Color.rgb(244,248,246));
  if(Build.VERSION.SDK_INT>=33){
   getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
  }
  error=new LinearLayout(this);error.setOrientation(LinearLayout.VERTICAL);error.setGravity(Gravity.CENTER);
  error.setPadding(36,36,36,36);
  TextView note=new TextView(this);note.setGravity(Gravity.CENTER);note.setTextSize(18);
  note.setTextColor(Color.rgb(6,61,57));
  note.setText(Launcher.ui(this,"Heshlynk couldn’t connect.\nCheck your connection and try again.","Heshlynk tidak dapat terhubung.\nPeriksa koneksi dan coba lagi."));
  Button retry=new Button(this);retry.setText(Launcher.ui(this,"Try again","Coba lagi"));retry.setOnClickListener(v->start());
  error.addView(note);error.addView(retry);error.setVisibility(View.GONE);
  loading=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
  loading.setMax(100);
  root.addView(error);
  root.addView(loading,new FrameLayout.LayoutParams(-1,Math.max(3,(int)(3*getResources().getDisplayMetrics().density)),Gravity.TOP));
  start();
 }
 private void start(){
  if(web==null){
   try{web=new WebView(this);}catch(RuntimeException e){
    toast("Please update Android System WebView.");failed();return;
   }
  if(client.bundled)try{
   final BundledClient packaged=client;
   ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient(){
    @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request){
     return packaged.intercept(request);
    }
   });
  }catch(RuntimeException ignored){}
   root.addView(web,0,new FrameLayout.LayoutParams(-1,-1));
   WebSettings settings=web.getSettings();
   settings.setJavaScriptEnabled(true);
   settings.setDomStorageEnabled(true);
   try{
    android.content.pm.PackageInfo app=getPackageManager().getPackageInfo(getPackageName(),0);
    settings.setUserAgentString(settings.getUserAgentString()+" HeshlynkAndroid/"+app.versionName+" HeshlynkBuild/"+app.versionCode);
   }catch(PackageManager.NameNotFoundException impossible){failed();return;}
   settings.setAllowFileAccess(false);
   settings.setAllowContentAccess(false);
   settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
   settings.setJavaScriptCanOpenWindowsAutomatically(false);
   settings.setSupportMultipleWindows(false);
   settings.setGeolocationEnabled(false);
   settings.setMediaPlaybackRequiresUserGesture(false);
   if(Build.VERSION.SDK_INT>=26)settings.setSafeBrowsingEnabled(true);
   CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
   web.setWebViewClient(new Pages());
   web.setWebChromeClient(new Features());
  }
  error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);
  loading.setVisibility(View.VISIBLE);
  if(client.bundled)web.loadUrl(HOME+"?installed=32");else web.loadUrl(HOME);
 }
 private void failed(){
  endCall();
  if(web!=null)web.setVisibility(View.GONE);
  error.setVisibility(View.VISIBLE);loading.setVisibility(View.GONE);
 }
 private final class Pages extends WebViewClient {
  @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
   return client.intercept(request);
  }
  @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
   if(!request.isForMainFrame())return true;
   Uri dest=request.getUrl();
   if(page(dest))return false;
   // Never send redirects, login pages or app startup failures to another app.
   if(!request.hasGesture()||request.isRedirect()||!inside()){
    if(!inside()||loading.getVisibility()==View.VISIBLE)failed();
    return true;
   }
   if(("https".equals(dest.getScheme())||"http".equals(dest.getScheme()))&&dest.getHost()!=null&&dest.getUserInfo()==null){
    try{startActivity(new Intent(Intent.ACTION_VIEW,dest).addCategory(Intent.CATEGORY_BROWSABLE));}
    catch(ActivityNotFoundException|SecurityException e){toast("No app can open this link.");}
   }
   return true;
  }
  @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
   disconnect();
   if(!page(Uri.parse(url))){v.stopLoading();failed();}
  }
  @Override public void onPageFinished(WebView v,String url){
   loading.setVisibility(View.GONE);
   if(v==web&&inside()&&page(Uri.parse(url))&&error.getVisibility()!=View.VISIBLE&&channel==null)connect();
  }
  @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e){
   if(req.isForMainFrame())failed();
  }
  @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse r){
   if(req.isForMainFrame()&&r.getStatusCode()>=400)failed();
  }
  @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail details){
   if(v==web){disconnect();web=null;root.removeView(v);v.destroy();failed();}
   return true;
  }
 }
 private final class Features extends WebChromeClient {
  @Override public void onProgressChanged(WebView v,int n){loading.setProgress(n);}
  @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
   if(!inside()||chooser!=null||choosingDestination||params.getMode()!=FileChooserParams.MODE_OPEN)return false;
   String[] types=params.getAcceptTypes();
   String type=types.length==1&&types[0].startsWith("image/")?"image/*":types.length==1&&types[0].startsWith("audio/")?"audio/*":"*/*";
   Intent select=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
   chooser=cb;
   try{startActivityForResult(select,PICK);}
   catch(ActivityNotFoundException e){chooser=null;cb.onReceiveValue(null);toast("File picker unavailable.");}
   return true;
  }
  @Override public void onPermissionRequest(PermissionRequest request){
   if(!inside()||!trusted(request.getOrigin())||requesting||!hasWindowFocus()){request.deny();return;}
   ArrayList<String> missing=new ArrayList<>();
   for(String name:request.getResources()){
    String permission;
    if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(name))permission=Manifest.permission.RECORD_AUDIO;
    else if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(name))permission=Manifest.permission.CAMERA;
    else{request.deny();return;}
    if(checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED)missing.add(permission);
   }
   if(missing.isEmpty()){request.grant(request.getResources());return;}
   capture=request;requesting=true;
   requestPermissions(missing.toArray(new String[0]),MEDIA);
  }
  @Override public void onPermissionRequestCanceled(PermissionRequest r){if(capture==r)capture=null;}
 }
 @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
  super.onRequestPermissionsResult(code,permissions,grants);
  if(code==108){
   String retry=retryAudio;retryAudio=null;if(retry!=null)route(retry,false);return;
  }
  if(code==NOTICES){
   WebMessagePort target=permissionPort;permissionPort=null;
   notifyPage(target,grants.length==1&&grants[0]==PackageManager.PERMISSION_GRANTED&&MessageService.allowed(this)?"alerts:ok":"alerts:denied");
   return;
  }
  if(code!=MEDIA)return;
  requesting=false;PermissionRequest r=capture;capture=null;
  if(r==null)return;
  boolean ok=inside()&&trusted(r.getOrigin())&&grants.length>0&&grants.length==permissions.length;
  for(int grant:grants)if(grant!=PackageManager.PERMISSION_GRANTED)ok=false;
  if(ok)r.grant(r.getResources());else r.deny();
 }
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
  boolean valid=inside()&&uri!=null&&"content".equals(uri.getScheme())&&uri.getAuthority()!=null;
  if(code==PICK&&chooser!=null){
   ValueCallback<Uri[]> c=chooser;chooser=null;c.onReceiveValue(valid?new Uri[]{uri}:null);
  }else if(code==SAVE&&choosingDestination){
   choosingDestination=false;
   final WebMessagePort target=channel;
   if(!valid||target==null){notifyPage(target,"cancel");return;}
   io.execute(()->{
    try{
     stream=getContentResolver().openOutputStream(uri,"wt");
     if(stream==null)throw new java.io.IOException();
     notifyPage(target,"next");
    }catch(Exception e){closeStream();notifyPage(target,"error");}
   });
  }
 }
 // Only the first-party page receives this port. Files are written one chunk
 // at a time, to a picked document or an app-owned MediaStore entry.
 private void connect(){
  if(Build.VERSION.SDK_INT>=30)publishInsets();
  WebMessagePort[] ports=web.createWebMessageChannel();
  channel=ports[0];
  channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
   @Override public void onMessage(WebMessagePort port,WebMessage message){
    if(port!=channel||!inside())return;
    String text=message.getData();
    if(text==null)return;
    if("relay:full".equals(text)||"relay:exit".equals(text)){
     relayFull="relay:full".equals(text);
     relayBars(relayFull&&visible);return;
    }
    if("call:voice".equals(text)||"call:video".equals(text)){beginCall(text.endsWith("video"));return;}
    if("call:connected".equals(text)){if(live&&videoCall)autoPip(true);else if("video".equals(waitingCall))waitingVideoConnected=true;return;}
    if("call:end".equals(text)){endCall();return;}
    if("ui:id".equals(text)||"ui:en".equals(text)){
     getSharedPreferences("interface",MODE_PRIVATE).edit().putString("language",text.substring(3)).apply();return;
    }
    if(text.startsWith("translate:")){
     String[] job=text.split(":",3);
     if(job.length!=3||!job[1].matches("[0-9]{1,9}"))return;
     String prefix="translated:"+job[1]+":";
     if(!visible||Build.VERSION.SDK_INT<31||cancelTranslation!=null||job[2].length()>62000){notifyPage(port,prefix);return;}
     DeviceTranslation operation=new DeviceTranslation(value->{
      cancelTranslation=null;
      if(channel==port&&inside())notifyPage(port,prefix+(visible?value:""));
     });
     cancelTranslation=operation::close;
     operation.run(Launcher.this,job[2]);return;
    }
    if(text.startsWith("audio:")){route(text,true);return;}
    if(text.startsWith("directory:")){
     audio.execute(()->NoticeText.save(Launcher.this,text.substring(10)));return;
    }
    if("ring:message".equals(text)){
     if(visible)audio.execute(()->MessageService.playMessage(Launcher.this));return;
    }
    if("ring:play".equals(text)){ringTone();return;}
    if("ring:stop".equals(text)){stopTone();return;}
    if("update:install".equals(text)){
     if(visible&&hasWindowFocus()&&!requesting&&chooser==null&&!choosingDestination){
      startActivityForResult(new Intent(Launcher.this,UpdateActivity.class),106);
     }
     return;
    }
    if(text.startsWith("alerts:")){
     try{
      if("alerts:check".equals(text)){
       MessageService.resume(Launcher.this);
       notifyPage(port,getSharedPreferences("direct_messages",MODE_PRIVATE).contains("proof")?"alerts:ok":"alerts:missing");
      }else if("alerts:allow".equals(text)){
       if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
        if(requesting||permissionPort!=null||!hasWindowFocus()){notifyPage(port,"alerts:busy");return;}
        permissionPort=port;
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTICES);
       }else notifyPage(port,MessageService.allowed(Launcher.this)?"alerts:ok":"alerts:denied");
      }else if(text.matches("alerts:start:[A-Za-z0-9_-]{43}")){
       if(!visible){notifyPage(port,"alerts:busy");return;}
       MessageService.enable(Launcher.this,text.substring("alerts:start:".length()));
       notifyPage(port,"alerts:ok");
      }else if("alerts:stop".equals(text)){
       MessageService.disable(Launcher.this);notifyPage(port,"alerts:ok");
      }else if("alerts:ringtone".equals(text)||"alerts:messages".equals(text)){
       if(!visible||!hasWindowFocus()){notifyPage(port,"alerts:busy");return;}
       Launcher.this.startActivityForResult(MessageService.soundSettings(Launcher.this,"alerts:ringtone".equals(text)),107);
       notifyPage(port,"alerts:ok");
      }else if("alerts:delivery".equals(text)&&Build.VERSION.SDK_INT>=26){
       if(!visible||!hasWindowFocus()){notifyPage(port,"alerts:busy");return;}
       Launcher.this.startActivityForResult(MessageService.deliverySettings(Launcher.this),107);
       notifyPage(port,"alerts:ok");
      }else if("alerts:languages".equals(text)){
       if(!visible||!hasWindowFocus()){notifyPage(port,"alerts:busy");return;}
       boolean opened=Build.VERSION.SDK_INT>=31&&DeviceTranslation.settings(Launcher.this);
       notifyPage(port,opened?"alerts:ok":"alerts:failed");
      }else if("alerts:settings".equals(text)){
       Intent settings=Build.VERSION.SDK_INT>=26
        ?new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName())
        :new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()));
       Launcher.this.startActivityForResult(settings,105);
       notifyPage(port,"alerts:ok");
      }
     }catch(RuntimeException e){permissionPort=null;notifyPage(port,"alerts:failed");}
     return;
    }
    if(text.matches("bars:[0-9a-f]{6}:[0-9a-f]{6}")){
     edgeColors(Color.parseColor("#"+text.substring(5,11)),Color.parseColor("#"+text.substring(12)));
     return;
    }
    if(text.startsWith("album:")){
     if(Build.VERSION.SDK_INT<29||!visible||choosingDestination||chooser!=null||text.length()>340){
      notifyPage(port,"error");return;
     }
     io.execute(()->{
      try{
       if(stream!=null)throw new IOException();
       beginMedia(text);
       notifyPage(port,"next");
      }catch(Exception e){closeStream();notifyPage(port,"error");}
     });
     return;
    }
    if(text.startsWith("save:")&&!choosingDestination&&chooser==null){
     String file=text.substring(5).replaceAll("[^A-Za-z0-9_. -]","_");
     if(file.isEmpty()||file.length()>150)file="Heshlynk-file";
     Intent choose=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
      .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,file);
     choosingDestination=true;
     try{startActivityForResult(choose,SAVE);}
     catch(ActivityNotFoundException e){choosingDestination=false;notifyPage(port,"error");}
     return;
    }
    io.execute(()->{
     if(stream==null)return;
     try{
      if("finish".equals(text)){
       stream.close();stream=null;
       if(pendingMedia!=null){
        if(remaining!=0)throw new IOException();
        ContentValues ready=new ContentValues();
        ready.put(MediaStore.MediaColumns.IS_PENDING,0);
        if(getContentResolver().update(pendingMedia,ready,null,null)!=1)throw new IOException();
        pendingMedia=null;pendingType=null;
       }
       notifyPage(port,"done");
      }else if(text.startsWith("chunk:")&&text.length()<=65542){
       byte[] bytes=Base64.decode(text.substring(6),Base64.NO_WRAP);
       if(pendingMedia!=null){
        if(bytes.length<1||bytes.length>remaining)throw new IOException();
        if(pendingType!=null&&!matchesFile(pendingType,bytes))throw new IOException();
        pendingType=null;remaining-=bytes.length;
       }
       stream.write(bytes);notifyPage(port,"next");
      }else{closeStream();notifyPage(port,"error");}
     }catch(Exception e){closeStream();notifyPage(port,"error");}
    });
   }
  });
  web.postWebMessage(new WebMessage("heshlynk-files",new WebMessagePort[]{ports[1]}),Uri.parse(HOME));
  if(Build.VERSION.SDK_INT>=29)notifyPage(channel,"album:ready");
  deliverAnswer();
 }
 private void deliverAnswer(){
  if(channel==null||!inside()||!visible)return;
  String id=AnswerActivity.take();
  if(id!=null)notifyPage(channel,"answer:"+id);
  ShareActivity.deliver(client);
  String photos=client.take();
  if(photos!=null)notifyPage(channel,photos);
 }
 private void notifyPage(WebMessagePort target,String text){
  runOnUiThread(()->{if(target!=null&&target==channel)target.postMessage(new WebMessage(text));});
 }
 // Never accept a filesystem path, content URI or arbitrary MIME from the page.
 // Pending rows stay invisible until the exact announced length has arrived.
 private void beginMedia(String text)throws IOException{
  if(Build.VERSION.SDK_INT<29)throw new IOException();
  String[] job=text.split(":",4);
  if(job.length!=4)throw new IOException();
  String ext=job[1],mime;
  switch(ext){
   case "jpg":mime="image/jpeg";break;
   case "png":mime="image/png";break;
   case "webp":mime="image/webp";break;
   case "gif":mime="image/gif";break;
   case "bmp":mime="image/bmp";break;
   case "avif":mime="image/avif";break;
   case "mp4":mime="video/mp4";break;
   case "webm":mime="video/webm";break;
   case "pdf":mime="application/pdf";break;
   case "txt":mime="text/plain";break;
   case "docx":mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document";break;
   case "xlsx":mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";break;
   case "pptx":mime="application/vnd.openxmlformats-officedocument.presentationml.presentation";break;
   case "zip":mime="application/zip";break;
   default:throw new IOException();
  }
  remaining=Long.parseLong(job[2]);
  if(remaining<1||remaining>500L*1024*1024)throw new IOException();
  String stem=job[3].replaceFirst("\\.[^.]*$","").replaceAll("[^\\p{L}\\p{M}\\p{N}_ -]","_").trim();
  if(stem.isEmpty()||stem.length()>100)stem="Heshlynk";
  boolean image=mime.startsWith("image/"),video=mime.startsWith("video/");
  String folder=image?Environment.DIRECTORY_PICTURES:video?Environment.DIRECTORY_MOVIES:Environment.DIRECTORY_DOWNLOADS;
  Uri dest=image?MediaStore.Images.Media.EXTERNAL_CONTENT_URI:video?MediaStore.Video.Media.EXTERNAL_CONTENT_URI:MediaStore.Downloads.EXTERNAL_CONTENT_URI;
  ContentValues row=new ContentValues();
  row.put(MediaStore.MediaColumns.DISPLAY_NAME,stem+"."+ext);
  row.put(MediaStore.MediaColumns.MIME_TYPE,mime);
  row.put(MediaStore.MediaColumns.RELATIVE_PATH,folder+"/Heshlynk/");
  row.put(MediaStore.MediaColumns.IS_PENDING,1);
  pendingType=ext;
  pendingMedia=getContentResolver().insert(dest,row);
  if(pendingMedia==null)throw new IOException();
  stream=getContentResolver().openOutputStream(pendingMedia,"w");
  if(stream==null)throw new IOException();
 }
 private boolean matchesFile(String type,byte[] bytes){
  String prefix=new String(bytes,0,Math.min(16,bytes.length),java.nio.charset.StandardCharsets.ISO_8859_1);
  switch(type){
   case "jpg":return prefix.startsWith("\u00ff\u00d8\u00ff");
   case "png":return prefix.startsWith("\u0089PNG\r\n\u001a\n");
   case "webp":return prefix.startsWith("RIFF")&&prefix.startsWith("WEBP",8);
   case "gif":return prefix.startsWith("GIF87a")||prefix.startsWith("GIF89a");
   case "bmp":return prefix.startsWith("BM");
   case "avif":return prefix.startsWith("ftypavi",4);
   case "mp4":return prefix.startsWith("ftyp",4);
   case "webm":return prefix.startsWith("\u001aE\u00df\u00a3");
   case "pdf":return prefix.startsWith("%PDF-");
   case "txt":return !prefix.contains("\0");
   default:return prefix.startsWith("PK\003\004")||prefix.startsWith("PK\005\006");
  }
 }
 private void closeStream(){
  try{if(stream!=null)stream.close();}catch(Exception ignored){}stream=null;
  if(pendingMedia!=null)try{getContentResolver().delete(pendingMedia,null,null);}catch(Exception ignored){}
  pendingMedia=null;pendingType=null;remaining=0;
 }
 // Use the same system-selected sound as the incoming call notification.
 // The page can request playback but cannot choose a URI or read the sound.
 private final Handler toneTimer=new Handler(Looper.getMainLooper());
 private final ExecutorService audio=Executors.newSingleThreadExecutor();
 private final Runnable expireTone=this::stopTone;
 private volatile int toneGeneration;
 private android.media.Ringtone tone;
 private void stopTone(){
  ++toneGeneration;toneTimer.removeCallbacks(expireTone);
  if(!audio.isShutdown())audio.execute(()->{
   if(tone!=null){try{tone.stop();}catch(RuntimeException ignored){}tone=null;}
  });
 }
 private void ringTone(){
  if(!visible||audio.isShutdown())return;
  toneTimer.removeCallbacks(expireTone);toneTimer.postDelayed(expireTone,7000);
  int generation=toneGeneration;
  audio.execute(()->{
   if(!visible||generation!=toneGeneration)return;
   try{
    if(tone!=null&&tone.isPlaying())return;
    if(tone==null)tone=MessageService.incomingTone(this);
    if(tone!=null&&visible&&generation==toneGeneration)tone.play();
   }catch(RuntimeException ignored){tone=null;}
  });
 }
 private CallAudio routes;
 private boolean live,videoCall,started;
 private String waitingCall;
 private String retryAudio;
 private void beginCall(boolean video){
  if(!visible){waitingCall=video?"video":"voice";return;}
  if(live||!inside()||checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED||
   (video&&checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED))return;
  live=true;videoCall=video;
  try{
   Intent i=new Intent(this,CallService.class).putExtra("video",video);
   if(Build.VERSION.SDK_INT>=26)startForegroundService(i);else startService(i);
   started=true;
  }catch(RuntimeException e){toast("Keep Heshlynk open for this call.");}
  try{routes=new CallAudio(this,video);}catch(RuntimeException ignored){}
 }
 private boolean canPip(){
  return Build.VERSION.SDK_INT>=26&&getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
 }
 private boolean connectedVideo,waitingVideoConnected;
 private void autoPip(boolean on){
  connectedVideo=on;
  if(Build.VERSION.SDK_INT>=31&&canPip())try{
   setPictureInPictureParams(new android.app.PictureInPictureParams.Builder().setAutoEnterEnabled(on)
    .setAspectRatio(new android.util.Rational(3,4)).build());
  }catch(RuntimeException ignored){}
 }
 @Override protected void onUserLeaveHint(){
  super.onUserLeaveHint();
  if(connectedVideo&&canPip()&&Build.VERSION.SDK_INT<31&&inside())try{
   enterPictureInPictureMode(new android.app.PictureInPictureParams.Builder().setAspectRatio(new android.util.Rational(3,4)).build());
  }catch(RuntimeException ignored){}
 }
 @Override public void onPictureInPictureModeChanged(boolean on,android.content.res.Configuration config){
  super.onPictureInPictureModeChanged(on,config);
  if(inside())notifyPage(channel,on&&live?"pip:on":"pip:off");
 }
 private void endCall(){
  waitingCall=null;waitingVideoConnected=false;
  if(connectedVideo)autoPip(false);
  if(!live)return;
  live=false;retryAudio=null;
  if(started){stopService(new Intent(this,CallService.class));started=false;}
  if(routes!=null){routes.close();routes=null;}
  if(canPip()&&isInPictureInPictureMode())moveTaskToBack(true);
  if(!visible&&web!=null)web.onPause();
 }
 private void route(String command,boolean ask){
  if(!inside()||channel==null||!command.matches("audio:[0-9]{1,9}:(list|reset|[0-9]{1,10})"))return;
  String[] parts=command.split(":");
  String prefix="audio:"+parts[1]+":";
  WebMessagePort port=channel;
  if("reset".equals(parts[2])){
   retryAudio=null;
   if(routes!=null){routes.close();routes=null;}
   notifyPage(port,prefix+"ok");return;
  }
  if(routes==null||!live||(!visible&&ask)){notifyPage(port,prefix+"error");return;}
  try{
   if("list".equals(parts[2]))notifyPage(port,prefix+routes.list());
   else routes.select(parts[2],ok->{if(inside()&&channel==port)notifyPage(port,prefix+(ok?"ok":"error"));});
   return;
  }catch(SecurityException denied){
   if(ask&&Build.VERSION.SDK_INT>=31&&visible&&hasWindowFocus()&&retryAudio==null&&!requesting&&
     checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)!=PackageManager.PERMISSION_GRANTED){
    retryAudio=command;
    requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT},108);return;
   }
  }catch(RuntimeException ignored){}
  notifyPage(port,prefix+"error");
 }
 private void disconnect(){
  if(relayFull){relayFull=false;relayBars(false);}
  if(cancelTranslation!=null)cancelTranslation.run();
  endCall();
  stopTone();
  permissionPort=null;
  if(channel!=null){channel.close();channel=null;}
  if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}
  if(capture!=null){capture.deny();capture=null;}
  choosingDestination=false;
  io.execute(this::closeStream);
 }
 private void back(){
  if(!inside()||error.getVisibility()==View.VISIBLE){moveTaskToBack(true);return;}
  web.evaluateJavascript("typeof window.heshlynkBack==='function' && window.heshlynkBack()",handled->{
   if(!"true".equals(handled)&&!isDestroyed())moveTaskToBack(true);
  });
 }
 @Override public void onBackPressed(){back();}
 @Override protected void onPause(){if(relayFull)relayBars(false);if(foreground==this)foreground=null;visible=false;stopTone();if(web!=null&&!live)web.onPause();super.onPause();}
 @Override protected void onResume(){super.onResume();foreground=this;visible=true;if(relayFull&&channel!=null&&inside())relayBars(true);MessageService.clearMessages(this);MessageService.resume(this);if(web!=null)web.onResume();
  if(waitingCall!=null){boolean video="video".equals(waitingCall);waitingCall=null;beginCall(video);
   if(waitingVideoConnected&&live&&videoCall)autoPip(true);
   waitingVideoConnected=false;}
  deliverAnswer();
 }
 @Override protected void onDestroy(){
  if(client!=null)client.clear();
  disconnect();audio.shutdown();io.shutdown();
  if(web!=null){root.removeView(web);web.destroy();web=null;}
  super.onDestroy();
 }
}
