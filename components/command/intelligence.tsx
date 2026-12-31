import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { RedirectSimulator } from "@/components/intelligence/redirect-simulator";
import { ZoneBriefing, ZonePulse } from "@/components/intelligence/zone-briefing";
import { Button } from "@/components/shared/ui/button";
import { Card } from "@/components/shared/ui/card";
import { Empty, Source, State, label } from "@/components/command/ui";
import {
  type Operations,
  type Intelligence,
  type Suggestion,
  briefFor,
  zoneName,
  isOpen,
} from "@/components/command/data";
import type { Incident } from "@/types/database";
import type { BriefingAction, ZoneAnalysis } from "@/types/intelligence";

type Props = { data: Operations; intel?: Intelligence };
export type Dispatch = (
  incident?: Incident,
  suggestion?: Suggestion,
  zoneId?: string,
  action?: BriefingAction,
) => void;

export function ActionItem({
  action,
  data,
  dispatch,
  onTask,
  showZone = true,
}: {
  action: BriefingAction;
  data: Operations;
  dispatch: Dispatch;
  onTask: (id: string) => void;
  showZone?: boolean;
}) {
  const incident = data.incidents.find((i) => i.id === action.incident_id);
  return (
    <article className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
        <State value={action.priority} />
        {showZone && <span>{zoneName(data.zones, action.zone_id)}</span>}
      </div>
      <h3 className="font-semibold">{action.title}</h3>
      <p className="leading-6 text-muted-foreground">{action.why.join(" · ")}</p>
      <details>
        <summary className="cursor-pointer font-medium text-primary">What to do and what to tell visitors</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {action.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-2 leading-6 text-muted-foreground">Tell visitors: {action.visitor_message}</p>
      </details>
      {action.task_id ? (
        <Button variant="ghost" size="sm" onClick={() => onTask(action.task_id!)}>
          Already assigned · view task
          <ArrowRight size={14} />
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={() => dispatch(incident, undefined, action.zone_id, action)}>
          Send a field worker
          <ArrowRight size={14} />
        </Button>
      )}
    </article>
  );
}

/** What management should do next, across the whole destination. */
export function ActionPlan({
  data,
  intel,
  dispatch,
  onTask,
}: Props & { dispatch: Dispatch; onTask: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const actions = intel?.briefing?.actions ?? [];
  const waiting = actions.filter((a) => !a.task_id);
  const manual = intel?.suggestions.filter((s) => s.target_audience === "authority" && s.source === "manual") ?? [];
  const shown = all ? actions : waiting.slice(0, 3);
  if (!intel) return null;
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles size={18} aria-hidden />
          What to do now
          <span className="text-muted-foreground">{waiting.length} waiting</span>
        </h2>
        {(actions.length > shown.length || all) && (
          <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>
            {all ? "Show the top 3" : `Show all ${actions.length}`}
          </Button>
        )}
      </div>
      {!intel.briefing && <Empty>Suggestions are unavailable right now.</Empty>}
      {intel.briefing && !shown.length && <Empty>Nothing needs a new assignment right now.</Empty>}
      <div className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0 md:[&>article:nth-child(n+4)]:border-t">
        {shown.map((action) => (
          <ActionItem key={action.key} {...{ action, data, dispatch, onTask }} />
        ))}
      </div>
      {manual.map((s) => (
        <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t p-4">
          <div>
            <p className="font-semibold">{s.title}</p>
            <p className="text-muted-foreground">{s.rationale}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => dispatch(undefined, s)}>
            Create task
          </Button>
        </div>
      ))}
    </Card>
  );
}

/** The next few hours for every zone, and a what-if for moving visitors. */
export function PlanAhead({ data, intel, onZone }: Props & { onZone: (id: string) => void }) {
  if (!intel) return null;
  const analyses = intel.readings.filter((r) => "factors" in r) as unknown as ZoneAnalysis[];
  return (
    <>
      <Card className="overflow-hidden">
        <h2 className="border-b p-4 font-semibold">The next few hours</h2>
        <div className="grid sm:grid-cols-2">
          {data.zones.map((z) => (
            <button key={z.id} className="border-b p-4 text-left hover:bg-surface-muted" onClick={() => onZone(z.id)}>
              <ZonePulse brief={briefFor(intel, z.id)} showName />
            </button>
          ))}
        </div>
      </Card>
      <RedirectSimulator zones={analyses} />
    </>
  );
}

export function ZoneDetail({
  data,
  intel,
  id,
  dispatch,
  onIncident,
  onTask,
}: Props & { id: string; dispatch: Dispatch; onIncident: (id: string) => void; onTask: (id: string) => void }) {
  const z = data.zones.find((z) => z.id === id);
  const reading = intel?.readings.find((r) => r.zone_id === id);
  const brief = briefFor(intel, id);
  const actions = intel?.briefing?.actions.filter((a) => a.zone_id === id) ?? [];
  const incidents = data.incidents.filter((i) => i.zone_id === id && isOpen(i));
  const facilities = data.facilities.filter((f) => f.zone_id === id);
  if (!z) return <Empty>Zone unavailable.</Empty>;
  return (
    <>
      <h3 className="text-xl font-semibold">{z.name}</h3>
      <p className="leading-6 text-muted-foreground">{z.description}</p>
      {brief ? <ZoneBriefing brief={brief} /> : <p>No pressure reading available.</p>}
      {reading?.snapshot && <Source item={reading.snapshot} />}
      <p className="text-muted-foreground">
        Recommended capacity · {z.recommended_capacity?.toLocaleString() ?? "Unknown"}
      </p>
      {actions.length > 0 && (
        <div className="divide-y rounded-lg border">
          {actions.map((action) => (
            <ActionItem key={action.key} {...{ action, data, dispatch, onTask }} showZone={false} />
          ))}
        </div>
      )}
      <Button onClick={() => dispatch(undefined, undefined, id)}>New task in this zone</Button>
      <h3 className="font-semibold">Open incidents · {incidents.length}</h3>
      {incidents.map((i) => (
        <button className="block w-full space-y-2 border-t py-3 text-left" key={i.id} onClick={() => onIncident(i.id)}>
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
