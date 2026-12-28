@echo off
chcp 65001 >nul
title Atualizador Automatico via GitHub - Bella Pizza (Omni-OS)

cd /d "%~dp0"
echo ======================================================
echo   ATUALIZADOR VIA GITHUB :: BELLA PIZZA (OMNI-OS)
echo ======================================================
echo.

echo [1/5] Fazendo backup de seguranca da pasta data\...
if exist "data" (
  if not exist "data-backup-update" mkdir "data-backup-update"
  xcopy /E /I /Y "data\*" "data-backup-update\" >nul
)

echo [2/5] Baixando versao mais recente do GitHub...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop'; " ^
  "$zip = Join-Path $env:TEMP 'omni-os-github-main.zip'; " ^
  "$ext = Join-Path $env:TEMP 'omni-os-github-ext'; " ^
  "if (Test-Path $zip) { Remove-Item $zip -Force }; " ^
  "if (Test-Path $ext) { Remove-Item $ext -Recurse -Force }; " ^
  "Invoke-WebRequest -Uri 'https://github.com/alizardo57-tech/omni-os/archive/refs/heads/main.zip' -OutFile $zip -UseBasicParsing; " ^
  "Expand-Archive -Path $zip -DestinationPath $ext -Force; " ^
  "$srcRoot = Get-ChildItem $ext -Directory | Select-Object -First 1; " ^
  "& robocopy $srcRoot.FullName '%~dp0.' /E /XD data data-backup-update node_modules .next .git /XF INSTALAR-E-INICIAR.bat SYNC-NUVEM.ps1 iniciar-local.ps1 ATUALIZAR-PELO-GITHUB.bat /NFL /NDL /NJH /NJS /NC /NS | Out-Null; " ^
  "if ($LASTEXITCODE -ge 8) { throw 'Falha ao copiar arquivos atualizados' }; " ^
  "Remove-Item $zip -Force -ErrorAction SilentlyContinue; " ^
  "Remove-Item $ext -Recurse -Force -ErrorAction SilentlyContinue"

if %errorlevel% neq 0 (
  echo ERRO ao baixar atualizacao do GitHub. Verifique a internet e tente novamente.
  pause
  exit /b 1
)

echo [3/5] Instalando dependencias e compilando nova versao...
call npm.cmd install
if %errorlevel% neq 0 (
  echo ERRO no npm install.
  pause
  exit /b 1
)
call npm.cmd run build
if %errorlevel% neq 0 (
  echo ERRO no build. Seus dados em data\ continuam intactos!
  pause
  exit /b 1
)

echo [4/5] Reiniciando servidor local na porta 3005...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$c = Get-NetTCPConnection -State Listen -LocalPort 3005 -ErrorAction SilentlyContinue | Select-Object -First 1; " ^
  "if ($c) { Stop-Process -Id $c.OwningProcess -Force; Start-Sleep -Seconds 1 }; " ^
  "if (Test-Path '%~dp0iniciar-local.ps1') { & '%~dp0iniciar-local.ps1' } else { Start-Process -FilePath 'npm.cmd' -ArgumentList 'run','start','--','-p','3005' -WorkingDirectory '%~dp0' -WindowStyle Hidden }"

echo [5/5] Verificando saude do sistema atualizado...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "Start-Sleep -Seconds 3; try { $r = Invoke-RestMethod 'http://localhost:3005/api/health' -TimeoutSec 5; Write-Output ('OK: ' + ($r | ConvertTo-Json -Compress)) } catch { Write-Output 'Aguardando servidor terminar de subir...' }"

echo.
echo ======================================================
echo   ATUALIZACAO CONCLUIDA! Seus dados em data\ foram preservados.
echo ======================================================
pause
