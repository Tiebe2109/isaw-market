@echo off
title CBE Queue System - Terminal
color 1F
echo ------------------------------------------
echo INITIALIZING COMMERCIAL BANK OF ETHIOPIA SYSTEM
echo ------------------------------------------

:: 1. Navigate to the CBE folder
cd /d "C:\xampppp\htdocs\ecommerce"

:: 2. Start the server
start "CBE_Server" /b node server.js

:: 3. Give it a moment to connect to DB
timeout /t 3 /nobreak > nul

:: 4. Launch the specific CBE Admin UI
start chrome "http://localhost:3000/login.html"

echo CBE System is now LIVE.
exit