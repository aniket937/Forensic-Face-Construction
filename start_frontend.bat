@echo off
title Forensic Face Frontend
cd /d "%~dp0"
echo Starting Forensic Face Frontend on http://localhost:5173 ...
call npm run dev
pause
