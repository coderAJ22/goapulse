import { ArrowRight, ChevronRight } from "lucide-react";
import { Button } from "@/components/shared/ui/button";
import { Card } from "@/components/shared/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Empty, Source, State, label } from "@/components/command/ui";
import {
  type Operations,
  type Intelligence,
  type Suggestion,
  zoneName,
  isOpen,
} from "@/components/command/data";
import { PressureChart } from "@/components/command/analytics";

type Props = { data: Operations; intel?: Intelligence };
type Dispatch = { dispatch: (incident?: undefined, suggestion?: Suggestion, zoneId?: string) => void };

export function ZoneList({ data, intel, onZone }: { onZone: (id: string) => void } & Props) {
  const reading = (id: string) => intel?.readings.find((r) => r.zone_id === id);
  const ordered = [...data.zones].sort(
    (a, b) =>
      (reading(b.id)?.snapshot?.pressure_score ?? -1) - (reading(a.id)?.snapshot?.pressure_score ?? -1),
  );
  return (
    <div className="divide-y">
      {!ordered.length && <Empty>No active zones.</Empty>}
      {ordered.map((z) => {
        const r = reading(z.id),
          s = r?.snapshot;
        return (
          <button
            key={z.id}
            className="block w-full space-y-2 px-4 py-3.5 text-left hover:bg-surface-muted"
            onClick={() => onZone(z.id)}
          >
            <div className="flex items-center gap-2">
              <span className="grow font-medium leading-5">{z.name}</span>
              {s ? (
                <StatusBadge score={s.pressure_score} level={s.pressure_level} />
              ) : (
                <span className="text-xs text-muted-foreground">No reading</span>
              )}
              <ChevronRight size={14} />
            </div>
            {s && <Source item={s} />}
            {r?.freshness && (
              <div className="text-xs text-muted-foreground">
                {label(r.freshness)} · {label(r.trend?.direction || "unknown")}{" "}
                {r.trend?.delta != null ? "(" + r.trend.delta + ")" : ""}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function IntelligenceCentre({
  data,
  intel,
  dispatch,
  onZone,
}: Props & Dispatch & { onZone: (id: string) => void }) {
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
        <Card>
          <h2 className="border-b p-4 font-semibold">Zones by pressure</h2>
          <ZoneList {...{ data, intel, onZone }} />
        </Card>
        <PressureChart {...{ intel, data }} />
      </div>
      <div className="grid items-start gap-5 md:grid-cols-2">
        {(["authority", "tourist"] as const).map((audience) => {
          const items = intel?.suggestions.filter((s) => s.target_audience === audience);
          return (
            <Card key={audience} className="divide-y">
              <h2 className="p-4 font-semibold">
                {audience === "authority"
                  ? "Operational recommendations"
                  : "Visitor alternatives & timing"}
              </h2>
              {!items?.length && <Empty>No recommendations available.</Empty>}
              {items?.map((s) => (
                <article key={s.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap justify-between gap-1 text-xs font-medium text-muted-foreground">
                    <span>{zoneName(data.zones, s.zone_id)}</span>Priority {s.priority_score}/100
                  </div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="leading-6 text-muted-foreground">{s.rationale}</p>
                  <Source item={s} />
                  {audience === "authority" && (
                    <Button variant="outline" size="sm" onClick={() => dispatch(undefined, s)}>
                      Create task
                      <ArrowRight size={14} />
                    </Button>
                  )}
                </article>
              ))}
            </Card>
          );
        })}
      </div>
    </>
  );
}

export function ZoneDetail({
  data,
  intel,
  id,
  dispatch,
  onIncident,
}: Props & Dispatch & { id: string; onIncident: (id: string) => void }) {
  const z = data.zones.find((z) => z.id === id);
  const reading = intel?.readings.find((r) => r.zone_id === id);
  const s = reading?.snapshot;
  const incidents = data.incidents.filter((i) => i.zone_id === id && isOpen(i));
  const facilities = data.facilities.filter((f) => f.zone_id === id);
  if (!z) return <Empty>Zone unavailable.</Empty>;
  return (
    <>
      <h3 className="text-xl font-semibold">{z.name}</h3>
      <p className="leading-6 text-muted-foreground">{z.description}</p>
      {s ? (
        <div className="space-y-3 rounded-md bg-surface-muted p-4">
          <StatusBadge level={s.pressure_level} score={s.pressure_score} />
          <Source item={s} />
          {reading?.explanation && <p>{reading.explanation}</p>}
          <p>Recommended capacity · {z.recommended_capacity?.toLocaleString() ?? "Unknown"}</p>
        </div>
      ) : (
        <p>No pressure reading available.</p>
      )}
      <Button onClick={() => dispatch(undefined, undefined, id)}>New task in this zone</Button>
      <h3 className="font-semibold">Open incidents · {incidents.length}</h3>
      {incidents.map((i) => (
        <button
          className="block w-full space-y-2 border-t py-3 text-left"
          key={i.id}
          onClick={() => onIncident(i.id)}
        >
          <div className="flex items-center justify-between gap-3">
            {i.title}
            <State value={i.severity} />
          </div>
          <Source item={i} />
        </button>
      ))}
      <h3 className="font-semibold">Facilities · {facilities.length}</h3>
      {facilities.map((f) => (
        <p key={f.id} className="flex justify-between gap-2 border-t pt-3">
          {f.name}
          <span className="text-muted-foreground">{label(f.status)}</span>
        </p>
      ))}
    </>
  );
}
