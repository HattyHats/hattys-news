@echo off
setlocal
cd /d "%~dp0"
title Hatty's News - Live development
echo Hatty's News - Live development - native Windows setup
echo Folder: "%CD%"
echo Leave this window open. Press Ctrl+C to stop.
if not exist ".hatty-check" mkdir ".hatty-check"
echo Starting %date% %time% >".hatty-check\startup.log"
if exist "%LOCALAPPDATA%\HattyNews\node24\npm.cmd" goto portable
where npm.cmd >nul 2>nul
if errorlevel 1 goto setup
node -e "if (+process.versions.node.split('.')[0] < 22) process.exit(1)"
if not errorlevel 1 goto ready
:setup
echo Node 22+ with npm is required. The portable copy stays in your local app data folder.
choice /C YN /M "Download Node.js 24 with npm from nodejs.org"
if errorlevel 2 goto failed
echo Downloading Node.js >>".hatty-check\startup.log"
call "%~dp0Get-Hatty-Node.cmd"
if errorlevel 1 goto failed
:portable
set "PATH=%LOCALAPPDATA%\HattyNews\node24;%PATH%"
:ready
node --version
call npm.cmd --version
if errorlevel 1 goto failed
node start-development.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup stopped %date% %time% >>".hatty-check\startup.log"
echo.
echo The live site did not start. See the first error above.
echo If Node setup failed, install Node.js LTS with npm from https://nodejs.org/ and run this file again.
pause
exit /b 1
