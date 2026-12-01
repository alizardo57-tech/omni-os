@echo off
chcp 65001 >nul
title Omni-OS - Bella Pizza (VPS + Contingencia Offline)
cd /d "%~dp0"

set "PATH=%PATH%;C:\Program Files\nodejs;C:\Program Files\Tailscale"
set "VPS_URL=http://omni-os:3005"

:: 1. Auto-atualizacao via GitHub (respeita .no-auto-update)
if not exist ".no-auto-update" (
  if exist "ATUALIZAR-OMNI-OS.bat" (
    call "ATUALIZAR-OMNI-OS.bat" --auto
  )
)

:: 2. Garante que o Tailscale (VPN) esteja instalado no PC da loja
set "TS_INSTALLED=0"
where tailscale >nul 2>&1 && set "TS_INSTALLED=1"
if exist "%ProgramFiles%\Tailscale\tailscale.exe" set "TS_INSTALLED=1"

if "%TS_INSTALLED%"=="0" (
  echo [VPN] Tailscale nao encontrado neste PC. Baixando instalador oficial...
  powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "try { $out=Join-Path $env:TEMP 'tailscale-setup-latest.exe'; Invoke-WebRequest -Uri 'https://pkgs.tailscale.com/stable/tailscale-setup-latest.exe' -OutFile $out -TimeoutSec 30; Start-Process $out; Write-Host '[VPN] Instalador do Tailscale aberto! Apos instalar, faca login no icone perto do relogio.' } catch { Write-Host '[AVISO] Sem internet para baixar o Tailscale agora.' }"
)

:: 3. Testa se a VPS (http://omni-os:3005) esta acessivel pela VPN
powershell -NoProfile -Command "try { $r=Invoke-WebRequest -Uri '%VPS_URL%/api/health' -TimeoutSec 2 -UseBasicParsing; exit 0 } catch { exit 1 }"
if not errorlevel 1 (
  echo [VPS] Conectado com sucesso na VPS %VPS_URL%!
  :: Inicia robo de impressao automatica na Bematech (Loja 1) se ainda nao estiver rodando
  if exist "%~dp0impressora_auto.ps1" (
    powershell -NoProfile -ExecutionPolicy Bypass -Command ^
      "$ja = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*impressora_auto.ps1*' }; if (-not $ja) { Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"%~dp0impressora_auto.ps1\" -Loja \"Loja 1\" -BaseUrl \"%VPS_URL%\"' -WindowStyle Hidden }"
  )
  set "TARGET_URL=%VPS_URL%"
  goto :abrir_tela_cheia
)

:: 4. Fallback de contingencia offline (abre servidor local se a internet/VPN estiver fora)
echo [OFFLINE] VPS indisponivel no momento. Abrindo modo local de contingencia...
set "TARGET_URL=http://localhost:3005"

powershell -NoProfile -Command "try { $r=Invoke-WebRequest -Uri 'http://localhost:3005/api/health' -TimeoutSec 1 -UseBasicParsing; exit 0 } catch { exit 1 }"
if not errorlevel 1 (
  goto :abrir_tela_cheia
)

where node >nul 2>&1
if errorlevel 1 (
  echo [INFO] Instalando Node.js LTS automaticamente...
  where winget >nul 2>&1
  if not errorlevel 1 (
    winget install -e --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
  )
  set "PATH=%PATH%;C:\Program Files\nodejs"
)

if not exist "node_modules" (
  echo Instalando dependencias do Omni-OS...
  call npm install
)

if not exist ".next" (
  echo Compilando Omni-OS...
  call npm run build
)

powershell -NoProfile -Command "Start-Process -FilePath 'cmd.exe' -ArgumentList '/c set PORT=3005&& npx next start -p 3005' -WorkingDirectory '%~dp0' -WindowStyle Hidden"
timeout /t 3 /nobreak >nul

:abrir_tela_cheia
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%TARGET_URL% --start-maximized --kiosk-printing
  exit /b 0
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%TARGET_URL% --start-maximized --kiosk-printing
  exit /b 0
)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%TARGET_URL% --start-maximized --kiosk-printing
  exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%TARGET_URL% --start-maximized --kiosk-printing
  exit /b 0
)
start "" "%TARGET_URL%"
exit /b 0
