@echo off
echo ========================================================
echo Starting CodeGuardian AI FastAPI Backend on port 8000...
echo ========================================================
call .venv\Scripts\activate.bat
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload --reload-dir backend
pause

