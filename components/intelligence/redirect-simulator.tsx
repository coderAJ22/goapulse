"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { MAX_SHARE_PERCENT, simulateRedirect } from "@/lib/intelligence/redirect";
import { cn } from "@/lib/utils/cn";
import type { RedirectSimulation, RedirectZoneEffect, ZoneAnalysis } from "@/types/intelligence";

const VERDICTS: Record<RedirectSimulation["verdict"], { icon: typeof Info; style: string }> = {
  helps: { icon: CheckCircle2, style: "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]" },
  small_effect: { icon: Info, style: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)]" },
  shifts_problem: { icon: AlertTriangle, style: "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]" },
};

const FIELD =
  "h-11 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";
const count = (n: number) => n.toLocaleString("en-IN");

function ZoneEffect({ label, effect }: { label: string; effect: RedirectZoneEffect }) {
  const { before, after, change } = effect;
  return (
    <div className="rounded-lg border border-[var(--border)] p-4">
      <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
      <p className="mt-0.5 text-sm font-semibold">{effect.name}</p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className="text-lg text-[var(--muted-foreground)]">{before.score}</span>
        <span className="text-sm text-[var(--muted-foreground)]">to</span>
        <span className="text-3xl font-semibold">{after.score}</span>
        <span className="text-sm text-[var(--muted-foreground)]">
          ({change > 0 ? "+" : ""}
          {change} points)
        </span>
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
        <StatusBadge level={before.level} /> to <StatusBadge level={after.level} />
      </p>
      <p className="mt-3 text-sm tabular-nums text-[var(--muted-foreground)]">
        {count(before.visitors)} to {count(after.visitors)} visitors, {Math.round(after.occupancy_ratio * 100)}% of
        recommended capacity
      </p>
    </div>
  );
}

export function RedirectSimulator({ zones }: { zones: ZoneAnalysis[] }) {
  const scored = zones.filter((z) => z.score !== null);
  // Zones arrive ranked, so the default is busiest to calmest.
  const [fromId, setFromId] = useState(scored[0]?.zone_id ?? "");
  const [toId, setToId] = useState(scored[scored.length - 1]?.zone_id ?? "");
  const [share, setShare] = useState(20);

  if (scored.length < 2) return null;
  const from = scored.find((z) => z.zone_id === fromId) ?? scored[0];
  const to = scored.find((z) => z.zone_id === toId) ?? scored[scored.length - 1];
  const outcome = simulateRedirect(from, to, share);

  const chooseFrom = (id: string) => {
    if (id === toId) setToId(fromId);
    setFromId(id);
  };
  const chooseTo = (id: string) => {
    if (id === fromId) setFromId(toId);
    setToId(id);
  };

  const simulation = outcome.ok ? outcome.simulation : null;
  const verdict = simulation ? VERDICTS[simulation.verdict] : null;
  const VerdictIcon = verdict?.icon ?? Info;

  return (
    <Card>
      <CardHeader>
        <CardTitle>What if we redirect visitors?</CardTitle>
        <CardDescription>Move a share of visitors from one zone to another and compare both scores. Nothing is saved.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Move visitors from</span>
            <select className={FIELD} value={from.zone_id} onChange={(e) => chooseFrom(e.target.value)}>
              {scored.map((z) => (
                <option key={z.zone_id} value={z.zone_id}>
                  {z.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>To</span>
            <select className={FIELD} value={to.zone_id} onChange={(e) => chooseTo(e.target.value)}>
              {scored.map((z) => (
                <option key={z.zone_id} value={z.zone_id}>
                  {z.name}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="redirect-share">Share of visitors</label>
              <output htmlFor="redirect-share" className="tabular-nums">
                {share}%
              </output>
            </div>
            <input
              id="redirect-share"
              type="range"
              min={1}
              max={MAX_SHARE_PERCENT}
              value={share}
              onChange={(e) => setShare(Number(e.target.value))}
              className="h-11 w-full accent-[var(--primary)]"
            />
          </div>
          {simulation && simulation.max_safe_percent > 0 ? (
            <Button variant="outline" size="lg" className="w-full" onClick={() => setShare(simulation.max_safe_percent)}>
              Use the safe limit ({simulation.max_safe_percent}%)
            </Button>
          ) : null}
        </div>

        {simulation && verdict ? (
          <div className="space-y-4">
            <div role="status" className={cn("flex gap-3 rounded-lg border px-4 py-3 text-sm", verdict.style)}>
              <VerdictIcon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">{simulation.summary}</p>
                {simulation.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ZoneEffect label="Visitors leave" effect={simulation.from} />
              <ZoneEffect label="Visitors arrive" effect={simulation.to} />
            </div>
            <p className="text-xs leading-5 text-[var(--muted-foreground)]">
              Moves about {count(simulation.visitors_moved)} visitors {simulation.distance_km} km (straight line).{" "}
              {simulation.caveat}
            </p>
          </div>
        ) : (
          <p role="status" className="text-sm text-[var(--muted-foreground)]">
            {outcome.ok ? null : outcome.reason}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
