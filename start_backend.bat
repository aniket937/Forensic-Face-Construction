@echo off
title Forensic Face API Backend
cd /d "%~dp0"
echo [1/2] Checking if port 8000 is occupied by an orphaned process...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000" ^| findstr /I "LISTENING BOUND"') do (
    echo Terminating stale process %%a on port 8000...
    taskkill /F /PID %%a >nul 2>&1
)

echo [2/2] Starting Forensic Face API Backend on http://127.0.0.1:8000 ...
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
pause
