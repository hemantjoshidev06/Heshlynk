// One authenticated receive-only stream per visible session. Hints never carry chat data.
export function liveUpdates({token,enabled,wake,request=fetch}){
 let controller,retry,watchdog,burst,last=0,failures=0,available=false;
 function stop(){
  clearTimeout(retry);clearTimeout(watchdog);clearTimeout(burst);
  retry=null;burst=null;last=0;controller?.abort();controller=null;
 }
 function signal(){
  if(!burst)burst=setTimeout(()=>{burst=null;if(enabled())wake()},75);
 }
 function start(supported=available){
  available=supported;
  if(!available||!enabled()||!token()){stop();return}
  if(controller||retry)return;
  const current=controller=new AbortController();
  function deadline(ms){clearTimeout(watchdog);watchdog=setTimeout(()=>current.abort(),ms)}
  async function listen(){
   deadline(12000);
   const r=await request('/api',{method:'POST',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json',Authorization:token()},
    body:'{"op":"watch"}',signal:current.signal});
   if(!r.ok||!r.body)return;
   const reader=r.body.getReader(),decoder=new TextDecoder();
   let buffer='';
   try{
    while(controller===current){
     const {done,value}=await reader.read();
     if(done||controller!==current)break;
     const lines=(buffer+decoder.decode(value,{stream:true})).split('\n');
     buffer=lines.pop();if(buffer.length>16)return;
     for(const line of lines){
      if(!['ready','w','.'].includes(line))return;
      last=Date.now();deadline(38000);
      if(line!=='.')signal();
      if(line==='.')failures=0;
     }
    }
   }finally{await reader.cancel().catch(()=>{})}
  }
  listen().catch(()=>{}).finally(()=>{
   if(controller!==current)return;
   const connected=!!last;
   last=0;controller=null;clearTimeout(watchdog);
   if(enabled()){
    if(connected)signal();
    retry=setTimeout(()=>{retry=null;start()},Math.min(60000,1000*2**Math.min(6,failures++))+Math.random()*900);
   }
  });
 }
 return {start,stop(){stop();available=false},healthy:()=>!!last&&Date.now()-last<38000};
}
