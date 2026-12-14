@echo off
setlocal
set "PORT=8080"
set "PUBLIC_URL=https://marsupial-bunkhouse-smell.ngrok-free.dev/index.html"
set "NGROK_URL=https://marsupial-bunkhouse-smell.ngrok-free.dev"

echo ============================================================
echo  RAILSAFE-EH Smart Monitoring Server + Public Tunnel (ngrok)
echo  Link Publik : %PUBLIC_URL%
echo ============================================================

set "NGROK_BIN="
where ngrok >nul 2>&1
if %ERRORLEVEL%==0 (
  set "NGROK_BIN=ngrok"
) else if exist "%~dp0ngrok.exe" (
  set "NGROK_BIN=%~dp0ngrok.exe"
) else if exist "%USERPROFILE%\Downloads\ngrok-v3-stable-windows-386\ngrok.exe" (
  set "NGROK_BIN=%USERPROFILE%\Downloads\ngrok-v3-stable-windows-386\ngrok.exe"
) else if exist "%LOCALAPPDATA%\ngrok\ngrok.exe" (
  set "NGROK_BIN=%LOCALAPPDATA%\ngrok\ngrok.exe"
)

if defined NGROK_BIN (
  tasklist /FI "IMAGENAME eq ngrok.exe" 2>nul | find /I "ngrok.exe" >nul
  if errorlevel 1 (
    echo Memulai tunnel ngrok menuju %NGROK_URL% ...
    start "RAILSAFE-EH ngrok Tunnel" "%NGROK_BIN%" http --url=%NGROK_URL% %PORT%
  ) else (
    echo Tunnel ngrok sudah berjalan.
  )
) else (
  echo [PERINGATAN] ngrok.exe tidak ditemukan di PATH atau folder Downloads.
  echo Jalankan manual: ngrok http --url=%NGROK_URL% %PORT%
)

set "NODE_BIN="
where node >nul 2>&1
if %ERRORLEVEL%==0 (
  set "NODE_BIN=node"
) else if exist "%ProgramFiles%\nodejs\node.exe" (
  set "NODE_BIN=%ProgramFiles%\nodejs\node.exe"
)

if defined NODE_BIN (
  echo Menjalankan backend Node.js di port %PORT% ...
  "%NODE_BIN%" "%~dp0server\server.js"
) else (
  echo Menjalankan backend PowerShell di port %PORT% ...
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\server.ps1" -Port %PORT% -PublicUrl "%PUBLIC_URL%"
)
pause
