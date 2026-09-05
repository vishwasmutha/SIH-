# Smart Real-Time Monitoring & Inspection Platform (SIH 26095)

Three parts, one shared PostgreSQL database:

- **`src/`** — Next.js dashboard (central/state government view)
- **`backend/`** — FastAPI service (auth, geofencing, evidence, anomaly detection — talks to the mobile app)
- **`mobile/`** — Expo/React Native inspector app

Data submitted from the mobile app (via FastAPI) shows up live in the Next.js dashboard, and vice versa — both read/write the same Postgres tables.

Once set up (see below), run **`start.bat`** on Windows to launch the dashboard, backend, and mobile bundler together, each in its own window. For demos/judging, use **`start-demo.bat`** instead — it builds and runs the dashboard in production mode, which loads noticeably faster than the dev server (no per-route compile-on-visit, no HMR overhead). It has no hot reload, so switch back to `start.bat` when you're actively editing code.

## Prerequisites

- Node.js 18+
- Python 3.11+
- PostgreSQL (running locally, e.g. via the official installer)
- Expo Go app on a phone (only needed to test the mobile app), on the **same Wi-Fi** as your laptop

## 1. Clone and configure

```
git clone <repo-url>
cd SIH-
cp .env.example .env.local
```

Edit `.env.local` and set `DATABASE_URL` to your own local Postgres user/password:

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/sih_dashboard
```

Create the database (once):

```
psql -U postgres -c "CREATE DATABASE sih_dashboard;"
```

This single `.env.local` is read by **both** the dashboard and the backend — no separate config needed.

## 2. Dashboard (Next.js)

```
npm install
npx drizzle-kit push        # creates all tables from src/db/schema.ts
npm run dev                 # http://localhost:3000
```

## 3. Backend (FastAPI)

```
cd backend
python -m venv venv
venv\Scripts\activate        # (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

`shared_db: true` in the `GET /api/health` response confirms it's using the same Postgres database as the dashboard rather than falling back to local SQLite.

## 4. Mobile app (Expo)

```
cd mobile
npm install
```

Find your laptop's LAN IP (`ipconfig` → IPv4 Address) and set it in `mobile/src/config.js`:

```js
export const API_BASE_URL = "http://<your-laptop-LAN-IP>:8000/api";
export const DEMO_MODE = false;
```

Allow the backend port through Windows Firewall (once, run PowerShell as Administrator):

```powershell
New-NetFirewallRule -DisplayName "FastAPI backend 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Any
```

Then:

```
npx expo start
```

Scan the QR code with Expo Go on a phone connected to the same Wi-Fi network as the laptop running the backend.

## 5. AI Engine — real CCTV feed (YOLOv8)

The Live Monitoring page's "AI Engine" camera card streams **real, live video** — not a simulation — by running YOLOv8 person detection on a phone acting as an IP camera.

1. Install the **IP Webcam** app (Play Store) on a phone connected to the **same Wi-Fi network as your PC**, open it, and tap **Start server**. Note the URL it shows, e.g. `http://192.168.x.x:8080`.
2. Edit `CCTV_SOURCE` near the top of `start.bat` (and `start-demo.bat`) to that URL — the address committed there belongs to whoever last tested it and won't be reachable on your network.
3. Install the Python dependencies once:
   ```
   pip install -r "ai engine/ai_engine/requirements.txt"
   ```
4. Run it directly (or just use `start.bat`, which launches it automatically):
   ```
   cd "ai engine"
   python run_live_detector.py --source http://<phone-ip>:8080
   ```

This serves the annotated MJPEG stream at `http://localhost:8082/stream` and posts live headcount/FPS telemetry to the dashboard's `/api/cctv/telemetry` route every ~1.5s. If the AI Engine card shows "AI Engine Stream Unavailable" or "OFFLINE", it means either the script isn't running or the phone's IP Webcam address is wrong/unreachable — check the `CCTV Streamer` window's log for connection retries.

All other cameras on the Live Monitoring page remain simulated (clearly labelled "SIMULATED FEED") since they represent institutes with no real hardware.

## Demo credentials (dashboard)

| Role | Username | Password |
|---|---|---|
| Central (MoSJE) | `admin` | `admin123` |
| State (Maharashtra) | `maha_official` | `state123` |
| State (Delhi) | `delhi_official` | `state123` |
| Inspector | `inspector1` | `inspector123` |
| Inspector | `inspector2` | `inspector123` |

Inspector accounts are also used to log in on the mobile app.
