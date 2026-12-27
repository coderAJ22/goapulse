import { ArrowRight, ClipboardList, MapPinned, Siren, TriangleAlert, CheckCheck } from "lucide-react";
import { Card } from "@/components/shared/ui/card";
import { Button } from "@/components/shared/ui/button";
import { type Intelligence, type Operations, isOpen } from "@/components/command/data";
import { Monitor } from "@/components/command/monitor";
import { ZoneList } from "@/components/command/intelligence";
import { Empty, label } from "@/components/command/ui";
import { IncidentTable } from "@/components/command/incidents";
import type { Tab } from "@/components/command/command";
import { formatTimestamp } from "@/lib/utils/format";
import { severities } from "@/app/api/tasks/_lib/workflow";

export function Overview({
  data,
  intel,
  total,
  onZone,
  onIncident,
  onTask,
  setTab,
}: {
  data: Operations;
  intel?: Intelligence;
  total: number;
  onZone: (id: string) => void;
  onIncident: (id: string) => void;
  onTask: (id: string) => void;
  setTab: (tab: Tab) => void;
}) {
  const active = data.incidents
    .filter(isOpen)
    .sort((a, b) => severities.indexOf(b.severity) - severities.indexOf(a.severity));
  const critical = active.filter((i) => i.severity === "critical").length;
  const untriaged = active.filter((i) => i.status === "reported").length;
  const progress = data.tasks.filter((t) => t.status === "in_progress").length;
  const review = data.tasks.filter((t) => t.status === "submitted").length;
  const completed = data.tasks.filter((t) => t.status === "verified").length;
  const metrics = [
    ["Destinations", total, MapPinned, data.zones.length + " zones in " + data.destination.name, "Map"],
    ["Active incidents", active.length, Siren, untriaged + " awaiting triage", "Incidents"],
    ["Critical alerts", critical, TriangleAlert, "Unresolved critical reports", "Incidents"],
    ["In progress", progress, ClipboardList, review + " awaiting review", "Tasks"],
    ["Completed tasks", completed, CheckCheck, "Verified by Command", "Tasks"],
  ] as const;
  const events = [
    ...data.tasks.map((t) => ({ ...t, open: onTask, kind: "Task" })),
    ...data.incidents.map((i) => ({ ...i, open: onIncident, kind: "Incident" })),
  ]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, 5);
  return (
    <>
      <Card className="grid grid-cols-2 overflow-hidden sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map(([key, value, Icon, sub, target], index) => (
          <button
            key={key}
            className={"p-4 text-left hover:bg-surface-muted sm:p-5 " + (index ? "border-l" : "")}
            onClick={() => setTab(target)}
          >
            <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
              <Icon
                size={16}
                className={key === "Critical alerts" && value ? "text-red-700" : "text-primary"}
              />
              {key}
            </span>
            <span className="my-1 block text-3xl font-semibold tracking-tight">{value}</span>
            <span className="text-xs text-muted-foreground">{sub}</span>
          </button>
        ))}
      </Card>
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Monitor {...{ data, intel, onZone, onIncident }} expand={() => setTab("Map")} />
        <Card className="min-w-0">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="font-semibold">Zone pressure</h2>
            <Button
              size="sm"
              variant="ghost"
              className="text-primary"
              onClick={() => setTab("Intelligence")}
            >
              Intelligence
              <ArrowRight size={14} />
            </Button>
          </div>
          <ZoneList {...{ data, intel, onZone }} />
        </Card>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.9fr_1fr]">
        <Card className="min-w-0 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="font-semibold">Unresolved reports · {active.length}</h2>
            <Button
              size="sm"
              variant="ghost"
              className="text-primary"
              onClick={() => setTab("Incidents")}
            >
              All incidents
              <ArrowRight size={14} />
            </Button>
          </div>
          <IncidentTable data={data} items={active.slice(0, 5)} onIncident={onIncident} compact />
        </Card>
        <Card>
          <h2 className="border-b p-4 font-semibold">Recent activity</h2>
          {events.length === 0 && <Empty>No recent activity.</Empty>}
          {events.map((e) => (
            <button
              key={e.id}
              className="block w-full space-y-1 border-b px-4 py-3 text-left last:border-none hover:bg-surface-muted"
              onClick={() => e.open(e.id)}
            >
              <span className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
                <span>
                  {e.kind} · {label(e.status)}
                </span>
                {formatTimestamp(e.updated_at)}
              </span>
              <span className="line-clamp-2 font-medium">{e.title}</span>
              <span className="text-xs text-muted-foreground">
                {e.is_demo && (!("source" in e) || e.source !== "demo") ? "Demo · " : ""}
                {"source" in e ? label(e.source) : "Field task"}
              </span>
            </button>
          ))}
        </Card>
      </div>
    </>
  );
}
