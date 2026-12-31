import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/shared/ui/card";
import { Empty, head, row } from "@/components/command/ui";
import { type Intelligence, type Operations, isOpen } from "@/components/command/data";
import type { Incident, Task } from "@/types/database";
import { formatTimestamp } from "@/lib/utils/format";

const palette = ["#0f766e", "#2563eb", "#b45309", "#7c3aed", "#be123c", "#334155"];
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: "#475569" } };
export function PressureChart({ data, intel }: { data: Operations; intel?: Intelligence }) {
  return (
    <Card className="min-w-0 p-4">
      <h2 className="font-semibold">Zone pressure · Last 24 hours</h2>
      <p className="mb-4 mt-1 text-xs text-muted-foreground">
        {intel?.demo ? "Demo · " : ""}Pressure scores out of 100 ·{" "}
        {intel?.stored ? "Includes stored data" : "Intelligence service"}
      </p>
      {intel?.points.length ? (
        <ResponsiveContainer width="100%" height={270}>
          <LineChart data={intel.points} margin={{ top: 8, right: 12, bottom: 0, left: -22 }}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
            <XAxis
              dataKey="time"
              {...axis}
              tickFormatter={(s) =>
                new Date(s).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
              }
            />
            <YAxis {...axis} domain={[0, 100]} />
            <Tooltip labelFormatter={(v) => formatTimestamp(String(v))} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11, paddingLeft: 22 }}
            />
            {data.zones.map((z, i) => (
              <Line
                key={z.id}
                dataKey={z.slug}
                name={z.name}
                stroke={palette[i % palette.length]}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <Empty>No readings in the last 24 hours.</Empty>
      )}
    </Card>
  );
}
function resolution(incidents: Incident[]) {
  const durations = incidents.flatMap((i) =>
    i.resolved_at && i.status === "resolved"
      ? [(Date.parse(i.resolved_at) - Date.parse(i.created_at)) / 60000]
      : [],
  );
  return durations.length
    ? Math.round(durations.reduce((sum, d) => sum + d, 0) / durations.length) + " min"
    : "—";
}
function rate(tasks: Task[]) {
  const total = tasks.filter((t) => t.status !== "cancelled").length;
  return total
    ? Math.round((tasks.filter((t) => t.status === "verified").length * 100) / total) + "%"
    : "—";
}
export function Analytics({ data, intel }: { data: Operations; intel?: Intelligence }) {
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(data.loaded);
    d.setDate(d.getDate() + i - 6);
    const date = day(d.toISOString());
    return {
      date,
      Reported: data.incidents.filter((item) => day(item.created_at) === date).length,
      Resolved: data.incidents.filter((item) => item.resolved_at && day(item.resolved_at) === date)
        .length,
    };
  });
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="min-w-0 p-4">
          <h2 className="font-semibold">Incident trends · Last 7 days</h2>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">
            Reports by creation and resolution date · Local time
          </p>
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={days} margin={{ top: 8, left: -24 }}>
              <CartesianGrid stroke="#e2e8f0" vertical={false} />
              <XAxis {...axis} dataKey="date" tickFormatter={(v) => String(v).slice(0, -5)} />
              <YAxis {...axis} allowDecimals={false} />
              <Tooltip />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Reported" fill="#475569" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Resolved" fill="#0f766e" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <PressureChart {...{ data, intel }} />
      </div>
      <Card className="overflow-hidden">
        <h2 className="p-4 font-semibold">Zone performance · All records</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className={head}>
              <tr>
                <th>Zone</th>
                <th>Open incidents</th>
                <th>Resolved</th>
                <th>Avg. resolution</th>
                <th>Tasks verified</th>
                <th>Completion</th>
              </tr>
            </thead>
            <tbody>
              {[...data.zones, { id: "", name: "All zones" }].map((z) => {
                const incidents = data.incidents.filter((i) => !z.id || i.zone_id === z.id);
                const tasks = data.tasks.filter((t) => !z.id || t.zone_id === z.id);
                return (
                  <tr key={z.id} className={row + (!z.id ? " font-semibold" : "")}>
                    <td data-field="Zone">{z.name}</td>
                    <td data-field="Open incidents">{incidents.filter(isOpen).length}</td>
                    <td data-field="Resolved">
                      {incidents.filter((i) => i.status === "resolved").length}
                    </td>
                    <td data-field="Avg. resolution">{resolution(incidents)}</td>
                    <td data-field="Tasks verified">
                      {tasks.filter((t) => t.status === "verified").length}
                    </td>
                    <td data-field="Completion">{rate(tasks)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t p-4 text-xs text-muted-foreground">
          Completion is the share of non-cancelled tasks verified by Command. Resolution time covers
          resolved reports with a recorded resolution date.
        </p>
      </Card>
    </>
  );
}
