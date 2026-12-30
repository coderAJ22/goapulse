"use client";

import { useState } from "react";
import { Car, Clock, Lightbulb, MapPin, Minus, TrendingDown, TrendingUp, Users, Wrench, TriangleAlert } from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { describeOutlook } from "@/lib/intelligence/plain-language";
import { cn } from "@/lib/utils/cn";
import type { PlainSignal, TrendDirection, ZoneAnalysis, ZoneOutlookEntry } from "@/types/intelligence";
import { useShareWithAssistant } from "./assistant-page-context";
import { RedirectSimulator } from "./redirect-simulator";
import { SeatRow } from "./seat-row";
import { TechnicalBreakdown } from "./technical-breakdown";

const TREND_ICONS: Record<TrendDirection, typeof Minus> = {
  rising: TrendingUp,
  falling: TrendingDown,
  steady: Minus,
  unknown: Minus,
};

const SIGNAL_ICONS: Record<PlainSignal["key"], typeof Minus> = {
  occupancy: Users,
  traffic: Car,
  facilities: Wrench,
  incidents: TriangleAlert,
};

function describeAge(zone: ZoneAnalysis): string | null {
  const minutes = zone.age_minutes;
  if (minutes === null) return null;
  if (minutes < 1) return "Reading from just now";
  if (minutes < 60) return `Reading from ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `Reading from about ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
}

function Comparison({ icon: Icon, label, text }: { icon: typeof Minus; label: string; text: string }) {
  return (
    <div>
      <dt className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
        <Icon aria-hidden className="h-4 w-4 shrink-0" />
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium">{text}</dd>
    </div>
  );
}

interface IntelligenceDashboardProps {
  entries: ZoneOutlookEntry[];
  destinationName: string;
  isDemo: boolean;
  timeZone: string;
  loadedAt: string;
}

export function IntelligenceDashboard({ entries, destinationName, isDemo, timeZone, loadedAt }: IntelligenceDashboardProps) {
  const [selectedId, setSelectedId] = useState(entries[0]?.zone.zone_id);
  const selected = entries.find((e) => e.zone.zone_id === selectedId) ?? entries[0];
  useShareWithAssistant(selected?.zone.slug, selected?.zone.name, isDemo);

  if (!selected) {
    return (
      <Card className="p-5 text-sm text-[var(--muted-foreground)]">No active zones were found for this destination.</Card>
    );
  }
  const { zone, outlook } = selected;
  const plain = zone.plain_language;
  const TrendIcon = TREND_ICONS[outlook.direction];

  return (
    <div className="space-y-6">
      {isDemo ? (
        <p className="pp-source">
          Demo data · These readings and comparisons are simulated. They are not live visitor counts.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="zones-heading" className="pp-zone-list pp-panel space-y-3">
          <h2 id="zones-heading" className="text-lg font-semibold">
            Busiest to calmest
          </h2>
          <ul className="space-y-3">
            {entries.map((entry) => {
              const isSelected = entry.zone.zone_id === zone.zone_id;
              const words = entry.zone.plain_language;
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
                      {entry.zone.level !== null ? (
                        <StatusBadge level={entry.zone.level} />
                      ) : (
                        <span className="text-xs text-[var(--muted-foreground)]">No reading</span>
                      )}
                    </span>
                    {words?.analogy ? <span className="mt-1.5 block text-sm">{words.analogy}</span> : null}
                    {words?.comparison.across_zones ? (
                      <span className="mt-1 block text-sm text-[var(--muted-foreground)]">
                        {words.comparison.across_zones}
                      </span>
                    ) : null}
                    <span className="pp-meter" data-pressure={entry.zone.level}><i style={{width:(entry.zone.score??0)+"%"}}/></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <Card className="self-start">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{zone.name}</CardTitle>
              {zone.source ? <DataSourceBadge source={zone.source} confidence={zone.confidence} /> : null}
            </div>
            <CardDescription>{describeAge(zone) ?? "This zone has no reading yet."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {plain ? (
              <>
                <div>
                  <p className="text-2xl font-semibold tracking-tight">{plain.analogy ?? plain.headline}</p>
                  {plain.analogy ? <p className="mt-1 text-sm leading-6">{plain.headline}.</p> : null}
                </div>

                <p className="flex gap-3 rounded-lg bg-[var(--surface-muted)] px-4 py-3 text-sm leading-6">
                  <Lightbulb aria-hidden className="mt-1 h-4 w-4 shrink-0 text-[var(--primary)]" />
                  <span>{plain.tip}</span>
                </p>

                <dl className="grid gap-4 sm:grid-cols-3">
                  <Comparison
                    icon={MapPin}
                    label={`Across ${destinationName}`}
                    text={plain.comparison.across_zones ?? "No other current zone to compare with"}
                  />
                  <Comparison
                    icon={Clock}
                    label="Compared with usual"
                    text={plain.comparison.versus_usual?.text ?? "Not enough history yet"}
                  />
                  <Comparison icon={TrendIcon} label="Next few hours" text={describeOutlook(outlook)} />
                </dl>

                <div className="border-t border-[var(--border)] pt-5">
                  <h3 className="text-sm font-semibold">What you would notice</h3>
                  <ul className="mt-3 space-y-4">
                    {plain.signals.map((signal) => {
                      const Icon = SIGNAL_ICONS[signal.key];
                      return (
                        <li key={signal.key} className="flex gap-3 text-sm">
                          <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                          <div className="min-w-0 space-y-1.5">
                            <p>
                              <span className="font-medium">{signal.label}: </span>
                              {signal.text ?? "no reading"}
                            </p>
                            {signal.key === "occupancy" ? <SeatRow ratio={zone.snapshot?.occupancy_ratio} /> : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <p className="text-xs leading-5 text-[var(--muted-foreground)]">{plain.basis}</p>
              </>
            ) : null}

            <TechnicalBreakdown entry={selected} timeZone={timeZone} loadedAt={loadedAt} />
          </CardContent>
        </Card>
      </div>

      <RedirectSimulator zones={entries.map((e) => e.zone)} />
    </div>
  );
}
