@echo off
set XAMPP_PATH=C:\xampp
set PROJECT_DIR=%~dp0

title EthioMarket Full Launch
echo [1/5] Starting XAMPP MySQL...
start "" "%XAMPP_PATH%\mysql\bin\mysqld.exe"

echo [2/5] Opening Code Editor (VS Code)...
:: This opens the current folder in VS Code
call code "%PROJECT_DIR%"

echo [3/5] Verifying Dependencies...
if not exist node_modules (
    echo [System] Installing libraries, please wait...
    call npm install
)

echo [4/5] Starting Backend Server...
start "Node Server" cmd /k "node server.js"

echo [5/5] Launching Ecommerce Homepage...
timeout /t 3 /nobreak > nul
:: Opens the index.html from your local server
start "" "http://localhost:3000/index.html"

echo.
echo ===========================================
echo   PROJECT:  %PROJECT_DIR%
echo   STATUS:   Everything is running!
echo ===========================================
pause