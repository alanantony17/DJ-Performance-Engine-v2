@echo off
setlocal
REM ============================================================================
REM  Full Seamless 1080p @ 30 FPS Black Hole Render (4 bars / 128 BPM / 225 frames)
REM  Safe Pause & Resume: close anytime and double-click again to resume!
REM ============================================================================
set "STUDIO_DIR=%~dp0"
for %%I in ("%STUDIO_DIR%..") do set "REPO_ROOT=%%~fI"

call "%STUDIO_DIR%render.bat" blackhole
if %errorlevel% neq 0 (
    echo.
    echo [!] Render paused or failed. Double-click this file again anytime to resume!
    pause
    exit /b %errorlevel%
)
if exist "%REPO_ROOT%\assets\_compiled\blackhole\loop.mp4" (
    echo.
    echo [Blender Studio] Opening finished seamless loop.mp4...
    start "" "%REPO_ROOT%\assets\_compiled\blackhole\loop.mp4"
)
echo.
pause
