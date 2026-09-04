import { SeverityBadge } from "./RiskBadge";

export default function AnomalyFeed({ anomalies }) {
  if (!anomalies?.length) {
    return <p className="text-sm text-ink-muted">No anomalies flagged.</p>;
  }
  return (
    <div className="flex flex-col divide-y divide-hairline rounded-lg border border-hairline bg-surface">
      {anomalies.map((a) => (
        <div key={a.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
          <div className="min-w-0">
            <div className="text-sm font-medium">{a.type}</div>
            <div className="truncate text-xs text-ink-secondary">{a.message}</div>
            <div className="text-xs text-ink-muted">{new Date(a.created_at).toLocaleString()}</div>
          </div>
          <SeverityBadge severity={a.severity} />
        </div>
      ))}
    </div>
  );
}
