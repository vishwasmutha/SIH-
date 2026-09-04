import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";

export const dynamic = "force-dynamic";

/**
 * Stream descriptor endpoint.
 *
 * The prototype returns a SIMULATED source so the UI can render an AI-annotated
 * canvas feed. The descriptor is intentionally shaped so a production deployment
 * can swap `source` for `rtsp`/`webrtc` (media-gateway → WebRTC) without any
 * redesign of the player component.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const data = await getDataset();
  const camera = data.cameras.find((c) => c.id === id);
  if (!camera) return NextResponse.json({ error: "Camera not found" }, { status: 404 });

  return NextResponse.json({
    cameraId: camera.id,
    instituteId: camera.instituteId,
    instituteName: camera.instituteName,
    zone: camera.zone,
    label: camera.label,
    stream: {
      source: "SIMULATED",
      label: "SIMULATED FEED — demonstration only, not a government CCTV stream",
      transport: "canvas-simulation",
      futureTransport: "rtsp://gateway/{cameraId} → media-gateway → WebRTC (HLS fallback)",
      status: camera.streamStatus,
      fps: camera.fps,
      latencyMs: camera.latencyMs,
      quality: camera.quality,
      lastFrameSecondsAgo: camera.lastFrameSecondsAgo,
    },
    health: {
      online: camera.online,
      aiVision: camera.aiVision,
      uptimePct: camera.online ? 99.2 : 62.4,
      lastOnlineMinutesAgo: camera.lastOnlineMinutesAgo,
    },
    aiVision: {
      engine: "person-detection-v2 (simulated inference)",
      peopleDetected: camera.headcount,
      peak: camera.peakHeadcount,
      average: camera.avgHeadcount,
      capacity: camera.capacity,
      occupancyPct: Math.round((camera.headcount / Math.max(1, camera.capacity)) * 100),
      reportedAttendance: camera.reportedAttendance,
      mismatch: Math.max(0, camera.reportedAttendance - camera.headcount),
      confidence: camera.detectionConfidence,
      detections: camera.detections,
      anomaly: camera.anomaly,
      temporal: camera.occupancyTrend,
    },
    disclaimer: "AI outputs are decision-support signals and do not constitute a finding of wrongdoing.",
  });
}
