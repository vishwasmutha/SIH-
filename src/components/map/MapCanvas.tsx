"use client";

import dynamic from "next/dynamic";
import type NationalMapType from "./NationalMap";
import type { MapLayers } from "./NationalMap";
import type { Dataset, Institute } from "@/lib/types";
import type { StateRollup } from "@/lib/analytics";

const NationalMap: any = dynamic(() => import("./NationalMap"), {
  ssr: false,
  loading: () => (
    <div className="grid-lines flex h-full w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
      <div className="text-center">
        <div className="mx-auto mb-2 h-1 w-32 overflow-hidden rounded bg-slate-200"><div className="h-full w-1/2 animate-pulse rounded bg-gov-blue-500" /></div>
        <p className="text-[11.5px] font-semibold text-slate-600">Loading national map service…</p>
        <p className="text-[10.5px] text-slate-400">Vector tiles · state boundaries · 312 institute markers</p>
      </div>
    </div>
  ),
});

export function MapCanvas(props: {
  data: Dataset; rollups: StateRollup[]; layers?: MapLayers; onSelectState?: (code: string) => void;
  onSelectInstitute?: (institute: Institute) => void; focusInstituteId?: string; height?: number | string; dense?: boolean;
}) {
  return <NationalMap {...props} />;
}

export type { MapLayers };
export { DEFAULT_LAYERS } from "./NationalMap";
export type NationalMapProps = Omit<Parameters<typeof NationalMapType>[0], never>;
