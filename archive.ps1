param([string]$Verify,[string]$Restore,[string]$Destination,[switch]$IfDue)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$homeDir=$PSScriptRoot
$node=Join-Path $homeDir 'runtime\node.exe'
$wrangler=Join-Path $homeDir 'deploy\node_modules\wrangler\bin\wrangler.js'
$check=Join-Path $homeDir 'archive-check.mjs'
$bin=Join-Path $homeDir 'backups'
$null=New-Item -ItemType Directory -Path $bin -Force
$env:WRANGLER_SEND_METRICS='false'
$env:WRANGLER_HIDE_BANNER='true'
$env:CLOUDFLARE_ACCOUNT_ID=([IO.File]::ReadAllText((Join-Path $homeDir 'account.txt'))).Trim()
$env:Path=(Join-Path $homeDir 'runtime')+';'+$env:Path
$env:WRANGLER_LOG='error'
$env:WRANGLER_LOG_SANITIZE='true'
$stamp=[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')
$token=[guid]::NewGuid().ToString('N')
$sql=Join-Path $bin "$token.sql"
$db=Join-Path $bin "$token.sqlite"
$test=Join-Path $bin "$token.check.sqlite"
$part=Join-Path $bin "$token.part"
function Test-HeshlynkArchive([string]$source) {
 $data=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($source),$null,'CurrentUser')
 [IO.File]::WriteAllBytes($test,$data)
 & $node $check $test
 if($LASTEXITCODE -ne 0){throw 'Failed to reopen archive.'}
}
Push-Location -LiteralPath $homeDir
try{
 if($Verify){Test-HeshlynkArchive $Verify;return}
 if($Restore){
  if(!$Destination -or !( [IO.Path]::IsPathRooted($Destination)) -or (Test-Path -LiteralPath $Destination)){throw 'Choose an unused absolute destination.'}
  Test-HeshlynkArchive $Restore
  [IO.File]::Copy($test,$Destination,$false);return
 }
 $previous=Get-ChildItem -LiteralPath $bin -File -Filter 'Heshlynk-*.sqlite.dpapi'|Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
 if($IfDue -and $previous -and $previous.LastWriteTimeUtc -gt [DateTime]::UtcNow.AddHours(-22)){return}
 & $node $wrangler d1 export heshlynk --remote --config (Join-Path $homeDir 'worker\api.toml') --output $sql
 if($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $sql)){throw 'Cloudflare export unavailable. Previous archives kept.'}
 & $node $check $db $sql
 if($LASTEXITCODE -ne 0){throw 'Could not verify SQLite export.'}
 $encrypted=[Security.Cryptography.ProtectedData]::Protect([IO.File]::ReadAllBytes($db),$null,'CurrentUser')
 [IO.File]::WriteAllBytes($part,$encrypted)
 Test-HeshlynkArchive $part
 # Preserve the initial archive separately. Rotate only these generated slots.
 $slots=0..6 | ForEach-Object { Join-Path $bin "Heshlynk-daily-$_.sqlite.dpapi" }
 $dest=$slots | Where-Object {!(Test-Path -LiteralPath $_)} | Select-Object -First 1
 if(!$dest){$dest=($slots | ForEach-Object {Get-Item -LiteralPath $_} | Sort-Object LastWriteTimeUtc |Select-Object -First 1).FullName}
 if(Test-Path -LiteralPath $dest){[IO.File]::Move($part,$dest,$true)}
 else{[IO.File]::Move($part,$dest)}
 [IO.File]::WriteAllText((Join-Path $bin 'status.txt'),"Verified $stamp UTC")
 Write-Output "Saved $dest"
 # The scheduled task stays unattended. A portable copy needs a fresh passphrase.
 if($env:HESHLYNK_BACKUP_COPY_DIR -and !$IfDue){
  try{
   & $node (Join-Path $homeDir 'portable-backup.mjs') create $test
   if($LASTEXITCODE -ne 0){throw 'Second copy failed.'}
  }catch{
   Write-Warning 'The verified DPAPI backup was saved. The optional passphrase copy failed.'
   [IO.File]::AppendAllText((Join-Path $bin 'status.txt')," (portable copy failed)")
   exit 1
  }
 }
}catch{
 if(!$Verify -and !$Restore){[IO.File]::WriteAllText((Join-Path $bin 'status.txt'),"Backup failed $stamp UTC. Check Wrangler login and disk space.")}
 throw
}finally{
 foreach($file in @($sql,$db,$test,$part,"$db-journal","$test-journal")){
  if(Test-Path -LiteralPath $file -PathType Leaf){Remove-Item -LiteralPath $file -Force}
 }
 Pop-Location
}
