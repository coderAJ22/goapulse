import { assignPending } from "@/app/command/assign";
import { useState, type FormEvent } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/shared/ui/button";
import { Card } from "@/components/shared/ui/card";
import { Badge } from "@/components/shared/ui/badge";
import { formatTimestamp } from "@/lib/utils/format";
import { api, control, useAction } from "@/components/command/client";
import {
  briefFor,
  isOpen,
  type Intelligence,
  type Operations,
  type Suggestion,
  workerName,
  zoneName,
} from "@/components/command/data";
import { Empty, Filter, head, label, Notice, row, SearchBox, State } from "@/components/command/ui";
import { EvidenceItem, TaskLocation, useTask } from "@/components/command/evidence";
import { ZonePulse } from "@/components/intelligence/zone-briefing";
import { StatusBadge } from "@/components/shared/status-badge";
import { actionInstructions } from "@/lib/intelligence/briefing";
import type { BriefingAction } from "@/types/intelligence";
import {
  currentEvidence,
  evidenceAllows,
  priorities,
  taskStatuses,
} from "@/app/api/tasks/_lib/workflow";
import type { Incident, Task, TaskStatus } from "@/types/database";

export function Tasks({
  data,
  onTask,
  intel,
}: {
  data: Operations;
  onTask: (id: string) => void;
  intel?: Intelligence;
}) {
  const [q, search] = useState(""),
    [status, setStatus] = useState(""),
    [zone, setZone] = useState(""),
    [priority, setPriority] = useState("");
  const tasks = data.tasks.filter(
    (t) =>
      (!status || status === t.status) &&
      (!zone || zone === t.zone_id) &&
      (!priority || priority === t.priority) &&
      [t.title, t.instructions, workerName(data.workers, t.assigned_to)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2 p-4">
        <SearchBox placeholder="Search tasks or workers" value={q} change={search} />
        <Filter title="All priorities" options={priorities} value={priority} change={setPriority} />
        <Filter title="All zones" options={data.zones} value={zone} change={setZone} />
        <Filter title="All statuses" options={taskStatuses} value={status} change={setStatus} />
      </div>
      {!tasks.length ? (
        <Empty>No matching tasks.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className={head}>
              <tr>
                <th>Task</th>
                <th>Assigned to</th>
                <th>Priority</th>
                <th>Due</th>
                <th>Zone now</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id} className={row}>
                  <td data-field="Task" className="min-w-60 max-w-sm space-y-1">
                    <button
                      className="text-left font-medium hover:text-primary hover:underline [overflow-wrap:anywhere]"
                      onClick={() => onTask(t.id)}
                    >
                      {t.title}
                    </button>
                    <p className="text-xs text-muted-foreground">
                      {t.is_demo && "Demo · "}
                      {zoneName(data.zones, t.zone_id)}
                    </p>
                  </td>
                  <td data-field="Assigned to">{workerName(data.workers, t.assigned_to)}</td>
                  <td data-field="Priority">
                    <State value={t.priority} />
                  </td>
                  <td data-field="Due" className="text-xs">
                    {t.due_at ? formatTimestamp(t.due_at) : "—"}
                  </td>
                  <td data-field="Zone now">
                    {briefFor(intel, t.zone_id)?.level ? (
                      <StatusBadge
                        level={briefFor(intel, t.zone_id)!.level!}
                        score={briefFor(intel, t.zone_id)!.score!}
                      />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td data-field="Status">
                    <State value={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function CreateTask({
  data,
  saved,
  incident,
  suggestion,
  zoneId,
  action,
  intel,
}: {
  data: Operations;
  action?: BriefingAction;
  intel?: Intelligence;
  saved: (text: string) => void;
  incident?: Incident;
  suggestion?: Suggestion;
  zoneId?: string;
}) {
  const [zone, setZone] = useState(incident?.zone_id || suggestion?.zone_id || zoneId || "");
  const { busy, error, run } = useAction();
  const locked = !!(incident || suggestion || action);
  const [chosen, choose] = useState(action?.key ?? "");
  const options = intel?.briefing?.actions.filter((a) => a.zone_id === zone && !a.task_id) ?? [];
  const plan = chosen === action?.key ? action : options.find((a) => a.key === chosen);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const due = String(form.get("due"));
    run(async () => {
      await api<Task>("/api/tasks", "POST", {
        destination_id: data.destination.id,
        zone_id: zone,
        incident_id: incident?.id || form.get("incident") || undefined,
        facility_id: form.get("facility") || undefined,
        recommendation_id: suggestion?.is_persisted ? suggestion.id : undefined,
        title: form.get("title"),
        instructions: form.get("instructions") || undefined,
        assigned_to: form.get("worker"),
        priority: form.get("priority"),
        due_at: due ? new Date(due).toISOString() : undefined,
      });
      saved("Task assigned. It is now in the worker’s queue.");
    });
  }
  return (
    <form
      className="space-y-4 [&_label]:block [&_label]:font-medium [&_label>*]:mt-1.5"
      onSubmit={submit}
    >
      <p className="text-muted-foreground">
        {data.destination.name} ·{" "}
        {data.destination.is_demo ? "Demo assignment" : "Field assignment"}
      </p>
      <label>
        Zone
        <select
          className={control}
          required
          disabled={locked}
          value={zone}
          onChange={(e) => setZone(e.target.value)}
        >
          <option value="">Select zone</option>
          {data.zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
      </label>
      {!action && !incident && !suggestion && options.length > 0 && (
        <label>
          Start from a suggestion
          <select className={control} value={plan?.key ?? ""} onChange={(e) => choose(e.target.value)}>
            <option value="">Write my own</option>
            {options.map((a) => (
              <option key={a.key} value={a.key}>
                {a.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Linked incident
        <select
          key={zone + chosen}
          className={control}
          name="incident"
          defaultValue={incident?.id || plan?.incident_id || ""}
          disabled={!!incident || !zone}
        >
          <option value="">No linked incident</option>
          {data.incidents
            .filter((i) => isOpen(i) && i.zone_id === zone)
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
        </select>
      </label>
      <label>
        Facility
        <select
          key={zone + chosen}
          className={control}
          name="facility"
          defaultValue={plan?.facility_id ?? ""}
          disabled={!zone}
        >
          <option value="">No linked facility</option>
          {data.facilities
            .filter((f) => f.zone_id === zone)
            .map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Task title
        <input
          key={chosen}
          required
          className={control}
          name="title"
          maxLength={200}
          defaultValue={(plan?.title || incident?.title || suggestion?.title || "").slice(0, 200)}
        />
      </label>
      <label>
        Instructions
        <textarea
          className={control}
          name="instructions"
          key={chosen}
          rows={plan ? 9 : 3}
          maxLength={4000}
          defaultValue={plan ? actionInstructions(plan) : suggestion?.rationale}
        />
      </label>
      <label>
        Field worker
        <select required className={control} name="worker">
          <option value="">Choose worker</option>
          {data.workers.map((w) => (
            <option key={w.id} value={w.id}>
              {w.full_name || w.email}
            </option>
          ))}
        </select>
      </label>
      {!data.workers.length && <p role="alert">No field workers available for this destination.</p>}
      <label>
        Priority
        <select
          key={chosen}
          className={control}
          name="priority"
          defaultValue={
            plan?.priority ?? (incident?.severity === "critical" ? "urgent" : incident?.severity || "medium")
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
        Deadline (local time)
        <input type="datetime-local" className={control} name="due" />
      </label>
      <Notice error={error} />
      <Button className="w-full" size="lg" disabled={busy || !data.workers.length}>
        {busy ? "Assigning…" : "Assign task"}
      </Button>
    </form>
  );
}

export function TaskReview({
  data,
  id,
  onIncident,
  refresh,
  intel,
}: {
  data: Operations;
  intel?: Intelligence;
  id: string;
  onIncident: (id: string) => void;
  refresh: () => void;
}) {
  const [version, setVersion] = useState(0);
  const [note, setNote] = useState("");
  const [cancel, setCancel] = useState(false);
  const detail = useTask(id, version);
  const { busy, error, run } = useAction();
  const reload = () => setVersion((v) => v + 1);
  if (!detail.data)
    return detail.error ? <Notice error={detail.error} retry={reload} /> : <p>Loading task…</p>;
  const { task: t, evidence, incident } = detail.data;
  const attempt = currentEvidence(t, evidence);
  const pending = attempt.filter((e) => e.verified === null);
  const disabled = busy || detail.loading;
  function transition(status: TaskStatus) {
    run(async () => {
      await api("/api/tasks/" + id, "PATCH", { status });
      reload();
      refresh();
    });
  }
  function decide(evidenceId: string, verified: boolean) {
    run(async () => {
      await api("/api/evidence/" + evidenceId + "/verify", "PATCH", {
        verified,
        review_notes: note.trim() || undefined,
      });
      setNote("");
      reload();
    });
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <State value={t.status} />
        <State value={t.priority} />
        {t.is_demo && <Badge variant="warning">Demo</Badge>}
      </div>
      <h3 className="text-xl font-semibold">{t.title}</h3>
      <p className="whitespace-pre-wrap leading-6">{t.instructions}</p>
      <div className="space-y-1 text-muted-foreground">
        <p>Assigned to {workerName(data.workers, t.assigned_to)}</p>
        {t.due_at && <p>Due {formatTimestamp(t.due_at)}</p>}
        {t.completed_at && <p>Submitted {formatTimestamp(t.completed_at)}</p>}
        {t.verified_at && <p>Verified {formatTimestamp(t.verified_at)}</p>}
      </div>
      {t.status === "pending" && data.workers.some((w) => w.id !== t.assigned_to) && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const worker = String(new FormData(event.currentTarget).get("worker"));
            run(async () => {
              const result = await assignPending({ task: id, worker, version: t.updated_at });
              if (!result.success) throw new Error(result.message);
              reload();
              refresh();
            });
          }}
        >
          <label className="grow font-medium">
            Field worker
            <select key={t.updated_at} className={control + " mt-1"} name="worker" required>
              <option value="">Select worker</option>
              {data.workers
                .filter((w) => w.id !== t.assigned_to)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.full_name || w.email}
                  </option>
                ))}
            </select>
          </label>
          <Button disabled={disabled || !data.workers.some((w) => w.id !== t.assigned_to)}>
            {t.assigned_to ? "Reassign" : "Assign worker"}
          </Button>
        </form>
      )}
      <ZonePulse brief={briefFor(intel, t.zone_id)} showName />
      <TaskLocation detail={detail.data} zones={data.zones} />
      {incident && (
        <button
          className="block text-left font-medium text-primary hover:underline"
          onClick={() => onIncident(incident.id)}
        >
          {t.status === "verified" && isOpen(incident)
            ? "Review and resolve incident"
            : "Open incident"}{" "}
          · {incident.title} →
        </button>
      )}
      <h3 className="border-t pt-4 font-semibold">Completion evidence · {evidence.length}</h3>
      {t.status === "submitted" && pending.length > 0 && (
        <label className="block">
          Review note for the next decision
          <textarea
            className={control + " mt-1"}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Explain any work that needs to be redone"
          />
        </label>
      )}
      {!evidence.length && <p className="text-muted-foreground">No evidence submitted yet.</p>}
      {evidence.map((item) => (
        <Card key={item.id} className="space-y-3 p-4">
          <EvidenceItem item={item} />
          {t.status === "submitted" && pending.includes(item) && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={disabled} onClick={() => decide(item.id, true)}>
                Approve evidence
              </Button>
              <Button variant="outline" disabled={disabled} onClick={() => decide(item.id, false)}>
                Reject evidence
              </Button>
            </div>
          )}
        </Card>
      ))}
      <Notice error={error || detail.error} retry={reload} />
      {t.status === "submitted" && (
        <>
          {evidenceAllows("verified", attempt) && (
            <Button className="w-full" disabled={disabled} onClick={() => transition("verified")}>
              <Check size={16} />
              Verify completion
            </Button>
          )}
          {evidenceAllows("reopened", attempt) && (
            <Button className="w-full" disabled={disabled} onClick={() => transition("reopened")}>
              <RotateCcw size={16} />
              Reopen task
            </Button>
          )}
        </>
      )}
      {!["verified", "cancelled"].includes(t.status) && (
        <div className="flex gap-2 border-t pt-4">
          <Button
            variant="outline"
            className="text-red-800"
            disabled={disabled}
            onClick={() => (cancel ? transition("cancelled") : setCancel(true))}
          >
            {cancel ? "Confirm cancellation" : "Cancel task"}
          </Button>
          {cancel && (
            <Button variant="ghost" onClick={() => setCancel(false)}>
              Keep task
            </Button>
          )}
        </div>
      )}
    </>
  );
}
