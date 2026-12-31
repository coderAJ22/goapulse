import { useState } from "react";
import Image from "next/image";
import { commandPhoto } from "@/components/command/coast";
import {
  ArrowRight,
  CircleCheck,
  ClipboardList,
  TriangleAlert,
  ChevronRight,
  ChevronDown,
  MapPin,
  ChartNoAxesCombined,
  MapPinned,
  Siren,
  ImageIcon,
} from "lucide-react";
import { Card } from "@/components/shared/ui/card";
import { type Intelligence, type Operations, isOpen, zoneName } from "@/components/command/data";
import { Monitor } from "@/components/command/monitor";
import { Empty, State, label } from "@/components/command/ui";
import type { Tab } from "@/components/command/command";
import { formatTimestamp } from "@/lib/utils/format";
import { severities } from "@/app/api/tasks/_lib/workflow";

export function Overview({
  data,
  intel,
  onZone,
  onIncident,
  onTask,
  setTab,
  banner,
}: {
  data: Operations;
  intel?: Intelligence;
  onZone: (id: string) => void;
  onIncident: (id: string) => void;
  onTask: (id: string) => void;
  setTab: (tab: Tab) => void;
  banner: string | null;
}) {
  const active = data.incidents
    .filter(isOpen)
    .sort((a, b) => severities.indexOf(b.severity) - severities.indexOf(a.severity));
  const critical = active.filter((i) => i.severity === "critical").length;
  const untriaged = active.filter((i) => i.status === "reported").length;
  const progress = data.tasks.filter((t) => t.status === "in_progress").length;
  const review = data.tasks.filter((t) => t.status === "submitted").length;
  const completed = data.tasks.filter((t) => t.status === "verified").length;
  const [sort, setSort] = useState("Pressure");
  const ranked = data.zones
    .map((zone) => ({
      zone,
      reports: active.filter((i) => i.zone_id === zone.id).length,
      snapshot: intel?.readings.find((r) => r.zone_id === zone.id)?.snapshot,
      place: data.places
        .filter((p) => p.zone_id === zone.id)
        .sort((a, b) => {
          // Prefer a local image distinct from the banner when another place is available.
          const rank = (url: string | null) =>
            !url?.startsWith("/images/") ? 2 : url === banner ? 1 : 0;
          return rank(a.image_url) - rank(b.image_url) || a.name.localeCompare(b.name);
        })[0],
    }))
    .sort((a, b) =>
      sort === "Name"
        ? a.zone.name.localeCompare(b.zone.name)
        : sort === "Incidents"
          ? b.reports - a.reports
          : (b.snapshot?.pressure_score ?? -1) - (a.snapshot?.pressure_score ?? -1),
    );
  const high = ranked.filter((z) =>
    ["high", "critical"].includes(z.snapshot?.pressure_level ?? ""),
  ).length;
  const available = ranked.filter((z) => z.snapshot).length;
  const metrics = [
    [
      "Zones monitored",
      data.zones.length,
      MapPinned,
      available === 0
        ? "Awaiting readings"
        : available < ranked.length
          ? available + " with readings"
          : high === 1
            ? "1 high-pressure zone"
            : high + " high-pressure zones",
      "Map",
      "blue",
    ],
    [
      "Open incidents",
      active.length,
      TriangleAlert,
      critical ? critical + " critical" : untriaged + " awaiting triage",
      "Incidents",
      "orange",
    ],
    ["Tasks in progress", progress, ClipboardList, review + " awaiting review", "Tasks", "purple"],
    [
      "Verified tasks",
      completed,
      CircleCheck,
      data.tasks.length + (data.tasks.length === 1 ? " task in total" : " tasks in total"),
      "Tasks",
      "green",
    ],
  ] as const;
  const events = [
    ...data.tasks.map((t) => ({ ...t, open: onTask, kind: "Task", Icon: ClipboardList })),
    ...data.incidents.map((i) => ({ ...i, open: onIncident, kind: "Incident", Icon: Siren })),
  ]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, 5);
  return (
    <>
      <Card className="ops-stats">
        {metrics.map(([key, value, Icon, caption, target, color]) => (
          <button key={key} onClick={() => setTab(target)}>
            <span className="ops-stat-icon" data-tone={color}>
              <Icon size={21} />
            </span>
            <span className="ops-stat-title">{key}</span>
            <strong>{value}</strong>
            <span className="ops-stat-sub">{caption}</span>
          </button>
        ))}
      </Card>
      <div className="ops-feature">
        <section className="ops-zone-panel">
          <div className="ops-bar">
            <h2>
              <ChartNoAxesCombined size={20} />
              Zone pressure
            </h2>
            <label className="ops-sort">
              <span>Sort by</span>
              <select
                aria-label="Sort zones"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option>Pressure</option>
                <option>Incidents</option>
                <option>Name</option>
              </select>
              <ChevronDown size={15} />
            </label>
          </div>
          <div className="ops-zones">
            {!ranked.length && <Empty>No active zones.</Empty>}
            {ranked.map(({ zone, place, snapshot, reports }) => {
              const [name, area] = zone.name.replace(/\)$/, "").split(" (");
              const level = snapshot?.pressure_level;
              const image = place?.image_url;
              return (
                <button
                  className="ops-zone"
                  key={zone.id}
                  onClick={() => onZone(zone.id)}
                  title={
                    snapshot
                      ? [
                          label(snapshot.source),
                          snapshot.confidence + " confidence",
                          formatTimestamp(snapshot.recorded_at),
                        ].join(" · ")
                      : "No reading"
                  }
                  data-level={level}
                >
                  <span className="ops-thumb">
                    {image?.startsWith("/images/") ? (
                      <Image
                        src={commandPhoto(image)}
                        alt=""
                        fill
                        sizes="(max-width:600px) 47vw, (max-width:900px) 45vw, 26vw"
                      />
                    ) : (
                      <ImageIcon size={22} />
                    )}
                    <span className="ops-level">
                      <i className="ops-dot" />
                      {level ? label(level) : "No reading"}
                      {level && <span> pressure</span>}
                    </span>
                  </span>
                  <span className="ops-z-copy">
                    <strong>{name}</strong>
                    <span className="ops-place">
                      <MapPin size={14} />
                      {area || place?.name || label(zone.zone_type)}
                    </span>
                    <span className="ops-place">
                      {intel?.briefing?.zones.find((b) => b.zone_id === zone.id)?.headline}
                    </span>
                    <span className="ops-zone-foot">
                      <span className="ops-figure">
                        {snapshot?.pressure_score ?? "—"}
                        <small> / 100</small>
                      </span>
                      <span className="ops-local">
                        {reports} {reports === 1 ? "open incident" : "open incidents"}
                      </span>
                      <span className="ops-z-arrow">
                        <ArrowRight size={18} strokeWidth={2.5} />
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <Monitor {...{ data, intel, onZone, onIncident }} expand={() => setTab("Map")} />
      </div>
      <div className="ops-columns">
        <Card className="ops-incidents">
          <div className="ops-bar">
            <h2>
              Open incidents <span>{active.length}</span>
            </h2>
            <button onClick={() => setTab("Incidents")}>
              View all <ArrowRight size={16} />
            </button>
          </div>
          {!active.length && <Empty>No open incidents.</Empty>}
          {!!active.length && (
            <div className="ops-case-head">
              <span>Incident</span>
              <span>Severity</span>
              <span>Status</span>
            </div>
          )}
          {active.slice(0, 5).map((i) => (
            <button key={i.id} className="ops-case" onClick={() => onIncident(i.id)}>
              <span>
                <strong>{i.title}</strong>
                <small>
                  {i.is_demo ? "Demo" : label(i.source)} ·{" "}
                  {zoneName(data.zones, i.zone_id).split(" (")[0]}
                </small>
              </span>
              <span className="ops-severity" data-level={i.severity}>
                <i className="ops-dot" />
                {label(i.severity)}
              </span>
              <State value={i.status} />
              <ChevronRight size={16} />
            </button>
          ))}
        </Card>
        <Card className="ops-recent">
          <div className="ops-bar">
            <h2>Recent activity</h2>
          </div>
          {!events.length && <Empty>No recent activity.</Empty>}
          {events.map((e) => (
            <button key={e.kind + e.id} className="ops-event" onClick={() => e.open(e.id)}>
              <span data-tone={e.kind === "Task" ? "blue" : "orange"}>
                <e.Icon size={17} />
              </span>
              <span>
                <small>
                  {e.kind} · {label(e.status)}
                  {e.is_demo && " · Demo"}
                </small>
                <strong>{e.title}</strong>
                <time dateTime={e.updated_at}>{formatTimestamp(e.updated_at)}</time>
              </span>
            </button>
          ))}
        </Card>
      </div>
    </>
  );
}
