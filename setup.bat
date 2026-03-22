@echo off
cd /d "%~dp0"
title Alyxer Studios
color 0A

echo.
echo  ================================
echo   Alyxer Studios Store
echo  ================================
echo.

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo  Node.js not found!
    echo  Download v22 from: https://nodejs.org
    echo.
    start https://nodejs.org/en/download
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do set VER=%%v
echo  [OK] Node.js %VER%

:: Install packages if needed
if not exist node_modules (
    echo.
    echo  Installing packages, please wait...
    echo.
    call npm install --legacy-peer-deps
    if errorlevel 1 (
        echo.
        echo  Install failed. Make sure you have Node.js v22.
        echo  https://nodejs.org/en/download
        echo.
        pause & exit /b 1
    )
)
echo  [OK] Packages ready

:: Check .env is filled in
findstr /C:"YOUR_CLIENT_ID_HERE" .env >nul 2>&1
if not errorlevel 1 (
    echo.
    echo  ================================
    echo   Fill in your .env file first!
    echo  ================================
    echo.
    echo  1. Open .env in Notepad
    echo  2. Go to discord.com/developers/applications
    echo  3. Create an app, go to OAuth2
    echo  4. Copy Client ID and Secret into .env
    echo  5. Add Redirect: http://localhost:3000/auth/discord/callback
    echo  6. Save and run setup.bat again
    echo.
    start notepad .env
    pause & exit /b 0
)

:: Start
echo.
echo  ================================
echo   Starting...
echo   Open: http://localhost:3000
echo   Stop: Ctrl+C
echo  ================================
echo.
npm start
