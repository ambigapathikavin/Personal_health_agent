"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyMetrics } from "@/lib/types";
import { formatDateLabel, round } from "@/lib/utils";

const tooltipStyle = {
  background: "#141a17",
  border: "1px solid rgba(215,236,224,.12)",
  borderRadius: 9,
  color: "#dfe8e0",
  fontSize: 10,
};

const axisStyle = { fill: "#98a49c", fontSize: 9 };

export function StepsChart({ data, detailed = false, target }: { data: DailyMetrics[]; detailed?: boolean; target?: number }) {
  const gradientId = `steps-fill-${useId().replace(/:/g, "")}`;
  const chartData = data.map((d) => ({
    ...d,
    steps: d.steps > 0 ? d.steps : null,
    label: new Date(`${d.date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: detailed ? "numeric" : undefined,
    }),
  }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b9f77c" stopOpacity={0.18} />
            <stop offset="95%" stopColor="#80e5c0" stopOpacity={0.008} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(215,236,224,.055)" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axisStyle} interval="preserveStartEnd" />
        <YAxis domain={[0, "auto"]} axisLine={false} tickLine={false} tick={axisStyle} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value) => [value == null ? "No record" : `${Number(value).toLocaleString("en-IN")} steps`, "Steps"]}
          labelStyle={{ color: "#88958d" }}
        />
        {target && <ReferenceLine y={target} ifOverflow="extendDomain" stroke="#7de1c0" strokeDasharray="5 4" strokeWidth={1} label={{ value: "YOUR GOAL", position: "insideTopRight", fill: "#9cebd1", fontSize: 8 }} />}
        <Area type="monotone" dataKey="steps" stroke="#b9f77c" strokeWidth={2.3} fill={`url(#${gradientId})`} connectNulls={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function HeartRateChart({ data, detailed = false }: { data: DailyMetrics[]; detailed?: boolean }) {
  const points = data.flatMap((day) =>
    day.heartRate.map((sample) => ({
      date: day.date,
      label: `${new Date(`${day.date}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short" })} ${sample.time}`,
      bpm: sample.bpm,
    })),
  );
  if (points.length === 0) {
    return <div className="quiet-empty">No heart-rate readings have been logged in this date range.</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 8, right: 8, left: -19, bottom: 0 }}>
        <CartesianGrid stroke="rgba(215,236,224,.055)" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axisStyle} interval={detailed ? 5 : "preserveStartEnd"} />
        <YAxis domain={["dataMin - 8", "dataMax + 8"]} axisLine={false} tickLine={false} tick={axisStyle} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} bpm`, "Heart rate"]} />
        <Line type="monotone" dataKey="bpm" stroke="#e99b78" strokeWidth={1.7} dot={false} activeDot={{ r: 3, fill: "#ffd4b5", strokeWidth: 0 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function WeightChart({ data, target }: { data: Array<{ date: string; weightKg: number }>; target?: number | null }) {
  if (data.length < 2) {
    return <div className="quiet-empty">Add at least two weight entries to see a trend.</div>;
  }
  const points = data.map((d) => ({ ...d, label: formatDateLabel(d.date) }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 8, right: 10, left: -19, bottom: 0 }}>
        <CartesianGrid stroke="rgba(215,236,224,.055)" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axisStyle} />
        <YAxis domain={["dataMin - 2", "dataMax + 2"]} axisLine={false} tickLine={false} tick={axisStyle} tickFormatter={(v: number) => `${round(v, 1)}`} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} kg`, "Weight"]} />
        {target && <ReferenceLine y={target} stroke="#7de1c0" strokeDasharray="5 4" strokeWidth={1} label={{ value: "YOUR TARGET", position: "insideTopRight", fill: "#9cebd1", fontSize: 8 }} />}
        <Line type="monotone" dataKey="weightKg" stroke="#89d8c5" strokeWidth={2} dot={{ r: 2.5, fill: "#b9f77c", strokeWidth: 0 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
