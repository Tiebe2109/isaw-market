@echo off
title Close CBE Queue System
color 4F
echo ------------------------------------------
echo SHUTTING DOWN CBE QUEUE SYSTEM...
echo ------------------------------------------

:: 1. This finds the process running on port 3000 (CBE's port) and kills it
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000') do taskkill /f /pid %%a

:: 2. Optional: If you use a specific name for the window
taskkill /FI "WINDOWTITLE eq CBE_Server*" /F

echo.
echo CBE Server on Port 3000 has been stopped.
echo You can now safely close this window.
echo ------------------------------------------
timeout /t 3
exit