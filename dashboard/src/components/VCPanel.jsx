import { useState } from "react";
import { api } from "../api";
import { StatusPill } from "./RiskBadge";

/**
 * Triggers a random (or targeted) video-verification call to an institute's
 * registered on-site device. This is the WebRTC-call mechanism, distinct from
 * the CCTV camera grid — no hardware dependency, works over any connection.
 */
export default function VCPanel({ instituteId, state, label = "Trigger random VC check" }) {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function trigger() {
    setBusy(true);
    setError("");
    try {
      const res = await api.vcTrigger(instituteId, state);
      setSession(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-hairline bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium">Video verification</div>
          <div className="text-xs text-ink-muted">Simulated WebRTC ring to the institute's registered device.</div>
        </div>
        <button
          onClick={trigger}
          disabled={busy}
          className="whitespace-nowrap rounded-md bg-series-1 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? "Calling…" : label}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-status-critical">{error}</p>}
      {session && (
        <div className="mt-3 flex items-center justify-between rounded-md border border-hairline px-3 py-2 text-sm">
          <span>{session.institute_name}</span>
          <StatusPill status={session.status} />
        </div>
      )}
    </div>
  );
}
