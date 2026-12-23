@echo off
setlocal
cd /d "%~dp0"
if not exist "ai-service\.venv\Scripts\python.exe" goto setup
if not exist "frontend\node_modules\.bin\vite.cmd" goto setup
echo Starting three local MediMind AI services. Keep all three windows open.
start "MediMind Python - 8000" /D "%~dp0ai-service" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
start "MediMind Java - 8080" /D "%~dp0backend" cmd /k "mvn spring-boot:run"
start "MediMind React - 5173" /D "%~dp0frontend" cmd /k "npm run dev"
echo Wait for all three services to start, then open http://localhost:5173.
start "" "http://localhost:5173"
pause
exit /b 0
:setup
echo Run SETUP_WINDOWS.bat first.
pause
exit /b 1
