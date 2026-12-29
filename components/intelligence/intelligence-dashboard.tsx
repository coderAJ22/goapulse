"use client";

import { useState } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { cn } from "@/lib/utils/cn";
import type { TrendDirection, ZoneOutlookEntry } from "@/types/intelligence";
import { OutlookChart } from "./outlook-chart";
import { RedirectSimulator } from "./redirect-simulator";

const TREND_ICONS: Record<TrendDirection, typeof Minus> = {
  rising: TrendingUp,
  falling: TrendingDown,
  steady: Minus,
  unknown: Minus,
};

interface IntelligenceDashboardProps {
  entries: ZoneOutlookEntry[];
  isDemo: boolean;
  timeZone: string;
  loadedAt: string;
}

export function IntelligenceDashboard({ entries, isDemo, timeZone, loadedAt }: IntelligenceDashboardProps) {
  const [selectedId, setSelectedId] = useState(entries[0]?.zone.zone_id);
  const selected = entries.find((e) => e.zone.zone_id === selectedId) ?? entries[0];

  if (!selected) {
    return (
      <Card className="p-5 text-sm text-[var(--muted-foreground)]">No active zones were found for this destination.</Card>
    );
  }
  const { zone, outlook, history } = selected;

  return (
    <div className="space-y-6">
      {isDemo ? (
        <p className="pp-source">
          Demo data · Estimated zone pressure on a scale of 0 to 100.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="zones-heading" className="pp-zone-list pp-panel space-y-3">
          <h2 id="zones-heading" className="text-lg font-semibold">
            Zones by pressure
          </h2>
          <ul className="space-y-3">
            {entries.map((entry) => {
              const isSelected = entry.zone.zone_id === zone.zone_id;
              const TrendIcon = TREND_ICONS[entry.outlook.direction];
              return (
                <li key={entry.zone.zone_id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(entry.zone.zone_id)}
                    className={cn(
                      "w-full rounded-lg border bg-[var(--surface)] p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                      isSelected ? "ring-2 ring-[var(--primary)]" : "hover:bg-[var(--surface-muted)]"
                    )}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="text-sm font-semibold">{entry.zone.name}</span>
                      {entry.zone.level !== null && entry.zone.score !== null ? (
                        <StatusBadge level={entry.zone.level} score={entry.zone.score} />
                      ) : (
                        <span className="text-xs text-[var(--muted-foreground)]">No reading</span>
                      )}
                    </span>
                    <span className="mt-2 flex items-start gap-2 text-sm text-[var(--muted-foreground)]">
                      <TrendIcon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{entry.outlook.summary}</span>
                    </span>
                    <span className="pp-meter" data-pressure={entry.zone.level}><i style={{width:(entry.zone.score??0)+"%"}}/></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{zone.name}</CardTitle>
              {zone.source ? <DataSourceBadge source={zone.source} confidence={zone.confidence} /> : null}
            </div>
            <CardDescription>{outlook.summary}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {history.length > 0 ? (
              <OutlookChart history={history} outlook={outlook} timeZone={timeZone} loadedAt={loadedAt} />
            ) : null}
            <p className="text-xs leading-5 text-[var(--muted-foreground)]">{outlook.caveat}</p>

            {zone.factors.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold">What makes up the score</h3>
                <ul className="mt-3 space-y-3">
                  {zone.factors.map((factor) => (
                    <li key={factor.key} className="text-sm">
                      <div className="flex justify-between gap-3">
                        <span>{factor.label}</span>
                        <span className="tabular-nums text-[var(--muted-foreground)]">
                          {factor.contribution.toFixed(1)} of {Math.round(factor.weight * 100)} points
                        </span>
                      </div>
                      <div aria-hidden className="mt-1.5 h-2 rounded-full bg-[var(--surface-muted)]">
                        <div
                          className="h-2 rounded-full bg-[var(--primary)]"
                          style={{ width: `${Math.min(100, factor.normalizedValue * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <RedirectSimulator zones={entries.map((e) => e.zone)} />
    </div>
  );
}
