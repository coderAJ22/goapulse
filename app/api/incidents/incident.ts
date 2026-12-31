import { z } from "zod";
import { OperationError, read, type Session } from "@/app/api/tasks/_lib/http";
import { incidentStatuses, severities } from "@/app/api/tasks/_lib/workflow";
import type { Incident, Task } from "@/types/database";

export const change = z
  .object({
    status: z.enum(incidentStatuses).optional(),
    severity: z.enum(severities).optional(),
    note: z.string().trim().min(1).max(2000).optional(),
  })
  .strict()
  .refine((value) => !!(value.status || value.severity || value.note));

export async function getIncident(auth: Session, id: string) {
  let query = auth.supabase.from("incidents").select("*").eq("id", id);
  if (auth.role === "tourist") query = query.eq("reporter_id", auth.user.id);
  return read(await query.maybeSingle<Incident>());
}

export async function updateIncident(
  { supabase, user }: Session,
  before: Incident,
  patch: z.infer<typeof change>,
) {
  const status = patch.status ?? before.status;
  const severity = patch.severity ?? before.severity;
  if (status !== before.status && ["resolved", "dismissed"].includes(status)) {
    const open = read(
      await supabase
        .from("tasks")
        .select("id")
        .eq("incident_id", before.id)
        .not("status", "in", "(verified,cancelled)")
        .limit(1),
    );
    if (open.length)
      throw new OperationError(
        "CONFLICT",
        "Verify or cancel all linked tasks before closing this incident.",
      );
  }
  const result = await supabase
    .from("incidents")
    .update({
      status,
      severity,
      resolved_at: status === "resolved" ? (before.resolved_at ?? new Date().toISOString()) : null,
    })
    .eq("id", before.id)
    .eq("updated_at", before.updated_at)
    .select("*")
    .maybeSingle<Incident>();
  if (!result.error && !result.data)
    throw new OperationError("CONFLICT", "The incident has changed. Refresh and retry.");
  const updated = read(result);
  const note = [
    severity !== before.severity
      ? "Severity changed from " + before.severity + " to " + severity + "."
      : null,
    patch.note,
  ]
    .filter(Boolean)
    .join(" ");
  const audit = await supabase.from("incident_updates").insert({
    incident_id: before.id,
    author_id: user.id,
    previous_status: before.status,
    new_status: status,
    note: note || null,
  });
  // PostgREST calls are independent transactions. Avoid overwriting someone else's subsequent update.
  if (audit.error) {
    const undo = await supabase
      .from("incidents")
      .update({ status: before.status, severity: before.severity, resolved_at: before.resolved_at })
      .eq("id", before.id)
      .eq("updated_at", updated.updated_at)
      .select("id")
      .maybeSingle();
    throw new OperationError(
      "INTERNAL_ERROR",
      undo.data
        ? "Could not save the timeline. The update was reverted."
        : "Timeline write failed. Check incident status before retrying.",
    );
  }
  return updated;
}

// Keep dispatch and the reporter-visible timeline in sync across two PostgREST writes.
export async function recordDispatch(auth: Session, incident: Incident, task: Task, before?: Task) {
  try {
    await updateIncident(auth, incident, {
      status: incident.status === "in_progress" ? "in_progress" : "assigned",
      note: (before?.assigned_to ? "Field task reassigned: " : "Field task assigned: ") + task.title,
    });
  } catch (error) {
    const tasks = auth.supabase.from("tasks");
    const undo = before
      ? tasks.update({ assigned_to: before.assigned_to, assigned_by: before.assigned_by })
      : tasks.delete();
    const rollback = await undo
      .eq("id", task.id)
      .eq("updated_at", task.updated_at)
      .select("id")
      .maybeSingle();
    if (!rollback.data)
      throw new OperationError(
        "CONFLICT",
        "The incident update failed. Check the assignment before retrying.",
      );
    throw error;
  }
}
