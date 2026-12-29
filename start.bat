@echo off
setlocal

cd /d "%~dp0"

where bun >nul 2>nul
if errorlevel 1 (
    echo Bun is required but was not found in PATH.
    echo Install Bun, then run this file again.
    pause
    exit /b 1
)

if not exist "backend\node_modules" (
    echo Installing backend dependencies...
    pushd backend
    bun install
    set "install_failed="
    if errorlevel 1 set "install_failed=1"
    popd
    if defined install_failed (
        echo Backend dependency installation failed.
        pause
        exit /b 1
    )
)

if not exist "web\node_modules" (
    echo Installing web dependencies...
    pushd web
    bun install
    set "install_failed="
    if errorlevel 1 set "install_failed=1"
    popd
    if defined install_failed (
        echo Web dependency installation failed.
        pause
        exit /b 1
    )
)

start "Whisper Backend" /D "%~dp0backend" cmd /k bun run dev
start "Whisper Web" /D "%~dp0web" cmd /k bun run dev

echo Backend and web development servers are starting.
endlocal
