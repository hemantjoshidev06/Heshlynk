package app.heshlynk.messenger;
import java.io.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;

public final class ReleaseFileTest {
 private static byte[] verify(byte[] file,long n,String digest)throws Exception{
  ByteArrayOutputStream out=new ByteArrayOutputStream();
  ReleaseFile.copy(new ByteArrayInputStream(file),out,n,digest);
  return out.toByteArray();
 }
 private static void reject(byte[] file,long n,String digest)throws Exception{
  try{verify(file,n,digest);throw new AssertionError("Unexpected success");}
  catch(IOException|SecurityException expected){}
 }
 public static void main(String[] args)throws Exception{
  byte[] file=Files.readAllBytes(Paths.get(args[0]));
  String digest=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file));
  if(!Arrays.equals(file,verify(file,file.length,digest)))throw new AssertionError("Wrong bytes");
  reject(file,file.length+1,digest);
  reject(file,file.length-1,digest);
  reject(file,ReleaseFile.MAX_BYTES+1,digest);
  reject(file,file.length,"invalid");
  file[file.length/2]^=1;
  reject(file,file.length,digest);
  System.out.println("Signed APK copied exactly. Truncated, oversized, malformed and altered downloads rejected.");
 }
}
