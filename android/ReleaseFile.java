package app.heshlynk.messenger;

import java.io.*;
import java.security.MessageDigest;
import java.util.Locale;

// Keep size and digest validation independent of Android for release tests.
final class ReleaseFile {
 static final long MAX_BYTES=64L*1024*1024;
 static void copy(InputStream in,OutputStream out,long length,String expected)throws Exception{
  if(length<1||length>MAX_BYTES||!expected.matches("[0-9a-f]{64}"))throw new IOException("Bad release metadata");
  MessageDigest digest=MessageDigest.getInstance("SHA-256");
  long size=0;byte[] bytes=new byte[16384];int n;
  while((n=in.read(bytes))!=-1){
   if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();
   size+=n;
   if(size>length)throw new IOException("Oversize download");
   digest.update(bytes,0,n);out.write(bytes,0,n);
  }
  if(size!=length)throw new EOFException("Incomplete download");
  StringBuilder hex=new StringBuilder();
  for(byte b:digest.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
  if(!expected.equals(hex.toString()))throw new SecurityException("Release digest mismatch");
 }
}
