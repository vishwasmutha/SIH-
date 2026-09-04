"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Camera } from "@/lib/types";

/**
 * Simulated CCTV viewport with an AI vision overlay.
 *
 * The component renders a synthetic scene on <canvas> so the prototype can
 * demonstrate person detection, tracking IDs, occupancy and health overlays
 * without any real video infrastructure. Swapping `Camera.streamStatus` for a
 * real RTSP → media-gateway → WebRTC pipeline only requires replacing the
 * canvas painter with a <video> element; the overlay UI is unchanged.
 */
export function SimulatedCctv({ camera, height = 220, showOverlay = true }: { camera: Camera; height?: number; showOverlay?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const people = useMemo(() => {
    const count = Math.min(camera.headcount, 16);
    return Array.from({ length: count }, (_, i) => ({
      id: 1000 + i,
      x: 0.06 + (i * 0.083) % 0.84,
      y: 0.42 + ((i * 0.17) % 0.42),
      vx: ((i % 3) - 1) * 0.00042,
      conf: 0.82 + ((i * 7) % 16) / 100,
    }));
  }, [camera.headcount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let t = 0;

    const draw = () => {
      const w = canvas.width; const h = canvas.height;
      t += 1;

      // room background
      const grd = ctx.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, "#1b2735");
      grd.addColorStop(0.55, "#22303f");
      grd.addColorStop(1, "#131c27");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);

      // floor perspective
      ctx.strokeStyle = "rgba(148,163,184,0.16)";
      ctx.lineWidth = 1;
      for (let i = 1; i <= 7; i += 1) {
        const y = h * 0.5 + (i / 7) * (h * 0.5);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      for (let i = 0; i <= 10; i += 1) {
        const x = (i / 10) * w;
        ctx.beginPath(); ctx.moveTo(w / 2 + (x - w / 2) * 0.35, h * 0.5); ctx.lineTo(x, h); ctx.stroke();
      }

      // furniture blocks
      ctx.fillStyle = "rgba(148,163,184,0.1)";
      [0.12, 0.38, 0.64, 0.86].forEach((fx, i) => {
        ctx.fillRect(w * fx - 22, h * (0.62 + (i % 2) * 0.08), 44, 12);
      });

      // timestamp scanline
      ctx.fillStyle = "rgba(255,255,255,0.02)";
      ctx.fillRect(0, (t * 1.4) % h, w, 26);

      if (!camera.online) {
        ctx.fillStyle = "rgba(2,6,23,0.82)";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(248,113,113,0.55)";
        ctx.lineWidth = 1;
        for (let i = 0; i < 90; i += 1) {
          const y = Math.random() * h;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.fillStyle = "#FCA5A5";
        ctx.font = `bold ${Math.round(h * 0.075)}px Inter, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("CCTV FEED UNAVAILABLE", w / 2, h / 2 - 6);
        ctx.font = `${Math.round(h * 0.05)}px Inter, sans-serif`;
        ctx.fillStyle = "#94A3B8";
        ctx.fillText(`Last online ${camera.lastOnlineMinutesAgo} minutes ago · ${camera.id}`, w / 2, h / 2 + 22);
        ctx.textAlign = "left";
        raf = requestAnimationFrame(draw);
        return;
      }

      // people with bounding boxes
      people.forEach((p) => {
        p.x += p.vx + Math.sin((t + p.id) / 90) * 0.00035;
        if (p.x > 0.92) p.x = 0.06;
        if (p.x < 0.04) p.x = 0.9;
        const bw = w * 0.062;
        const bh = h * 0.2;
        const x = p.x * w;
        const y = p.y * h;

        ctx.fillStyle = "rgba(226,232,240,0.5)";
        ctx.beginPath();
        ctx.arc(x + bw / 2, y + 2, bw * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x + bw * 0.22, y + bh * 0.22, bw * 0.56, bh * 0.78);

        ctx.strokeStyle = "rgba(56,189,248,0.95)";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x, y, bw, bh);
        ctx.fillStyle = "rgba(2,132,199,0.9)";
        ctx.fillRect(x, y - 9, 42, 9);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 8px Inter, sans-serif";
        ctx.fillText(`ID${p.id} ${p.conf.toFixed(2)}`, x + 3, y - 2);
      });

      // detection count badge
      if (showOverlay) {
        ctx.fillStyle = "rgba(2,132,199,0.92)";
        ctx.fillRect(8, h - 26, 128, 18);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 9.5px Inter, sans-serif";
        ctx.fillText(`AI: ${camera.headcount} PERSONS DETECTED`, 14, h - 14);
      }

      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [camera, people, showOverlay]);

  return (
    <div className="relative overflow-hidden rounded-md bg-gov-navy-950" style={{ height }}>
      <canvas ref={canvasRef} width={640} height={360} className="h-full w-full" style={{ objectFit: "cover" }} aria-label={`Simulated CCTV feed ${camera.id}`} />
      {showOverlay && camera.online && (
        <>
          <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-red-600 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.08em] text-white">
              <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-white" />LIVE
            </span>
            <span className="rounded bg-slate-900/80 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white">{camera.label} · {camera.zone.replace(/_/g, " ")}</span>
            <span className="rounded bg-sky-700/90 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white">AI VISION: ACTIVE</span>
          </div>
          <div className="absolute right-2 top-2 rounded bg-slate-900/80 px-1.5 py-[2px] text-[9px] font-semibold tabular text-white">
            18 FEB 2026 10:{String(28 + (camera.headcount % 30)).padStart(2, "0")} IST
          </div>
          <div className="absolute bottom-2 right-2 flex gap-1.5">
            <span className="rounded bg-slate-900/80 px-1.5 py-[2px] text-[9px] font-semibold text-white">{camera.fps.toFixed(1)} FPS</span>
            <span className="rounded bg-slate-900/80 px-1.5 py-[2px] text-[9px] font-semibold text-white">{camera.latencyMs} ms</span>
            <span className="rounded bg-amber-600/90 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white">SIMULATED FEED</span>
          </div>
        </>
      )}
      {!camera.online && (
        <div className="absolute left-2 top-2 flex items-center gap-1.5">
          <span className="rounded bg-slate-800 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.08em] text-slate-300">OFFLINE</span>
          <span className="rounded bg-amber-600/90 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white">SIMULATED</span>
        </div>
      )}
    </div>
  );
}
