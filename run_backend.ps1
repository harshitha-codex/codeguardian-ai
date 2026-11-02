Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "Starting CodeGuardian AI FastAPI Backend on port 8000..." -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

$env:PYTHONPATH = "backend"
& ".\.venv\Scripts\python.exe" -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload --reload-dir backend

