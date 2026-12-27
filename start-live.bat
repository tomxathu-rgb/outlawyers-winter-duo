@echo off
chcp 65001 >nul
title Outlawyer's Winter Duo (27.12) - LIVE SERVER + CLOUDFLARE TUNNEL
cd /d "%~dp0"

echo ============================================================
echo   OUTLAWYER'S WINTER DUO (27.12) - KHOI DONG LIVE WEB
echo   Ma phong: OTLYCHRISTMAS   ^|   Host PIN: 2712
echo ============================================================
echo.

if /I "%~1"=="--skip-build" (
  echo [1/3] Bo qua buoc build theo co --skip-build.
) else (
  echo [1/3] Dang build lai ban production moi nhat...
  call npm run build
  if errorlevel 1 (
    echo Loi build! Vui long kiem tra lai.
    pause
    exit /b 1
  )
)

echo [2/3] Dang bat Game Server tai http://localhost:3001 ...
start "Outlawyer Game Server" cmd /k "cd /d "%~dp0" && npm start"

timeout /t 3 /nobreak >nul

echo [3/3] Dang mo duong link public qua Cloudflare Tunnel...
echo Copy link https://xxxx.trycloudflare.com ben duoi gui vao Discord!
echo.

where cloudflared >nul 2>nul
if errorlevel 1 (
  if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" (
    "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" tunnel --url http://localhost:3001
  ) else if exist "%ProgramFiles%\cloudflared\cloudflared.exe" (
    "%ProgramFiles%\cloudflared\cloudflared.exe" tunnel --url http://localhost:3001
  ) else (
    echo Chua tim thay cloudflared! Dang cai dat qua winget...
    winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
    echo Cai xong! Hay dong cua so nay va chay lai start-live.bat.
    pause
    exit /b 0
  )
) else (
  cloudflared tunnel --url http://localhost:3001
)
pause
