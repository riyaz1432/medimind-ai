@echo off
setlocal
cd /d "%~dp0"
pushd frontend
call npm ci
if errorlevel 1 (popd & goto failed)
call npm run build
if errorlevel 1 (popd & goto failed)
popd
if not exist "backend\src\main\resources\static" mkdir "backend\src\main\resources\static"
robocopy "frontend\dist" "backend\src\main\resources\static" /MIR
if errorlevel 8 goto failed
pushd backend
call mvn clean package
if errorlevel 1 (popd & goto failed)
popd
echo Built backend\target\medimind-api-1.0.0.jar with the React frontend included.
echo Start Python separately and run the JAR from the backend folder.
pause
exit /b 0
:failed
echo Build failed. Copy the error above.
pause
exit /b 1
