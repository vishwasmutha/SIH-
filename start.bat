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

REM CCTV_SOURCE must be a phone running the "IP Webcam" app (Play Store),
REM on the SAME Wi-Fi network as this PC, with its "Start server" screen
REM open. Open the app, note the URL it shows (e.g. http://192.168.x.x:8080)
REM and replace the address below — the placeholder here belongs to whoever
REM last tested this and will not be reachable from your network.
set "CCTV_SOURCE=http://192.168.0.194:8080"

if not exist "%ROOT%.env.local" (
    echo [WARN] .env.local not found.
    echo        Copy .env.example to .env.local and set DATABASE_URL first.
    echo.
    pause
    exit /b 1
)

echo Starting dashboard, backend, mobile bundler, and AI engine in separate windows...

start "Dashboard (Next.js - :3000)" cmd /k "cd /d "%ROOT%" && npm run dev"
start "Backend (FastAPI - :8000)" cmd /k "cd /d "%ROOT%backend" && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
start "Mobile (Expo - :8081)" cmd /k "cd /d "%ROOT%mobile" && npx expo start"
start "AI Engine (YOLOv8 - :8082)" cmd /k "cd /d "%ROOT%ai engine" && python run_live_detector.py --source http://100.89.68.72:8080"

echo.
echo   Dashboard: http://localhost:3000
echo   Backend:   http://localhost:8000/api/health
echo   AI Engine: http://localhost:8082/stream  (YOLOv8 MJPEG)
echo   Mobile:    scan the QR code in the Expo window with Expo Go
echo              (phone must be on the same Wi-Fi network)
echo.
endlocal
