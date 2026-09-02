from datetime import datetime, timedelta, timezone
from pathlib import Path
from random import choice
import hashlib
import os

import jwt
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy import create_engine, String, Integer, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker, Session

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
DB_PATH = BASE_DIR / "monitoring.db"
SECRET = os.getenv("JWT_SECRET", "change-this-demo-secret")

engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    role: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(120))

class Institute(Base):
    __tablename__ = "institutes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    scheme: Mapped[str] = mapped_column(String(160))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    geofence_radius_m: Mapped[float] = mapped_column(Float, default=150)
    claimed_beneficiaries: Mapped[int] = mapped_column(Integer, default=0)
    risk_score: Mapped[float] = mapped_column(Float, default=10)
    status: Mapped[str] = mapped_column(String(30), default="Monitored")

class Inspection(Base):
    __tablename__ = "inspections"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institute_id: Mapped[int] = mapped_column(ForeignKey("institutes.id"))
    inspector_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="Assigned")
    scheduled_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    claimed_count: Mapped[int] = mapped_column(Integer, default=0)
    detected_count: Mapped[int] = mapped_column(Integer, default=0)
    inspector_notes: Mapped[str] = mapped_column(Text, default="")

class Evidence(Base):
    __tablename__ = "evidence"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    inspection_id: Mapped[int] = mapped_column(ForeignKey("inspections.id"))
    filename: Mapped[str] = mapped_column(String(255))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    captured_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    notes: Mapped[str] = mapped_column(Text, default="")

class Anomaly(Base):
    __tablename__ = "anomalies"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institute_id: Mapped[int] = mapped_column(ForeignKey("institutes.id"))
    inspection_id: Mapped[int | None] = mapped_column(ForeignKey("inspections.id"), nullable=True)
    type: Mapped[str] = mapped_column(String(80))
    severity: Mapped[str] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    status: Mapped[str] = mapped_column(String(30), default="Open")

Base.metadata.create_all(engine)


def pwd(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()

def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()

def seed():
    dbs = SessionLocal()
    if dbs.query(User).count() == 0:
        dbs.add_all([
            User(username="admin", password_hash=pwd("admin123"), role="official", name="MoSJE Official"),
            User(username="inspector1", password_hash=pwd("inspector123"), role="inspector", name="Inspector A"),
            User(username="inspector2", password_hash=pwd("inspector123"), role="inspector", name="Inspector B"),
        ])
    if dbs.query(Institute).count() == 0:
        dbs.add_all([
            Institute(name="Sahyog Senior Centre", scheme="Senior Citizen Support", latitude=19.0760, longitude=72.8777, claimed_beneficiaries=50, risk_score=22),
            Institute(name="Udaan Education Centre", scheme="Education Support", latitude=18.5204, longitude=73.8567, claimed_beneficiaries=40, risk_score=67),
            Institute(name="Asha Rehabilitation Home", scheme="Disability Support", latitude=28.6139, longitude=77.2090, claimed_beneficiaries=30, risk_score=81),
        ])
        dbs.flush()
    if dbs.query(Inspection).count() == 0:
        inspectors = dbs.query(User).filter(User.role == "inspector").all()
        institutes = dbs.query(Institute).all()
        for i, institute in enumerate(institutes):
            dbs.add(Inspection(institute_id=institute.id, inspector_id=inspectors[i % len(inspectors)].id, claimed_count=institute.claimed_beneficiaries))
    dbs.commit()
    dbs.close()
seed()

app = FastAPI(title="Smart Real-Time Monitoring API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

class LoginIn(BaseModel):
    username: str
    password: str
class LocationIn(BaseModel):
    latitude: float
    longitude: float
class CompleteIn(BaseModel):
    notes: str = ""
class AIAnalyzeIn(BaseModel):
    institute_id: int
    inspection_id: int | None = None
    claimed_count: int
    detected_count: int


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

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
security = HTTPBearer()
def auth(creds: HTTPAuthorizationCredentials = Depends(security), session: Session = Depends(db)):
    return current_user(creds.credentials, session)

@app.get("/api/health")
def health():
    return {"ok": True, "service": "smart-monitoring-api"}

@app.post("/api/auth/login")
def login(data: LoginIn, session: Session = Depends(db)):
    user = session.query(User).filter(User.username == data.username).first()
    if not user or user.password_hash != pwd(data.password):
        raise HTTPException(401, "Invalid credentials")
    return {"access_token": token_for(user), "token_type": "bearer", "user": {"id": user.id, "name": user.name, "role": user.role}}

@app.get("/api/me")
def me(user: User = Depends(auth)):
    return {"id": user.id, "name": user.name, "role": user.role}

@app.get("/api/institutes")
def institutes(user: User = Depends(auth), session: Session = Depends(db)):
    rows = session.query(Institute).all()
    return [{"id": x.id, "name": x.name, "scheme": x.scheme, "latitude": x.latitude, "longitude": x.longitude, "risk_score": x.risk_score, "status": x.status, "claimed_beneficiaries": x.claimed_beneficiaries} for x in rows]

@app.get("/api/inspections")
def inspections(user: User = Depends(auth), session: Session = Depends(db)):
    q = session.query(Inspection)
    if user.role == "inspector":
        q = q.filter(Inspection.inspector_id == user.id)
    rows = q.all()
    output = []
    for x in rows:
        institute = session.get(Institute, x.institute_id)
        inspector = session.get(User, x.inspector_id) if x.inspector_id else None
        output.append({"id": x.id, "institute_id": x.institute_id, "institute_name": institute.name, "scheme": institute.scheme, "inspector": inspector.name if inspector else None, "status": x.status, "claimed_count": x.claimed_count, "detected_count": x.detected_count, "notes": x.inspector_notes})
    return output

@app.get("/api/anomalies")
def anomalies(user: User = Depends(auth), session: Session = Depends(db)):
    rows = session.query(Anomaly).order_by(Anomaly.created_at.desc()).all()
    return [{"id": x.id, "institute_id": x.institute_id, "inspection_id": x.inspection_id, "type": x.type, "severity": x.severity, "message": x.message, "created_at": x.created_at.isoformat(), "status": x.status} for x in rows]

@app.post("/api/inspections/random-assign")
def random_assign(user: User = Depends(auth), session: Session = Depends(db)):
    if user.role != "official": raise HTTPException(403, "Officials only")
    inspectors = session.query(User).filter(User.role == "inspector").all()
    institutes = session.query(Institute).all()
    if not inspectors or not institutes: raise HTTPException(400, "No inspectors or institutes available")
    institute = choice(institutes)
    inspector = choice(inspectors)
    inspection = Inspection(institute_id=institute.id, inspector_id=inspector.id, claimed_count=institute.claimed_beneficiaries, status="Assigned")
    session.add(inspection); session.commit(); session.refresh(inspection)
    return {"message": "Random inspection assigned", "inspection_id": inspection.id, "inspector": inspector.name, "institute": institute.name}

@app.post("/api/inspections/{inspection_id}/start")
def start_inspection(inspection_id: int, data: LocationIn, user: User = Depends(auth), session: Session = Depends(db)):
    inspection = session.get(Inspection, inspection_id)
    if not inspection or inspection.inspector_id != user.id: raise HTTPException(404, "Inspection not found")
    institute = session.get(Institute, inspection.institute_id)
    # Haversine distance
    from math import radians, sin, cos, sqrt, atan2
    R = 6371000
    p1, p2 = radians(institute.latitude), radians(data.latitude)
    dp, dl = radians(data.latitude - institute.latitude), radians(data.longitude - institute.longitude)
    a = sin(dp/2)**2 + cos(p1)*cos(p2)*sin(dl/2)**2
    distance = 2 * R * atan2(sqrt(a), sqrt(1-a))
    if distance > institute.geofence_radius_m:
        raise HTTPException(400, f"Outside geofence ({distance:.0f}m away; allowed {institute.geofence_radius_m:.0f}m)")
    inspection.status = "In Progress"; inspection.started_at = datetime.now(timezone.utc)
    session.commit()
    return {"ok": True, "message": "Location verified", "distance_m": round(distance, 1)}

@app.post("/api/inspections/{inspection_id}/evidence")
async def evidence(inspection_id: int, latitude: float = Form(...), longitude: float = Form(...), notes: str = Form(""), file: UploadFile = File(...), user: User = Depends(auth), session: Session = Depends(db)):
    inspection = session.get(Inspection, inspection_id)
    if not inspection or inspection.inspector_id != user.id: raise HTTPException(404, "Inspection not found")
    safe_name = f"inspection_{inspection_id}_{int(datetime.now().timestamp())}_{Path(file.filename or 'evidence.jpg').name}"
    destination = UPLOAD_DIR / safe_name
    destination.write_bytes(await file.read())
    item = Evidence(inspection_id=inspection_id, filename=safe_name, latitude=latitude, longitude=longitude, notes=notes)
    session.add(item); session.commit(); session.refresh(item)
    return {"ok": True, "evidence_id": item.id, "url": f"/uploads/{safe_name}"}

@app.post("/api/inspections/{inspection_id}/complete")
def complete(inspection_id: int, data: CompleteIn, user: User = Depends(auth), session: Session = Depends(db)):
    inspection = session.get(Inspection, inspection_id)
    if not inspection or inspection.inspector_id != user.id: raise HTTPException(404, "Inspection not found")
    inspection.status = "Completed"; inspection.completed_at = datetime.now(timezone.utc); inspection.inspector_notes = data.notes
    session.commit()
    return {"ok": True, "message": "Inspection completed"}

@app.post("/api/ai/analyze")
def ai_analyze(data: AIAnalyzeIn, user: User = Depends(auth), session: Session = Depends(db)):
    if user.role != "official": raise HTTPException(403, "Officials only")
    institute = session.get(Institute, data.institute_id)
    if not institute: raise HTTPException(404, "Institute not found")
    inspection = session.get(Inspection, data.inspection_id) if data.inspection_id else None
    claimed, detected = data.claimed_count, data.detected_count
    diff = abs(claimed - detected)
    ratio = diff / max(claimed, 1)
    if ratio >= 0.40:
        severity = "High" if ratio >= 0.60 else "Medium"
        anomaly = Anomaly(institute_id=institute.id, inspection_id=inspection.id if inspection else None, type="Attendance Mismatch", severity=severity, message=f"Claimed {claimed} beneficiaries but AI detected {detected}.")
        session.add(anomaly)
        institute.risk_score = min(100, institute.risk_score + (20 if severity == "High" else 10))
        institute.status = "Needs Review"
    else:
        institute.risk_score = max(0, institute.risk_score - 3)
    if inspection:
        inspection.claimed_count = claimed; inspection.detected_count = detected
    session.commit()
    return {"anomaly": ratio >= 0.40, "difference": diff, "risk_score": institute.risk_score}

@app.get("/api/dashboard/summary")
def summary(user: User = Depends(auth), session: Session = Depends(db)):
    total = session.query(Institute).count()
    completed = session.query(Inspection).filter(Inspection.status == "Completed").count()
    active = session.query(Inspection).filter(Inspection.status == "In Progress").count()
    open_anomalies = session.query(Anomaly).filter(Anomaly.status == "Open").count()
    high_risk = session.query(Institute).filter(Institute.risk_score >= 70).count()
    return {"institutes": total, "completed_inspections": completed, "active_inspections": active, "open_anomalies": open_anomalies, "high_risk_institutes": high_risk}
