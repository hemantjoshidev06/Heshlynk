# Signed, opt-in Firebase variant. Does not overwrite the existing APK or create a signing key.
param([Parameter(Mandatory=$true)][string]$Store,[string]$Gradle='gradle',[string]$SdkRoot=$env:ANDROID_HOME)
$ErrorActionPreference='Stop'
$store=(Resolve-Path -LiteralPath $Store).Path
$tools=Join-Path $SdkRoot 'build-tools\35.0.0'
$env:ANDROID_HOME=$SdkRoot
$app=Split-Path -Parent $PSScriptRoot
$build=Join-Path $PSScriptRoot 'build'
$apk=Join-Path $build 'Heshlynk.apk'
if(!(Test-Path -LiteralPath "$PSScriptRoot\google-services.json")){throw 'Missing Firebase Android app configuration'}
if(!$env:HESHLYNK_KEY_PASS){throw 'Unlock the existing signing key locally first.'}
$pass=$env:HESHLYNK_KEY_PASS
$env:HESHLYNK_KEY_PASS=$null
try{
 & $Gradle -p $PSScriptRoot assembleRelease --rerun-tasks --no-build-cache
 if($LASTEXITCODE){throw 'Firebase build failed'}
 $file=Get-Item -LiteralPath "$build\outputs\apk\release\Heshlynk-release-unsigned.apk"
 $env:HESHLYNK_KEY_PASS=$pass
 & "$tools\apksigner.bat" sign --ks $store --ks-key-alias heshlynk --ks-pass env:HESHLYNK_KEY_PASS --v4-signing-enabled false --out $apk $file.FullName
 if($LASTEXITCODE){throw 'Signing failed'}
}finally{$env:HESHLYNK_KEY_PASS=$null;$pass=$null}
$verify=& "$tools\apksigner.bat" verify --verbose --print-certs $apk
if($LASTEXITCODE){throw 'APK verification failed'}
$lines=@($verify | Select-String 'certificate SHA-256 digest: ([0-9a-fA-F]{64})')
if($lines.Count -ne 1){throw 'Expected one signing certificate'}
$fingerprint=$lines[0].Matches[0].Groups[1].Value.ToUpper() -replace '(..)(?!$)','$1:'
$target=(Get-Content -Raw "$app\assetlinks.json" | ConvertFrom-Json)[0].target
if($target.sha256_cert_fingerprints -cnotcontains $fingerprint){throw 'Unexpected signing certificate'}
$info=& "$tools\aapt.exe" dump badging $apk
if($LASTEXITCODE -or $info[0] -notmatch "^package: name='([^']+)' versionCode='([0-9]+)' versionName='([0-9.]+)'"){throw 'Cannot verify package'}
$package=$Matches[1];$code=[int]$Matches[2];$version=$Matches[3]
if($package -cne $target.package_name -or $code -lt 31){throw 'Unexpected package or version'}
& node "$PSScriptRoot\verify-apk.mjs" $apk "$tools\dexdump.exe"
if($LASTEXITCODE){throw 'Packaged component verification failed'}
@{package=$package;code=$code;version=$version;certificate=$fingerprint;componentsVerified=$true;sha256=(Get-FileHash -LiteralPath $apk).Hash.ToLower()} |
 ConvertTo-Json | Set-Content -LiteralPath "$build\verified-release.json" -Encoding Ascii
Write-Output "Verified $package $version. Run node assemble.mjs --fcm from the project root."
