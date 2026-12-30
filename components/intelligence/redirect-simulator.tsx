"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shared/ui/card";
import {
  describeBuses,
  describeDrive,
  describeOccupancy,
  describeRedirectEffect,
  describeRedirectVerdict,
  describeShare,
  PEOPLE_PER_BUS,
} from "@/lib/intelligence/plain-language";
import { MAX_SHARE_PERCENT, simulateRedirect } from "@/lib/intelligence/redirect";
import { cn } from "@/lib/utils/cn";
import type { RedirectSimulation, RedirectZoneEffect, ZoneAnalysis } from "@/types/intelligence";
import { SeatRow } from "./seat-row";
import { TechnicalDetails } from "./technical-breakdown";

const VERDICTS: Record<RedirectSimulation["verdict"], { icon: typeof Info; style: string }> = {
  helps: { icon: CheckCircle2, style: "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]" },
  small_effect: { icon: Info, style: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)]" },
  shifts_problem: { icon: AlertTriangle, style: "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]" },
};

const FIELD =
  "h-11 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";
const count = (n: number) => n.toLocaleString("en-IN");

function ZoneEffect({ label, effect }: { label: string; effect: RedirectZoneEffect }) {
  return (
    <div className="rounded-lg border border-[var(--border)] p-4">
      <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
      <p className="mt-0.5 text-sm font-semibold">{effect.name}</p>
      <p className="mt-3 text-lg font-semibold leading-snug">{describeRedirectEffect(effect)}</p>
      <p className="mb-2 mt-3 text-sm text-[var(--muted-foreground)]">
        Afterwards: {describeOccupancy(effect.after.occupancy_ratio)}
      </p>
      <SeatRow ratio={effect.after.occupancy_ratio} />
    </div>
  );
}

function ExactEffect({ effect: { name, before, after, change } }: { effect: RedirectZoneEffect }) {
  return (
    <div className="text-sm tabular-nums">
      <p className="font-semibold">{name}</p>
      <p className="mt-1">
        Score {before.score} to {after.score} ({change > 0 ? "+" : ""}
        {change} points)
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
        <StatusBadge level={before.level} /> to <StatusBadge level={after.level} />
      </p>
      <p className="mt-1 text-[var(--muted-foreground)]">
        {count(before.visitors)} to {count(after.visitors)} visitors, {Math.round(before.occupancy_ratio * 100)}% to{" "}
        {Math.round(after.occupancy_ratio * 100)}% of recommended capacity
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
        <CardDescription>Move some visitors from one zone to another and see how both would feel. Nothing is saved.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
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
                {share}% ({describeShare(share)})
              </output>
            </div>
            <input
              id="redirect-share"
              type="range"
              min={1}
              max={MAX_SHARE_PERCENT}
              value={share}
              aria-valuetext={`${share}%, ${describeShare(share)}`}
              onChange={(e) => setShare(Number(e.target.value))}
              className="h-11 w-full accent-[var(--primary)]"
            />
          </div>
          {simulation && simulation.max_safe_percent > 0 ? (
            <Button variant="outline" size="lg" className="w-full" onClick={() => setShare(simulation.max_safe_percent)}>
              Use the highest safe share ({simulation.max_safe_percent}%)
            </Button>
          ) : null}
        </div>

        {simulation && verdict ? (
          <div className="space-y-4">
            <div role="status" className={cn("flex gap-3 rounded-lg border px-4 py-3 text-sm", verdict.style)}>
              <VerdictIcon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">{describeRedirectVerdict(simulation)}</p>
                {[from, to]
                  .filter((z) => z.freshness === "stale")
                  .map((z) => (
                    <p key={z.zone_id}>The latest reading for {z.name} is over 6 hours old.</p>
                  ))}
              </div>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-[var(--muted-foreground)]">People moving</dt>
                <dd className="mt-0.5 text-lg font-semibold">{describeBuses(simulation.visitors_moved)}</dd>
                <dd className="text-xs text-[var(--muted-foreground)]">
                  About {count(simulation.visitors_moved)} visitors. Illustration, at {PEOPLE_PER_BUS} people per bus.
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--muted-foreground)]">Drive between the zones</dt>
                <dd className="mt-0.5 text-lg font-semibold">{describeDrive(simulation.distance_km)}</dd>
                <dd className="text-xs text-[var(--muted-foreground)]">
                  Rough estimate from {simulation.distance_km} km in a straight line, before traffic.
                </dd>
              </div>
            </dl>
            <div className="grid gap-4 sm:grid-cols-2">
              <ZoneEffect label="Visitors leave" effect={simulation.from} />
              <ZoneEffect label="Visitors arrive" effect={simulation.to} />
            </div>
            <p className="text-xs leading-5 text-[var(--muted-foreground)]">
              {simulation.is_demo ? "Based on simulated demo data. " : ""}
              {simulation.caveat}
            </p>
            <TechnicalDetails>
              <div className="space-y-1 text-sm">
                <p>{simulation.summary}</p>
                {simulation.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ExactEffect effect={simulation.from} />
                <ExactEffect effect={simulation.to} />
              </div>
            </TechnicalDetails>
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
