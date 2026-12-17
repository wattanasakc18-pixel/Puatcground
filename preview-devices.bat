@echo off
rem Double-click this file to open Puatc Ground Device Preview Studio (Mobile + iPad Live Preview).
rem Keep this window open while previewing; close it to stop the server.
cd /d "%~dp0"
start "open-device-preview" /min cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:5173/__preview"
call npm run dev
