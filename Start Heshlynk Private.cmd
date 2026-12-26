@echo off
setlocal
cd /d "%~dp0"
if exist "orbit-site\personal.mjs" cd "orbit-site"
if not exist "personal.mjs" (
 echo Put this launcher next to personal.mjs or the orbit-site folder.
 pause
 exit /b 1
)
set "HESHLYNK_NODE="
if exist "%USERPROFILE%\Heshlynk-Private\runtime\node.exe" set "HESHLYNK_NODE=%USERPROFILE%\Heshlynk-Private\runtime\node.exe"
if not defined HESHLYNK_NODE for /f "delims=" %%f in ('where.exe node.exe 2^>nul') do if not defined HESHLYNK_NODE set "HESHLYNK_NODE=%%f"
if not defined HESHLYNK_NODE (
 echo Install Node.js 24 or newer, then start this launcher again.
 pause
 exit /b 1
)
"%HESHLYNK_NODE%" -e "process.exit(+process.versions.node.split('.')[0] >= 24 ? 0 : 1)"
if errorlevel 1 (
 echo This launcher requires Node.js 24 or newer.
 pause
 exit /b 1
)
if not exist "dist\server\index.js" (
 "%HESHLYNK_NODE%" assemble.mjs
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
"%HESHLYNK_NODE%" personal.mjs --open
if errorlevel 1 pause
