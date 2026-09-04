"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { stateRollups } from "@/lib/analytics";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, PageHeader, Panel, ProgressBar, Select } from "@/components/ui/kit";
import { MapCanvas, DEFAULT_LAYERS, type MapLayers } from "@/components/map/MapCanvas";
import { StateIntelligencePanel } from "@/components/domain/blocks";
import { formatCompact, formatINRFromCrore, formatNumber } from "@/lib/utils";
import { Layers, Maximize2, RotateCcw } from "lucide-react";

const LAYER_META: { key: keyof MapLayers; label: string; hint: string }[] = [
  { key: "institutes", label: "Institutes", hint: "Colour-coded by institute state" },
  { key: "inspectors", label: "Inspectors", hint: "Live field positions from mobile app" },
  { key: "inspections", label: "Active inspections", hint: "Pulsing markers at inspection sites" },
  { key: "heatmap", label: "Risk heatmap", hint: "State-level risk intensity" },
  { key: "cctv", label: "CCTV status", hint: "Camera availability per institute" },
  { key: "alerts", label: "Alerts", hint: "Open critical alerts" },
  { key: "funds", label: "Funds", hint: "Allocation density" },
  { key: "beneficiaries", label: "Beneficiary density", hint: "Registered beneficiary concentration" },
  { key: "boundaries", label: "State boundaries", hint: "Administrative boundary layer" },
];

export default function NationalMapPage() {
  const router = useRouter();
  const { data, stateFilter, districtFilter, setStateFilter, setDistrictFilter } = useAppStore();
  const [layers, setLayers] = useState<MapLayers>(DEFAULT_LAYERS);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);
  const scopedInstitutes = useMemo(
    () => (data?.institutes ?? []).filter((i) => (stateFilter === "ALL" || i.stateCode === stateFilter) && (districtFilter === "ALL" || i.districtCode === districtFilter)),
    [data, stateFilter, districtFilter],
  );
  const scopedDataset = useMemo(() => {
    if (!data) return null;
    if (stateFilter === "ALL") return data;
    const institutes = data.institutes.filter((i) => i.stateCode === stateFilter || scopedInstitutes.some((s) => s.id === i.id));
    const ids = new Set(institutes.map((i) => i.id));
    return {
      ...data, institutes,
      cameras: data.cameras.filter((c) => ids.has(c.instituteId)),
      inspections: data.inspections.filter((i) => ids.has(i.instituteId)),
      alerts: data.alerts.filter((a) => ids.has(a.instituteId)),
    };
  }, [data, stateFilter, scopedInstitutes]);

  const stateRollup = rollups.find((r) => r.code === selectedState) ?? (stateFilter !== "ALL" ? rollups.find((r) => r.code === stateFilter) ?? null : null);
  const districts = useMemo(
    () => (data?.districts ?? []).filter((d) => (stateFilter === "ALL" ? true : d.stateCode === stateFilter))
      .map((d) => {
        const list = (data?.institutes ?? []).filter((i) => i.districtCode === d.code);
        return { ...d, institutes: list.length, highRisk: list.filter((i) => i.riskScore >= 61).length, overdue: list.filter((i) => i.lastInspectionDaysAgo > 90).length, beneficiaries: list.reduce((s, i) => s + i.beneficiariesClaimed, 0) };
      })
      .filter((d) => d.institutes > 0)
      .sort((a, b) => b.institutes - a.institutes),
    [data, stateFilter],
  );

  if (!data || !scopedDataset) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "National Map"]}
        title="National Map Workspace"
        subtitle="Hierarchical drill-down across India → state → district → institute → project → inspection → evidence, with layered operational intelligence."
        actions={<><DemoBadge /><Btn variant="secondary" size="sm" icon={<RotateCcw size={12} />} onClick={() => setLayers(DEFAULT_LAYERS)}>Reset layers</Btn><Btn variant="navy" size="sm" icon={<Maximize2 size={12} />} onClick={() => setFullscreen(true)}>Full screen</Btn></>}
      />

      <div className="grid gap-4 xl:grid-cols-[280px_1fr_320px]">
        {/* layers + filters */}
        <div className="space-y-4">
          <Panel title="Map layers" subtitle="Toggle operational overlays" actions={<Layers size={13} className="text-slate-400" />}>
            <ul className="space-y-1.5">
              {LAYER_META.map((l) => (
                <li key={l.key}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded px-1.5 py-1.5 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={layers[l.key]}
                      onChange={(e) => setLayers({ ...layers, [l.key]: e.target.checked })}
                      className="mt-[3px] h-3.5 w-3.5 accent-gov-blue-600"
                    />
                    <span className="min-w-0">
                      <span className="block text-[12px] font-semibold text-slate-800">{l.label}</span>
                      <span className="block text-[10.5px] leading-relaxed text-slate-500">{l.hint}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Scope" subtitle="Jurisdiction filters applied across the platform">
            <div className="space-y-2.5">
              <Select className="w-full" label="State" value={stateFilter} onChange={(v) => setStateFilter(v)} options={[{ value: "ALL", label: "All India" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
              <Select className="w-full" label="District" value={districtFilter} onChange={setDistrictFilter} options={[{ value: "ALL", label: "All districts" }, ...data.districts.filter((d) => stateFilter === "ALL" || d.stateCode === stateFilter).map((d) => ({ value: d.code, label: d.name }))]} />
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <p className="eyebrow">In scope</p>
                <p className="tabular mt-1 text-[18px] font-semibold text-slate-900">{formatNumber(scopedInstitutes.length)}</p>
                <p className="text-[10.5px] text-slate-500">institutes · {formatCompact(scopedInstitutes.reduce((s, i) => s + i.beneficiariesClaimed, 0))} beneficiaries</p>
              </div>
              <Btn variant="secondary" size="sm" className="w-full" onClick={() => { setStateFilter("ALL"); setDistrictFilter("ALL"); setSelectedState(null); }}>Clear scope</Btn>
            </div>
          </Panel>
        </div>

        {/* map */}
        <Panel
          title="Interactive national map"
          subtitle="Click a state for intelligence · zoom in for institute, CCTV and inspector detail"
          actions={<><Badge tone="blue">{layers.boundaries ? "Boundary layer" : "Markers only"}</Badge><Badge tone="navy">Zoom-aware clustering</Badge></>}
          dense
        >
          <div className="p-2">
            <MapCanvas
              data={scopedDataset}
              rollups={rollups}
              layers={layers}
              onSelectState={(code) => { setSelectedState(code); router.push(`/institutes?state=${code}`); }}
              onSelectInstitute={(i) => router.push(`/institutes/${i.id}`)}
              height={660}
            />
          </div>
        </Panel>

        {/* drill-down rail */}
        <div className="space-y-4">
          {stateRollup ? (
            <Panel title={stateRollup.name} subtitle="State intelligence panel">
              <StateIntelligencePanel rollup={stateRollup} onClose={() => setSelectedState(null)} />
            </Panel>
          ) : (
            <Panel title="State intelligence" subtitle="Select a state on the map">
              <EmptyState title="No state selected" hint="Click any state boundary or cluster marker to open the State Intelligence Panel with jurisdiction analytics." icon={<Layers size={20} />} />
            </Panel>
          )}

          <Panel title="District drill-down" subtitle={`${districts.length} districts in scope`} dense>
            <div className="max-h-[340px] overflow-auto">
              <DataTable
                rows={districts}
                maxHeight={330}
                keyOf={(d) => d.code}
                onRowClick={(d) => { setDistrictFilter(d.code); setStateFilter(d.stateCode); }}
                columns={[
                  { key: "name", header: "District", render: (d) => <span className="font-semibold text-slate-800">{d.name}</span> },
                  { key: "inst", header: "Inst.", render: (d) => <span className="tabular">{d.institutes}</span>, sortValue: (d) => d.institutes },
                  { key: "risk", header: "High risk", render: (d) => <span className="tabular font-semibold text-red-700">{d.highRisk}</span>, sortValue: (d) => d.highRisk },
                  { key: "over", header: "Overdue", render: (d) => <span className="tabular text-orange-700">{d.overdue}</span>, sortValue: (d) => d.overdue },
                  { key: "ben", header: "Benef.", render: (d) => <span className="tabular">{formatCompact(d.beneficiaries)}</span>, sortValue: (d) => d.beneficiaries },
                ]}
              />
            </div>
          </Panel>

          <Panel title="National layer summary">
            <div className="space-y-2.5">
              <ProgressBar label="Cameras online" value={Math.round((data.cameras.filter((c) => c.online).length / data.cameras.length) * 100)} tone="blue" />
              <ProgressBar label="Institutes under active inspection" value={Math.round((new Set(data.inspections.filter((i) => ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"].includes(i.status)).map((i) => i.instituteId)).size / data.institutes.length) * 100)} tone="green" />
              <ProgressBar label="High / critical risk share" value={Math.round((data.institutes.filter((i) => i.riskScore >= 61).length / data.institutes.length) * 100)} invert />
              <p className="text-[10.5px] leading-relaxed text-slate-500">
                Total monitored allocation {formatINRFromCrore(data.institutes.reduce((s, i) => s + i.fundAllocatedLakh, 0) / 100)} across {data.states.length} states and UTs.
              </p>
            </div>
          </Panel>
        </div>
      </div>

      {fullscreen && (
        <div className="fixed inset-0 z-[200] bg-slate-900/90 p-3">
          <div className="relative h-full w-full overflow-hidden rounded-lg border border-slate-700 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
              <p className="text-[13px] font-semibold text-slate-800">JAN-DRISHTI · National map — full screen</p>
              <Btn variant="secondary" size="xs" onClick={() => setFullscreen(false)}>Exit full screen</Btn>
            </div>
            <div className="h-[calc(100%-45px)]">
              <MapCanvas data={scopedDataset} rollups={rollups} layers={layers} onSelectInstitute={(i) => router.push(`/institutes/${i.id}`)} height="100%" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
