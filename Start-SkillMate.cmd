@echo off
setlocal
cd /d "%~dp0"
echo SkillMate - local setup
if not exist "backend\.venv\Scripts\python.exe" (
  py -3.12 -m venv "backend\.venv" || python -m venv "backend\.venv" || goto failed
)
"backend\.venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r "backend\requirements.txt" || goto failed
if not exist "frontend\dist\index.html" (
  call npm --prefix frontend ci || goto failed
  call npm --prefix frontend run build || goto failed
)
if not exist "backend\.env" echo No backend\.env file. Local practice works without a key.
echo Open http://127.0.0.1:8000 when the server is ready.
echo Press Ctrl+C to stop SkillMate.
cd backend
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
if errorlevel 1 goto failed
exit /b 0
:failed
echo Could not start SkillMate. Check the message above and the README.
pause
exit /b 1
