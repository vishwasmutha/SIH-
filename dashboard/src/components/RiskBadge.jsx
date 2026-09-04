function riskTier(score) {
  if (score >= 70) return { label: "High risk", className: "bg-status-critical/15 text-status-critical" };
  if (score >= 40) return { label: "Watch", className: "bg-status-warning/20 text-[#8a5a00]" };
  return { label: "Healthy", className: "bg-status-good/15 text-status-good" };
}

export function RiskBadge({ score }) {
  const tier = riskTier(score);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tier.className}`}>
      <span aria-hidden>●</span> {tier.label} ({Math.round(score)})
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const map = {
    High: "bg-status-critical/15 text-status-critical",
    Medium: "bg-status-serious/15 text-[#8a3f1f]",
    Low: "bg-status-warning/20 text-[#8a5a00]",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${map[severity] || map.Low}`}>
      {severity}
    </span>
  );
}

export function StatusPill({ status }) {
  const map = {
    Assigned: "bg-series-1/15 text-series-1",
    "In Progress": "bg-status-warning/20 text-[#8a5a00]",
    Completed: "bg-status-good/15 text-status-good",
    online: "bg-status-good/15 text-status-good",
    offline: "bg-status-critical/15 text-status-critical",
    ringing: "bg-status-warning/20 text-[#8a5a00]",
    active: "bg-status-good/15 text-status-good",
    declined: "bg-status-critical/15 text-status-critical",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${map[status] || "bg-hairline text-ink-secondary"}`}>
      {status}
    </span>
  );
}
