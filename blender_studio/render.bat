@echo off
setlocal enabledelayedexpansion

REM ============================================================================
REM  DJ Performance Engine v2 - Hands-Free Blender Studio Renderer (Windows)
REM  Auto-finds Blender on your PC and renders directly on your RTX 3050 GPU.
REM
REM  Examples:
REM    render.bat blackhole              (1080p @ 30 FPS, ~8-15 min on RTX 3050)
REM    render.bat blackhole --fps 60     (1080p @ 60 FPS, silky club motion)
REM    render.bat --all                  (Render all available scenes overnight)
REM    render.bat --list                 (Show available scenes & status)
REM ============================================================================

set "STUDIO_DIR=%~dp0"
set "BLENDER_EXE="

REM 1. Check if blender is already on PATH
where blender >nul 2>nul
if %errorlevel%==0 (
    set "BLENDER_EXE=blender"
)

REM 2. Otherwise auto-detect latest Blender in standard Windows install folder
if "%BLENDER_EXE%"=="" (
    for /f "delims=" %%D in ('dir /b /ad /o-n "C:\Program Files\Blender Foundation\Blender *" 2^>nul') do (
        if exist "C:\Program Files\Blender Foundation\%%D\blender.exe" (
            set "BLENDER_EXE=C:\Program Files\Blender Foundation\%%D\blender.exe"
            goto :found_blender
        )
    )
)

:found_blender
if "%BLENDER_EXE%"=="" (
    echo.
    echo [!] Blender was not found on this PC yet.
    echo.
    echo     1. Download free Blender for Windows from:
    echo        https://www.blender.org/download/
    echo     2. Run the normal installer ^(takes ~2 minutes^).
    echo     3. Run this script again!
    echo.
    pause
    exit /b 1
)

echo [Blender Studio] Using: "%BLENDER_EXE%"

REM If double-clicked with no arguments, show menu and ask what to render
if "%~1"=="" (
    "%BLENDER_EXE%" --background --python-exit-code 1 --python "%STUDIO_DIR%render_queue.py" -- --list
    echo.
    set /p "TARGET_SCENE=Type a scene name (e.g. blackhole) or --all, then press Enter: "
    if "!TARGET_SCENE!"=="" exit /b 0
    "%BLENDER_EXE%" --background --python-exit-code 1 --python "%STUDIO_DIR%render_queue.py" -- !TARGET_SCENE!
    echo.
    pause
    exit /b %errorlevel%
)

"%BLENDER_EXE%" --background --python-exit-code 1 --python "%STUDIO_DIR%render_queue.py" -- %*
exit /b %errorlevel%
