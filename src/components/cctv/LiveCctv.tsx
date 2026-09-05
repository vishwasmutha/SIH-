"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Btn } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import { AlertTriangle, Radio, Video, Wifi, WifiOff } from "lucide-react";

/* ── Types ────────────────────────────────────────────────────────────────── */

interface AiTelemetry {
  connected: boolean;
  stale: boolean;
  lastUpdated: string | null;
  data: {
    cameraId?: string;
    realCount?: number;
    confidenceAvg?: number;
    fps?: number;
    boxes?: { x1: number; y1: number; x2: number; y2: number; conf: number; label: string }[];
    source?: string;
    sourceUrl?: string;
    timestamp?: string;
  } | null;
}

interface LiveCctvProps {
  /** The MJPEG stream URL served by the AI engine (default: localhost:8082/stream) */
  streamUrl?: string;
  /** Height of the video viewport */
  height?: number;
  /** Whether to show the overlay badges */
  showOverlay?: boolean;
  /** Optional callback when headcount telemetry arrives */
  onTelemetry?: (t: AiTelemetry) => void;
}

/* ── Component ────────────────────────────────────────────────────────────── */

/**
 * Renders the real AI-engine MJPEG stream from `run_live_detector.py`.
 *
 * How it works:
 * - An `<img>` tag points at the MJPEG endpoint. Browsers natively handle
 *   `multipart/x-mixed-replace` — no WebSocket, no HLS player needed.
 * - Telemetry (headcount, FPS, confidence) is polled from the Next.js
 *   `/api/cctv/telemetry` route every 2 seconds.
 */
export function LiveCctv({
  streamUrl = "http://localhost:8082/stream",
  height = 320,
  showOverlay = true,
  onTelemetry,
}: LiveCctvProps) {
  const [telemetry, setTelemetry] = useState<AiTelemetry | null>(null);
  const [streamError, setStreamError] = useState(false);
  const [streamLoaded, setStreamLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  /* Poll telemetry from the Next.js API */
  const fetchTelemetry = useCallback(async () => {
    try {
      const res = await fetch("/api/cctv/telemetry", { cache: "no-store" });
      if (res.ok) {
        const t: AiTelemetry = await res.json();
        setTelemetry(t);
        onTelemetry?.(t);
      }
    } catch {
      /* non-fatal — API may not be running yet */
    }
  }, [onTelemetry]);

  useEffect(() => {
    fetchTelemetry();
    intervalRef.current = setInterval(fetchTelemetry, 2000);
    return () => clearInterval(intervalRef.current);
  }, [fetchTelemetry]);

  /* Stream load/error handlers */
  const handleLoad = () => {
    setStreamLoaded(true);
    setStreamError(false);
  };
  const handleError = () => {
    setStreamError(true);
    setStreamLoaded(false);
  };

  const d = telemetry?.data;
  const connected = telemetry?.connected ?? false;
  const headcount = d?.realCount ?? 0;
  const fps = d?.fps ?? 0;
  const confidence = d?.confidenceAvg ?? 0;
  const now = new Date().toLocaleTimeString("en-IN", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="relative overflow-hidden rounded-lg bg-slate-950" style={{ height }}>
      {/* MJPEG stream via <img> — browsers handle multipart/x-mixed-replace natively */}
      {!streamError ? (
        <img
          ref={imgRef}
          src={streamUrl}
          alt="AI Engine Live CCTV Feed"
          onLoad={handleLoad}
          onError={handleError}
          className="h-full w-full object-cover"
          style={{ display: streamLoaded ? "block" : "none" }}
        />
      ) : null}

      {/* Loading / error fallback */}
      {(!streamLoaded || streamError) && (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-slate-900 to-slate-950">
          {streamError ? (
            <>
              <WifiOff size={32} className="text-red-400" />
              <p className="text-sm font-semibold text-red-300">AI Engine Stream Unavailable</p>
              <p className="max-w-xs text-center text-xs text-slate-400">
                Ensure <code className="rounded bg-slate-800 px-1 text-[10px]">run_live_detector.py</code> is running
                and the IP Webcam is streaming at <code className="rounded bg-slate-800 px-1 text-[10px]">192.168.0.194:8080</code>
              </p>
              <button
                onClick={() => { setStreamError(false); setStreamLoaded(false); }}
                className="mt-1 rounded bg-slate-700 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-600 transition-colors"
              >
                Retry Connection
              </button>
            </>
          ) : (
            <>
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
              <p className="text-xs font-medium text-slate-400">Connecting to AI Engine…</p>
            </>
          )}
        </div>
      )}

      {/* Overlay HUD */}
      {showOverlay && streamLoaded && !streamError && (
        <>
          {/* Top-left badges */}
          <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 rounded bg-red-600 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.08em] text-white shadow-lg">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-white" />LIVE
            </span>
            <span className="rounded bg-emerald-600/90 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white shadow-lg">
              YOLOv8 AI ENGINE
            </span>
            {connected && (
              <span className="rounded bg-sky-600/90 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white shadow-lg">
                <Wifi size={8} className="mr-0.5 inline" />CONNECTED
              </span>
            )}
          </div>

          {/* Top-right timestamp */}
          <div className="absolute right-2 top-2 rounded bg-slate-900/80 px-1.5 py-[2px] text-[9px] font-semibold tabular text-white shadow-lg">
            {now} IST
          </div>

          {/* Bottom-left telemetry */}
          <div className="absolute bottom-2 left-2 flex flex-wrap items-end gap-1.5">
            <div className="rounded bg-slate-900/85 px-2 py-1 backdrop-blur-sm">
              <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">AI Headcount</p>
              <p className="tabular text-lg font-bold leading-tight text-white">{headcount}</p>
            </div>
            <div className="rounded bg-slate-900/85 px-2 py-1 backdrop-blur-sm">
              <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Confidence</p>
              <p className="tabular text-lg font-bold leading-tight text-sky-300">{Math.round(confidence * 100)}%</p>
            </div>
          </div>

          {/* Bottom-right stats */}
          <div className="absolute bottom-2 right-2 flex gap-1.5">
            <span className="rounded bg-slate-900/80 px-1.5 py-[2px] text-[9px] font-semibold text-white">{fps.toFixed(1)} FPS</span>
            <span className="rounded bg-emerald-700/90 px-1.5 py-[2px] text-[9px] font-bold tracking-[0.06em] text-white">REAL FEED</span>
          </div>
        </>
      )}
    </div>
  );
}

/* ── Compact card wrapper for the grid ────────────────────────────────────── */

interface LiveCctvCardProps {
  onOpen?: () => void;
}

/**
 * A card-sized version of LiveCctv for the camera grid.
 * Includes telemetry summary and an "OPEN LIVE VIEW" button.
 */
export function LiveCctvCard({ onOpen }: LiveCctvCardProps) {
  const [telemetry, setTelemetry] = useState<AiTelemetry | null>(null);

  const d = telemetry?.data;
  const connected = telemetry?.connected ?? false;
  const headcount = d?.realCount ?? 0;
  const confidence = d?.confidenceAvg ?? 0;
  const fps = d?.fps ?? 0;

  return (
    <div className="card overflow-hidden ring-2 ring-emerald-500/40 shadow-lg shadow-emerald-500/10">
      {/* Header accent */}
      <div className="flex items-center gap-2 bg-gradient-to-r from-emerald-900 to-slate-900 px-3 py-1.5">
        <Radio size={12} className="text-emerald-400 animate-pulse" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">AI Engine · Real-Time YOLOv8 Detection</span>
        {connected ? (
          <Badge tone="green">● LIVE</Badge>
        ) : (
          <Badge tone="red">OFFLINE</Badge>
        )}
      </div>

      <LiveCctv height={200} onTelemetry={setTelemetry} />

      <div className="p-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-900">Hope Foundation</p>
            <p className="truncate text-[10.5px] text-slate-500">
              CAM-AI-ENGINE · Hope Foundation · Source: 192.168.0.194:8080 · YOLOv8n
            </p>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          {[
            ["AI Count", headcount],
            ["Confidence", `${Math.round(confidence * 100)}%`],
            ["FPS", fps.toFixed(1)],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded border border-slate-200 bg-slate-50/70 py-1">
              <p className="text-[9px] font-bold uppercase tracking-[0.05em] text-slate-400">{String(l)}</p>
              <p className={cn("tabular text-[14px] font-semibold", String(l) === "AI Count" && headcount > 0 ? "text-emerald-700" : "text-slate-800")}>{String(v)}</p>
            </div>
          ))}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400">
            {connected ? "AI engine connected · Real-time detection" : "Waiting for AI engine…"}
          </span>
          <Btn size="xs" variant="secondary" icon={<Video size={11} />} onClick={onOpen}>OPEN LIVE VIEW</Btn>
        </div>

        {!connected && (
          <div className="mt-2 flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-1">
            <AlertTriangle size={11} className="flex-none text-amber-600" />
            <p className="text-[10px] text-amber-800">
              Start <code className="rounded bg-amber-100 px-0.5 text-[9px]">run_live_detector.py</code> to enable AI detection
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
