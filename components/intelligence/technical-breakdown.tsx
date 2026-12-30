import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { ZoneOutlookEntry } from "@/types/intelligence";
import { OutlookChart } from "./outlook-chart";

export function TechnicalDetails({ children }: { children: ReactNode }) {
  return (
    <details className="group rounded-lg border border-[var(--border)]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" />
        Show technical breakdown
      </summary>
      <div className="space-y-5 border-t border-[var(--border)] p-4">{children}</div>
    </details>
  );
}

const show = (value: number | null | undefined) => (typeof value === "number" ? value.toFixed(2) : "no reading");

interface TechnicalBreakdownProps {
  entry: ZoneOutlookEntry;
  timeZone: string;
  loadedAt: string;
}

/** The exact numbers behind the everyday wording. */
export function TechnicalBreakdown({ entry, timeZone, loadedAt }: TechnicalBreakdownProps) {
  const { zone, outlook, history } = entry;
  const usual = zone.plain_language?.comparison.versus_usual;
  const reading = zone.snapshot;
  return (
    <TechnicalDetails>
      <p className="text-sm">{zone.explanation}</p>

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
          <p className="mt-3 break-words text-xs leading-5 tabular-nums text-[var(--muted-foreground)]">
            Formula: {zone.formula}
          </p>
        </div>
      ) : null}

      {reading ? (
        <p className="text-xs leading-5 tabular-nums text-[var(--muted-foreground)]">
          Raw signals: occupancy_ratio {show(reading.occupancy_ratio)}, incident_weight {show(reading.incident_weight)},
          facility_strain {show(reading.facility_strain)}, traffic_index {show(reading.traffic_index)}.
          {usual
            ? ` Usual score: ${usual.usual_score}/100, the average of ${usual.readings_used} readings from the past week${
                usual.basis === "same_time_of_day" ? " taken within an hour of this time of day" : ""
              }.`
            : ""}
        </p>
      ) : null}

      <div>
        <h3 className="text-sm font-semibold">Score history and outlook</h3>
        <p className="mb-3 mt-1 text-sm text-[var(--muted-foreground)]">{outlook.summary}</p>
        {history.length > 0 ? (
          <OutlookChart history={history} outlook={outlook} timeZone={timeZone} loadedAt={loadedAt} />
        ) : null}
        <p className="mt-3 text-xs leading-5 text-[var(--muted-foreground)]">{outlook.caveat}</p>
      </div>
    </TechnicalDetails>
  );
}
