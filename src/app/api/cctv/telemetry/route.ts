import { NextResponse } from "next/server";

/**
 * In-memory store for the latest AI engine telemetry.
 * The YOLOv8 `run_live_detector.py` POSTs here every ~1.5s with live
 * detection data (headcount, confidence, bounding boxes, FPS).
 *
 * This is intentionally volatile — telemetry is ephemeral real-time data.
 * A page refresh or server restart just resets to "no data yet".
 */
let latestTelemetry: Record<string, unknown> | null = null;
let lastUpdated: number = 0;

export const dynamic = "force-dynamic";

/**
 * POST /api/cctv/telemetry
 * Called by the AI engine's detection loop to push live telemetry.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    latestTelemetry = {
      ...body,
      receivedAt: new Date().toISOString(),
    };
    lastUpdated = Date.now();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
}

/**
 * GET /api/cctv/telemetry
 * Polled by the dashboard to get the latest AI engine data.
 */
export async function GET() {
  const stale = Date.now() - lastUpdated > 10_000; // >10s = stale
  return NextResponse.json({
    connected: latestTelemetry !== null && !stale,
    stale,
    lastUpdated: lastUpdated > 0 ? new Date(lastUpdated).toISOString() : null,
    data: latestTelemetry,
  });
}
