"""
shared_schema.py — the tables FastAPI shares with the Next.js dashboard
(src/db/schema.ts, Drizzle ORM).

IMPORTANT: Drizzle's schema.ts declares each column as
`camelCaseName: text("snake_case_name")` — the JS/TS property is camelCase
but the ACTUAL Postgres column is snake_case. Every Column below uses the
real snake_case name first, with `key="camelCase"` so the rest of this
backend's code (main.py) can keep referring to `.c.stateName` etc. exactly
as if it were reading src/lib/types.ts directly.

These are plain SQLAlchemy Core tables, not FastAPI's own ORM models,
deliberately restricted to the columns FastAPI actually reads or writes.
That is safe in both directions:

  - Against Postgres (DATABASE_URL set): Drizzle (`npx drizzle-kit push`)
    is the authority that creates these tables, with many more columns
    than declared here. FastAPI's create_all(checkfirst=True) sees them
    already exist and does nothing; FastAPI's queries only ever touch the
    columns declared here. FastAPI does NOT insert new institute rows in
    this mode — Next.js's own generator (ensureSeeded()) owns that, since
    the real `institutes` table has ~30 required columns this backend has
    no opinion on (ground-truth scores, fund figures, AI findings, etc).
  - Against local SQLite (no DATABASE_URL, standalone dev/demo mode):
    these tables don't exist yet, so create_all() creates them fresh with
    exactly this column set — the backend still works fully on its own,
    including seeding its own local demo institutes.
"""
from sqlalchemy import (
    MetaData, Table, Column, String, Integer, Float, Boolean, DateTime, JSON,
)

shared_metadata = MetaData()

institutes = Table(
    "institutes", shared_metadata,
    Column("id", String, primary_key=True),
    Column("name", String, nullable=False),
    Column("type", String, nullable=False),
    Column("scheme", String, nullable=False),
    Column("state_code", String, nullable=False, key="stateCode"),
    Column("state_name", String, nullable=False, key="stateName"),
    Column("district_code", String, nullable=False, key="districtCode"),
    Column("district_name", String, nullable=False, key="districtName"),
    Column("lat", Float, nullable=False),
    Column("lng", Float, nullable=False),
    Column("status", String, nullable=False),
    Column("health", String, nullable=False),
    Column("risk_score", Integer, nullable=False, key="riskScore"),
    Column("risk_level", String, nullable=False, key="riskLevel"),
    Column("beneficiaries_claimed", Integer, nullable=False, key="beneficiariesClaimed"),
    Column("beneficiaries_observed", Integer, nullable=False, key="beneficiariesObserved"),
)

inspectors = Table(
    "inspectors", shared_metadata,
    Column("id", String, primary_key=True),
    Column("name", String, nullable=False),
    Column("state_code", String, nullable=False, key="stateCode"),
    Column("region", String, nullable=False),
    Column("status", String, nullable=False),
    Column("lat", Float, nullable=False),
    Column("lng", Float, nullable=False),
    Column("current_assignment", String, nullable=True, key="currentAssignment"),
    Column("current_institute_id", String, nullable=True, key="currentInstituteId"),
    Column("last_inspection_days_ago", Integer, nullable=False, default=0, key="lastInspectionDaysAgo"),
    Column("inspections_completed", Integer, nullable=False, default=0, key="inspectionsCompleted"),
    Column("avg_inspection_minutes", Integer, nullable=False, default=0, key="avgInspectionMinutes"),
    Column("evidence_quality_pct", Integer, nullable=False, default=90, key="evidenceQualityPct"),
    Column("integrity_score", Integer, nullable=False, default=90, key="integrityScore"),
    Column("integrity_flags", JSON, nullable=False, default=list, key="integrityFlags"),
    Column("phone_masked", String, nullable=False, default="", key="phoneMasked"),
    Column("integrity_note", String, nullable=False, default="", key="integrityNote"),
)

inspections = Table(
    "inspections", shared_metadata,
    Column("id", String, primary_key=True),
    Column("institute_id", String, nullable=False, key="instituteId"),
    Column("inspector_id", String, nullable=False, key="inspectorId"),
    Column("mode", String, nullable=False),
    Column("status", String, nullable=False),
    Column("reason", String, nullable=False),
    Column("assigned_at", DateTime(timezone=True), nullable=False, key="assignedAt"),
    Column("scheduled_for", DateTime(timezone=True), nullable=False, key="scheduledFor"),
    Column("started_at", DateTime(timezone=True), nullable=True, key="startedAt"),
    Column("submitted_at", DateTime(timezone=True), nullable=True, key="submittedAt"),
    Column("duration_minutes", Integer, nullable=False, default=0, key="durationMinutes"),
    Column("distance_km", Float, nullable=False, default=0, key="distanceKm"),
    Column("eta_minutes", Integer, nullable=False, default=0, key="etaMinutes"),
    Column("geofence_verified", Boolean, nullable=False, default=False, key="geofenceVerified"),
    Column("evidence_count", Integer, nullable=False, default=0, key="evidenceCount"),
    Column("findings", JSON, nullable=False, default=list),
    Column("risk_before", Integer, nullable=False, key="riskBefore"),
    Column("risk_after", Integer, nullable=True, key="riskAfter"),
    Column("score", Integer, nullable=True),
    Column("location_hidden", Boolean, nullable=False, default=True, key="locationHidden"),
    Column("occupancy_observed", Integer, nullable=True, key="occupancyObserved"),
    Column("vc_initiated", Boolean, nullable=False, default=False, key="vcInitiated"),
)

evidence = Table(
    "evidence", shared_metadata,
    Column("id", String, primary_key=True),
    Column("inspection_id", String, nullable=False, key="inspectionId"),
    Column("institute_id", String, nullable=False, key="instituteId"),
    Column("inspector_id", String, nullable=False, key="inspectorId"),
    Column("type", String, nullable=False),
    Column("captured_at", DateTime(timezone=True), nullable=False, key="capturedAt"),
    Column("lat", Float, nullable=False),
    Column("lng", Float, nullable=False),
    Column("device", String, nullable=False),
    Column("size_kb", Integer, nullable=False, key="sizeKb"),
    Column("hash", String, nullable=False),
    Column("integrity_score", Integer, nullable=False, key="integrityScore"),
    Column("status", String, nullable=False),
    Column("checks", JSON, nullable=False, default=list),
    Column("ai_note", String, nullable=False, default="", key="aiNote"),
)

alerts = Table(
    "alerts", shared_metadata,
    Column("id", String, primary_key=True),
    Column("severity", String, nullable=False),
    Column("category", String, nullable=False),
    Column("title", String, nullable=False),
    Column("what", String, nullable=False),
    Column("why", String, nullable=False),
    Column("evidence_ref", String, nullable=False, default="", key="evidenceRef"),
    Column("risk_impact", Integer, nullable=False, default=0, key="riskImpact"),
    Column("recommended_action", String, nullable=False, default="", key="recommendedAction"),
    Column("institute_id", String, nullable=False, key="instituteId"),
    Column("created_at", DateTime(timezone=True), nullable=False, key="createdAt"),
    Column("status", String, nullable=False, default="OPEN"),
    Column("camera_id", String, nullable=True, key="cameraId"),
)
