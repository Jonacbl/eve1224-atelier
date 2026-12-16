@echo off
chcp 65001 >nul
title Eve1224 Atelier - Windows Launcher
cd /d "%~dp0"

if not exist "node_modules" (
  echo [Eve1224] Installing dependencies...
  call npm.cmd install
)

if not exist "dist\index.html" (
  echo [Eve1224] Building application...
  call npm.cmd run build
)

if exist "node_modules\.bin\electron.cmd" (
  echo [Eve1224] Launching Windows Desktop App via Electron...
  call npx.cmd electron .
  exit /b 0
)

echo [Eve1224] Launching standalone Desktop Window via Microsoft Edge App Mode...
start "" /b cmd /c "npx.cmd vite preview --port 5124 --host 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" msedge --app=http://127.0.0.1:5124 --window-size=1380,860
exit /b 0
