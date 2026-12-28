import { Activity, Clock } from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import { formatTimestamp } from "@/lib/utils/format";
import type { PressureSnapshot, Zone } from "@/types/database";

interface PressurePanelProps {
  zone: Zone | undefined;
  snapshot: PressureSnapshot | undefined;
}

/**
 * Displays pressure snapshots produced by the shared Intelligence Engine
 * (Member 2). Never calculates a competing pressure score on the frontend.
 */
export function PressurePanel({ zone, snapshot }: PressurePanelProps) {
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

  const signals = [
    {
      label: "Visitor occupancy vs. capacity",
      raw: snapshot.occupancy_ratio,
      display:
        snapshot.occupancy_ratio !== null
          ? `${Math.round(snapshot.occupancy_ratio * 100)}%`
          : "N/A",
      barPct:
        snapshot.occupancy_ratio !== null
          ? Math.min(100, Math.round((snapshot.occupancy_ratio / 1.5) * 100))
          : 0,
    },
    {
      label: "Active incident load",
      raw: snapshot.incident_weight,
      display:
        snapshot.incident_weight !== null
          ? `${Math.round(snapshot.incident_weight * 100)}%`
          : "N/A",
      barPct:
        snapshot.incident_weight !== null
          ? Math.min(100, Math.round(snapshot.incident_weight * 100))
          : 0,
    },
    {
      label: "Facility strain",
      raw: snapshot.facility_strain,
      display:
        snapshot.facility_strain !== null
          ? `${Math.round(snapshot.facility_strain * 100)}%`
          : "N/A",
      barPct:
        snapshot.facility_strain !== null
          ? Math.min(100, Math.round(snapshot.facility_strain * 100))
          : 0,
    },
    {
      label: "Traffic & access congestion",
      raw: snapshot.traffic_index,
      display:
        snapshot.traffic_index !== null
          ? `${Math.round(snapshot.traffic_index * 100)}%`
          : "N/A",
      barPct:
        snapshot.traffic_index !== null
          ? Math.min(100, Math.round(snapshot.traffic_index * 100))
          : 0,
    },
  ];

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Estimated Zone Pressure</span>
            </CardTitle>
            <CardDescription>{zone?.name ?? "Destination zone"}</CardDescription>
          </div>
          <StatusBadge
            level={snapshot.pressure_level}
            score={snapshot.pressure_score}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <DataSourceBadge
            source={snapshot.source}
            confidence={snapshot.confidence}
          />
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {formatTimestamp(snapshot.recorded_at)}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {signals.map((sig) => (
          <div key={sig.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">{sig.label}</span>
              <span className="font-medium tabular-nums text-[var(--foreground)]">
                {sig.display}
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
        <p className="pt-1 text-[11px] leading-4 text-[var(--muted-foreground)]">
          Powered by the shared PlacePulse Intelligence formula (numeric inputs
          kept separate from narrative summaries).
        </p>
      </CardContent>
    </Card>
  );
}
