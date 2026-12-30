package app.heshlynk.messenger;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Process;
import android.os.SystemClock;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONObject;

// Serve packaged resources at the existing HTTPS origin so IndexedDB, CSP
// and the scoped native bridge keep their original security boundaries.
final class BundledClient {
 private final Context app;
 private final Map<String,String> headers=new HashMap<>();
 private final Map<String,Uri> photos=new ConcurrentHashMap<>();
 private volatile long expires;
 private String event;
 final boolean bundled;
 BundledClient(Context context){
  app=context.getApplicationContext();
  boolean modern=true;
  try{modern=app.getPackageManager().getPackageInfo(app.getPackageName(),0).versionCode>=32;}
  catch(PackageManager.NameNotFoundException ignored){}
  bundled=modern;
  if(!bundled)return;
  try(BufferedReader in=new BufferedReader(new InputStreamReader(app.getAssets().open("client/headers.json"),"UTF-8"))){
   JSONObject obj=new JSONObject(in.readLine());
   for(Iterator<String> it=obj.keys();it.hasNext();){
    String key=it.next();headers.put(key,obj.getString(key));
   }
  }catch(Exception ignored){headers.clear();}
 }
 private static WebResourceResponse denied(){
  return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
    Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
 }
 WebResourceResponse intercept(WebResourceRequest r){
  if(!bundled||!"GET".equals(r.getMethod()))return null;
  Uri u=r.getUrl();
  if(!"https".equals(u.getScheme())||!Launcher.HOME.equals("https://"+u.getEncodedAuthority()+"/"))return null;
  String path=u.getEncodedPath();
  if(path==null)return null;
  if(path.startsWith("/_photo/"))return r.isForMainFrame()?denied():openPhoto(path.substring(8));
  if(path.equals("/")||path.isEmpty())path="/index.html";
  boolean local=path.startsWith("/_local/");
  String name=path.substring(local?8:1);
  if(!name.matches("[a-zA-Z0-9_-]+\\.(html|js|css|svg|png|woff2|webmanifest)")||name.equals("sw.js"))return local?denied():null;
  if(!headers.containsKey("Content-Security-Policy"))return denied();
  String type;
  switch(name.substring(name.lastIndexOf('.')+1)){
   case "html":type="text/html";break;
   case "css":type="text/css";break;
   case "svg":type="image/svg+xml";break;
   case "png":type="image/png";break;
   case "woff2":type="font/woff2";break;
   case "webmanifest":type="application/manifest+json";break;
   default:type="application/javascript";
  }
  try{
   return new WebResourceResponse(type,type.startsWith("font")||type.startsWith("image")?null:"UTF-8",
     200,"OK",new HashMap<>(headers),app.getAssets().open("client/"+name));
  }catch(IOException e){return denied();}
 }
 // Only OS-granted inbound streams are accepted. The page never supplies
 // a URI or filename. Each opaque ticket is short lived and single use.
 void receive(Intent intent){
  if(!bundled||intent==null)return;
  String a=intent.getAction();
  if(!Intent.ACTION_SEND.equals(a)&&!Intent.ACTION_SEND_MULTIPLE.equals(a))return;
  clear();
  if((intent.getFlags()&Intent.FLAG_GRANT_READ_URI_PERMISSION)==0)return;
  try{
   ArrayList<Uri> list=new ArrayList<>();
   if(Intent.ACTION_SEND_MULTIPLE.equals(a))list=intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
   else list.add((Uri)intent.getParcelableExtra(Intent.EXTRA_STREAM));
   if(list==null||list.isEmpty()||list.size()>10)return;
   StringBuilder names=new StringBuilder();
   for(Uri u:list){
    if(u==null||!"content".equals(u.getScheme())||u.getAuthority()==null||u.getUserInfo()!=null||
       app.checkUriPermission(u,Process.myPid(),Process.myUid(),Intent.FLAG_GRANT_READ_URI_PERMISSION)!=PackageManager.PERMISSION_GRANTED)continue;
    String token=UUID.randomUUID().toString();
    photos.put(token,u);if(names.length()>0)names.append(',');names.append(token);
   }
   expires=SystemClock.elapsedRealtime()+300000;
   if(names.length()>0)event="photos:"+names;
  }catch(RuntimeException ignored){clear();}
 }
 Collection<Uri> grants(){return photos.values();}
 void adopt(BundledClient received){
  clear();photos.putAll(received.photos);expires=received.expires;event=received.event;
 }
 String take(){String msg=event;event=null;return msg;}
 void clear(){photos.clear();event=null;expires=0;}
 private WebResourceResponse openPhoto(String key){
  Uri uri=photos.remove(key);
  if(uri==null||SystemClock.elapsedRealtime()>=expires)return denied();
  BufferedInputStream input=null;
  try{
   InputStream source=app.getContentResolver().openInputStream(uri);
   if(source==null)return denied();
   input=new BufferedInputStream(source);
   input.mark(32);
   byte[] b=new byte[12];new DataInputStream(input).readFully(b);input.reset();
   String mime=null;
   if((b[0]&255)==255&&(b[1]&255)==216&&(b[2]&255)==255)mime="image/jpeg";
   else if((b[0]&255)==137&&b[1]=='P'&&b[2]=='N'&&b[3]=='G')mime="image/png";
   else if(b[0]=='R'&&b[1]=='I'&&b[2]=='F'&&b[3]=='F'&&b[8]=='W'&&b[9]=='E'&&b[10]=='B'&&b[11]=='P')mime="image/webp";
   else if(b[0]=='G'&&b[1]=='I'&&b[2]=='F'&&b[3]=='8')mime="image/gif";
   if(mime!=null)return new WebResourceResponse(mime,null,200,"OK",new HashMap<>(headers),input);
  }catch(IOException|RuntimeException ignored){}
  if(input!=null)try{input.close();}catch(IOException ignored){}
  return denied();
 }
}
