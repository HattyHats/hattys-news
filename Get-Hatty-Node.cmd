@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "BIN=%SystemRoot%\System32"
set "ARCH=x64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "ARCH=arm64"
set "BASE=https://nodejs.org/dist/latest-v24.x"
set "ROOT=%LOCALAPPDATA%\HattyNews"
set "DEST=%ROOT%\node24"
set "STAGE=%ROOT%\download-%RANDOM%-%RANDOM%"
if exist "%DEST%\npm.cmd" if exist "%DEST%\node.exe" exit /b 0
if exist "%DEST%" (
  echo A partial Node installation already exists in "%DEST%". No files were replaced.
  exit /b 1
)
mkdir "%STAGE%" || exit /b 1
pushd "%STAGE%" || exit /b 1
echo [1/4] Checking the official Node.js 24 release for Windows %ARCH%...
"%BIN%\curl.exe" --fail --silent --show-error --location --proto "=https" --proto-redir "=https" --retry 2 --connect-timeout 15 --max-time 60 "%BASE%/SHASUMS256.txt" -o release.txt
if errorlevel 1 goto network
"%BIN%\findstr.exe" /r /c:"^[0-9a-f]*  node-v24\.[0-9]*\.[0-9]*-win-%ARCH%\.zip" release.txt > selected.txt
if errorlevel 1 goto invalid
set "ARCHIVE="
for /f "tokens=1,2" %%A in (selected.txt) do (
  set "EXPECTED=%%A"
  set "ARCHIVE=%%B"
)
if not defined ARCHIVE goto invalid
if "%EXPECTED:~63,1%"=="" goto invalid
if not "%EXPECTED:~64,1%"=="" goto invalid
echo [2/4] Downloading %ARCHIVE%...
"%BIN%\curl.exe" --fail --show-error --location --proto "=https" --proto-redir "=https" --retry 2 --connect-timeout 15 --max-time 360 "%BASE%/%ARCHIVE%" -o node.zip
if errorlevel 1 goto network
echo [3/4] Verifying SHA-256...
"%BIN%\certutil.exe" -hashfile node.zip SHA256 > digest.txt
if errorlevel 1 goto invalid
"%BIN%\findstr.exe" /i /x /c:"%EXPECTED%" digest.txt >nul
if errorlevel 1 goto invalid
echo [4/4] Extracting Node.js and npm...
mkdir unpacked || goto extract
"%BIN%\tar.exe" -xf node.zip -C unpacked --strip-components 1
if errorlevel 1 goto extract
if not exist "unpacked\node.exe" goto extract
if not exist "unpacked\npm.cmd" goto extract
if not exist "unpacked\node_modules\npm\bin\npm-cli.js" goto extract
if exist "%DEST%" goto extract
ren "unpacked" "node24" || goto extract
move /-Y "node24" "%ROOT%\" >nul || goto extract
if not exist "%DEST%\node.exe" goto extract
del /q "node.zip" "release.txt" "selected.txt" "digest.txt"
popd
rd "%STAGE%" 2>nul
echo Portable Node.js is ready in "%DEST%".
exit /b 0
:network
echo Could not download from nodejs.org. Check the curl error above.
goto failed
:invalid
echo Could not verify the official Windows archive. Nothing was installed.
goto failed
:extract
echo Could not extract the runtime. Check the error above.
:failed
popd
exit /b 1
