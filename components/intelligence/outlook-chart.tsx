"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PressureHistoryPoint, ZoneOutlook } from "@/types/intelligence";

interface ChartPoint {
  time: number;
  score?: number;
  estimate?: number;
  range?: [number, number];
}

interface OutlookChartProps {
  history: PressureHistoryPoint[];
  outlook: ZoneOutlook;
  timeZone: string;
  loadedAt: string;
}

export function OutlookChart({ history, outlook, timeZone, loadedAt }: OutlookChartProps) {
  // An explicit time zone keeps server and browser output identical.
  const formatTime = (value: number) =>
    new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone }).format(value);

  const points: ChartPoint[] = history.map((h) => ({
    time: new Date(h.recorded_at).getTime(),
    score: h.pressure_score,
  }));
  const last = points[points.length - 1];
  if (last?.score !== undefined && outlook.projected_score !== null && outlook.range) {
    last.estimate = last.score;
    last.range = [last.score, last.score];
    points.push({
      time: new Date(loadedAt).getTime() + outlook.horizon_hours * 3_600_000,
      estimate: outlook.projected_score,
      range: [outlook.range.low, outlook.range.high],
    });
  }

  const description =
    `Pressure readings: ${history.map((h) => `${formatTime(new Date(h.recorded_at).getTime())} ${h.pressure_score}`).join(", ")}.` +
    (outlook.range
      ? ` Estimate in ${outlook.horizon_hours} hours: ${outlook.projected_score}, range ${outlook.range.low} to ${outlook.range.high}.`
      : "");

  return (
    <figure>
      <div role="img" aria-label={description} className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: -20 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={formatTime}
              tick={{ fontSize: 12, fill: "#475569" }}
              tickLine={false}
              axisLine={{ stroke: "#e2e8f0" }}
              minTickGap={32}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fontSize: 12, fill: "#475569" }}
              tickLine={false}
              axisLine={false}
            />
            <ReferenceLine
              y={85}
              stroke="#991b1b"
              strokeDasharray="2 4"
              label={{ value: "Critical from 85", position: "insideTopLeft", fontSize: 12, fill: "#475569" }}
            />
            <Tooltip
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as ChartPoint | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-sm">
                    <p className="text-[var(--muted-foreground)]">{formatTime(point.time)}</p>
                    <p className="font-semibold tabular-nums">
                      {point.score !== undefined ? `Reading: ${point.score}/100` : `Estimate: ${point.estimate}/100`}
                    </p>
                    {point.score === undefined && point.range ? (
                      <p className="tabular-nums">
                        Range: {point.range[0]} to {point.range[1]}
                      </p>
                    ) : null}
                  </div>
                );
              }}
            />
            <Area dataKey="range" type="linear" stroke="none" fill="#0f766e" fillOpacity={0.12} activeDot={false} isAnimationActive={false} />
            <Line dataKey="score" type="linear" stroke="#0f766e" strokeWidth={2} dot={{ r: 4, fill: "#0f766e", stroke: "#ffffff", strokeWidth: 2 }} isAnimationActive={false} />
            <Line dataKey="estimate" type="linear" stroke="#0f766e" strokeWidth={2} strokeDasharray="5 5" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted-foreground)]">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="w-5 border-t-2" style={{ borderColor: "#0f766e" }} /> Readings
        </span>
        {outlook.range ? (
          <>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="w-5 border-t-2 border-dashed" style={{ borderColor: "#0f766e" }} /> Estimate
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="h-3 w-5 bg-[#0f766e]/15" /> Range if recent swings repeat ({outlook.range.low} to{" "}
              {outlook.range.high})
            </span>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}
