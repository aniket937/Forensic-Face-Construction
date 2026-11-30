@echo off
title Launch Forensic Face System
cd /d "%~dp0"
echo Starting Backend and Frontend servers...
start "Forensic Face Backend" "%~dp0start_backend.bat"
start "Forensic Face Frontend" "%~dp0start_frontend.bat"
echo Both servers launched in separate windows!
echo Backend:  http://127.0.0.1:8000
echo Frontend: http://localhost:5173
timeout /t 5
