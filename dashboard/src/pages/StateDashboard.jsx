import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { useLiveEvents } from "../state/LiveEventsContext";
import StatTile from "../components/StatTile";
import InstituteMap from "../components/InstituteMap";
import InspectionBoard from "../components/InspectionBoard";
import AnomalyFeed from "../components/AnomalyFeed";
import VCPanel from "../components/VCPanel";
import { RiskBadge } from "../components/RiskBadge";
import { Link } from "react-router-dom";

export default function StateDashboard() {
  const { stateName } = useParams();
  const [summary, setSummary] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [assignMsg, setAssignMsg] = useState("");
  const { subscribe } = useLiveEvents();

  const load = useCallback(() => {
    api.summary(stateName).then(setSummary);
    api.institutes(stateName).then(setInstitutes);
    api.inspections(stateName).then(setInspections);
    api.anomalies(stateName).then(setAnomalies);
  }, [stateName]);

  useEffect(load, [load]);
  useEffect(() => subscribe((data) => {
    if (["inspection_assigned", "anomaly_detected", "vc_status"].includes(data.event)) load();
  }), [subscribe, load]);

  async function assignRandom() {
    setAssignMsg("Assigning…");
    try {
      const res = await api.randomAssign(stateName);
      setAssignMsg(`${res.inspector} → ${res.institute}`);
    } catch (e) {
      setAssignMsg(e.message);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">{stateName} overview</h1>
        <p className="text-sm text-ink-secondary">Institutes, inspections and anomalies scoped to {stateName}.</p>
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
          <h2 className="mb-3 text-sm font-semibold">Institute map</h2>
          <InstituteMap institutes={institutes} height={300} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-hairline bg-surface p-4">
            <h2 className="mb-2 text-sm font-semibold">Random inspection assignment</h2>
            <p className="mb-3 text-xs text-ink-muted">Random within {stateName} only.</p>
            <button
              onClick={assignRandom}
              className="w-full rounded-md bg-series-1 px-3 py-2 text-sm font-medium text-white"
            >
              Assign now
            </button>
            {assignMsg && <p className="mt-2 text-xs text-ink-secondary">{assignMsg}</p>}
          </div>
          <VCPanel state={stateName} label="Trigger random VC in state" />
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold">Institutes</h2>
        <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-hairline text-left text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Institute</th>
                <th className="px-3 py-2 font-medium">District</th>
                <th className="px-3 py-2 font-medium">Scheme</th>
                <th className="px-3 py-2 font-medium">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {institutes.map((i) => (
                <tr key={i.id}>
                  <td className="px-3 py-2">
                    <Link to={`/institute/${i.id}`} className="text-series-1 hover:underline">
                      {i.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-ink-secondary">{i.district}</td>
                  <td className="px-3 py-2 text-ink-secondary">{i.scheme}</td>
                  <td className="px-3 py-2">
                    <RiskBadge score={i.risk_score} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold">Inspections</h2>
        <InspectionBoard inspections={inspections} />
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold">Anomalies</h2>
        <AnomalyFeed anomalies={anomalies} />
      </div>
    </div>
  );
}
