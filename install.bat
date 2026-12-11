@echo off
echo Installing backend dependencies...
cd /d "%~dp0backend"
call npm install
echo Backend done.

echo Installing frontend dependencies...
cd /d "%~dp0frontend"
call npm install
echo Frontend done.

echo All dependencies installed!
pause
