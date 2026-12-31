import {
  Activity,
  Clock,
  CloudSun,
  Minus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/shared/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import { formatTimestamp } from "@/lib/utils/format";
import type { PressureSnapshot, Zone } from "@/types/database";
import type { ZoneAnalysis } from "@/types/intelligence";

interface PressurePanelProps {
  zone: Zone | undefined;
  snapshot: PressureSnapshot | undefined;
  analysis?: ZoneAnalysis;
}

/**
 * Displays pressure snapshots and full ZoneAnalysis produced by Member 2's
 * shared `lib/intelligence` engine. Never computes a competing score here.
 */
export function PressurePanel({ zone, snapshot, analysis }: PressurePanelProps) {
  if (!snapshot) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Zone Condition</CardTitle>
          <CardDescription>
            No pressure snapshot is available yet for {zone?.name ?? "this zone"}.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const factors = analysis?.factors ?? [];
  const trend = analysis?.trend;
  const weather = analysis?.weather ?? null;

  const fallbackSignals = [
    {
      label: "Visitor occupancy vs. capacity",
      display:
        snapshot.occupancy_ratio !== null
          ? `${Math.round(snapshot.occupancy_ratio * 100)}%`
          : "N/A",
      barPct:
        snapshot.occupancy_ratio !== null
          ? Math.min(100, Math.round((snapshot.occupancy_ratio / 1.5) * 100))
          : 0,
      contribution: null as number | null,
    },
    {
      label: "Active incident load",
      display:
        snapshot.incident_weight !== null
          ? `${Math.round(snapshot.incident_weight * 100)}%`
          : "N/A",
      barPct:
        snapshot.incident_weight !== null
          ? Math.min(100, Math.round(snapshot.incident_weight * 100))
          : 0,
      contribution: null as number | null,
    },
    {
      label: "Facility strain",
      display:
        snapshot.facility_strain !== null
          ? `${Math.round(snapshot.facility_strain * 100)}%`
          : "N/A",
      barPct:
        snapshot.facility_strain !== null
          ? Math.min(100, Math.round(snapshot.facility_strain * 100))
          : 0,
      contribution: null as number | null,
    },
    {
      label: "Traffic & access congestion",
      display:
        snapshot.traffic_index !== null
          ? `${Math.round(snapshot.traffic_index * 100)}%`
          : "N/A",
      barPct:
        snapshot.traffic_index !== null
          ? Math.min(100, Math.round(snapshot.traffic_index * 100))
          : 0,
      contribution: null as number | null,
    },
  ];

  const rows =
    factors.length > 0
      ? factors.map((f) => ({
          label: `${f.label} (${Math.round(f.weight * 100)}% weight)`,
          display: `${Math.round(f.normalizedValue * 100)}%`,
          barPct: Math.min(100, Math.round(f.normalizedValue * 100)),
          contribution: f.contribution,
        }))
      : fallbackSignals;

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-1.5">
              <Activity
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <span>Estimated Zone Pressure</span>
            </CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-1.5">
              <span>{zone?.name ?? "Destination zone"}</span>
              {analysis?.rank ? (
                <span>· Rank #{analysis.rank} busiest</span>
              ) : null}
            </CardDescription>
          </div>
          <StatusBadge
            level={snapshot.pressure_level}
            score={analysis?.score ?? snapshot.pressure_score}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <DataSourceBadge
            source={analysis?.source ?? snapshot.source}
            confidence={analysis?.confidence ?? snapshot.confidence}
          />
          {analysis?.freshness ? (
            <Badge
              variant={analysis.freshness === "fresh" ? "primary" : "warning"}
              className="capitalize"
            >
              {analysis.freshness}
              {typeof analysis.age_minutes === "number"
                ? ` · ${analysis.age_minutes}m ago`
                : ""}
            </Badge>
          ) : null}
          {trend && trend.direction !== "unknown" ? (
            <Badge variant="outline" className="capitalize">
              {trend.direction === "rising" ? (
                <TrendingUp className="h-3 w-3 text-[#ea580c]" aria-hidden="true" />
              ) : trend.direction === "falling" ? (
                <TrendingDown className="h-3 w-3 text-[#16a34a]" aria-hidden="true" />
              ) : (
                <Minus className="h-3 w-3" aria-hidden="true" />
              )}
              <span>
                {trend.direction}
                {typeof trend.delta === "number"
                  ? ` (${trend.delta > 0 ? "+" : ""}${trend.delta})`
                  : ""}
              </span>
            </Badge>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {formatTimestamp(snapshot.recorded_at)}
          </span>
        </div>

        {analysis?.explanation ? (
          <p className="rounded-md bg-[var(--surface-muted)] px-3 py-2 text-xs leading-5 text-[var(--foreground)]">
            {analysis.explanation}
          </p>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {rows.map((sig) => (
          <div key={sig.label} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[var(--muted-foreground)]">{sig.label}</span>
              <span className="shrink-0 font-medium tabular-nums text-[var(--foreground)]">
                {sig.display}
                {sig.contribution !== null ? (
                  <span className="ml-1 text-[var(--muted-foreground)]">
                    (+{sig.contribution})
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all"
                style={{ width: `${sig.barPct}%` }}
              />
            </div>
          </div>
        ))}

        {weather ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
              <CloudSun className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
              <span className="font-medium">
                {weather.temperature_c !== null
                  ? `${Math.round(weather.temperature_c)}°C`
                  : "Weather"}
              </span>
              <span className="text-[var(--muted-foreground)]">
                · {weather.summary}
              </span>
            </span>
            <span className="text-[10px] text-[var(--muted-foreground)]">
              Advisory only · {weather.attribution}
            </span>
          </div>
        ) : null}

        {analysis?.formula ? (
          <p className="pt-1 font-mono text-[10px] leading-4 text-[var(--muted-foreground)]">
            Formula: {analysis.formula}
          </p>
        ) : (
          <p className="pt-1 text-[11px] leading-4 text-[var(--muted-foreground)]">
            Powered by PlacePulse Intelligence (numeric math kept separate from
            narrative text).
          </p>
        )}
      </CardContent>
    </Card>
  );
}
