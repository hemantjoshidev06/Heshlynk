# Run with PowerShell on Windows. See README.md before signing.
param([Parameter(Mandatory=$true)][string]$Store,[string]$SdkRoot=$env:ANDROID_HOME,[string]$ToolsDir,[string]$PlatformJar)
$ErrorActionPreference='Stop'
$tools=if($ToolsDir){(Resolve-Path $ToolsDir).Path}else{Join-Path $SdkRoot 'build-tools\35.0.0'}
$sdk=if($PlatformJar){(Resolve-Path $PlatformJar).Path}else{Join-Path $SdkRoot 'platforms\android-35\android.jar'}
$app=$PSScriptRoot
$store=(Resolve-Path -LiteralPath $Store).Path
if(!$env:HESHLYNK_KEY_PASS){throw 'Set HESHLYNK_KEY_PASS for your signing key first.'}
$work=Join-Path ([System.IO.Path]::GetTempPath()) ('Heshlynk-apk-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Push-Location $work
try{
function Confirm-AndroidTool{if($LASTEXITCODE -ne 0){throw "Android tool failed ($LASTEXITCODE)"}}
New-Item -Path classes -ItemType Directory -Force|Out-Null
javac -source 8 -target 8 -bootclasspath "$sdk;$tools\core-lambda-stubs.jar" -d classes (Join-Path $app 'Launcher.java') (Join-Path $app 'BundledClient.java') (Join-Path $app 'ShareActivity.java') (Join-Path $app 'DeviceTranslation.java') (Join-Path $app 'CallService.java') (Join-Path $app 'CallAudio.java') (Join-Path $app 'MessageService.java') (Join-Path $app 'NoticeText.java') (Join-Path $app 'AnswerActivity.java') (Join-Path $app 'UpdateActivity.java') (Join-Path $app 'ReleaseFile.java')
Confirm-AndroidTool
jar cf launcher.jar -C classes .
Confirm-AndroidTool
& "$tools\d8.bat" --lib $sdk --min-api 24 --output . launcher.jar
Confirm-AndroidTool
& "$tools\aapt2.exe" compile --dir "$app\res" -o resources.zip
Confirm-AndroidTool
& "$tools\aapt2.exe" link -I $sdk --manifest "$app\AndroidManifest.xml" resources.zip -o base.apk
Confirm-AndroidTool
jar uf base.apk classes.dex
Confirm-AndroidTool
& "$tools\zipalign.exe" -f 4 base.apk aligned.apk
Confirm-AndroidTool
& "$tools\apksigner.bat" sign --ks $store --ks-key-alias heshlynk --ks-pass env:HESHLYNK_KEY_PASS --v4-signing-enabled false --out Heshlynk.apk aligned.apk
Confirm-AndroidTool
$env:HESHLYNK_KEY_PASS=$null
$verify=& "$tools\apksigner.bat" verify --verbose --print-certs Heshlynk.apk
Confirm-AndroidTool
$verify | Select-String 'v2 scheme|v3 scheme|certificate SHA-256 digest'
$hash=($verify | Select-String 'certificate SHA-256 digest: ([0-9a-f]+)').Matches[0].Groups[1].Value.ToUpper()
if ($hash.Length -ne 64){throw 'No signing fingerprint'}
if((Test-Path "$app\assetlinks.json") -and (((Get-Content -Raw "$app\assetlinks.json"|ConvertFrom-Json)[0].target.sha256_cert_fingerprints[0] -replace ':','') -ne $hash)){throw 'Wrong signing key for this update'}
$fp=($hash -replace '(..)(?!$)','$1:')
'[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"app.heshlynk.messenger","sha256_cert_fingerprints":["'+$fp+'"]}}]' | Set-Content "$app\assetlinks.json" -Encoding Ascii
& "$tools\aapt.exe" dump badging Heshlynk.apk |Select-String 'package:|sdkVersion|launchable-activity'
Copy-Item -LiteralPath Heshlynk.apk -Destination (Join-Path $app 'Heshlynk.apk')

Get-Item Heshlynk.apk|Select-Object Name,Length
Get-FileHash Heshlynk.apk|Format-List Hash

} finally {Pop-Location; $env:HESHLYNK_KEY_PASS=$null}
