"use client";

import Image from "next/image";
import { commandPhoto } from "@/components/command/coast";

import { useCallback, useState } from "react";
import {
  ChevronDown,
  CircleHelp,
  ChevronRight,
  PanelLeft,
  ChartNoAxesCombined,
  ClipboardList,
  LayoutDashboard,
  Map,
  TreePalm,
  Plus,
  RefreshCw,
  Siren,
} from "lucide-react";
import { CommandHeader } from "./command-header";
import { WorkspaceSearch } from "./workspace-search";
import { Button } from "@/components/shared/ui/button";
import { DataSourceBadge } from "@/components/shared/data-source-badge";

import { useResource } from "@/components/command/client";
import {
  isOpen,
  destinations,
  loadOperations,
  loadIntelligence,
  type Suggestion,
} from "@/components/command/data";
import { Drawer, Empty, Notice } from "@/components/command/ui";
import { Overview } from "@/components/command/overview";
import { Monitor } from "@/components/command/monitor";
import { ActionPlan, PlanAhead, ZoneDetail, type Dispatch } from "@/components/command/intelligence";
import { Incidents, IncidentDetail } from "@/components/command/incidents";
import { Tasks, CreateTask, TaskReview } from "@/components/command/tasks";
import { Analytics } from "@/components/command/analytics";
import type { Destination, Incident } from "@/types/database";
import type { BriefingAction } from "@/types/intelligence";

const tabs = [
  ["Overview", LayoutDashboard],
  ["Map", Map],
  ["Incidents", Siren],
  ["Tasks", ClipboardList],
  ["Analytics", ChartNoAxesCombined],
] as const;
export type Tab = (typeof tabs)[number][0];
type Panel =
  | { kind: "zone" | "incident" | "task"; id: string }
  | { kind: "new"; incident?: Incident; suggestion?: Suggestion; zoneId?: string; action?: BriefingAction };
const titles = {
  Overview: "Operations overview",
  Map: "Destination monitoring",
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
  localDemo = false,
}: {
  name: string;
  assignedDestination: string | null;
  localDemo?: boolean;
  demoActorId?: string;
}) {
  const [choice, setChoice] = useState("");
  const [version, setVersion] = useState(0);
  const loadDestinations = useCallback(() => destinations(localDemo), [localDemo]);
  const result = useResource(loadDestinations, version);
  const list = result.data || [];
  const destination =
    list.find((d) => d.id === choice) || list.find((d) => d.id === assignedDestination) || list[0];
  return (
    <div className="ops min-h-dvh text-sm tabular-nums">
      <CommandHeader name={name} localDemo={localDemo} />
      {result.error && (
        <div className="ops-not-ready">
          <Notice error={result.error} retry={() => setVersion((v) => v + 1)} />
        </div>
      )}
      {destination ? (
        <Workspace
          key={destination.id}
          destination={destination}
          list={list}
          choose={setChoice}
          localDemo={localDemo}
        />
      ) : (
        !result.error && (
          <div className="ops-not-ready">
            <Empty>{result.loading ? "Loading destinations…" : "No active destinations."}</Empty>
          </div>
        )
      )}
    </div>
  );
}

function Workspace({
  destination,
  list,
  choose,
  localDemo,
}: {
  destination: Destination;
  list: Destination[];
  choose: (id: string) => void;
  localDemo: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  const [tab, setTab] = useState<Tab>("Overview");
  const [panel, setPanel] = useState<Panel>();
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const load = useCallback(() => loadOperations(destination, localDemo), [destination, localDemo]);
  const { data, error, loading } = useResource(load, version);
  const zones = data?.zones;
  const intelligence = useCallback(
    () => (zones ? loadIntelligence(destination, zones, localDemo) : Promise.resolve(undefined)),
    [destination, zones, localDemo],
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
  const dispatch: Dispatch = (incident, suggestion, zoneId, action) =>
    open({ kind: "new", incident, suggestion, zoneId, action });
  const demo =
    destination.is_demo ||
    data?.incidents.some((i) => i.is_demo) ||
    data?.tasks.some((t) => t.is_demo) ||
    intel.data?.demo ||
    intel.data?.readings.some((r) => r.snapshot?.is_demo);
  function navigate(next: Tab) {
    setTab(next);
    setMenu(false);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const openCount = data?.incidents.filter(isOpen).length;
  const current = destination.name + ", " + destination.country;
  const destinationPicker =
    list.length > 1 ? (
      <label className="ops-picker">
        <TreePalm size={18} strokeWidth={2.6} />
        <select
          aria-label="Destination"
          value={destination.id}
          onChange={(e) => choose(e.target.value)}
        >
          {list.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}, {d.country}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </label>
    ) : (
      <span className="ops-picker">
        <TreePalm size={18} strokeWidth={2.6} />
        {current}
      </span>
    );
  const sectionLinks = (
    <nav aria-label="Command sections">
      {tabs.map(([key, Icon]) => (
        <button
          type="button"
          key={key}
          aria-current={key === tab ? "page" : undefined}
          onClick={() => navigate(key)}
        >
          <Icon size={19} strokeWidth={1.85} />
          {key}
          {key === "Incidents" && !!openCount && (
            <span className="ops-count" title="Open incidents">
              {openCount}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
  const overview = tab === "Overview";
  const banner = destination.slug === "goa" ? "/images/explore/agonda-beach.jpg" : null;
  const help = (
    <button
      className="ops-help"
      onClick={() => {
        setMenu(false);
        setGuide(true);
      }}
    >
      <CircleHelp size={18} />
      Pressure guide
      <ChevronRight size={15} />
    </button>
  );
  const timing = (
    <div className="ops-time">
      {data && (
        <span>
          Updated{" "}
          {new Date(data.loaded).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: destination.timezone,
            timeZoneName: "short",
          })}
        </span>
      )}
      {intel.data?.stored && ["Map", "Overview", "Analytics"].includes(tab) && (
        <span>Using stored intelligence</span>
      )}
    </div>
  );
  const busy = loading || intel.loading;
  const refreshButton = (
    <button
      type="button"
      onClick={refresh}
      aria-label="Refresh"
      title="Refresh"
      className="ops-refresh"
      disabled={busy}
    >
      <RefreshCw size={17} className={busy ? "animate-spin" : ""} />
    </button>
  );
  const newTask = (
    <Button className="ops-new" disabled={!data} onClick={() => dispatch()}>
      <Plus size={19} strokeWidth={2.4} />
      New task
    </Button>
  );
  return (
    <>
      <section className="ops-hero" data-compact={!overview} aria-labelledby="command-title">
        {banner && (
          <div className="ops-beach">
            <Image src={commandPhoto(banner)} fill sizes="80vw" alt="" priority />
          </div>
        )}
        <div className="ops-hero-inner">
          <div className="ops-intro">
            <div className="ops-tags">
              {destinationPicker}
              {demo && <DataSourceBadge source="demo" />}
            </div>
            <h1 id="command-title">
              {overview ? (
                <>
                  Command <span>Centre</span>
                </>
              ) : (
                titles[tab]
              )}
            </h1>
            {overview && (
              <>
                <p>Monitor zone pressure, manage incidents and coordinate field teams.</p>
                <WorkspaceSearch {...{ data, onIncident, onTask, onZone }} />
              </>
            )}
          </div>
          {overview && destination.slug === "goa" && (
            <div className="ops-signature" aria-hidden="true">
              Smarter Tourism.
              <br />A Better Goa.
              <svg viewBox="0 0 222 24" fill="none">
                <path
                  d="M3 21Q118 -3 218 7Q140 1 32 20"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
        </div>
      </section>
      <main className="ops-main" data-overview={overview}>
        <aside className="ops-rail">
          {newTask}
          {sectionLinks}
          <div className="ops-rail-end">
            {help}
            <div className="ops-updated">
              {timing}
              {refreshButton}
            </div>
          </div>
        </aside>
        <div className="ops-mobile">
          <button
            onClick={() => setMenu(true)}
            aria-label="Command menu"
            aria-haspopup="dialog"
            aria-expanded={menu}
          >
            <PanelLeft size={18} />
            {tab}
            <ChevronDown size={16} />
          </button>
          <div className="ops-actions">
            {refreshButton}
            {newTask}
          </div>
        </div>
        {menu && (
          <Drawer title="Command" close={() => setMenu(false)}>
            <div className="ops-sheet">
              {sectionLinks}
              {help}
              {timing}
            </div>
          </Drawer>
        )}
        {guide && (
          <Drawer title="Pressure guide" close={() => setGuide(false)}>
            <p className="leading-6">
              Zone pressure measures the strain on a destination using occupancy, incident, facility
              and traffic data. Select a zone on the map to check the source, time and confidence of
              its latest reading.
            </p>
            <dl>
              {[
                ["Low", "0–29"],
                ["Moderate", "30–49"],
                ["Elevated", "50–69"],
                ["High", "70–84"],
                ["Critical", "85–100"],
              ].map(([level, range]) => (
                <div key={level} className="flex items-center justify-between border-b py-4">
                  <dt className="flex items-center gap-2">
                    <i className="ops-dot" data-level={level.toLowerCase()} />
                    {level}
                  </dt>
                  <dd>{range}</dd>
                </div>
              ))}
            </dl>
            <p className="leading-6 text-muted-foreground">
              A dash means no score is available. Demo readings describe the pilot scenario and do
              not indicate current conditions.
            </p>
            <Button
              onClick={() => {
                setGuide(false);
                navigate("Map");
              }}
            >
              See zones on the map
              <ChevronRight size={16} />
            </Button>
          </Drawer>
        )}
        {(error || intel.error || message || (!data && loading)) && (
          <div className="ops-notices">
            <Notice error={error || intel.error} retry={refresh} />
            {message && (
              <p role="status" className="rounded-md bg-teal-50 p-3 text-teal-900">
                {message}
              </p>
            )}
            {!data && loading && <p role="status">Loading operations…</p>}
          </div>
        )}
        {data && (
          <>
            {tab === "Overview" && (
              <div className="ops-plan">
                <ActionPlan {...{ data, dispatch, onTask }} intel={intel.data} />
              </div>
            )}
            {tab === "Overview" && (
              <Overview
                {...{ data, onIncident, onTask, onZone }}
                banner={banner}
                setTab={navigate}
                intel={intel.data}
              />
            )}
            {!overview && (
              <div className="ops-content">
                {tab === "Map" && <Monitor {...{ data, onZone, onIncident }} intel={intel.data} />}
                {tab === "Incidents" && <Incidents data={data} onIncident={onIncident} intel={intel.data} />}
                {tab === "Tasks" && <Tasks data={data} onTask={onTask} intel={intel.data} />}
                {tab === "Analytics" && (
                  <>
                    <PlanAhead {...{ data, onZone }} intel={intel.data} />
                    <Analytics data={data} intel={intel.data} />
                  </>
                )}
              </div>
            )}
            {panel && (
              <Drawer
                key={panel.kind + ("id" in panel ? panel.id : "")}
                title={panelTitles[panel.kind]}
                close={() => setPanel(undefined)}
              >
                {panel.kind === "zone" && (
                  <ZoneDetail
                    {...{ data, dispatch, onIncident, onTask }}
                    intel={intel.data}
                    id={panel.id}
                  />
                )}
                {panel.kind === "incident" && (
                  <IncidentDetail {...{ data, dispatch, onTask, refresh }} intel={intel.data} id={panel.id} />
                )}
                {panel.kind === "new" && <CreateTask {...panel} data={data} intel={intel.data} saved={saved} />}
                {panel.kind === "task" && (
                  <TaskReview {...{ data, refresh, onIncident }} intel={intel.data} id={panel.id} />
                )}
              </Drawer>
            )}
          </>
        )}
      </main>
    </>
  );
}
