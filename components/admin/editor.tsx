"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, ChevronLeft, Save, ShieldCheck } from "lucide-react";
import {
  activeTask,
  activeIncident,
  label,
  personName,
  roles,
  time,
  zoneLabel,
  type Snapshot,
  type Tables,
} from "@/lib/administration/model";
import { type Entry } from "./records";
import { Pill } from "./rows";
import { priorities, severities } from "@/app/api/tasks/_lib/workflow";

export type Panel = Entry | "new";
export type Save = (url: string, body: object, done: string) => Promise<void>;

export function Editor({
  data,
  panel,
  save,
  busy,
  scope,
}: {
  data: Snapshot;
  panel: Panel;
  save: Save;
  busy: boolean;
  scope: string;
}) {
  const [dispatch, setDispatch] = useState(panel === "new");
  const row = panel === "new" ? null : panel;
  const target = row?.table === "profiles" ? data.profiles.find((p) => p.id === row.id) : null;
  const incident = row?.table === "incidents" ? data.incidents.find((i) => i.id === row.id) : null;
  const task = row?.table === "tasks" ? data.tasks.find((t) => t.id === row.id) : null;
  const facility =
    row?.table === "facilities" ? data.facilities.find((f) => f.id === row.id) : null;
  const place = row?.table === "places" ? data.places.find((p) => p.id === row.id) : null;
  const zone = row?.table === "zones" ? data.zones.find((z) => z.id === row.id) : null;
  const region =
    row?.table === "destinations" ? data.destinations.find((d) => d.id === row.id) : null;
  const [role, setRole] = useState<string>(target?.role || "tourist");
  const [destination, setDestination] = useState(
    target?.assigned_destination_id ||
      incident?.destination_id ||
      scope ||
      data.destinations[0]?.id ||
      "",
  );
  const zones = data.zones.filter((z) => z.destination_id === destination);
  const workers = data.profiles.filter(
    (p) =>
      p.role === "field_worker" &&
      (!p.assigned_destination_id || p.assigned_destination_id === destination),
  );
  const self = target?.id === data.actor.id;
  const catalogLocked = !!(zone || region || facility || place) && !data.catalogWrite;
  const linked = data.tasks.filter((t) => t.incident_id === incident?.id);
  const [pending, setPending] = useState<{
    url: string;
    body: object;
    message: string;
    summary: string;
  } | null>(null);
  const roleName = (r: string) => roles[r as keyof typeof roles];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) || "").trim();
    if (dispatch) {
      setPending({
        url: "/api/tasks",
        body: {
          destination_id: destination,
          zone_id: incident?.zone_id || get("zone"),
          assigned_to: get("worker"),
          title: get("title"),
          priority: get("priority"),
          instructions: get("instructions") || null,
          incident_id: incident?.id || null,
        },
        message: "Task assigned to the field team.",
        summary:
          "Assign “" +
          get("title") +
          "” to " +
          workers.find((p) => p.id === get("worker"))?.email +
          "?",
      });
      return;
    }
    if (incident) {
      setPending({
        url: "/api/incidents/" + incident.id,
        body: {
          severity: get("severity"),
          note: get("note") || undefined,
          ...(get("triage") ? { status: "triaged" } : {}),
        },
        summary: "Save this incident update to the shared timeline?",
        message: "Incident updated.",
      });
      return;
    }
    const current = target || facility || place || region || zone;
    if (!current || !row) return;
    const staff = role === "field_worker" || role === "authority";
    const fields = target
      ? {
          role,
          assigned_destination_id: staff ? destination : null,
          assigned_zone_id: role === "field_worker" ? get("zone") || null : null,
        }
      : facility
        ? { status: get("status"), capacity_notes: get("notes") || null }
        : place
          ? {
              name: get("name"),
              description: get("description") || null,
              best_visit_window: get("window") || null,
              is_alternative_candidate: !!get("calmer"),
            }
          : zone
            ? { recommended_capacity: Number(get("capacity")) }
            : { description: get("description") || null };
    setPending({
      url: "/api/admin",
      body: { table: row.table, id: row.id, version: current.updated_at, ...fields },
      message: "Changes saved.",
      summary: target
        ? "Grant " +
          roleName(role) +
          " access to " +
          target.email +
          (staff ? " in " + data.destinations.find((d) => d.id === destination)?.name : "") +
          "?"
        : "Save changes to " + row.title + "?",
    });
  }
  const destinations = (
    <label>
      Destination
      <select
        value={destination}
        required
        disabled={!!incident}
        onChange={(e) => setDestination(e.target.value)}
      >
        {data.destinations.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
    </label>
  );
  function zoneSelect(required: boolean) {
    return (
      <label>
        Zone
        <select
          key={destination}
          name="zone"
          required={required}
          disabled={!!incident}
          defaultValue={incident?.zone_id || target?.assigned_zone_id || ""}
        >
          <option value="">{required ? "Select zone" : "All zones"}</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {zoneLabel(z.name)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <form onSubmit={submit} className="ad-edit">
      <fieldset disabled={busy || !!pending || catalogLocked || self}>
        {row && (
          <div className="ad-summary">
            <Pill text={row.state} />
            <h3>{row.title}</h3>
            <p>
              {row.sub}
              {row.sub !== row.area ? " · " + row.area : ""}
            </p>
          </div>
        )}
        {dispatch ? (
          <>
            {incident && (
              <button type="button" className="ad-action" onClick={() => setDispatch(false)}>
                <ChevronLeft size={15} />
                Incident details
              </button>
            )}
            <label>
              Task title
              <input
                name="title"
                required
                minLength={2}
                maxLength={200}
                defaultValue={incident?.title}
              />
            </label>
            {destinations}
            {zoneSelect(true)}
            <label>
              Assign to
              <select name="worker" key={destination} required defaultValue="">
                <option value="">Select a field worker</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {personName(w)}
                  </option>
                ))}
              </select>
            </label>
            {!workers.length && (
              <p className="ad-note">
                Assign a field worker to this destination in People &amp; roles first.
              </p>
            )}
            <label>
              Priority
              <select
                name="priority"
                defaultValue={
                  incident?.severity === "critical" ? "urgent" : incident?.severity || "medium"
                }
              >
                {priorities.map((p) => (
                  <option key={p} value={p}>
                    {label(p)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Instructions
              <textarea
                rows={4}
                name="instructions"
                maxLength={4000}
                defaultValue={incident?.description}
              />
            </label>
          </>
        ) : (
          <>
            {target && (
              <>
                <label>
                  Account role
                  <select value={role} onChange={(e) => setRole(e.target.value)}>
                    {Object.entries(roles).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                {["field_worker", "authority"].includes(role) && destinations}
                {role === "field_worker" && zoneSelect(false)}
                <p className="ad-note">
                  {self
                    ? "Your own administrator permissions are protected."
                    : role === "admin"
                      ? "Administrators can change access across the entire platform."
                      : role === "authority"
                        ? "Authorities manage incidents and dispatch tasks in Command."
                        : role === "field_worker"
                          ? "Field workers can receive assignments and submit evidence."
                          : "Tourists can save trips and submit reports."}
                </p>
              </>
            )}
            {(region || place) && (
              <>
                {place && (
                  <label>
                    Place name
                    <input name="name" maxLength={140} required defaultValue={place.name} />
                  </label>
                )}
                <label>
                  Description
                  <textarea
                    name="description"
                    maxLength={1200}
                    rows={5}
                    defaultValue={region?.description || place?.description || ""}
                  />
                </label>
                {place && (
                  <>
                    <label>
                      Best time to visit
                      <input
                        name="window"
                        defaultValue={place.best_visit_window || ""}
                        maxLength={120}
                      />
                    </label>
                    <label className="ad-check">
                      <input
                        type="checkbox"
                        name="calmer"
                        defaultChecked={place.is_alternative_candidate}
                      />
                      Recommend as a calmer alternative
                    </label>
                    <Link className="ad-action" href={"/explore/places/" + place.slug}>
                      Open visitor guide <ArrowUpRight size={14} />
                    </Link>
                  </>
                )}
              </>
            )}
            {zone && (
              <>
                <label>
                  Recommended visitor capacity
                  <input
                    name="capacity"
                    type="number"
                    min={1}
                    step={1}
                    max={10000000}
                    required
                    defaultValue={zone.recommended_capacity ?? ""}
                  />
                </label>
                <p className="ad-note">
                  This updates the zone’s recommended capacity. Historical pressure readings stay
                  unchanged.
                </p>
              </>
            )}
            {facility && (
              <>
                <label>
                  Operating status
                  <select name="status" defaultValue={facility.status}>
                    {["operational", "degraded", "offline", "unknown"].map((s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Capacity notes
                  <textarea
                    rows={4}
                    name="notes"
                    maxLength={1200}
                    defaultValue={facility.capacity_notes || ""}
                  />
                </label>
                <p className="ad-note">Saving also updates the last checked time.</p>
              </>
            )}
            {incident && (
              <>
                <p>{incident.description}</p>
                <label>
                  Severity
                  <select name="severity" defaultValue={incident.severity}>
                    {severities.map((s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ))}
                  </select>
                </label>
                {incident.status === "reported" && (
                  <label className="ad-check">
                    <input name="triage" type="checkbox" />
                    Mark as triaged
                  </label>
                )}
                <label>
                  Timeline note
                  <textarea rows={3} name="note" maxLength={2000} />
                </label>
                {linked.map((t) => (
                  <p key={t.id} className="ad-note">
                    {t.title} · {label(t.status)}
                  </p>
                ))}
                {activeIncident(incident) && (
                  <button className="ad-secondary" type="button" onClick={() => setDispatch(true)}>
                    Assign a field task
                  </button>
                )}
              </>
            )}
            {task && (
              <>
                <TaskInfo task={task} />
                {activeTask(task) && (
                  <button
                    type="button"
                    className="ad-secondary"
                    onClick={() =>
                      setPending({
                        url: "/api/tasks/" + task.id,
                        body: { status: "cancelled" },
                        message: "Task cancelled.",
                        summary:
                          "Cancel “" +
                          task.title +
                          "”? The linked incident, if any, will remain open.",
                      })
                    }
                  >
                    Cancel task
                  </button>
                )}
              </>
            )}
          </>
        )}
      </fieldset>
      {catalogLocked && (
        <p className="ad-note">
          Catalog editing is unavailable. Check the server configuration under System health.
        </p>
      )}
      {!self &&
        !catalogLocked &&
        (!task || pending) &&
        (!pending ? (
          <button className="ad-primary" disabled={busy || (dispatch && !workers.length)}>
            <Save size={17} />
            {dispatch ? "Review assignment" : "Review changes"}
          </button>
        ) : (
          <section className="ad-review">
            <ShieldCheck size={22} />
            <strong>{pending.summary}</strong>
            <p>
              {data.mode === "sample"
                ? "This changes the shared demo session."
                : "This updates the connected workspace."}
            </p>
            <div>
              <button
                type="button"
                disabled={busy}
                className="ad-secondary"
                onClick={() => setPending(null)}
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy}
                className="ad-primary"
                onClick={() => save(pending.url, pending.body, pending.message)}
              >
                {busy ? "Saving…" : "Confirm"}
              </button>
            </div>
          </section>
        ))}
    </form>
  );
}
function TaskInfo({ task }: { task: Tables["tasks"] }) {
  return (
    <>
      <p>{task.instructions || "No instructions recorded."}</p>
      <p className="ad-note">
        {label(task.priority)} priority ·{" "}
        {task.due_at ? "Due " + time(task.due_at) + " IST" : "No deadline"}
      </p>
      <Link className="ad-primary" href="/command">
        Open Command for review <ArrowUpRight size={16} />
      </Link>
    </>
  );
}
