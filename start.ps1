# Start both OpportunityOS Backend (port 8000) and Frontend (port 5173)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPy = Join-Path $root "backend\.venv\Scripts\python.exe"

if (-not (Test-Path $backendPy)) {
    Write-Host "Creating Python virtual environment and installing backend packages..."
    python -m venv (Join-Path $root "backend\.venv")
    & $backendPy -m pip install -r (Join-Path $root "backend\requirements.txt")
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; & '$backendPy' -m uvicorn app.main:app --host 127.0.0.1 --port 8001"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm.cmd run dev"

Write-Host "OpportunityOS is starting! Frontend: http://127.0.0.1:5173 | Backend Docs: http://127.0.0.1:8001/docs"
