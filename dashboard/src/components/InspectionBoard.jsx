import { StatusPill } from "./RiskBadge";

const COLUMNS = ["Assigned", "In Progress", "Completed"];

export default function InspectionBoard({ inspections }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {COLUMNS.map((col) => {
        const rows = inspections.filter((i) => i.status === col);
        return (
          <div key={col} className="rounded-lg border border-hairline bg-surface">
            <div className="flex items-center justify-between border-b border-hairline px-3 py-2">
              <span className="text-sm font-medium">{col}</span>
              <span className="text-xs text-ink-muted">{rows.length}</span>
            </div>
            <div className="flex flex-col gap-2 p-3">
              {rows.length === 0 && <p className="text-xs text-ink-muted">None</p>}
              {rows.map((r) => (
                <div key={r.id} className="rounded-md border border-hairline p-2">
                  <div className="text-sm font-medium">{r.institute_name}</div>
                  <div className="text-xs text-ink-secondary">{r.scheme}</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-xs text-ink-muted">{r.inspector || "Unassigned"}</span>
                    <StatusPill status={r.status} />
                  </div>
                  {r.status === "Completed" && (
                    <div className="mt-1 text-xs text-ink-muted">
                      Claimed {r.claimed_count} · Detected {r.detected_count}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
