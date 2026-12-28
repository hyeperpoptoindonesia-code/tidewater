@echo off
setlocal
title Tidewater

rem ═══════════════════════════════════════════════════════════════════════
rem  Jalankan Game — Tidewater (Electron)
rem  Double-click this file: it builds the game (if needed) and opens it.
rem  Keep this file in the game folder (or make a shortcut to it anywhere).
rem ═══════════════════════════════════════════════════════════════════════

rem ── locate the game folder: this file's folder, with a hardcoded fallback ──
set "GAME=%~dp0"
if not exist "%GAME%node_modules\electron\dist\electron.exe" set "GAME=C:\Users\asusb\Downloads\tidewater-edit\"
if not exist "%GAME%package.json" (
    echo [Tidewater] Game folder not found.
    echo Put this .bat inside the tidewater-edit folder, or fix the path in this file.
    pause
    exit /b 1
)
cd /d "%GAME%"

rem ── first run only: install dependencies ──
if not exist "%GAME%node_modules\vite" (
    echo [Tidewater] First run - installing dependencies, this can take a few minutes...
    call npm.cmd install --no-audit --no-fund
    if errorlevel 1 (
        echo [Tidewater] npm install failed. Check your internet connection and try again.
        pause
        exit /b 1
    )
)

rem ── Electron binary: npm can block its download script - fetch it manually ──
if not exist "%GAME%node_modules\electron\dist\electron.exe" (
    echo [Tidewater] Installing Electron binary...
    node "%GAME%node_modules\electron\install.js"
    if not exist "%GAME%node_modules\electron\dist\electron.exe" (
        echo [Tidewater] Electron binary missing - install failed.
        pause
        exit /b 1
    )
)

rem ── build the game from the latest source ──
echo [Tidewater] Building game...
call npm.cmd run build
if errorlevel 1 (
    echo [Tidewater] Build failed - see the messages above.
    pause
    exit /b 1
)

rem ── launch (saves are mirrored to Documents\Tidewater\saves.json) ──
echo [Tidewater] Starting game...
echo.
"%GAME%node_modules\electron\dist\electron.exe" "%GAME%electron\main.cjs"

echo.
echo [Tidewater] Game closed.
pause