@echo off
setlocal
cd /d "%~dp0"
set NEXT_TELEMETRY_DISABLED=1
where node.exe >nul 2>nul
if errorlevel 1 goto missing
if not exist node_modules\next\package.json call npm.cmd ci
if errorlevel 1 goto failed
if not exist .next\BUILD_ID call npm.cmd run build
if errorlevel 1 goto failed
echo Open http://127.0.0.1:3210/demo in your browser. Press Ctrl+C to stop.
call npm.cmd run start -- -p 3210
if errorlevel 1 goto failed
exit /b 0
:missing
echo Install Node.js 24 with npm, then run this file again.
:failed
echo If Insight is already running, visit http://127.0.0.1:3210/
pause
exit /b 1
