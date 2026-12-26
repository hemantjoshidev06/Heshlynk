(()=>{
 const $=id=>document.getElementById(id),enable=$('enable');
 const [ticket,pub]=location.hash.slice(1).split('.');
 history.replaceState(null,'',location.pathname);
 function finish(setup){
  $('title').textContent=setup?'Alerts are connected':'Open your inbox';
  $('note').textContent=setup?'Return to Heshlynk and tap Send test alert to check your setup.':'Open Heshlynk to check your private messages and calls.';
  $('details').textContent='Open Android app works with Heshlynk 1.6 and later. On older versions, return using the Heshlynk icon.';
  enable.hidden=true;$('result').textContent='';$('launch').hidden=false;$('browser').hidden=false;
 }
 if(!ticket)return finish(false);
 if(!/^[a-zA-Z0-9_-]{43}$/.test(ticket)||!/^[a-zA-Z0-9_-]{87}$/.test(pub||'')){
  enable.hidden=true;$('result').textContent='Open Settings → Notifications in Heshlynk to start again.';return;
 }
 enable.onclick=async()=>{
  enable.disabled=true;$('result').textContent='Connecting…';
  try{
   const subscription=await self.heshAlerts.registerAlerts(pub);
   const r=await fetch('/api',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op:'linkAlerts',ticket,...subscription}),signal:AbortSignal.timeout(16000)});
   const result=await r.json();
   if(!r.ok||!result.linked)throw Error(result.error||'Open Notifications in Heshlynk to reconnect.');
   finish(true);
  }catch(e){
   $('result').textContent=e.message||'Setup failed. Check your connection and retry.';enable.disabled=false;
  }
 };
})();
