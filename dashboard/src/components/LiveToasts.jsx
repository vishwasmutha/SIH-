import { useEffect, useState } from "react";
import { useLiveEvents } from "../state/LiveEventsContext";

const LABELS = {
  inspection_assigned: (p) => `Inspection assigned: ${p.inspector} → ${p.institute}`,
  anomaly_detected: (p) => `${p.severity} anomaly at ${p.institute_name} (risk ${Math.round(p.risk_score)})`,
  vc_ringing: (p) => `Video check ringing: ${p.institute_name}`,
  vc_status: (p) => `Video check ${p.status}`,
};

export default function LiveToasts() {
  const { subscribe } = useLiveEvents();
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    return subscribe((data) => {
      const format = LABELS[data.event];
      if (!format) return;
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, text: format(data.payload), event: data.event }]);
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 6000);
    });
  }, [subscribe]);

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="rounded-md border border-hairline bg-surface px-3 py-2 text-sm shadow-lg"
          role="status"
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
