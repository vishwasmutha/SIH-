"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const AXIS = { fontSize: 10.5, fill: "#64748B" } as const;

/** Single-line category tick — Recharts' default tick auto-wraps multi-word
 * labels onto a second line regardless of the axis `width`, which staggers
 * bars out of alignment with their labels. This renders one line and lets
 * long labels truncate with an ellipsis instead. */
function SingleLineTick({ x, y, payload, width }: { x?: number; y?: number; payload?: { value: string }; width?: number }) {
  const maxChars = Math.max(6, Math.floor((width ?? 148) / 6.1));
  const label = payload?.value ?? "";
  const text = label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label;
  return (
    <text x={x} y={y} dy={3.5} textAnchor="end" fontSize={10.5} fill="#64748B">
      {text}
    </text>
  );
}
const TOOLTIP = {
  contentStyle: {
    fontSize: 11.5, borderRadius: 8, border: "1px solid #E2E8F0", boxShadow: "0 12px 32px -16px rgba(15,23,42,.35)",
    padding: "8px 10px", background: "#fff",
  },
  labelStyle: { fontSize: 11, fontWeight: 600, color: "#0F172A" },
} as const;

export function BarsChart({
  data, height = 210, color = "#1D4ED8", horizontal, valueKey = "value", nameKey = "name", stacked,
}: { data: { name: string; value: number; color?: string }[]; height?: number; color?: string; horizontal?: boolean; valueKey?: string; nameKey?: string; stacked?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 6, right: 12, bottom: 2, left: horizontal ? 8 : 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={!horizontal} horizontal={horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey={nameKey} tick={<SingleLineTick width={148} />} axisLine={false} tickLine={false} width={148} interval={0} />
          </>
        ) : (
          <>
            <XAxis dataKey={nameKey} tick={AXIS} axisLine={false} tickLine={false} interval={0} angle={data.length > 7 ? -22 : 0} textAnchor={data.length > 7 ? "end" : "middle"} height={data.length > 7 ? 40 : 22} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} width={38} />
          </>
        )}
        <Tooltip {...TOOLTIP} />
        <Bar dataKey={valueKey} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} barSize={horizontal ? 13 : undefined}>
          {data.map((d, i) => <Cell key={i} fill={d.color ?? color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StackedBars({
  data, keys, height = 210, colors,
}: { data: Record<string, string | number>[]; keys: string[]; height?: number; colors: string[] }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 12, bottom: 2, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
        <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={38} />
        <Tooltip {...TOOLTIP} />
        <Legend wrapperStyle={{ fontSize: 10.5 }} iconSize={8} />
        {keys.map((k, i) => <Bar key={k} dataKey={k} stackId="a" fill={colors[i]} radius={i === keys.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} barSize={16} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({
  data, keys, height = 210, colors, area,
}: { data: Record<string, string | number>[]; keys: string[]; height?: number; colors: string[]; area?: boolean }) {
  if (area) {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 2, left: 0 }}>
          <defs>
            {keys.map((k, i) => (
              <linearGradient key={k} id={`grad-${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors[i]} stopOpacity={0.28} />
                <stop offset="100%" stopColor={colors[i]} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
          <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} width={38} />
          <Tooltip {...TOOLTIP} />
          {keys.map((k, i) => <Area key={k} type="monotone" dataKey={k} stroke={colors[i]} strokeWidth={1.8} fill={`url(#grad-${k})`} />)}
        </AreaChart>
      </ResponsiveContainer>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 2, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
        <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={38} />
        <Tooltip {...TOOLTIP} />
        <Legend wrapperStyle={{ fontSize: 10.5 }} iconSize={8} />
        {keys.map((k, i) => <Line key={k} type="monotone" dataKey={k} stroke={colors[i]} strokeWidth={1.9} dot={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({
  data, height = 210, innerRadius = 52, outerRadius = 76, centerLabel, centerValue,
}: { data: { name: string; value: number; color?: string }[]; height?: number; innerRadius?: number; outerRadius?: number; centerLabel?: string; centerValue?: string | number }) {
  const palette = ["#1D4ED8", "#047857", "#D97706", "#DC2626", "#7C3AED", "#0891B2", "#475569"];
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={innerRadius} outerRadius={outerRadius} paddingAngle={2} strokeWidth={1.5} stroke="#fff">
            {data.map((d, i) => <Cell key={i} fill={d.color ?? palette[i % palette.length]} />)}
          </Pie>
          <Tooltip {...TOOLTIP} />
          <Legend wrapperStyle={{ fontSize: 10.5 }} iconSize={8} />
        </PieChart>
      </ResponsiveContainer>
      {centerValue !== undefined && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center justify-center" style={{ height: height * 0.62 }}>
          <span className="tabular text-[19px] font-semibold text-slate-900">{centerValue}</span>
          {centerLabel && <span className="text-[10px] uppercase tracking-[0.08em] text-slate-400">{centerLabel}</span>}
        </div>
      )}
    </div>
  );
}

export function RadarScoreChart({ data, height = 230 }: { data: { label: string; score: number }[]; height?: number }) {
  const chartData = data.map((d) => ({ subject: d.label.replace(" Consistency", "").replace(" integrity", ""), score: d.score }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={chartData} outerRadius="72%">
        <PolarGrid stroke="#E2E8F0" />
        <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: "#475569" }} />
        <Radar dataKey="score" stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.18} strokeWidth={1.8} />
        <Tooltip {...TOOLTIP} />
      </RadarChart>
    </ResponsiveContainer>
  );
}
