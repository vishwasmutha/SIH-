"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { CircleMarker, GeoJSON, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { Camera, Dataset, Institute, Inspector } from "@/lib/types";
import type { StateRollup } from "@/lib/analytics";
import { cn, formatINRFromCrore, formatNumber, healthColor } from "@/lib/utils";

export interface MapLayers {
  institutes: boolean; inspectors: boolean; inspections: boolean; heatmap: boolean;
  cctv: boolean; alerts: boolean; funds: boolean; beneficiaries: boolean; boundaries: boolean;
}

export const DEFAULT_LAYERS: MapLayers = {
  institutes: true, inspectors: false, inspections: true, heatmap: true,
  cctv: false, alerts: true, funds: false, beneficiaries: false, boundaries: true,
};

const BOUNDARY_SOURCES = [
  "https://cdn.jsdelivr.net/gh/udit-001/india-maps-data@main/geojson/india.geojson",
  "https://raw.githubusercontent.com/udit-001/india-maps-data/main/geojson/india.geojson",
];

function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  useEffect(() => { onZoom(map.getZoom()); }, [map, onZoom]);
  return null;
}

function FitBounds({ institutes }: { institutes: Institute[] }) {
  const map = useMap();
  useEffect(() => {
    if (institutes.length > 1) {
      map.fitBounds(L.latLngBounds(institutes.map((i) => [i.lat, i.lng] as [number, number])).pad(0.22), { animate: false });
    }
  }, [institutes, map]);
  return null;
}

export function NationalMap({
  data, rollups, layers = DEFAULT_LAYERS, onSelectState, onSelectInstitute, focusInstituteId, height = 520, dense = false,
}: {
  data: Dataset; rollups: StateRollup[]; layers?: MapLayers; onSelectState?: (code: string) => void;
  onSelectInstitute?: (institute: Institute) => void; focusInstituteId?: string; height?: number; dense?: boolean;
}) {
  const [zoom, setZoom] = useState(5);
  const [boundaries, setBoundaries] = useState<GeoJSON.FeatureCollection | null>(null);
  const [boundaryStatus, setBoundaryStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const cache = useRef<GeoJSON.FeatureCollection | null>(null);

  useEffect(() => {
    if (cache.current) { setBoundaries(cache.current); setBoundaryStatus("ready"); return; }
    let cancelled = false;
    (async () => {
      for (const url of BOUNDARY_SOURCES) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7000);
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (!res.ok) continue;
          const json = (await res.json()) as GeoJSON.FeatureCollection;
          if (!cancelled) { cache.current = json; setBoundaries(json); setBoundaryStatus("ready"); }
          return;
        } catch { /* try next source */ }
      }
      if (!cancelled) setBoundaryStatus("unavailable");
    })();
    return () => { cancelled = true; };
  }, []);

  const institutes = useMemo(() => data.institutes, [data.institutes]);
  const inspectionsByInstitute = useMemo(() => {
    const map = new Map<string, boolean>();
    data.inspections.forEach((i) => { if (["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"].includes(i.status)) map.set(i.instituteId, true); });
    return map;
  }, [data.inspections]);
  const openAlerts = useMemo(() => data.alerts.filter((a) => a.status === "OPEN" && a.severity === "CRITICAL").slice(0, 60), [data.alerts]);
  const cameraByInstitute = useMemo(() => {
    const map = new Map<string, Camera[]>();
    data.cameras.forEach((c) => { const arr = map.get(c.instituteId) ?? []; arr.push(c); map.set(c.instituteId, arr); });
    return map;
  }, [data.cameras]);

  const focus = institutes.find((i) => i.id === focusInstituteId);
  const showInstituteMarkers = zoom >= 6 || !!focus;
  const rollupByCode = useMemo(() => new Map(rollups.map((r) => [r.code, r])), [rollups]);

  const inspectorIcon = useMemo(() => L.divIcon({
    className: "",
    html: `<div class="relative grid h-[14px] w-[14px] place-items-center rounded-full border-2 border-white bg-blue-600 shadow-md" style="color:#2563EB"><span class="absolute inset-[-5px] rounded-full border-2 border-blue-500/70" style="animation:marker-ring 2s ease-out infinite"></span></div>`,
    iconSize: [14, 14], iconAnchor: [7, 7],
  }), []);

  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-200" style={{ height }}>
      <MapContainer
        center={focus ? [focus.lat, focus.lng] : [22.8, 79.4]}
        zoom={focus ? 12 : 5}
        minZoom={4}
        maxZoom={17}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
        attributionControl
        preferCanvas
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap &copy; CARTO · JAN-DRISHTI prototype'
        />
        <ZoomWatcher onZoom={setZoom} />
        {focus && <FitBounds institutes={[focus]} />}

        {layers.boundaries && boundaries && (
          <GeoJSON
            data={boundaries}
            style={() => ({ color: "#173761", weight: 1, opacity: 0.55, fillOpacity: 0.02 })}
            onEachFeature={(feature, layer) => {
              const name = (feature.properties?.st_nm ?? feature.properties?.ST_NM ?? feature.properties?.NAME_1 ?? "") as string;
              if (name) {
                layer.bindTooltip(name.toUpperCase(), { className: "map-tooltip", sticky: true });
                layer.on("click", () => {
                  const match = rollups.find((r) => r.name.toLowerCase() === String(name).toLowerCase());
                  if (match && onSelectState) onSelectState(match.code);
                });
              }
            }}
          />
        )}

        {/* state-level risk heatmap / clusters */}
        {layers.heatmap && rollups.map((r) => (
          <CircleMarker
            key={`heat-${r.code}`}
            center={[r.lat, r.lng]}
            radius={Math.min(46, 8 + Math.sqrt(r.institutes) * 4.4)}
            pathOptions={{
              color: r.avgRisk > 70 ? "#DC2626" : r.avgRisk > 55 ? "#F97316" : r.avgRisk > 40 ? "#EAB308" : "#059669",
              fillColor: r.avgRisk > 70 ? "#DC2626" : r.avgRisk > 55 ? "#F97316" : r.avgRisk > 40 ? "#EAB308" : "#059669",
              fillOpacity: 0.13, weight: 1, opacity: 0.45,
            }}
            eventHandlers={{ click: () => onSelectState?.(r.code) }}
          >
            <Tooltip className="map-tooltip" direction="top">
              <div className="text-[11px]">
                <p className="font-bold text-slate-800">{r.name}</p>
                <p>{r.institutes} institutes · avg risk {r.avgRisk}</p>
                <p>{r.highRisk} high risk · {r.overdue} overdue</p>
                <p className="text-slate-500">Click for state intelligence</p>
              </div>
            </Tooltip>
          </CircleMarker>
        ))}

        {/* funds layer */}
        {layers.funds && rollups.map((r) => (
          <CircleMarker
            key={`fund-${r.code}`}
            center={[r.lat + 0.35, r.lng - 0.35]}
            radius={Math.min(26, 5 + r.fundsCr / 6)}
            pathOptions={{ color: "#047857", fillColor: "#10B981", fillOpacity: 0.2, weight: 1 }}
          >
            <Tooltip className="map-tooltip"><span className="text-[11px] font-semibold">{r.name}: {formatINRFromCrore(r.fundsCr)} monitored</span></Tooltip>
          </CircleMarker>
        ))}

        {/* beneficiary density */}
        {layers.beneficiaries && rollups.map((r) => (
          <CircleMarker
            key={`ben-${r.code}`}
            center={[r.lat - 0.4, r.lng + 0.4]}
            radius={Math.min(30, 5 + Math.sqrt(r.beneficiaries) / 2.6)}
            pathOptions={{ color: "#7C3AED", fillColor: "#8B5CF6", fillOpacity: 0.18, weight: 1 }}
          >
            <Tooltip className="map-tooltip"><span className="text-[11px] font-semibold">{r.name}: {formatNumber(r.beneficiaries)} beneficiaries</span></Tooltip>
          </CircleMarker>
        ))}

        {/* CCTV status */}
        {layers.cctv && zoom >= 6 && institutes.slice(0, 320).map((i) => {
          const cams = cameraByInstitute.get(i.id) ?? [];
          const offline = cams.filter((c) => !c.online).length;
          if (!cams.length) return null;
          return (
            <CircleMarker
              key={`cctv-${i.id}`}
              center={[i.lat + 0.02, i.lng + 0.02]}
              radius={4}
              pathOptions={{ color: offline ? "#DC2626" : "#059669", fillColor: offline ? "#F87171" : "#34D399", fillOpacity: 0.85, weight: 1.5 }}
            >
              <Tooltip className="map-tooltip">
                <span className="text-[11px]">{i.name}<br />{cams.length - offline}/{cams.length} cameras live{offline ? ` · ${offline} offline` : ""}</span>
              </Tooltip>
            </CircleMarker>
          );
        })}

        {/* institute markers (zoom-based clustering) */}
        {layers.institutes && showInstituteMarkers && institutes.map((i) => {
          const underInspection = inspectionsByInstitute.has(i.id);
          const color = underInspection ? "#2563EB" : healthColor[i.health];
          return (
            <CircleMarker
              key={i.id}
              center={[i.lat, i.lng]}
              radius={focusInstituteId === i.id ? 11 : i.riskScore > 80 ? 7.5 : 6}
              pathOptions={{ color: "#fff", weight: 1.5, fillColor: color, fillOpacity: 0.92 }}
              eventHandlers={{ click: () => onSelectInstitute?.(i) }}
            >
              <Tooltip className="map-tooltip" direction="top">
                <div className="text-[11px] leading-relaxed">
                  <p className="font-bold text-slate-800">{i.name}</p>
                  <p className="text-slate-500">{i.id} · {i.districtName}, {i.stateName}</p>
                  <p>Risk <strong>{i.riskScore}</strong> · GT <strong>{i.groundTruthScore}</strong> · {i.riskLevel}</p>
                  {underInspection && <p className="font-semibold text-blue-700">● INSPECTION IN PROGRESS</p>}
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}

        {/* institute cluster summary at low zoom */}
        {layers.institutes && !showInstituteMarkers && rollups.map((r) => (
          <Marker
            key={`cluster-${r.code}`}
            position={[r.lat, r.lng]}
            icon={L.divIcon({
              className: "",
              html: `<div class="map-pin" style="width:26px;height:26px;background:#0B1F3A">${r.institutes}</div>`,
              iconSize: [26, 26], iconAnchor: [13, 13],
            })}
            eventHandlers={{ click: () => onSelectState?.(r.code) }}
          >
            <Tooltip className="map-tooltip"><span className="text-[11px] font-semibold">{r.name} · {r.institutes} institutes · zoom in for detail</span></Tooltip>
          </Marker>
        ))}

        {/* active inspections */}
        {layers.inspections && data.inspections
          .filter((i) => ["ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"].includes(i.status))
          .slice(0, 60)
          .map((insp) => {
            const inst = institutes.find((i) => i.id === insp.instituteId);
            if (!inst) return null;
            return (
              <Marker
                key={`insp-${insp.id}`}
                position={[inst.lat + 0.012, inst.lng - 0.012]}
                icon={L.divIcon({
                  className: "",
                  html: `<div class="map-pin marker-pulse" style="width:18px;height:18px;background:#1D4ED8;color:#93C5FD">I</div>`,
                  iconSize: [18, 18], iconAnchor: [9, 9],
                })}
              >
                <Tooltip className="map-tooltip">
                  <span className="text-[11px]"><strong>{insp.id}</strong><br />{insp.instituteName}<br />{insp.status.replace(/_/g, " ")} · {insp.inspectorName}</span>
                </Tooltip>
              </Marker>
            );
          })}

        {/* inspectors */}
        {layers.inspectors && data.inspectors.map((insp: Inspector) => (
          <Marker key={insp.id} position={[insp.lat, insp.lng]} icon={inspectorIcon}>
            <Tooltip className="map-tooltip">
              <span className="text-[11px]"><strong>{insp.name}</strong><br />{insp.id} · {insp.status.replace(/_/g, " ")}<br />{insp.currentAssignment ? `Assigned: ${insp.currentAssignment}` : "Unassigned"}</span>
            </Tooltip>
          </Marker>
        ))}

        {/* active alerts */}
        {layers.alerts && openAlerts.map((a) => {
          const inst = institutes.find((i) => i.id === a.instituteId);
          if (!inst) return null;
          return (
            <Marker
              key={`alert-${a.id}`}
              position={[inst.lat - 0.015, inst.lng + 0.015]}
              icon={L.divIcon({
                className: "",
                html: `<div class="map-pin marker-pulse" style="width:16px;height:16px;background:#DC2626;color:#FCA5A5">!</div>`,
                iconSize: [16, 16], iconAnchor: [8, 8],
              })}
            >
              <Tooltip className="map-tooltip">
                <span className="text-[11px]"><strong>{a.title}</strong><br />{a.instituteName}<br />{a.what}</span>
              </Tooltip>
            </Marker>
          );
        })}

        {/* route for focused institute */}
        {focus && (() => {
          const active = data.inspections.find((i) => i.instituteId === focus.id && ["EN_ROUTE", "ARRIVED"].includes(i.status));
          const inspector = active ? data.inspectors.find((i) => i.id === active.inspectorId) : undefined;
          if (!inspector) return null;
          return (
            <Polyline positions={[[inspector.lat, inspector.lng], [focus.lat, focus.lng]]} pathOptions={{ color: "#1D4ED8", weight: 2.5, dashArray: "6 6", opacity: 0.85 }} />
          );
        })()}
      </MapContainer>

      {/* legend */}
      <div className={cn("pointer-events-none absolute bottom-2 left-2 z-[400] rounded-md border border-slate-200 bg-white/95 px-2.5 py-2 shadow-sm", dense && "hidden")}>
        <p className="mb-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-slate-500">Institute state</p>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-slate-600">
          {[["Healthy", "#059669"], ["Needs review", "#EAB308"], ["High risk", "#F97316"], ["Critical", "#DC2626"], ["Under inspection", "#2563EB"]].map(([label, color]) => (
            <li key={label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</li>
          ))}
        </ul>
        {boundaryStatus !== "ready" && (
          <p className="mt-1.5 max-w-[190px] border-t border-slate-100 pt-1 text-[9.5px] leading-tight text-amber-700">
            {boundaryStatus === "loading" ? "State boundary layer loading…" : "Boundary layer unavailable offline — markers, heatmap & clustering active."}
          </p>
        )}
      </div>

      <div className="pointer-events-none absolute right-2 top-2 z-[400] rounded-md border border-slate-200 bg-white/95 px-2 py-1 text-[10px] font-semibold text-slate-600 shadow-sm">
        Zoom {zoom} · {showInstituteMarkers ? `${institutes.length} institute markers` : `${rollups.length} state clusters`}
      </div>
    </div>
  );
}

export default NationalMap;
