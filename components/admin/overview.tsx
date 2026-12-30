"use client";
import { classifyPressureLevel } from "@/lib/intelligence/pressure-engine";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  UsersRound,
  TriangleAlert,
  ClipboardCheck,
  Warehouse,
  MapPin,
  ChartSpline,
  CalendarDays,
  ChevronDown,
} from "lucide-react";
import {
  activeIncident,
  activeTask,
  time,
  zoneLabel,
  type Snapshot,
  type Section,
} from "@/lib/administration/model";
import { type Entry } from "./records";
import { RecordList, Timeline } from "./rows";

const colors = ["#075eea", "#09a491", "#ee8b26", "#8a61e4", "#1583a6", "#bb588f"];
function Pressure({ data, scope }: { data: Snapshot; scope: string }) {
  const [hours, setHours] = useState(24);
  const [focus, choose] = useState("");
  const zones = data.zones.filter((z) => !scope || z.destination_id === scope);
  const chosen = zones.find((z) => z.id === focus);
  const readings = data.readings
    .filter(
      (s) =>
        Date.parse(data.captured) - Date.parse(s.recorded_at) <= hours * 3600000 &&
        zones.some((z) => z.id === s.zone_id),
    )
    .sort((a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at));
  // Bucket closely spaced zone observations. Keep the latest reading per zone in a bucket.
  const points = new Map<number, Record<string, number>>();
  const interval = (hours * 3600000) / 48;
  for (const s of readings) {
    const id = Math.floor((Date.parse(data.captured) - Date.parse(s.recorded_at)) / interval);
    points.set(id, {
      ...points.get(id),
      at: Date.parse(s.recorded_at),
      [s.zone_id]: Math.round(s.pressure_score),
    });
  }
  const trend = [...points.values()];
  const series = zones.map((z, i) => ({ ...z, ink: colors[i % colors.length] }));
  const visible = series.filter((z) => !chosen || chosen.id === z.id);
  const clock = (n: number) =>
    new Date(n).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });
  return (
    <section className="ad-card ad-trend">
      <div className="ad-between">
        <h2>Destination pressure</h2>
        <label className="ad-period">
          <CalendarDays size={15} />
          <select
            aria-label="Pressure period"
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          >
            {[24, 12, 6].map((n) => (
              <option key={n} value={n}>
                Last {n} hours
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <p className="ad-muted">Pressure score by zone · 0–100 · IST</p>
      <div className="ad-plot">
        {trend.some((point) => visible.some((z) => point[z.id] !== undefined)) ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: -24, top: 9, right: 18, bottom: 0 }}>
              <defs>
                {visible.map((z) => (
                  <linearGradient id={"area-" + z.id} key={z.id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={z.ink} stopOpacity={0.14} />
                    <stop offset="100%" stopColor={z.ink} stopOpacity={0.008} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="#dce6f4" vertical={false} />
              <XAxis
                dataKey="at"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={clock}
                ticks={trend.map((p) => p.at)}
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                interval="preserveStartEnd"
                minTickGap={25}
                tick={{ fontSize: 11, fill: "#566982" }}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#566982" }}
              />
              <Tooltip
                labelFormatter={(n) => clock(Number(n)) + " IST"}
                contentStyle={{ borderRadius: 12, fontSize: 12, borderColor: "#dae4f7" }}
              />
              {visible.map((z) => (
                <Area
                  key={z.id}
                  dataKey={z.id}
                  name={zoneLabel(z.name)}
                  stroke={z.ink}
                  strokeWidth={2.5}
                  fill={"url(#area-" + z.id + ")"}
                  type="monotone"
                  isAnimationActive={false}
                  dot={trend.length < 10 ? { r: 3, strokeWidth: 2, fill: "white" } : false}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="ad-empty">
            <ChartSpline />
            No readings for this period
          </div>
        )}
      </div>
      <div className="ad-legend">
        {series.map((z) => (
          <button
            key={z.id}
            title="Focus on this zone"
            aria-pressed={chosen?.id === z.id}
            onClick={() => choose(chosen?.id === z.id ? "" : z.id)}
          >
            <i style={{ background: z.ink }} />
            {zoneLabel(z.name)}
          </button>
        ))}
      </div>
    </section>
  );
}
export function Overview({
  data,
  scope,
  queue,
  activity,
  open,
  go,
  zones,
  alerts,
}: {
  alerts: () => void;
  zones: Entry[];
  data: Snapshot;
  scope: string;
  queue: Entry[];
  activity: Entry[];
  open: (e: Entry) => void;
  go: (s: Section) => void;
}) {
  const match = (r: { destination_id: string }) => !scope || r.destination_id === scope;
  const dest = data.destinations.find((d) => d.id === scope);
  const users = data.profiles.filter(
    (p) => !scope || !p.assigned_destination_id || p.assigned_destination_id === scope,
  );
  const incidents = data.incidents.filter((i) => match(i) && activeIncident(i));
  const tasks = data.tasks.filter((t) => match(t) && activeTask(t));
  const facilities = data.facilities.filter(match);
  const running = facilities.filter((f) => f.status === "operational").length;
  const critical = incidents.filter((i) => ["high", "critical"].includes(i.severity)).length;
  const metrics = [
    {
      title: "Registered users",
      n: users.length,
      icon: UsersRound,
      info: users.filter((p) => p.role !== "tourist").length + " staff accounts",
      to: "People & roles",
      tone: "blue",
    },
    {
      title: "Open incidents",
      n: incidents.length,
      icon: TriangleAlert,
      info: critical + " high or critical",
      to: "Incidents",
      tone: "orange",
    },
    {
      title: "Active tasks",
      n: tasks.length,
      icon: ClipboardCheck,
      info: tasks.filter((t) => t.status === "submitted").length + " awaiting review",
      to: "Field tasks",
      tone: "violet",
    },
    {
      title: "Facilities online",
      n: running,
      icon: Warehouse,
      info: facilities.length - running + " require attention",
      to: "Facilities",
      tone: "green",
    },
  ] as const;
  return (
    <>
      <div className="ad-metrics">
        {metrics.map(({ title, n, icon: Icon, to, info, tone }) => (
          <button key={title} className="ad-card ad-metric" onClick={() => go(to)}>
            <span className={"ad-symbol " + tone}>
              <Icon size={22} />
            </span>
            <div>
              <span>{title}</span>
              <strong>
                {n}
                {to === "Facilities" && <small> / {facilities.length}</small>}
              </strong>
              <p>{info}</p>
            </div>
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
      <div className="ad-grid">
        <Pressure data={data} scope={scope} />
        <section className="ad-card ad-destination">
          <button onClick={() => go("Destinations")} className="ad-photo">
            {dest?.slug === "goa" && (
              <Image src="/images/explore/agonda-beach.jpg" alt="" priority fill unoptimized />
            )}
            <span>
              <MapPin size={15} /> {dest?.country || "Platform"}
            </span>
            <strong>{dest?.name || "All destinations"}</strong>
            <i>
              <ArrowUpRight size={19} />
            </i>
          </button>
          <div className="ad-dest-body">
            <div className="ad-between">
              <h2>Zone overview</h2>
              <Link className="ad-action" href="/intelligence">
                Insights <ArrowUpRight size={15} />
              </Link>
            </div>
            {zones.map((z) => {
              const reading = data.readings
                .filter((r) => r.zone_id === z.id)
                .sort((a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at))[0];
              const score = reading ? Math.round(reading.pressure_score) : null;
              return (
                <button
                  className="ad-bar"
                  key={z.id}
                  title={
                    reading
                      ? time(reading.recorded_at) +
                        " IST · " +
                        reading.source +
                        " · " +
                        reading.confidence +
                        " confidence"
                      : "No reading"
                  }
                  data-risk={score === null ? "none" : classifyPressureLevel(score)}
                  onClick={() => open(z)}
                >
                  <span>{zoneLabel(z.title)}</span>
                  <i>
                    <b style={{ width: (score ?? 0) + "%" }} />
                  </i>
                  <strong>{score ?? "—"}</strong>
                </button>
              );
            })}
          </div>
        </section>
        <section className="ad-card ad-queue">
          <div className="ad-between ad-padded">
            <h2>
              Needs attention <span className="ad-count">{queue.length}</span>
            </h2>
            <button className="ad-action" onClick={alerts}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          <RecordList rows={queue.slice(0, 5)} open={open} compact />
        </section>
        <section className="ad-card">
          <div className="ad-between ad-padded">
            <h2>Recent activity</h2>
            <button className="ad-action" onClick={() => go("Activity")}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          <Timeline rows={activity.slice(0, 4)} open={open} />
        </section>
      </div>
    </>
  );
}
