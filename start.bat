@echo off
REM Starts the whole stack for local development:
REM   - Next.js dashboard   (http://localhost:3000)
REM   - FastAPI backend     (http://localhost:8000)
REM   - Expo mobile bundler (scan QR with Expo Go)
REM
REM Each service runs in its own window so its logs stay visible and
REM closing one doesn't kill the others. Close the windows (or Ctrl+C
REM in each) to stop everything.

setlocal
set "ROOT=%~dp0"

if not exist "%ROOT%.env.local" (
    echo [WARN] .env.local not found.
    echo        Copy .env.example to .env.local and set DATABASE_URL first.
    echo.
    pause
    exit /b 1
)

echo Starting dashboard, backend, and mobile bundler in separate windows...

start "Dashboard (Next.js - :3000)" cmd /k "cd /d "%ROOT%" && npm run dev"
start "Backend (FastAPI - :8000)" cmd /k "cd /d "%ROOT%backend" && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
start "Mobile (Expo - :8081)" cmd /k "cd /d "%ROOT%mobile" && npx expo start"

echo.
echo   Dashboard: http://localhost:3000
echo   Backend:   http://localhost:8000/api/health
echo   Mobile:    scan the QR code in the Expo window with Expo Go
echo              (phone must be on the same Wi-Fi network)
echo.
endlocal
