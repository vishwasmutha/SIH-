from datetime import datetime, timedelta, timezone
from math import radians, sin, cos, sqrt, atan2
from pathlib import Path
from random import choice, randint
import hashlib
import json
import os

import jwt
from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy import create_engine, String, Integer, DateTime, select, insert, update, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker, Session

from shared_schema import (
    shared_metadata,
    institutes as t_institutes,
    inspectors as t_inspectors,
    inspections as t_inspections,
    evidence as t_evidence,
    alerts as t_alerts,
)

load_dotenv(Path(__file__).resolve().parent.parent / ".env.local")

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
DB_PATH = BASE_DIR / "monitoring.db"
SECRET = os.getenv("JWT_SECRET", "change-this-demo-secret")

# When DATABASE_URL is set, FastAPI reads/writes the SAME Postgres tables the
# Next.js dashboard (src/db/schema.ts, Drizzle) uses — a mobile-submitted
# inspection or evidence photo appears there directly, not via a sync job.
# Without it, FastAPI falls back to a fully self-contained local SQLite copy
# of the same table shapes, so the backend still runs standalone.
DATABASE_URL = os.getenv("DATABASE_URL")
SHARED_DB_ENABLED = False
engine = None

if DATABASE_URL:
    try:
        engine = create_engine(DATABASE_URL)
        with engine.connect() as conn:
            pass
        SHARED_DB_ENABLED = True
    except Exception as e:
        print(f"[WARN] PostgreSQL connection unavailable ({e}). Using local SQLite: {DB_PATH}")
        engine = None

if not engine:
    engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


class User(Base):
    """Auth stays FastAPI's own concern — Next.js's login is demo-persona-only
    with no real credential check; the mobile app needs real ones."""
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    role: Mapped[str] = mapped_column(String(20))  # central | state | inspector
    name: Mapped[str] = mapped_column(String(120))
    state: Mapped[str | None] = mapped_column(String(80), nullable=True)
    # For role == "inspector": the id of this user's row in the shared
    # `inspectors` table, so inspections/evidence they create reference a
    # real inspector the dashboard can render (name, region, etc.).
    shared_inspector_id: Mapped[str | None] = mapped_column(String(64), nullable=True)


class VCSession(Base):
    __tablename__ = "vc_sessions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institute_id: Mapped[str] = mapped_column(String(64))
    requested_by: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="ringing")  # ringing | active | declined | ended
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


Base.metadata.create_all(engine)
shared_metadata.create_all(engine, checkfirst=True)

STATUS_ORDER = [
    "ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED",
    "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE", "REPORT_SUBMITTED", "CLOSED",
]
STATUS_TO_MOBILE = {
    "ASSIGNED": "assigned", "EN_ROUTE": "assigned", "ARRIVED": "assigned",
    "GEOFENCE_VERIFIED": "in_progress", "INSPECTION_ACTIVE": "in_progress", "EVIDENCE_CAPTURE": "in_progress",
    "REPORT_SUBMITTED": "completed", "CLOSED": "completed",
}


def advance_status(current: str, candidate: str) -> str:
    """Never move an inspection backward through the 8-stage lifecycle."""
    try:
        return candidate if STATUS_ORDER.index(candidate) > STATUS_ORDER.index(current) else current
    except ValueError:
        return current


def pwd(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


LOCAL_INSTITUTES = [
    dict(id="INST-LOCAL-1", name="Sahyog Senior Centre", type="Senior Citizen Support", scheme="Senior Citizen Support",
         stateCode="MH", stateName="Maharashtra", districtCode="MH-MUM", districtName="Mumbai",
         lat=19.0760, lng=72.8777, status="ACTIVE", health="HEALTHY", riskScore=22, riskLevel="LOW",
         beneficiariesClaimed=50, beneficiariesObserved=50),
    dict(id="INST-LOCAL-2", name="Udaan Education Centre", type="Education Support", scheme="Education Support",
         stateCode="MH", stateName="Maharashtra", districtCode="MH-PUN", districtName="Pune",
         lat=18.5204, lng=73.8567, status="NEEDS_REVIEW", health="NEEDS_REVIEW", riskScore=67, riskLevel="HIGH",
         beneficiariesClaimed=40, beneficiariesObserved=40),
    dict(id="INST-LOCAL-3", name="Asha Rehabilitation Home", type="Disability Support", scheme="Disability Support",
         stateCode="DL", stateName="Delhi", districtCode="DL-NDL", districtName="New Delhi",
         lat=28.6139, lng=77.2090, status="NEEDS_REVIEW", health="HIGH_RISK", riskScore=81, riskLevel="CRITICAL",
         beneficiariesClaimed=30, beneficiariesObserved=30),
    dict(id="INST-LOCAL-4", name="Karuna Care Home", type="Senior Citizen Support", scheme="Senior Citizen Support",
         stateCode="DL", stateName="Delhi", districtCode="DL-SDL", districtName="South Delhi",
         lat=28.5245, lng=77.1855, status="ACTIVE", health="HEALTHY", riskScore=15, riskLevel="LOW",
         beneficiariesClaimed=35, beneficiariesObserved=35),
    dict(id="INST-LOCAL-5", name="Prerna Skill Centre", type="Education Support", scheme="Education Support",
         stateCode="KA", stateName="Karnataka", districtCode="KA-BLR", districtName="Bengaluru Urban",
         lat=12.9716, lng=77.5946, status="ACTIVE", health="NEEDS_REVIEW", riskScore=48, riskLevel="MODERATE",
         beneficiariesClaimed=60, beneficiariesObserved=60),
    dict(id="INST-LOCAL-6", name="Nirmal Shelter Home", type="Disability Support", scheme="Disability Support",
         stateCode="KA", stateName="Karnataka", districtCode="KA-MYS", districtName="Mysuru",
         lat=12.2958, lng=76.6394, status="NEEDS_REVIEW", health="HIGH_RISK", riskScore=73, riskLevel="HIGH",
         beneficiariesClaimed=25, beneficiariesObserved=25),
]


def seed():
    with SessionLocal() as dbs:
        if dbs.query(User).count() == 0:
            dbs.add_all([
                User(username="admin", password_hash=pwd("admin123"), role="central", name="MoSJE Central Official"),
                User(username="maha_official", password_hash=pwd("state123"), role="state", name="Maharashtra State Official", state="Maharashtra"),
                User(username="delhi_official", password_hash=pwd("state123"), role="state", name="Delhi State Official", state="Delhi"),
                User(username="inspector1", password_hash=pwd("inspector123"), role="inspector", name="Inspector A"),
                User(username="inspector2", password_hash=pwd("inspector123"), role="inspector", name="Inspector B"),
            ])
            dbs.commit()
        inspector_users = dbs.query(User).filter(User.role == "inspector").all()
        changed = False
        for u in inspector_users:
            if not u.shared_inspector_id:
                u.shared_inspector_id = f"INSP-LOCAL-{u.id}"
                changed = True
        if changed:
            dbs.commit()
        inspector_ids = {(u.shared_inspector_id, u.name) for u in inspector_users}

    with engine.begin() as conn:
        if not SHARED_DB_ENABLED:
            # Standalone mode only: FastAPI created this reduced-column
            # institutes table itself, so it's safe (and necessary) to seed
            # it. In shared mode the real table has ~30 required columns
            # (ground-truth scores, fund figures, AI findings...) that only
            # Next.js's own generator (ensureSeeded()) knows how to fill in.
            existing = conn.execute(select(func.count()).select_from(t_institutes)).scalar()
            if existing == 0:
                conn.execute(insert(t_institutes), LOCAL_INSTITUTES)
        for shared_id, name in inspector_ids:
            found = conn.execute(select(t_inspectors.c.id).where(t_inspectors.c.id == shared_id)).first()
            if not found:
                conn.execute(insert(t_inspectors).values(
                    id=shared_id, name=name, stateCode="NA", region="Field",
                    status="AVAILABLE", lat=20.5937, lng=78.9629, currentAssignment=None, currentInstituteId=None,
                    lastInspectionDaysAgo=0, inspectionsCompleted=0, avgInspectionMinutes=0,
                    evidenceQualityPct=90, integrityScore=90, integrityFlags=[],
                    phoneMasked="+91 XXXXXXXX00", integrityNote="",
                ))

seed()


def visible_state(user: User) -> str | None:
    """None = no restriction (central)."""
    return user.state if user.role == "state" else None


class ConnectionManager:
    def __init__(self):
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.active:
            self.active.remove(ws)

    async def broadcast(self, event: str, payload: dict):
        message = json.dumps({"event": event, "payload": payload}, default=str)
        dead = []
        for ws in self.active:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

manager = ConnectionManager()

app = FastAPI(title="Smart Real-Time Monitoring API", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


class LoginIn(BaseModel):
    username: str
    password: str

class VerifyLocationIn(BaseModel):
    latitude: float
    longitude: float
    accuracy: float | None = None
    timestamp: str | None = None

class SubmitIn(BaseModel):
    occupancy_observed: int | None = None
    severity: str | None = None       # "normal" | "concern" | "critical"
    observations: str | None = None
    checklist: list | None = None
    client_report_id: str | None = None

class RandomAssignIn(BaseModel):
    state: str | None = None


def token_for(user: User):
    return jwt.encode({"sub": str(user.id), "role": user.role, "exp": datetime.now(timezone.utc) + timedelta(hours=8)}, SECRET, algorithm="HS256")

def current_user(token: str, session: Session) -> User:
    try:
        payload = jwt.decode(token, SECRET, algorithms=["HS256"])
        user = session.get(User, int(payload["sub"]))
        if not user:
            raise ValueError()
        return user
    except Exception:
        raise HTTPException(401, "Invalid or expired token")

security = HTTPBearer()
def auth(creds: HTTPAuthorizationCredentials = Depends(security), session: Session = Depends(db)):
    return current_user(creds.credentials, session)


def institute_row(session: Session, institute_id: str):
    return session.execute(select(t_institutes).where(t_institutes.c.id == institute_id)).first()

def inspection_row(session: Session, inspection_id: str):
    return session.execute(select(t_inspections).where(t_inspections.c.id == inspection_id)).first()

def require_inspection(session: Session, inspection_id: str, user: User):
    insp = inspection_row(session, inspection_id)
    if not insp:
        raise HTTPException(404, "Inspection not found")
    if user.role == "inspector" and insp.inspectorId != user.shared_inspector_id:
        raise HTTPException(404, "Inspection not found")
    return insp

def priority_for(risk_score: int) -> str:
    if risk_score >= 70: return "high"
    if risk_score >= 40: return "medium"
    return "low"

def mobile_inspection_dict(insp, inst) -> dict:
    return {
        "id": insp.id,
        "instituteId": insp.instituteId,
        "instituteName": inst.name if inst else "Unknown Institute",
        "instituteType": inst.type if inst else "General",
        "latitude": inst.lat if inst else 0,
        "longitude": inst.lng if inst else 0,
        "geofenceRadius": 150,
        "expectedBeneficiaries": inst.beneficiariesClaimed if inst else 0,
        "priority": priority_for(inst.riskScore if inst else 0),
        "status": STATUS_TO_MOBILE.get(insp.status, "assigned"),
        "inspectionType": "Surprise Inspection" if insp.mode == "RANDOM" else "Priority Inspection",
        "address": f"{inst.districtName}, {inst.stateName}" if inst else "",
        "assignedAt": insp.assignedAt.isoformat() if insp.assignedAt else None,
        "assignedTo": insp.inspectorId,
        "previousRiskScore": insp.riskBefore,
        "instructions": [
            "Verify beneficiary attendance against the claimed count",
            "Capture geo-tagged photo evidence of the facility",
            "Record any discrepancies or concerns in the report",
        ],
    }


@app.get("/api/health")
def health():
    return {"ok": True, "service": "smart-monitoring-api", "shared_db": SHARED_DB_ENABLED}

@app.post("/api/auth/login")
def login(data: LoginIn, session: Session = Depends(db)):
    user = session.query(User).filter(User.username == data.username).first()
    if not user or user.password_hash != pwd(data.password):
        raise HTTPException(401, "Invalid credentials")
    token = token_for(user)
    return {"access_token": token, "token": token, "token_type": "bearer", "user": {"id": user.id, "name": user.name, "role": user.role, "state": user.state}}

@app.get("/api/me")
def me(user: User = Depends(auth)):
    return {"id": user.id, "name": user.name, "role": user.role, "state": user.state}


@app.get("/api/institutes")
def institutes(state: str | None = None, user: User = Depends(auth), session: Session = Depends(db)):
    q = select(t_institutes)
    scoped = visible_state(user)
    if scoped:
        q = q.where(t_institutes.c.stateName == scoped)
    if state:
        q = q.where(t_institutes.c.stateName == state)
    rows = session.execute(q).all()
    return [{"id": r.id, "name": r.name, "scheme": r.scheme, "state": r.stateName, "district": r.districtName,
             "latitude": r.lat, "longitude": r.lng, "risk_score": r.riskScore, "status": r.status,
             "claimed_beneficiaries": r.beneficiariesClaimed} for r in rows]


@app.get("/api/inspections")
def inspections(state: str | None = None, user: User = Depends(auth), session: Session = Depends(db)):
    q = select(t_inspections)
    if user.role == "inspector":
        q = q.where(t_inspections.c.inspectorId == user.shared_inspector_id)
    rows = session.execute(q).all()
    out = []
    for r in rows:
        inst = institute_row(session, r.instituteId)
        if state and (not inst or inst.stateName != state):
            continue
        scoped = visible_state(user)
        if scoped and (not inst or inst.stateName != scoped):
            continue
        out.append(mobile_inspection_dict(r, inst))
    return out

@app.get("/api/inspections/{inspection_id}")
def inspection_detail(inspection_id: str, user: User = Depends(auth), session: Session = Depends(db)):
    insp = require_inspection(session, inspection_id, user)
    inst = institute_row(session, insp.instituteId)
    return mobile_inspection_dict(insp, inst)


@app.post("/api/inspections/{inspection_id}/verify-location")
async def verify_location(inspection_id: str, data: VerifyLocationIn, user: User = Depends(auth), session: Session = Depends(db)):
    insp = require_inspection(session, inspection_id, user)
    inst = institute_row(session, insp.instituteId)
    if not inst:
        raise HTTPException(404, "Institute not found")
    R = 6371000
    p1, p2 = radians(inst.lat), radians(data.latitude)
    dp, dl = radians(data.latitude - inst.lat), radians(data.longitude - inst.lng)
    a = sin(dp / 2) ** 2 + cos(p1) * cos(p2) * sin(dl / 2) ** 2
    distance = 2 * R * atan2(sqrt(a), sqrt(1 - a))
    radius = 150
    verified = distance <= radius
    if verified:
        session.execute(update(t_inspections).where(t_inspections.c.id == inspection_id).values(
            status=advance_status(insp.status, "GEOFENCE_VERIFIED"), geofenceVerified=True, locationHidden=False,
            startedAt=insp.startedAt or datetime.now(timezone.utc),
        ))
        session.commit()
        await manager.broadcast("inspection_geofence_verified", {"inspection_id": inspection_id, "institute_id": inst.id})
    return {"verified": verified, "distance_meters": round(distance, 1), "radius_meters": radius}


@app.post("/api/inspections/{inspection_id}/evidence")
async def upload_evidence(
    inspection_id: str,
    evidence_type: str = Form("other"),
    latitude: float = Form(...),
    longitude: float = Form(...),
    accuracy: float = Form(0),
    captured_at: str = Form(""),
    remarks: str = Form(""),
    inspector_id: str = Form(""),
    hash_sha256: str = Form(""),
    device_timestamp: str = Form(""),
    file: UploadFile = File(...),
    user: User = Depends(auth),
    session: Session = Depends(db),
):
    insp = require_inspection(session, inspection_id, user)
    body = await file.read()
    digest = hash_sha256 or hashlib.sha256(body).hexdigest()
    safe_name = f"{inspection_id}_{int(datetime.now().timestamp())}_{Path(file.filename or 'evidence.jpg').name}"
    (UPLOAD_DIR / safe_name).write_bytes(body)
    evidence_id = f"EVD-{inspection_id}-{int(datetime.now().timestamp())}"
    session.execute(insert(t_evidence).values(
        id=evidence_id, inspectionId=inspection_id, instituteId=insp.instituteId,
        inspectorId=user.shared_inspector_id or inspector_id or "unknown",
        type="LIVE_PHOTO", capturedAt=datetime.now(timezone.utc), lat=latitude, lng=longitude,
        device="Mobile App", sizeKb=max(1, len(body) // 1024), hash=digest, integrityScore=90,
        status="PENDING_REVIEW",
        checks=[{"label": "Geofence verified before capture", "pass": bool(insp.geofenceVerified),
                 "note": remarks or "No remarks provided"}],
        aiNote=f"{evidence_type.replace('_', ' ').title()} evidence captured via mobile inspection app.",
    ))
    session.execute(update(t_inspections).where(t_inspections.c.id == inspection_id).values(
        evidenceCount=insp.evidenceCount + 1,
        status=advance_status(insp.status, "EVIDENCE_CAPTURE"),
    ))
    session.commit()
    await manager.broadcast("evidence_uploaded", {"inspection_id": inspection_id, "institute_id": insp.instituteId, "evidence_id": evidence_id})
    return {"ok": True, "evidence_id": evidence_id, "url": f"/uploads/{safe_name}"}


@app.post("/api/inspections/{inspection_id}/submit")
async def submit_inspection(inspection_id: str, data: SubmitIn, user: User = Depends(auth), session: Session = Depends(db)):
    insp = require_inspection(session, inspection_id, user)
    inst = institute_row(session, insp.instituteId)
    now = datetime.now(timezone.utc)
    duration = 0
    if insp.startedAt:
        started = insp.startedAt if insp.startedAt.tzinfo else insp.startedAt.replace(tzinfo=timezone.utc)
        duration = max(0, int((now - started).total_seconds() // 60))

    claimed = inst.beneficiariesClaimed if inst else 0
    observed = data.occupancy_observed if data.occupancy_observed is not None else claimed
    ratio = abs(claimed - observed) / max(claimed, 1)
    anomaly = ratio >= 0.40 or data.severity == "critical"
    risk_after = insp.riskBefore
    if inst:
        if anomaly:
            severity_bump = 20 if (ratio >= 0.60 or data.severity == "critical") else 10
            risk_after = min(100, inst.riskScore + severity_bump)
            new_status = "NEEDS_REVIEW"
        else:
            risk_after = max(0, inst.riskScore - 3)
            new_status = inst.status
        session.execute(update(t_institutes).where(t_institutes.c.id == inst.id).values(
            riskScore=risk_after, status=new_status, beneficiariesObserved=observed,
        ))

    findings = []
    if data.observations:
        findings.append({"label": "Inspector observation", "severity": (data.severity or "normal").upper() if data.severity != "normal" else "OK", "text": data.observations})
    if anomaly:
        findings.append({"label": "Attendance mismatch", "severity": "HIGH" if ratio >= 0.6 else "MEDIUM", "text": f"Claimed {claimed}, observed {observed}."})

    session.execute(update(t_inspections).where(t_inspections.c.id == inspection_id).values(
        status=advance_status(insp.status, "REPORT_SUBMITTED"), submittedAt=now, durationMinutes=duration,
        occupancyObserved=observed, riskAfter=risk_after, findings=findings,
    ))

    if anomaly and inst:
        alert_id = f"ALT-{inspection_id}"
        session.execute(insert(t_alerts).values(
            id=alert_id, severity="CRITICAL" if ratio >= 0.6 or data.severity == "critical" else "MEDIUM",
            category="ATTENDANCE", title=f"Attendance mismatch at {inst.name}",
            what=f"Claimed {claimed} beneficiaries, mobile inspection observed {observed}.",
            why="Reported attendance deviates significantly from the claimed count.",
            evidenceRef=inspection_id, riskImpact=risk_after - insp.riskBefore,
            recommendedAction="Escalate for review and cross-verify with beneficiary confirmation.",
            instituteId=inst.id, createdAt=now, status="OPEN", cameraId=None,
        ))

    session.commit()
    await manager.broadcast("inspection_submitted", {"inspection_id": inspection_id, "institute_id": insp.instituteId, "anomaly": anomaly})
    return {"ok": True, "report_id": inspection_id, "reportId": inspection_id, "anomaly": anomaly}


@app.get("/api/inspections/{inspection_id}/status")
def inspection_status(inspection_id: str, user: User = Depends(auth), session: Session = Depends(db)):
    insp = require_inspection(session, inspection_id, user)
    ringing = (
        session.query(VCSession)
        .filter(VCSession.institute_id == insp.instituteId, VCSession.status == "ringing")
        .order_by(VCSession.created_at.desc())
        .first()
    )
    if ringing:
        return {"inspection_id": inspection_id, "video_verification": "incoming", "session_id": ringing.id, "status": STATUS_TO_MOBILE.get(insp.status, "assigned")}
    return {"inspection_id": inspection_id, "video_verification": "not_requested", "status": STATUS_TO_MOBILE.get(insp.status, "assigned")}


@app.post("/api/sync")
def sync(receipt: dict, user: User = Depends(auth)):
    return {"ok": True, "received": True}


@app.post("/api/inspections/random-assign")
async def random_assign(data: RandomAssignIn = RandomAssignIn(), user: User = Depends(auth), session: Session = Depends(db)):
    if user.role not in ("central", "state"):
        raise HTTPException(403, "Officials only")
    scope_state = user.state if user.role == "state" else data.state
    if user.role == "state" and data.state and data.state != user.state:
        raise HTTPException(403, "Outside your state")
    q = select(t_institutes)
    if scope_state:
        q = q.where(t_institutes.c.stateName == scope_state)
    institute_rows = session.execute(q).all()
    if not institute_rows:
        raise HTTPException(400, "No institutes available")
    institute = choice(institute_rows)

    inspector_users = session.query(User).filter(User.role == "inspector", User.shared_inspector_id.isnot(None)).all()
    if not inspector_users:
        raise HTTPException(400, "No inspectors available")
    inspector_user = choice(inspector_users)

    inspection_id = f"INS-{datetime.now(timezone.utc).year}-{randint(100000, 999999)}"
    now = datetime.now(timezone.utc)
    session.execute(insert(t_inspections).values(
        id=inspection_id, instituteId=institute.id, inspectorId=inspector_user.shared_inspector_id,
        mode="RANDOM", status="ASSIGNED", reason="Randomised allocation — anti-collusion control",
        assignedAt=now, scheduledFor=now + timedelta(minutes=30), startedAt=None, submittedAt=None,
        durationMinutes=0, distanceKm=0, etaMinutes=20, geofenceVerified=False, evidenceCount=0,
        findings=[], riskBefore=institute.riskScore, riskAfter=None, score=None,
        locationHidden=True, occupancyObserved=None, vcInitiated=False,
    ))
    session.commit()
    await manager.broadcast("inspection_assigned", {
        "inspection_id": inspection_id, "inspector": inspector_user.name, "institute": institute.name, "institute_id": institute.id,
    })
    return {"message": "Random inspection assigned", "inspection_id": inspection_id, "inspector": inspector_user.name, "institute": institute.name}


@app.get("/api/anomalies")
def anomalies(state: str | None = None, user: User = Depends(auth), session: Session = Depends(db)):
    q = select(t_alerts).order_by(t_alerts.c.createdAt.desc())
    rows = session.execute(q).all()
    scoped = visible_state(user)
    out = []
    for r in rows:
        inst = institute_row(session, r.instituteId)
        target = state or scoped
        if target and (not inst or inst.stateName != target):
            continue
        out.append({"id": r.id, "institute_id": r.instituteId, "type": r.category, "severity": r.severity,
                     "message": r.what, "created_at": r.createdAt.isoformat(), "status": r.status})
    return out


class VCTriggerIn(BaseModel):
    institute_id: str | None = None
    state: str | None = None

@app.post("/api/vc/random-trigger")
async def vc_random_trigger(data: VCTriggerIn, user: User = Depends(auth), session: Session = Depends(db)):
    if user.role not in ("central", "state"):
        raise HTTPException(403, "Officials only")
    if data.institute_id:
        institute = institute_row(session, data.institute_id)
        if not institute:
            raise HTTPException(404, "Institute not found")
        if user.role == "state" and institute.stateName != user.state:
            raise HTTPException(403, "Outside your state")
    else:
        scope_state = user.state if user.role == "state" else data.state
        q = select(t_institutes)
        if scope_state:
            q = q.where(t_institutes.c.stateName == scope_state)
        rows = session.execute(q).all()
        if not rows:
            raise HTTPException(400, "No institutes available")
        institute = choice(rows)
    row = VCSession(institute_id=institute.id, requested_by=user.id, status="ringing")
    session.add(row); session.commit(); session.refresh(row)
    await manager.broadcast("vc_ringing", {"session_id": row.id, "institute_id": institute.id, "institute_name": institute.name})
    return {"session_id": row.id, "institute_id": institute.id, "institute_name": institute.name, "status": row.status}

@app.get("/api/vc/{session_id}/status")
def vc_status(session_id: int, session: Session = Depends(db)):
    row = session.get(VCSession, session_id)
    if not row:
        raise HTTPException(404, "Session not found")
    return {"session_id": row.id, "institute_id": row.institute_id, "status": row.status}

class VCRespondIn(BaseModel):
    accept: bool

@app.post("/api/vc/{session_id}/respond")
async def vc_respond(session_id: int, data: VCRespondIn, session: Session = Depends(db)):
    row = session.get(VCSession, session_id)
    if not row:
        raise HTTPException(404, "Session not found")
    row.status = "active" if data.accept else "declined"
    session.commit()
    await manager.broadcast("vc_status", {"session_id": row.id, "status": row.status, "institute_id": row.institute_id})
    return {"session_id": row.id, "status": row.status}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(ws)
