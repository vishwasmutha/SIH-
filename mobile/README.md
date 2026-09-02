# Smart Monitor — Inspector Field App

**Government Smart Real-Time Monitoring Ecosystem · Inspector Mobile App (Hackathon Prototype)**

The Inspector App is the **ground-truth acquisition layer** of the monitoring ecosystem. It is not a form-filler: it makes an inspector **prove physical presence**, capture **tamper-evident live evidence**, complete a structured inspection and **submit offline-safely** — so central officials get real-time, verifiable, non-manipulable field data from every government-funded institute.

---

## 1. What the app does

| Step | What happens |
|---|---|
| 1. Login | Credentials checked, token stored in SecureStore |
| 2. Dashboard | Inspector sees assigned inspections, summary counters, priorities |
| 3. Inspection details | Full briefing, instructions, risk score, expected beneficiaries |
| 4. GPS/Geofence verification | Real GPS fix vs institute coordinates; presence is **mandatory**, failure blocks progress |
| 5. Checklist | Data-driven PASS / FAIL / NOT VERIFIED per institute type; mandatory items gate submission |
| 6. Live evidence | expo-camera only — **no gallery upload path exists**; every photo carries GPS, accuracy, timestamps, type, remarks and a SHA-256 hash |
| 7. Surprise video verification | WAITING → INCOMING → ACTIVE → COMPLETED state architecture (WebRTC-ready, honestly not faked) |
| 8. Observations | Free text + severity (Normal / Concern / Critical) with measured language guidance |
| 9. Review & submit | Full summary with hard gates; submission **always succeeds locally** |
| 10. Sync | Offline-first queue uploads evidence files + the report when connectivity returns; statuses PENDING → SYNCING → SYNCED / FAILED |

## 2. Technology stack

- **React Native 0.86 + Expo SDK 57** (JavaScript / JSX — no TypeScript)
- **expo-router** (file-based routing)
- **expo-camera** (live evidence — `expo-image-picker` is **not** installed)
- **expo-location** (GPS + geofence; uses the platform `mocked` flag honestly)
- **expo-secure-store** (auth token), **expo-crypto** (SHA-256 hashes, UUIDs)
- **expo-file-system** (persistent evidence store + multipart upload), **expo-network** (connectivity)
- **@react-native-async-storage/async-storage** (offline cache, drafts, sync queue)
- Minimal dependencies; no WebRTC/AI/blockchain libraries (see §16–17)

## 3. Folder structure

```
mobile/
├── app/                          # expo-router routes (file-based)
│   ├── _layout.jsx               # providers + root stack
│   ├── index.jsx                 # Splash (branding + auth routing)
│   ├── login.jsx                 # Login
│   ├── (tabs)/
│   │   ├── _layout.jsx           # Home / Inspections / Sync / Profile tabs
│   │   ├── home.jsx              # Dashboard
│   │   ├── inspections.jsx       # My inspections (filters)
│   │   ├── sync.jsx              # Sync console (queue)
│   │   └── profile.jsx           # Profile
│   └── inspection/
│       ├── _layout.jsx           # Flow stack (navy headers, auth guard)
│       ├── [id].jsx              # Inspection details
│       └── [id]/
│           ├── location.jsx      # GPS / geofence verification
│           ├── checklist.jsx     # Data-driven checklist
│           ├── evidence.jsx      # LIVE camera evidence
│           ├── video.jsx         # Surprise video verification
│           ├── observations.jsx  # Inspector observations
│           ├── review.jsx        # Review & submit
│           └── success.jsx       # Submission receipt
├── src/
│   ├── config.js                 # ⭐ API_BASE_URL, DEMO_MODE — edit these!
│   ├── constants.js              # Statuses, evidence types, labels
│   ├── theme.js                  # Colors/spacing/typography tokens
│   ├── models.js                 # Documented data contracts
│   ├── components/               # ui.jsx, AppHeader, AppTabBar, cards, badges…
│   ├── services/                 # api, auth, location, checklist, evidence,
│   │                             # videoVerification, sync  (the only network boundary)
│   ├── state/                    # AppContext, SyncContext, InspectionContext, useInspectionData
│   ├── storage/                  # secureStore, asyncStore, evidenceStore, runtimeStore
│   ├── utils/                    # geo (haversine/geofence), format, demoData
│   └── …
├── assets/                       # icon, splash
├── app.json                      # Expo config + permission plugins
└── package.json                  # main = "expo-router/entry"
```

## 4. Installation

```bash
cd mobile
npm install
```

Requires Node 18+ (Node 20 recommended). All dependencies are pinned by `npx expo install`, so versions always match the installed SDK.

## 5. How to run in VS Code

1. Open the `mobile/` folder in VS Code.
2. `Ctrl + ~` to open the integrated terminal.
3. `npx expo start` → press `a` to open on an Android emulator, or scan the QR code with Expo Go.

Set the `<project>/.expo` folder in your `.gitignore` is already handled.

## 6. How to run on a physical Android phone

1. Install the **Expo Go** app from the Play Store.
2. Computer and phone must be on the **same Wi-Fi network** (a 5 GHz router is best; some guest networks block device-to-device traffic).
3. `npx expo start` in `mobile/`.
4. In Expo Go, scan the QR code (Android: QR scan is inside Expo Go; or `npx expo start --tunnel` if scanning fails on a corporate network).
5. Open the app → login with `inspector1` / `inspector123` (DEMO_MODE) → run the inspection flow. GPS works on-device only (an emulator returns a fake/zero location; use a real phone for location and camera).

## 7. How to configure API_BASE_URL

Everything lives in **`src/config.js`**:

```js
export const API_BASE_URL = "http://192.168.1.10:8000/api";
export const DEMO_MODE = false;   // flip to false to use your FastAPI backend
```

The URL is used by `src/services/api.js` only — no screen knows it. When you change it, every request follows.

## 8. How to find your computer's local IP

- **Windows:** `ipconfig` → look for `IPv4 Address` under your Wi-Fi adapter (e.g. `192.168.1.10`).
- **macOS:** System Settings → Wi-Fi → Details → TCP/IP → `IPv4 Address`.
- **Linux:** `ip addr` (or `hostname -I`).

## 9. Why localhost does not work on a physical phone

`localhost` / `127.0.0.1` always refers to **the device making the request** — inside the app that is the **phone itself**, not your computer. The phone has no FastAPI server running on port 8000, so every request fails instantly. You must use the computer's **LAN IP** (e.g. `192.168.1.10`) and keep both devices on the same network. The backend must also listen on `0.0.0.0` (FastAPI: `uvicorn main:app --host 0.0.0.0 --port 8000`), and the port must be open through the OS firewall.

## 10. How to enable camera/location permissions

- **Expo Go:** the OS prompts on first use — tap "Allow". To change later: Android Settings → Apps → Expo Go → Permissions.
- **Standalone build:** `app.json` already declares the permission plugins and Android permissions (`CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`) with user-facing usage strings.
- The app handles all denial paths gracefully and tells the inspector what to do (no crash, no silent failure).

## 11. Demo credentials

| | |
|---|---|
| Username | `inspector1` |
| Password | `inspector123` |

Works only while `DEMO_MODE = true`. The login form is pre-filled in demo mode; the demo backend **rejects every other credential** so the "invalid credentials" path can be demonstrated. A subtle **DEMO MODE** banner and a gold dot on the tab bar mark the demo build.

## 12. DEMO_MODE

`DEMO_MODE = true` (default in `src/config.js`) swaps the HTTP backend for an in-process mock (`src/services/api.js` → `demoApi`) that mirrors the real API responses, with realistic latency. Everything downstream (screens, offline queue, evidence records, sync engine) is identical — only the transport differs.

- `DEMO_GEOFENCE_OVERRIDE = true` (demo only): demo institutes are fictional, so after a real GPS check the inspector may continue even when the measured distance exceeds the radius — the real distance is displayed and the state is labelled **DEMO OVERRIDE**. With `DEMO_MODE = false`, the geofence is enforced strictly.
- The demo never pretends CCTV/video/AI is real: the video-verification screen labels its simulation, and the "attempt real call" button explicitly reports that WebRTC is not implemented.

## 13. How offline synchronization works

```
ONLINE  → API request → success → op status SYNCED
OFFLINE → work saved locally (evidence files + metadata + queue op)
          → status PENDING → connectivity returns (or app foregrounds)
          → replay the queue in order → server confirms → SYNCED
```

- Every capture is written to the app **document directory** (`Paths.document/inspector_evidence/<inspectionId>/`) before anything else — closing the app loses nothing.
- The queue (AsyncStorage key `sync_queue`) holds `{id, type, payload, retryCount, createdAt, status, lastError}` with statuses `PENDING / SYNCING / SYNCED / FAILED`.
- Evidence uploads are queued at capture time; the report submit is queued at submission. FIFO order guarantees evidence arrives before the report. A network failure pauses the whole pass (ops stay PENDING); a hard rejection (e.g. 401) marks that op FAILED and continues, and the Sync tab allows manual retry.
- Auto-sync triggers: app boot with a session, **network regain** (expo-network listener), app returning to foreground, and the manual "Sync now" button. The Sync tab badge shows pending counts ("3 inspections pending synchronization" appears on the dashboard and tab bar).

## 14. How to connect the app to the FastAPI backend

1. In `src/config.js` set `DEMO_MODE = false` and `API_BASE_URL = "http://<your-LAN-IP>:8000/api"`.
2. Implement the endpoints from `src/services/api.js` — the app's HTTP layer expects exactly:

```
POST /api/auth/login                          {username, password} → {access_token, token_type, user}
GET  /api/inspections                         → [Inspection]
GET  /api/inspections/{id}                    → Inspection (may include checklist[])
POST /api/inspections/{id}/verify-location    {latitude, longitude, accuracy, timestamp} → {verified, distance_meters, geofence_radius_meters}
POST /api/inspections/{id}/evidence           multipart: file + evidence_type, latitude, longitude, accuracy, captured_at, remarks, inspection_id, inspector_id, hash_sha256, device_timestamp → {evidence_id}
POST /api/inspections/{id}/submit             {checklist[], observations, severity, video_verification, client_report_id, ...} → {report_id}
GET  /api/inspections/{id}/status             → {video_verification: "incoming"|"none", ...}
GET  /api/me                                  → user
POST /api/sync                                sync receipt
```

3. Bearer token is attached automatically via `Authorization: Bearer <token>`; a 401 anywhere signs the inspector out.
4. Response shapes are defined in `src/models.js` (the app tolerates missing optional fields).

**Important:** the app must not be swapped to production mode without the backend reachable — check `validateBaseUrlConfig()` output on the Login screen, which warns when `API_BASE_URL` looks wrong (e.g. still `localhost`).

## 15. Known limitations (stated honestly)

- **Expo Go** does not allow `react-native-webrtc` or camera foreground services — the video verification screen is a state machine only. Real WebRTC needs a development build (`npx expo run:android`).
- **Anti-spoofing is partial.** The app reports the Android `mocked` flag when the OS exposes it; where it does not, it says "not available" rather than guessing. GPS spoofing, VPN-timestamp manipulation and camera "screenshot replay" cannot be fully prevented client-side — this is why server-side verification, media hashing and surprise VC exist.
- **SHA-256** hashing is best-effort (never blocks a capture); the hash is recorded for audit.
- **Voice-to-text** observations are not implemented (module not included); text input works and the architecture keeps observations as pure text.
- **No RTSP/CCTV integration** in the app; no AI-based anomaly detection (that belongs to the central AI engine).
- The sync engine is sequential (FIFO) by design — fine for dozens of photos, not for thousands.
- Mock **demo checklists** are keyword-matched to institute type; the backend should supply the real per-type checklist.

## 16. Future integration with WebRTC

`src/services/videoVerification.js` is the seam: `placeCall()` is an explicit stub that reports *"webrtc_not_available_in_expo_go"*. To go real:

1. Add `react-native-webrtc` and build with `npx expo run:android` (development build — not Expo Go).
2. Implement `placeCall()` to create a `RTCPeerConnection`, push the local stream to the existing `CameraView`-independent `<RTCView>`; the state machine (`WAITING/INCOMING/ACTIVE/COMPLETED/DECLINED`) and the screen UI stay unchanged.
3. Pair with a signaling endpoint (or extend `POST /api/inspections/{id}/status` with `session_id`/signal fields).

## 17. Future integration with real CCTV/AI backend

The central dashboard already consumes what this app produces. Next steps:

1. **Verify evidence server-side**: re-hash uploaded files, compare `hash_sha256`, deny mismatches; store GPS + timestamps as the evidence record's canonical copy.
2. **AI engine**: feed evidence images (and, later, institute CCTV via RTSP → ingestion service, not the phone) into CV pipelines for beneficiary-count estimation, attendance-sheet parsing, facility-usage anomaly detection. The app **reports** AI findings only after the backend provides them — `video_verification` and observations carry a `requires verification` flag for human adjudication.
3. **Chain of custody**: append-only server log keyed by `evidence_id` + `report_id`; risk scores recomputed per inspection; escalate to the dashboard's high-priority queue.

---

**Hackathon quick start:** `cd mobile && npm install && npx expo start` → scan with Expo Go → login `inspector1` / `inspector123` → START INSPECTION → walk through GPS verification → capture live evidence → submit. Stop the Wi-Fi mid-flow and submit anyway — the Sync tab shows the pending queue, and it drains automatically when connectivity returns.
