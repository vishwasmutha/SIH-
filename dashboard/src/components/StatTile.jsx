export default function StatTile({ label, value, tone = "default" }) {
  const toneClass =
    {
      default: "text-ink",
      critical: "text-status-critical",
      good: "text-status-good",
    }[tone] || "text-ink";

  return (
    <div className="rounded-lg border border-hairline bg-surface px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-ink-muted">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</div>
    </div>
  );
}
