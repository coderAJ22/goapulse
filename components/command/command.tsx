"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  Activity,
  ChartNoAxesCombined,
  ClipboardList,
  LayoutDashboard,
  Map,
  MapPin,
  Plus,
  RefreshCw,
  Siren,
} from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/shared/ui/button";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { SignOut } from "@/components/command/access";
import { useResource } from "@/components/command/client";
import {
  destinations,
  loadOperations,
  loadIntelligence,
  type Suggestion,
} from "@/components/command/data";
import { Drawer, Empty, Notice } from "@/components/command/ui";
import { Overview } from "@/components/command/overview";
import { Monitor } from "@/components/command/monitor";
import { IntelligenceCentre, ZoneDetail } from "@/components/command/intelligence";
import { Incidents, IncidentDetail } from "@/components/command/incidents";
import { Tasks, CreateTask, TaskReview } from "@/components/command/tasks";
import { Analytics } from "@/components/command/analytics";
import type { Destination, Incident } from "@/types/database";

const tabs = [
  ["Overview", LayoutDashboard],
  ["Map", Map],
  ["Intelligence", Activity],
  ["Incidents", Siren],
  ["Tasks", ClipboardList],
  ["Analytics", ChartNoAxesCombined],
] as const;
export type Tab = (typeof tabs)[number][0];
type Panel =
  | { kind: "zone" | "incident" | "task"; id: string }
  | { kind: "new"; incident?: Incident; suggestion?: Suggestion; zoneId?: string };
const titles = {
  Overview: "Operations overview",
  Map: "Destination monitoring",
  Intelligence: "Intelligence centre",
  Incidents: "Incident management",
  Tasks: "Field tasks",
  Analytics: "Operational analytics",
};
const panelTitles = {
  zone: "Zone details",
  incident: "Incident details",
  task: "Task details",
  new: "New task",
};

export function Command({
  name,
  assignedDestination,
}: {
  name: string;
  assignedDestination: string | null;
}) {
  const [choice, setChoice] = useState("");
  const [version, setVersion] = useState(0);
  const result = useResource(destinations, version);
  const list = result.data || [];
  const destination =
    list.find((d) => d.id === choice) || list.find((d) => d.id === assignedDestination) || list[0];
  return (
    <div className="min-h-dvh text-sm tabular-nums">
      <header className="border-b bg-surface">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex">
              <BrandMark />
            </Link>
            <span className="border-l pl-3 font-medium text-muted-foreground">Command</span>
          </div>
          <div className="flex grow items-center justify-end gap-3 sm:gap-5">
            {destination && (
              <label className="flex items-center gap-1.5 font-medium">
                <MapPin className="text-primary" size={16} />
                <select
                  aria-label="Destination"
                  className="max-w-36 bg-transparent py-2"
                  value={destination.id}
                  onChange={(e) => setChoice(e.target.value)}
                >
                  {list.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="hidden items-center gap-2 border-l pl-5 sm:flex">
              <span className="grid size-8 place-content-center rounded-full bg-teal-50 text-xs font-semibold text-teal-800">
                {name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="max-w-48 truncate text-xs font-medium">{name}</span>
            </div>
            <SignOut compact />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Notice error={result.error} retry={() => setVersion((v) => v + 1)} />
        {destination ? (
          <Workspace key={destination.id} destination={destination} total={list.length} />
        ) : (
          !result.error && (
            <Empty>{result.loading ? "Loading destinations…" : "No active destinations."}</Empty>
          )
        )}
      </div>
    </div>
  );
}

function Workspace({ destination, total }: { destination: Destination; total: number }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [panel, setPanel] = useState<Panel>();
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const load = useCallback(() => loadOperations(destination), [destination]);
  const { data, error, loading } = useResource(load, version);
  const zones = data?.zones;
  const intelligence = useCallback(
    () => (zones ? loadIntelligence(destination, zones) : Promise.resolve(undefined)),
    [destination, zones],
  );
  const intel = useResource(intelligence);
  function refresh() {
    setVersion((v) => v + 1);
  }
  function saved(text: string) {
    setMessage(text);
    setPanel(undefined);
    refresh();
  }
  function open(p: Panel) {
    setPanel(p);
    setMessage("");
  }
  const onZone = (id: string) => open({ kind: "zone", id });
  const onIncident = (id: string) => open({ kind: "incident", id });
  const onTask = (id: string) => open({ kind: "task", id });
  const dispatch = (incident?: Incident, suggestion?: Suggestion, zoneId?: string) =>
    open({ kind: "new", incident, suggestion, zoneId });
  const demo =
    destination.is_demo ||
    data?.incidents.some((i) => i.is_demo) ||
    data?.tasks.some((t) => t.is_demo) ||
    intel.data?.demo ||
    intel.data?.readings.some((r) => r.snapshot?.is_demo);
  return (
    <>
      <nav aria-label="Command sections" className="flex gap-5 overflow-x-auto border-b sm:gap-7">
        {tabs.map(([key, Icon]) => (
          <button
            key={key}
            aria-current={key === tab ? "page" : undefined}
            onClick={() => {
              setTab(key);
              setMessage("");
            }}
            className={
              "flex shrink-0 items-center gap-2 border-b-2 py-4 font-medium " +
              (key === tab
                ? "border-primary! text-primary"
                : "border-transparent! text-muted-foreground hover:text-foreground")
            }
          >
            <Icon size={16} />
            {key}
          </button>
        ))}
      </nav>
      <main className="space-y-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{titles[tab]}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {demo && <DataSourceBadge source="demo" />}
              {data && (
                <span>
                  Updated{" "}
                  {new Date(data.loaded).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZoneName: "short",
                  })}
                </span>
              )}
              {intel.data?.stored && ["Map", "Overview", "Intelligence", "Analytics"].includes(tab) && (
                <span>· Using stored intelligence</span>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={refresh} disabled={loading || intel.loading}>
              <RefreshCw size={15} className={loading || intel.loading ? "animate-spin" : ""} />
              Refresh
            </Button>
            <Button disabled={!data} onClick={() => dispatch()}>
              <Plus size={17} />
              New task
            </Button>
          </div>
        </div>
        <Notice error={error || intel.error} retry={refresh} />
        {message && (
          <p role="status" className="rounded-md bg-teal-50 p-3 text-teal-900">
            {message}
          </p>
        )}
        {!data && loading && <p role="status">Loading operations…</p>}
        {data && (
          <>
            {tab === "Overview" && (
              <Overview {...{ data, total, onIncident, onTask, onZone, setTab }} intel={intel.data} />
            )}
            {tab === "Map" && <Monitor {...{ data, onZone, onIncident }} intel={intel.data} />}
            {tab === "Intelligence" && (
              <IntelligenceCentre {...{ data, dispatch, onZone }} intel={intel.data} />
            )}
            {tab === "Incidents" && <Incidents data={data} onIncident={onIncident} />}
            {tab === "Tasks" && <Tasks data={data} onTask={onTask} />}
            {tab === "Analytics" && <Analytics data={data} intel={intel.data} />}
            {panel && (
              <Drawer
                key={panel.kind + ("id" in panel ? panel.id : "")}
                title={panelTitles[panel.kind]}
                close={() => setPanel(undefined)}
              >
                {panel.kind === "zone" && (
                  <ZoneDetail {...{ data, dispatch, onIncident }} intel={intel.data} id={panel.id} />
                )}
                {panel.kind === "incident" && (
                  <IncidentDetail {...{ data, dispatch, onTask, refresh }} id={panel.id} />
                )}
                {panel.kind === "new" && <CreateTask {...panel} data={data} saved={saved} />}
                {panel.kind === "task" && (
                  <TaskReview {...{ data, refresh, onIncident }} id={panel.id} />
                )}
              </Drawer>
            )}
          </>
        )}
      </main>
    </>
  );
}
