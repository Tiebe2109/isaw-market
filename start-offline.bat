@echo off
title iSaw market Offline Server
echo ============================================
echo   iSaw market — Starting Local Server
echo ============================================

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed. Please install Node.js 22.5+ from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies for first run...
  call npm install
)

echo.
echo Starting server on http://localhost:3000
echo Keep this window open while using iSaw market.
echo.
start "" http://localhost:3000
call npm run dev
pause
