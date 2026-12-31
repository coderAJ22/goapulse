import { useState, useCallback, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { Card } from "@/components/shared/ui/card";
import { Button } from "@/components/shared/ui/button";
import { formatTimestamp } from "@/lib/utils/format";
import { api, control, useAction, useResource } from "@/components/command/client";
import {
  Empty,
  Filter,
  head,
  label,
  Notice,
  row,
  SearchBox,
  Source,
  State,
} from "@/components/command/ui";
import { LocationLink, Photo } from "@/components/command/evidence";
import { briefFor, isOpen, zoneName, type Intelligence, type Operations } from "@/components/command/data";
import type { Dispatch } from "@/components/command/intelligence";
import { VisitorMessage, ZonePulse } from "@/components/intelligence/zone-briefing";
import { categories, incidentStatuses, severities } from "@/app/api/tasks/_lib/workflow";
import type { Incident, IncidentUpdate } from "@/types/database";

type Props = { data: Operations; onIncident: (id: string) => void; intel?: Intelligence };
const actionFor = (intel: Intelligence | undefined, id: string) =>
  intel?.briefing?.actions.find((a) => a.incident_id === id);

export function IncidentTable({
  data,
  items,
  onIncident,
  compact = false,
  intel,
}: Props & { items: Incident[]; compact?: boolean }) {
  if (!items.length) return <Empty>No matching incidents.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className={head}>
          <tr>
            <th>Incident</th>
            {!compact && (
              <>
                <th>Category</th>
                <th>Zone</th>
              </>
            )}
            <th>Severity</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr className={row} key={i.id}>
              <td data-field="Incident" className="min-w-64 max-w-md space-y-1.5">
                <button
                  className="text-left font-medium hover:text-primary hover:underline [overflow-wrap:anywhere]"
                  onClick={() => onIncident(i.id)}
                >
                  {i.title}
                </button>
                {compact && (
                  <div className="text-xs text-muted-foreground">
                    {zoneName(data.zones, i.zone_id)}
                  </div>
                )}
                {actionFor(intel, i.id) && (
                  <p className="text-xs font-medium">
                    Priority {actionFor(intel, i.id)!.priority_score}/100 · {actionFor(intel, i.id)!.why.join(" · ")}
                  </p>
                )}
                <Source item={i} />
              </td>
              {!compact && (
                <>
                  <td data-field="Category">{label(i.category)}</td>
                  <td data-field="Zone">{zoneName(data.zones, i.zone_id)}</td>
                </>
              )}
              <td data-field="Severity">
                <State value={i.severity} />
              </td>
              <td data-field="Status">
                <State value={i.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Incidents({ data, onIncident, intel }: Props) {
  const [q, search] = useState(""),
    [zone, setZone] = useState(""),
    [category, setCategory] = useState("");
  const [severity, setSeverity] = useState(""),
    [status, setStatus] = useState("");
  const found = data.incidents.filter(
    (i) =>
      (!severity || i.severity === severity) &&
      (!zone || i.zone_id === zone) &&
      (!category || i.category === category) &&
      (!status || (status === "unresolved" ? isOpen(i) : status === i.status)) &&
      [i.title, i.description, data.places.find((p) => p.id === i.place_id)?.name, i.id]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  // Most urgent first. Closed reports keep their order at the end.
  const matches = [...found].sort(
    (a, b) => (actionFor(intel, b.id)?.priority_score ?? -1) - (actionFor(intel, a.id)?.priority_score ?? -1),
  );
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2 p-4">
        <SearchBox placeholder="Search reports or places" value={q} change={search} />
        <Filter title="All categories" options={categories} value={category} change={setCategory} />
        <Filter title="All severities" options={severities} value={severity} change={setSeverity} />
        <Filter title="All zones" options={data.zones} value={zone} change={setZone} />
        <Filter
          title="All statuses"
          options={["unresolved", ...incidentStatuses]}
          value={status}
          change={setStatus}
        />
      </div>
      <IncidentTable data={data} items={matches} onIncident={onIncident} intel={intel} />
    </Card>
  );
}

export function IncidentDetail({
  data,
  id,
  dispatch,
  onTask,
  refresh,
  intel,
}: {
  data: Operations;
  intel?: Intelligence;
  id: string;
  dispatch: Dispatch;
  onTask: (id: string) => void;
  refresh: () => void;
}) {
  const path = "/api/incidents/" + id;
  const [version, setVersion] = useState(0);
  const detail = useResource(
    useCallback(() => api<{ incident: Incident; updates: IncidentUpdate[] }>(path), [path]),
    version,
  );
  const { error, busy, run } = useAction();
  const [saved, setSaved] = useState(false);
  const reload = () => setVersion((v) => v + 1);
  const tasks = data.tasks.filter((t) => t.incident_id === id);
  if (!detail.data)
    return detail.error ? <Notice error={detail.error} retry={reload} /> : <p>Loading incident…</p>;
  const { incident: i, updates } = detail.data;
  const place = data.places.find((p) => p.id === i.place_id);

  const action = actionFor(intel, id);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setSaved(false);
    run(async () => {
      await api(path, "PATCH", {
        status: values.get("status"),
        severity: values.get("severity"),
        note: String(values.get("note")).trim() || undefined,
      });
      setSaved(true);
      reload();
      refresh();
    });
  }
  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <State value={i.severity} />
          <State value={i.status} />
          {label(i.category)}
        </div>
        <h3 className="text-xl font-semibold">{i.title}</h3>
        <Source item={i} />
        <p className="whitespace-pre-wrap pt-2 leading-6">{i.description}</p>
        <p className="text-muted-foreground">
          {[place?.name, zoneName(data.zones, i.zone_id)].filter(Boolean).join(" · ")}
        </p>
        {i.lat != null && i.lng != null && (
          <LocationLink lat={i.lat} lng={i.lng} name="View report location" />
        )}
        {i.photo_url && <Photo bucket="incident-photos" path={i.photo_url} />}
      </div>
      {isOpen(i) && (
        <div className="space-y-3">
          <ZonePulse brief={briefFor(intel, i.zone_id)} showName />
          {action && (
            <>
              <h3 className="font-semibold">Suggested response · priority {action.priority_score}/100</h3>
              <ol className="list-decimal space-y-1 pl-5">
                {action.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <VisitorMessage key={action.key} text={action.visitor_message} />
            </>
          )}
        </div>
      )}
      <div className="space-y-2 border-y py-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Linked tasks · {tasks.length}</h3>
          {isOpen(i) && (
            <Button onClick={() => dispatch(i, undefined, i.zone_id, action)}>
              <UserPlus size={16} />
              Assign task
            </Button>
          )}
        </div>
        {tasks.map((t) => (
          <button
            className="flex w-full items-center justify-between gap-2 py-2 text-left text-primary"
            key={t.id}
            onClick={() => onTask(t.id)}
          >
            {t.title}
            <State value={t.status} />
          </button>
        ))}
      </div>
      <form key={i.updated_at} onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label>
            Status
            <select className={control + " mt-1"} name="status" defaultValue={i.status}>
              {incidentStatuses.map((s) => (
                <option
                  key={s}
                  value={s}
                  disabled={
                    s === "assigned" &&
                    i.status !== "assigned" &&
                    !tasks.some(
                      (t) => t.assigned_to && !["verified", "cancelled"].includes(t.status),
                    )
                  }
                >
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Severity
            <select className={control + " mt-1"} name="severity" defaultValue={i.severity}>
              {severities.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          Timeline note
          <textarea
            name="note"
            className={control + " mt-1"}
            rows={3}
            maxLength={2000}
            placeholder="Visible to the reporter and staff"
          />
        </label>
        <Notice error={error || detail.error} retry={detail.error ? reload : undefined} />
        <Button disabled={busy || detail.loading}>Save update</Button>
        {saved && (
          <p role="status" className="text-primary">
            Incident updated.
          </p>
        )}
      </form>
      <h3 className="border-t pt-4 font-semibold">Incident history</h3>
      <ol className="ml-2 space-y-4 border-l pl-4">
        <li>Reported · {formatTimestamp(i.created_at)}</li>
        {updates.map((u) => (
          <li key={u.id}>
            <p className="mb-1 text-xs text-muted-foreground">{formatTimestamp(u.created_at)}</p>
            <p className="font-medium">
              {u.previous_status && u.previous_status !== u.new_status
                ? label(u.previous_status) + " → "
                : ""}
              {label(u.new_status)}
            </p>
            {u.note && <p className="whitespace-pre-wrap leading-6">{u.note}</p>}
          </li>
        ))}
      </ol>
    </>
  );
}
