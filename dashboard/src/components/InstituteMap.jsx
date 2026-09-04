import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Link } from "react-router-dom";
import "leaflet/dist/leaflet.css";

function riskColor(score) {
  if (score >= 70) return "#d03b3b";
  if (score >= 40) return "#fab219";
  return "#0ca30c";
}

export default function InstituteMap({ institutes, height = 360 }) {
  if (!institutes?.length) {
    return <p className="text-sm text-ink-muted">No institutes to plot.</p>;
  }
  const center = [institutes[0].latitude, institutes[0].longitude];

  return (
    <div style={{ height }} className="overflow-hidden rounded-lg border border-hairline">
      <MapContainer center={center} zoom={5} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {institutes.map((inst) => (
          <CircleMarker
            key={inst.id}
            center={[inst.latitude, inst.longitude]}
            radius={9}
            pathOptions={{ color: riskColor(inst.risk_score), fillColor: riskColor(inst.risk_score), fillOpacity: 0.7 }}
          >
            <Popup>
              <div className="text-sm">
                <div className="font-semibold">{inst.name}</div>
                <div className="text-xs text-ink-secondary">
                  {inst.district}, {inst.state}
                </div>
                <div className="text-xs">Risk score: {Math.round(inst.risk_score)}</div>
                <Link to={`/institute/${inst.id}`} className="text-xs text-series-1 underline">
                  Open institute
                </Link>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
