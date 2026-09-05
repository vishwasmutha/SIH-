import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  alerts as alertsTable, auditEvents as auditTable, beneficiaries as beneficiariesTable, cameras as camerasTable,
  complaints as complaintsTable, districtEntities, evidence as evidenceTable, funds as fundsTable,
  inspections as inspectionsTable, inspectors as inspectorsTable, institutes as institutesTable,
  meta, notifications as notificationsTable, services as servicesTable, stateEntities,
} from "@/db/schema";
import { generateDataset } from "@/data/generate";
import type { Dataset, Inspection, InspectionStatus } from "@/lib/types";

const SEED_KEY = "seed_version";
const SEED_VERSION = "jd-2026-02-18-01";

let cache: { at: number; data: Dataset } | null = null;
let seedPromise: Promise<void> | null = null;
const TTL = 60_000;

function iso(v: Date | string | null): string | null {
  if (!v) return null;
  return typeof v === "string" ? v : v.toISOString();
}
function isoReq(v: Date | string): string {
  return typeof v === "string" ? v : v.toISOString();
}

async function chunkInsert<T>(rows: T[], insert: (batch: T[]) => Promise<unknown>, size = 200) {
  for (let i = 0; i < rows.length; i += size) {
    await insert(rows.slice(i, i + size));
  }
}

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const existing = await db.select().from(meta).where(eq(meta.key, SEED_KEY)).limit(1);
    if (existing[0]?.value === SEED_VERSION) return;
    const data = generateDataset();

    await db.delete(institutesTable);
    await db.delete(camerasTable);
    await db.delete(inspectorsTable);
    await db.delete(inspectionsTable);
    await db.delete(evidenceTable);
    await db.delete(alertsTable);
    await db.delete(complaintsTable);
    await db.delete(fundsTable);
    await db.delete(beneficiariesTable);
    await db.delete(auditTable);
    await db.delete(notificationsTable);
    await db.delete(stateEntities);
    await db.delete(districtEntities);
    await db.delete(servicesTable);

    await chunkInsert(data.states, (b) => db.insert(stateEntities).values(b));
    await chunkInsert(data.districts, (b) => db.insert(districtEntities).values(b));
    await chunkInsert(
      data.institutes.map((i) => ({ ...i, nextInspectionInDays: i.nextInspectionInDays ?? null })),
      (b) => db.insert(institutesTable).values(b),
    );
    await chunkInsert(data.cameras.map((c) => ({ ...c, anomaly: c.anomaly ?? null })), (b) => db.insert(camerasTable).values(b));
    await chunkInsert(data.inspectors.map((i) => ({ ...i, currentAssignment: i.currentAssignment ?? null, currentInstituteId: i.currentInstituteId ?? null })), (b) => db.insert(inspectorsTable).values(b));
    await chunkInsert(
      data.inspections.map((i) => ({
        id: i.id, instituteId: i.instituteId, inspectorId: i.inspectorId, mode: i.mode, status: i.status,
        reason: i.reason, assignedAt: new Date(i.assignedAt), scheduledFor: new Date(i.scheduledFor),
        startedAt: i.startedAt ? new Date(i.startedAt) : null, submittedAt: i.submittedAt ? new Date(i.submittedAt) : null,
        durationMinutes: i.durationMinutes, distanceKm: i.distanceKm, etaMinutes: i.etaMinutes,
        geofenceVerified: i.geofenceVerified, evidenceCount: i.evidenceCount, findings: i.findings,
        riskBefore: i.riskBefore, riskAfter: i.riskAfter, score: i.score, locationHidden: i.locationHidden,
        occupancyObserved: i.occupancyObserved, vcInitiated: i.vcInitiated,
      })),
      (b) => db.insert(inspectionsTable).values(b),
    );
    await chunkInsert(
      data.evidence.map((e) => ({ ...e, capturedAt: new Date(e.capturedAt) })),
      (b) => db.insert(evidenceTable).values(b),
    );
    await chunkInsert(
      data.alerts.map((a) => ({ ...a, createdAt: new Date(a.createdAt), cameraId: a.cameraId ?? null })),
      (b) => db.insert(alertsTable).values(b),
    );
    await chunkInsert(
      data.complaints.map((c) => ({ ...c, receivedAt: new Date(c.receivedAt), resolvedInDays: c.resolvedInDays ?? null })),
      (b) => db.insert(complaintsTable).values(b),
    );
    await chunkInsert(data.funds, (b) => db.insert(fundsTable).values(b));
    await chunkInsert(data.beneficiaries, (b) => db.insert(beneficiariesTable).values(b));
    await chunkInsert(
      data.auditEvents.map((a) => ({ at: new Date(a.at), user: a.user, role: a.role, action: a.action, entity: a.entity, entityId: a.entityId, status: a.status, ip: a.ip })),
      (b) => db.insert(auditTable).values(b),
    );
    await chunkInsert(data.notifications.map((n) => ({ ...n, at: new Date(n.at), link: n.link ?? null })), (b) => db.insert(notificationsTable).values(b));
    await chunkInsert(data.services, (b) => db.insert(servicesTable).values(b));

    await db.insert(meta).values({ key: SEED_KEY, value: SEED_VERSION }).onConflictDoUpdate({ target: meta.key, set: { value: SEED_VERSION } });
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

export async function getDataset(force = false): Promise<Dataset> {
  if (!force && cache && Date.now() - cache.at < TTL) return cache.data;

  try {
    await ensureSeeded();

    const [states, districts, instRows, camRows, inspRows, inspRecordRows, evRows, alRows, cmpRows, fundRows, benRows, audRows, svcRows, ntfRows] = await Promise.all([
      db.select().from(stateEntities), db.select().from(districtEntities), db.select().from(institutesTable),
      db.select().from(camerasTable), db.select().from(inspectorsTable), db.select().from(inspectionsTable),
      db.select().from(evidenceTable), db.select().from(alertsTable), db.select().from(complaintsTable),
      db.select().from(fundsTable), db.select().from(beneficiariesTable), db.select().from(auditTable),
      db.select().from(servicesTable), db.select().from(notificationsTable),
    ]);

    const instMap = new Map(instRows.map((i) => [i.id, i]));
    const inspMap = new Map(inspRows.map((i) => [i.id, i]));
    const stateMap = new Map(states.map((s) => [s.code, s]));

    const raw = {
      cameras: camRows.map((c) => {
        const inst = instMap.get(c.instituteId);
        return {
          ...c, instituteName: inst?.name ?? "—", districtName: inst?.districtName ?? "—", stateName: inst?.stateName ?? "—",
          anomaly: c.anomaly ?? null,
        };
      }),
      inspectors: inspRows.map((i) => ({
        ...i, stateName: stateMap.get(i.stateCode)?.name ?? i.stateCode,
        currentAssignment: i.currentAssignment ?? null, currentInstituteId: i.currentInstituteId ?? null,
      })),
      inspections: inspRecordRows.map((r) => {
        const inst = instMap.get(r.instituteId);
        const insp = inspMap.get(r.inspectorId);
        return {
          ...r, instituteName: inst?.name ?? "—", districtName: inst?.districtName ?? "—", stateName: inst?.stateName ?? "—",
          inspectorName: insp?.name ?? "—", assignedAt: isoReq(r.assignedAt), scheduledFor: isoReq(r.scheduledFor),
          startedAt: iso(r.startedAt), submittedAt: iso(r.submittedAt), riskAfter: r.riskAfter ?? null,
          score: r.score ?? null, occupancyObserved: r.occupancyObserved ?? null,
        };
      }),
      evidence: evRows.map((e) => ({
        ...e, capturedAt: isoReq(e.capturedAt), instituteName: instMap.get(e.instituteId)?.name ?? "—",
        inspectorName: inspMap.get(e.inspectorId)?.name ?? "—",
      })),
      alerts: alRows.map((a) => ({
        ...a, createdAt: isoReq(a.createdAt), instituteName: instMap.get(a.instituteId)?.name ?? "—",
        stateName: instMap.get(a.instituteId)?.stateName ?? "—", districtName: instMap.get(a.instituteId)?.districtName ?? "—",
        cameraId: a.cameraId ?? undefined,
      })),
      complaints: cmpRows.map((c) => ({
        ...c, receivedAt: isoReq(c.receivedAt), resolvedInDays: c.resolvedInDays ?? null,
        instituteName: instMap.get(c.instituteId)?.name ?? "—", districtName: instMap.get(c.instituteId)?.districtName ?? "—",
        stateName: instMap.get(c.instituteId)?.stateName ?? "—",
      })),
      auditEvents: audRows.map((a) => ({ ...a, id: String(a.id), at: isoReq(a.at) }))
        .sort((x, y) => y.at.localeCompare(x.at)),
      notifications: ntfRows.map((n) => ({ ...n, at: isoReq(n.at), link: n.link ?? undefined }))
        .sort((x, y) => y.at.localeCompare(x.at)),
    };

    const data: Dataset = {
      generatedAt: new Date().toISOString(),
      states: states as unknown as Dataset["states"],
      districts: districts as unknown as Dataset["districts"],
      institutes: instRows as unknown as Dataset["institutes"],
      cameras: raw.cameras as unknown as Dataset["cameras"],
      inspectors: raw.inspectors as unknown as Dataset["inspectors"],
      inspections: raw.inspections as unknown as Dataset["inspections"],
      evidence: raw.evidence as unknown as Dataset["evidence"],
      alerts: raw.alerts as unknown as Dataset["alerts"],
      complaints: raw.complaints as unknown as Dataset["complaints"],
      funds: fundRows as unknown as Dataset["funds"],
      beneficiaries: benRows as unknown as Dataset["beneficiaries"],
      auditEvents: raw.auditEvents as unknown as Dataset["auditEvents"],
      services: svcRows as unknown as Dataset["services"],
      notifications: raw.notifications as unknown as Dataset["notifications"],
    };

    cache = { at: Date.now(), data };
    return data;
  } catch (err) {
    console.warn("[DB] Database query error, using generated demo dataset:", (err as Error).message);
    const data = generateDataset();
    cache = { at: Date.now(), data };
    return data;
  }
}

export async function logAudit(input: { user: string; role: string; action: string; entity: string; entityId: string; status?: string; ip?: string }) {
  await db.insert(auditTable).values({
    at: new Date(), user: input.user, role: input.role, action: input.action, entity: input.entity,
    entityId: input.entityId, status: input.status ?? "SUCCESS", ip: input.ip ?? "10.24.11.8",
  });
}

export async function pushNotification(input: { severity: string; title: string; detail: string; link?: string }) {
  const id = `NTF-${Date.now().toString(36).toUpperCase()}`;
  await db.insert(notificationsTable).values({ id, severity: input.severity, title: input.title, detail: input.detail, at: new Date(), link: input.link ?? null });
  return id;
}

export async function insertInspection(record: {
  id: string; instituteId: string; inspectorId: string; mode: string; status: InspectionStatus; reason: string;
  scheduledFor: string; distanceKm: number; etaMinutes: number; riskBefore: number;
}) {
  await db.insert(inspectionsTable).values({
    ...record, assignedAt: new Date(), scheduledFor: new Date(record.scheduledFor), startedAt: null,
    submittedAt: null, durationMinutes: 0, geofenceVerified: false, evidenceCount: 0, findings: [],
    riskAfter: null, score: null, locationHidden: true, occupancyObserved: null, vcInitiated: false,
  });
}

export async function updateInspectionStatus(id: string, status: InspectionStatus, patch: Partial<{ riskAfter: number; occupancyObserved: number; evidenceCount: number; geofenceVerified: boolean; locationHidden: boolean; submittedAt: string; vcInitiated: boolean }> = {}) {
  await db.update(inspectionsTable).set({
    status,
    ...(patch.riskAfter !== undefined ? { riskAfter: patch.riskAfter } : {}),
    ...(patch.occupancyObserved !== undefined ? { occupancyObserved: patch.occupancyObserved } : {}),
    ...(patch.evidenceCount !== undefined ? { evidenceCount: patch.evidenceCount } : {}),
    ...(patch.geofenceVerified !== undefined ? { geofenceVerified: patch.geofenceVerified } : {}),
    ...(patch.locationHidden !== undefined ? { locationHidden: patch.locationHidden } : {}),
    ...(patch.submittedAt ? { submittedAt: new Date(patch.submittedAt) } : {}),
    ...(patch.vcInitiated !== undefined ? { vcInitiated: patch.vcInitiated } : {}),
  }).where(eq(inspectionsTable.id, id));
  const data = await getDataset(true);
  const rec = data.inspections.find((i) => i.id === id);
  if (rec) {
    await db.update(inspectorsTable).set({
      status: status === "ASSIGNED" ? "ONLINE" : "ON_INSPECTION",
      currentAssignment: id, currentInstituteId: rec.instituteId,
    }).where(eq(inspectorsTable.id, rec.inspectorId));
  }
}

export async function setAlertStatus(id: string, status: "OPEN" | "ACKNOWLEDGED" | "REVIEWED") {
  await db.update(alertsTable).set({ status }).where(eq(alertsTable.id, id));
}

export async function setEvidenceStatus(id: string, status: "VERIFIED" | "PENDING_REVIEW" | "FLAGGED") {
  await db.update(evidenceTable).set({ status }).where(eq(evidenceTable.id, id));
}

export async function appendInspectionFinding(id: string, finding: Inspection["findings"][number]) {
  const data = await getDataset(true);
  const inspection = data.inspections.find((i) => i.id === id);
  if (!inspection) return;
  await db.update(inspectionsTable).set({ findings: [...inspection.findings, finding] }).where(eq(inspectionsTable.id, id));
}

export async function markNotificationsRead() {
  await db.update(notificationsTable).set({ read: true }).where(and(eq(notificationsTable.read, false), sql`1 = 1`));
}

export function invalidateCache() {
  cache = null;
}
