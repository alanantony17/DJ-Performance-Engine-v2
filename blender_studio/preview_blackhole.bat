@echo off
setlocal
REM ============================================================================
REM  Quick 5-Second RTX 3050 Preview of Black Hole (Single 1080p Frame)
REM  Double-click this first to confirm Blender + RTX 3050 OptiX work!
REM ============================================================================
set "STUDIO_DIR=%~dp0"
call "%STUDIO_DIR%render.bat" blackhole --preview-still
if %errorlevel% neq 0 (
    echo.
    echo [!] Preview render failed. Check the message above.
    pause
    exit /b %errorlevel%
)
if exist "%STUDIO_DIR%.work\blackhole\preview.png" (
    echo.
    echo [Blender Studio] Opening 1080p RTX 3050 preview image...
    start "" "%STUDIO_DIR%.work\blackhole\preview.png"
)
echo.
pause
