import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api";
import { useLiveEvents } from "../state/LiveEventsContext";
import StatTile from "../components/StatTile";
import CameraGrid from "../components/CameraGrid";
import InspectionBoard from "../components/InspectionBoard";
import AnomalyFeed from "../components/AnomalyFeed";
import VCPanel from "../components/VCPanel";
import { RiskBadge } from "../components/RiskBadge";

export default function InstituteDetail() {
  const { id } = useParams();
  const instituteId = Number(id);
  const [institute, setInstitute] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const { subscribe } = useLiveEvents();

  const load = useCallback(() => {
    api.institutes().then((rows) => setInstitute(rows.find((r) => r.id === instituteId)));
    api.cameras(instituteId).then(setCameras);
    api.inspections().then((rows) => setInspections(rows.filter((r) => r.institute_id === instituteId)));
    api.anomalies().then((rows) => setAnomalies(rows.filter((r) => r.institute_id === instituteId)));
  }, [instituteId]);

  useEffect(load, [load]);
  useEffect(() => subscribe((data) => {
    if (data.payload?.institute_id === instituteId) load();
  }), [subscribe, load, instituteId]);

  if (!institute) return <p className="text-sm text-ink-muted">Loading institute…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to={`/state/${encodeURIComponent(institute.state)}`} className="text-xs text-series-1 hover:underline">
          ← {institute.state}
        </Link>
        <h1 className="mt-1 text-xl font-semibold">{institute.name}</h1>
        <p className="text-sm text-ink-secondary">
          {institute.district}, {institute.state} · {institute.scheme}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Claimed beneficiaries" value={institute.claimed_beneficiaries} />
        <StatTile label="Status" value={institute.status} />
        <div className="rounded-lg border border-hairline bg-surface px-4 py-3">
          <div className="text-xs uppercase tracking-wide text-ink-muted">Risk</div>
          <div className="mt-1.5">
            <RiskBadge score={institute.risk_score} />
          </div>
        </div>
        <StatTile label="Open inspections" value={inspections.filter((i) => i.status !== "Completed").length} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Cameras</h2>
          <CameraGrid cameras={cameras} />
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Video verification</h2>
          <VCPanel instituteId={instituteId} label="Call this institute now" />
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
