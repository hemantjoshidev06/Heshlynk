package app.heshlynk.messenger;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.lang.ref.WeakReference;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

// A non-exported screen launched by Settings. The WebView cannot supply a
// URL, package, filename or version. Android always owns the final consent.
public final class UpdateActivity extends Activity {
 private static final int SOURCES=71;
 private static final String RESULT="app.heshlynk.messenger.INSTALL_RESULT";
 private static WeakReference<UpdateActivity> active=new WeakReference<>(null);
 private final ExecutorService jobs=Executors.newSingleThreadExecutor();
 private volatile boolean cancelled;
 private volatile int session=-1;
 private TextView detail;
 private ProgressBar spinner;
 private Button action,cancel;
 private File apk;
 private long size;
 private String version;
 private boolean foreground;
 private Intent confirmation;
 private PackageInstaller installer(){return getPackageManager().getPackageInstaller();}
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  active=new WeakReference<>(this);
  setFinishOnTouchOutside(false);
  LinearLayout box=new LinearLayout(this);
  box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(24),dp(24),dp(24),dp(12));
  TextView title=new TextView(this);title.setText(Launcher.ui(this,"Update Heshlynk","Perbarui Heshlynk"));title.setTextSize(21);title.setTextColor(0xff063d39);
  detail=new TextView(this);detail.setTextSize(16);detail.setPadding(0,dp(14),0,dp(14));detail.setText(Launcher.ui(this,"Checking the latest release…","Memeriksa versi terbaru…"));
  spinner=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);spinner.setIndeterminate(true);
  action=new Button(this);action.setVisibility(View.GONE);
  cancel=new Button(this);cancel.setText(Launcher.ui(this,"Cancel","Batal"));cancel.setOnClickListener(v->finish());
  box.addView(title);box.addView(detail);box.addView(spinner);box.addView(action);box.addView(cancel);
  setContentView(box);
  getWindow().setLayout(Math.min(dp(400),getResources().getDisplayMetrics().widthPixels-dp(24)),WindowManager.LayoutParams.WRAP_CONTENT);
  jobs.execute(this::download);
 }
 private void show(String text){
  runOnUiThread(()->{if(!cancelled)detail.setText(text);});
 }
 private void done(String text){
  runOnUiThread(()->{
   if(cancelled)return;
   detail.setText(text);action.setVisibility(View.GONE);spinner.setVisibility(View.GONE);cancel.setText(Launcher.ui(this,"Close","Tutup"));
  });
 }
 private HttpsURLConnection connect(String path)throws IOException{
  HttpsURLConnection c=(HttpsURLConnection)new URL(Launcher.HOME+path).openConnection();
  c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setConnectTimeout(12000);c.setReadTimeout(25000);
  try{
   if(c.getResponseCode()!=200)throw new IOException("Unavailable");
   return c;
  }catch(IOException e){c.disconnect();throw e;}
 }
 private JSONObject release()throws Exception{
  HttpsURLConnection c=connect("release.json");
  try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
   byte[] buf=new byte[1024];int n;
   while((n=in.read(buf))!=-1){if(out.size()+n>4096)throw new IOException();out.write(buf,0,n);}
   return new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8)).getJSONObject("android");
  }finally{c.disconnect();}
 }
 private static long code(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
 private static Signature[] signers(PackageInfo p){
  return Build.VERSION.SDK_INT>=28?p.signingInfo.getApkContentsSigners():p.signatures;
 }
 private void download(){
  try{
   JSONObject latest=release();
   int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
   PackageManager pm=getPackageManager();
   PackageInfo installed=pm.getPackageInfo(getPackageName(),flags);
   long next=latest.getLong("code");
   if(next<=code(installed)){done(Launcher.ui(this,"Heshlynk is already up to date.","Heshlynk sudah versi terbaru."));return;}
   version=latest.getString("version");size=latest.getLong("bytes");
   if(!version.matches("[0-9.]{1,24}")||size<=0||size>ReleaseFile.MAX_BYTES)throw new SecurityException();
   if(cancelled)return;
   show(Launcher.ui(this,"Downloading Heshlynk ","Mengunduh Heshlynk ")+version+"…");
   apk=File.createTempFile("heshlynk-update-",".apk",getCacheDir());
   HttpsURLConnection c=connect("Heshlynk.apk?v="+next);
   try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(apk)){
    ReleaseFile.copy(in,out,size,latest.getString("sha256"));out.getFD().sync();
   }finally{c.disconnect();}
   if(cancelled)return;
   show(Launcher.ui(this,"Checking the app signature…","Memeriksa tanda tangan aplikasi…"));
   PackageInfo archive=pm.getPackageArchiveInfo(apk.getAbsolutePath(),flags);
   if(archive==null||!getPackageName().equals(archive.packageName)||next!=code(archive)
       ||!version.equals(archive.versionName)||signers(installed)==null||signers(installed).length!=1
       ||!Arrays.equals(signers(installed),signers(archive)))throw new SecurityException();
   runOnUiThread(this::verified);
  }catch(SecurityException e){done(Launcher.ui(this,"This file does not match the signed Heshlynk release. The update was stopped.","Berkas tidak cocok dengan rilis resmi Heshlynk. Pembaruan dihentikan."));}
   catch(Exception e){done(Launcher.ui(this,"Could not download or verify the update. Check your connection and try again.","Gagal mengunduh atau memverifikasi pembaruan. Periksa koneksi dan coba lagi."));}
   finally{if(cancelled)discard();}
 }
 private void verified(){
  if(cancelled||isFinishing())return;
  if(Build.VERSION.SDK_INT>=26&&!getPackageManager().canRequestPackageInstalls()){
   spinner.setVisibility(View.GONE);
   detail.setText(Launcher.ui(this,"Android needs permission for Heshlynk to request an update. Review the setting, then return here to continue.","Android memerlukan izin untuk memperbarui Heshlynk. Periksa pengaturan lalu kembali ke sini."));
   action.setText(Launcher.ui(this,"Review Android permission","Periksa izin Android"));action.setVisibility(View.VISIBLE);
   action.setOnClickListener(v->{
    try{startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())),SOURCES);}
    catch(RuntimeException e){done(Launcher.ui(this,"This device does not allow updates from Heshlynk.","Perangkat tidak mengizinkan pembaruan dari Heshlynk."));}
   });
   return;
  }
  action.setVisibility(View.GONE);spinner.setVisibility(View.VISIBLE);
  detail.setText(Launcher.ui(this,"Verified Heshlynk ","Heshlynk terverifikasi ")+version+Launcher.ui(this,". Waiting for Android confirmation…",". Menunggu konfirmasi Android…"));
  jobs.execute(this::install);
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request!=SOURCES||cancelled)return;
  if(Build.VERSION.SDK_INT>=26&&!getPackageManager().canRequestPackageInstalls()){
   done(Launcher.ui(this,"Permission was not granted. Your current version is unchanged.","Izin tidak diberikan. Versi saat ini tetap sama."));return;
  }
  verified();
 }
 private void install(){
  try{
   PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
   params.setAppPackageName(getPackageName());params.setSize(size);
   if(Build.VERSION.SDK_INT>=31)params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
   session=installer().createSession(params);
   try(PackageInstaller.Session job=installer().openSession(session)){
    try(InputStream in=new FileInputStream(apk);OutputStream out=job.openWrite("base.apk",0,size)){
     byte[] buf=new byte[16384];int n;
     while((n=in.read(buf))!=-1){if(cancelled)throw new InterruptedIOException();out.write(buf,0,n);}
     job.fsync(out);
    }
    discard();
    if(cancelled)throw new InterruptedIOException();
    Intent callback=new Intent(this,Result.class).setAction(RESULT);
    int flags=PendingIntent.FLAG_UPDATE_CURRENT;
    // PackageInstaller fills in the status and confirmation intent.
    if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
    PendingIntent pending=PendingIntent.getBroadcast(this,session,callback,flags);
    job.commit(pending.getIntentSender());
   }
  }catch(Exception e){abandon();done(Launcher.ui(this,"Android could not start this update. Check available space and try again.","Pembaruan gagal dimulai. Periksa ruang penyimpanan dan coba lagi."));}
  finally{discard();}
 }
 public static final class Result extends BroadcastReceiver {
  @Override public void onReceive(Context c,Intent intent){
   UpdateActivity screen=active.get();
   int id=intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1);
   if(!RESULT.equals(intent.getAction())||id<0||screen==null||screen.cancelled||id!=screen.session)return;
   int status=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
   if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
    screen.confirmation=intent.getParcelableExtra(Intent.EXTRA_INTENT);
    if(screen.confirmation==null){screen.done(Launcher.ui(screen,"Android did not return a confirmation screen.","Android tidak menampilkan konfirmasi."));return;}
    screen.confirm();
   }else{
    screen.session=-1;
    screen.done(status==PackageInstaller.STATUS_SUCCESS?Launcher.ui(screen,"Update installed. Reopen Heshlynk.","Pembaruan terpasang. Buka ulang Heshlynk."):status==PackageInstaller.STATUS_FAILURE_ABORTED?Launcher.ui(screen,"Update canceled. Your current version is unchanged.","Pembaruan dibatalkan. Versi saat ini tetap sama."):Launcher.ui(screen,"Android could not complete the installation. Check available space and try again.","Pemasangan gagal. Periksa penyimpanan dan coba lagi."));
   }
  }
 }
 private void confirm(){
  if(!foreground||confirmation==null||isFinishing())return;
  Intent intent=confirmation;confirmation=null;
  try{startActivity(intent);}catch(RuntimeException e){done(Launcher.ui(this,"Android could not open the installer.","Android tidak bisa membuka pemasang."));}
 }
 @Override public void onResume(){super.onResume();foreground=true;confirm();}
 @Override public void onPause(){foreground=false;super.onPause();}
 private void discard(){if(apk!=null)apk.delete();}
 private void abandon(){
  int id=session;session=-1;
  if(id>=0)try{installer().abandonSession(id);}catch(RuntimeException ignored){}
 }
 @Override public void onDestroy(){
  cancelled=true;
  if(active.get()==this)active.clear();
  jobs.shutdownNow();abandon();discard();super.onDestroy();
 }
}
