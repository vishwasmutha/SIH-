import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useLiveEvents } from "../state/LiveEventsContext";
import StatTile from "../components/StatTile";
import StateRiskChart from "../components/StateRiskChart";
import InstituteMap from "../components/InstituteMap";
import AnomalyFeed from "../components/AnomalyFeed";
import VCPanel from "../components/VCPanel";
import { RiskBadge } from "../components/RiskBadge";

export default function NationalDashboard() {
  const [summary, setSummary] = useState(null);
  const [states, setStates] = useState([]);
  const [institutes, setInstitutes] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [assignMsg, setAssignMsg] = useState("");
  const { subscribe } = useLiveEvents();

  const load = useCallback(() => {
    api.summary().then(setSummary);
    api.stateRollup().then(setStates);
    api.institutes().then(setInstitutes);
    api.anomalies().then((rows) => setAnomalies(rows.slice(0, 8)));
  }, []);

  useEffect(load, [load]);
  useEffect(() => subscribe((data) => {
    if (["inspection_assigned", "anomaly_detected", "vc_status"].includes(data.event)) load();
  }), [subscribe, load]);

  async function assignRandom() {
    setAssignMsg("Assigning…");
    try {
      const res = await api.randomAssign();
      setAssignMsg(`${res.inspector} → ${res.institute}`);
    } catch (e) {
      setAssignMsg(e.message);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">National overview</h1>
        <p className="text-sm text-ink-secondary">All states and institutes running under DoSJE schemes.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatTile label="Institutes" value={summary?.institutes ?? "—"} />
        <StatTile label="Active inspections" value={summary?.active_inspections ?? "—"} />
        <StatTile label="Completed" value={summary?.completed_inspections ?? "—"} />
        <StatTile label="Open anomalies" value={summary?.open_anomalies ?? "—"} tone="critical" />
        <StatTile label="High-risk institutes" value={summary?.high_risk_institutes ?? "—"} tone="critical" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-hairline bg-surface p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Average risk score by state</h2>
          </div>
          <StateRiskChart rows={states} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-hairline bg-surface p-4">
            <h2 className="mb-2 text-sm font-semibold">Random inspection assignment</h2>
            <p className="mb-3 text-xs text-ink-muted">
              Assigns a nationwide-random inspector to a nationwide-random institute — the unpredictability is the
              anti-collusion control.
            </p>
            <button
              onClick={assignRandom}
              className="w-full rounded-md bg-series-1 px-3 py-2 text-sm font-medium text-white"
            >
              Assign now
            </button>
            {assignMsg && <p className="mt-2 text-xs text-ink-secondary">{assignMsg}</p>}
          </div>
          <VCPanel label="Trigger nationwide-random VC" />
        </div>
      </div>

      <div className="rounded-lg border border-hairline bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold">Institute map</h2>
        <InstituteMap institutes={institutes} height={340} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-sm font-semibold">States</h2>
          <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
            <table className="w-full text-sm">
              <thead className="border-b border-hairline text-left text-xs uppercase text-ink-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">State</th>
                  <th className="px-3 py-2 font-medium">Institutes</th>
                  <th className="px-3 py-2 font-medium">Avg risk</th>
                  <th className="px-3 py-2 font-medium">Open anomalies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {states.map((s) => (
                  <tr key={s.state}>
                    <td className="px-3 py-2">
                      <Link to={`/state/${encodeURIComponent(s.state)}`} className="text-series-1 hover:underline">
                        {s.state}
                      </Link>
                    </td>
                    <td className="px-3 py-2 tabular-nums">{s.institutes}</td>
                    <td className="px-3 py-2">
                      <RiskBadge score={s.avg_risk_score} />
                    </td>
                    <td className="px-3 py-2 tabular-nums">{s.open_anomalies}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Recent anomalies</h2>
          <AnomalyFeed anomalies={anomalies} />
        </div>
      </div>
    </div>
  );
}
