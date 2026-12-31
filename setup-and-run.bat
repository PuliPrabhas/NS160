@echo off
setlocal enabledelayedexpansion
title DARK PULSE — 2025 Pulsar NS160 Experience
cd /d "%~dp0"

echo.
echo  ============================================================
echo   DARK PULSE  ^|  2025 BAJAJ PULSAR NS160 EBONY BLACK
echo  ============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js was not found in PATH.
    echo Please install Node.js LTS from https://nodejs.org and run this script again.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js detected: %NODE_VER%

if not exist "public\models\Pulsar_NS_160_Compressed.glb" (
    echo [ERROR] Missing public\models\Pulsar_NS_160_Compressed.glb
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo.
    echo [1/2] Installing dependencies and preparing Draco + HDRI assets...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] npm install failed. Check your internet connection and retry.
        pause
        exit /b 1
    )
) else (
    echo [OK] Dependencies already installed.
)

if not exist "public\draco\draco_decoder.wasm" (
    echo [INFO] Copying local Draco decoders...
    call npm run setup
)

echo.
echo [2/2] Launching Vite dev server (browser will open automatically)...
echo Press Ctrl+C in this window to stop the server.
echo.
call npm run dev
pause
