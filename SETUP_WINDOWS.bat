@echo off
setlocal
cd /d "%~dp0"
echo MediMind AI - first-time setup
where java >nul 2>&1 || goto missing
where mvn >nul 2>&1 || goto missing
where node >nul 2>&1 || goto missing
where npm >nul 2>&1 || goto missing
where python >nul 2>&1 || goto missing
if not exist "ai-service\.venv\Scripts\python.exe" (
  python -m venv "ai-service\.venv"
  if errorlevel 1 goto failed
)
"ai-service\.venv\Scripts\python.exe" -m pip install -r "ai-service\requirements.txt"
if errorlevel 1 goto failed
pushd frontend
call npm ci
if errorlevel 1 (popd & goto failed)
popd
echo Setup completed. Close this window and double-click RUN_WINDOWS.bat.
pause
exit /b 0
:missing
echo Install Java 21+, Maven 3.9+, Node 22.12+ and Python 3.11+ and add them to PATH.
goto failed
:failed
echo Setup failed. Copy the error message above.
pause
exit /b 1
