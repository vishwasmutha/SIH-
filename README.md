# Smart Real-Time Monitoring & Inspection Platform (SIH 26095)

Three parts, one shared PostgreSQL database:

- **`src/`** — Next.js dashboard (central/state government view)
- **`backend/`** — FastAPI service (auth, geofencing, evidence, anomaly detection — talks to the mobile app)
- **`mobile/`** — Expo/React Native inspector app

Data submitted from the mobile app (via FastAPI) shows up live in the Next.js dashboard, and vice versa — both read/write the same Postgres tables.

Once set up (see below), run **`start.bat`** on Windows to launch the dashboard, backend, and mobile bundler together, each in its own window.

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

## Demo credentials (dashboard)

| Role | Username | Password |
|---|---|---|
| Central (MoSJE) | `admin` | `admin123` |
| State (Maharashtra) | `maha_official` | `state123` |
| State (Delhi) | `delhi_official` | `state123` |
| Inspector | `inspector1` | `inspector123` |
| Inspector | `inspector2` | `inspector123` |

Inspector accounts are also used to log in on the mobile app.
