import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config";
import { StatusPill } from "./RiskBadge";

const REFRESH_MS = 4000;

/**
 * Renders each camera's snapshot endpoint as an <img>, re-fetched on an
 * interval with a cache-busting query param. This is the same integration
 * shape a real deployment uses for the "grid view" tier (periodic snapshots,
 * not 24/7 streaming) described in the architecture — only the backend
 * source changes from a generated placeholder to a real RTSP->JPEG gateway.
 */
function CameraCard({ camera }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
      <img
        src={`${API_BASE_URL}${camera.snapshot_url}?_=${tick}`}
        alt={camera.name}
        className="aspect-video w-full object-cover"
      />
      <div className="flex items-center justify-between px-3 py-2">
        <span className="truncate text-xs text-ink-secondary">{camera.name}</span>
        <StatusPill status={camera.status} />
      </div>
    </div>
  );
}

export default function CameraGrid({ cameras }) {
  if (!cameras?.length) {
    return <p className="text-sm text-ink-muted">No cameras registered for this institute yet.</p>;
  }
  return (
    <div>
      <p className="mb-3 text-xs text-ink-muted">
        Simulated feed — snapshots refresh every {REFRESH_MS / 1000}s. In production this points at a real RTSP→JPEG
        media gateway.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cameras.map((c) => (
          <CameraCard key={c.id} camera={c} />
        ))}
      </div>
    </div>
  );
}
