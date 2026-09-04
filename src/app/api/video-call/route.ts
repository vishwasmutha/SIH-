import { NextResponse } from "next/server";
import { db } from "@/db";
import { inspections as inspectionsTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getDataset, invalidateCache, logAudit, pushNotification } from "@/server/data";

export const dynamic = "force-dynamic";

/**
 * Random video conference session.
 * Prototype returns a simulated session descriptor. The signalling payload is
 * shaped for a WebRTC SFU so a real gateway can be attached later.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as { inspectionId?: string; officer?: string };
  const data = await getDataset();
  const inspection = body.inspectionId ? data.inspections.find((i) => i.id === body.inspectionId) : undefined;
  const sessionId = `VC-2026-${Date.now().toString().slice(-6)}`;

  await db.update(inspectionsTable).set({ vcInitiated: true }).where(eq(inspectionsTable.id, inspection?.id ?? ""));
  await logAudit({
    user: body.officer ?? "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN",
    action: "Random video conference initiated", entity: "VC", entityId: sessionId,
  });
  await pushNotification({
    severity: "LOW", title: "Random VC session started",
    detail: `${sessionId}${inspection ? ` · ${inspection.instituteName}` : ""} · location verified at session start.`,
    link: inspection ? `/inspections/${inspection.id}` : "/live-monitoring",
  });
  invalidateCache();

  return NextResponse.json({
    sessionId,
    inspectionId: inspection?.id ?? null,
    institute: inspection ? { id: inspection.instituteId, name: inspection.instituteName } : null,
    participants: [
      { id: "official", name: body.officer ?? "Dr. A. Raghavan, IAS", role: "Government Official", muted: false, video: true, simulated: true },
      { id: inspection?.inspectorId ?? "inspector", name: inspection?.inspectorName ?? "Field Inspector", role: "Inspector (Mobile App)", muted: false, video: true, simulated: true },
      { id: "institute-rep", name: "Institute Representative", role: "Institute", muted: true, video: true, simulated: true },
    ],
    signalling: {
      transport: "SIMULATED",
      future: "WebRTC SFU · 6 regions · DTLS-SRTP",
      iceServers: "simulated",
      roomKey: sessionId.toLowerCase(),
    },
    verification: {
      locationVerified: true,
      geoFence: inspection?.geofenceVerified ?? false,
      timestamp: new Date().toISOString(),
      recording: "WORM vault · EVD reference generated on end",
    },
    controls: ["MUTE", "CAMERA", "SCREEN_SHARE", "CAPTURE_EVIDENCE", "ADD_OBSERVATION", "END_CALL"],
    disclaimer: "Simulated session for prototype demonstration.",
  });
}
