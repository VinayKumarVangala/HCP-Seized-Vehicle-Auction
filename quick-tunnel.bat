
@echo off
setlocal

title SVAMS Quick Tunnel

echo.
echo =====================================
echo        SVAMS QUICK TUNNEL
echo =====================================
echo.

:: 1. Locate cloudflared
set "CLOUDFLARED="

where cloudflared.exe >nul 2>&1
if not errorlevel 1 (
    for /f "delims=" %%A in ('where cloudflared.exe') do (
        set "CLOUDFLARED=%%A"
        goto FOUND
    )
)

:: Check common C drive locations
for %%P in (
    "C:\cloudflared.exe"
    "C:\Program Files\cloudflared\cloudflared.exe"
    "C:\Program Files (x86)\cloudflared\cloudflared.exe"
    "%LOCALAPPDATA%\Programs\cloudflared\cloudflared.exe"
) do (
    if exist %%P (
        set "CLOUDFLARED=%%~P"
        goto FOUND
    )
)

echo ERROR: cloudflared.exe not found.
echo Install cloudflared before continuing.
pause
exit /b 1

:FOUND
echo Found: %CLOUDFLARED%
echo.

:: 2. Check application availability
echo Checking localhost:8080 ...

powershell -NoProfile -Command "if (Test-NetConnection localhost -Port 8080 -InformationLevel Quiet) { exit 0 } else { exit 1 }"

if errorlevel 1 (
    echo ERROR: SVAMS is not reachable on port 8080.
    echo Start your Docker application first.
    pause
    exit /b 1
)

:: 3. Start Quick Tunnel
echo.
echo Starting SVAMS Quick Tunnel...
echo Keep this window open.
echo Press Ctrl+C to stop.
echo.

"%CLOUDFLARED%" tunnel --url http://localhost:8080 --loglevel info

pause
