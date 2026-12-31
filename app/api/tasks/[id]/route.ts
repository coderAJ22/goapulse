import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";
import {
  getLocalStore,
  isLocalDemoMode,
  LOCAL_DEMO_AUTHORITY_ID,
} from "@/lib/demo/local-store";
import {
  handle,
  getTask,
  OperationError,
  read,
  staff,
  body,
  uuid,
  type Context,
} from "@/app/api/tasks/_lib/http";
import {
  canTransition,
  currentEvidence,
  evidenceAllows,
  taskStatuses,
} from "@/app/api/tasks/_lib/workflow";
import type { Task, TaskEvidence } from "@/types/database";

export async function GET(request: Request, context: Context) {
  if (isLocalDemoMode(request)) {
    const id = (await context.params).id;
    const store = getLocalStore();
    const task = store.tasks.find((t) => t.id === id);
    if (!task) return apiError("NOT_FOUND", "Task not found.");
    return apiSuccess(
      {
        task,
        incident: store.incidents.find((i) => i.id === task.incident_id) ?? null,
        facility: store.facilities.find((f) => f.id === task.facility_id) ?? null,
        evidence: store.taskEvidence
          .filter((e) => e.task_id === task.id)
          .sort((a, b) => b.created_at.localeCompare(a.created_at)),
      },
      "Local demo task loaded",
      { meta: { source: "demo" } }
    );
  }
  return handle(staff, async (auth) => {
    const task = await getTask(auth, uuid.parse((await context.params).id));
    const db = auth.supabase;
    const [incident, facility, evidence] = await Promise.all([
      task.incident_id && db.from("incidents").select("*").eq("id", task.incident_id).maybeSingle(),
      task.facility_id && db.from("facilities").select("*").eq("id", task.facility_id).maybeSingle(),
      db
        .from("task_evidence")
        .select("*")
        .eq("task_id", task.id)
        .order("created_at", { ascending: false }),
    ]);
    return apiSuccess({
      task,
      incident: incident ? read(incident) : null,
      facility: facility ? read(facility) : null,
      evidence: read(evidence),
    });
  });
}

const transition = z.object({ status: z.enum(taskStatuses) }).strict();
export async function PATCH(request: Request, context: Context) {
  if (isLocalDemoMode(request)) {
    const id = (await context.params).id;
    const store = getLocalStore();
    const task = store.tasks.find((t) => t.id === id);
    if (!task) return apiError("NOT_FOUND", "Task not found.");
    const parsedStatus = await parseJsonBody(request, transition);
    if (!parsedStatus.ok) return parsedStatus.response;
    const { status } = parsedStatus.data;
    const now = new Date().toISOString();
    task.status = status;
    task.updated_at = now;
    if (status === "in_progress") task.started_at = now;
    if (status === "submitted") task.completed_at = now;
    if (status === "reopened") task.completed_at = null;
    if (status === "verified") {
      task.verified_at = now;
      task.verified_by = LOCAL_DEMO_AUTHORITY_ID;
      if (task.incident_id) {
        const inc = store.incidents.find((i) => i.id === task.incident_id);
        if (inc && inc.status !== "resolved") {
          const prev = inc.status;
          inc.status = "resolved";
          inc.resolved_at = now;
          inc.updated_at = now;
          store.incidentUpdates.push({
            id: crypto.randomUUID(),
            incident_id: inc.id,
            author_id: LOCAL_DEMO_AUTHORITY_ID,
            previous_status: prev,
            new_status: "resolved",
            note: "Verified in Command (local demo mode) — issue resolved.",
            created_at: now,
          });
        }
      }
    }
    return apiSuccess(task, "Task updated (local demo)", {
      meta: { source: "demo" },
    });
  }
  return handle(staff, async (auth) => {
    const { status } = transition.parse(await body(request));
    const task = await getTask(auth, uuid.parse((await context.params).id));
    if (!canTransition(task, status, auth.role, auth.user.id))
      throw new OperationError("FORBIDDEN", "You cannot make this status change.");
    const db = auth.supabase;
    if (["submitted", "verified", "reopened"].includes(status)) {
      const evidence = read(
        await db.from("task_evidence").select("*").eq("task_id", task.id).returns<TaskEvidence[]>(),
      );
      if (!evidenceAllows(status, currentEvidence(task, evidence)))
        throw new OperationError(
          "CONFLICT",
          status === "submitted"
            ? "Add new evidence before submitting."
            : "Review all current evidence and check the decision.",
        );
    }
    const now = new Date().toISOString();
    const patch: Partial<Task> = { status };
    if (status === "in_progress") patch.started_at = now;
    if (status === "submitted") patch.completed_at = now;
    if (status === "reopened") patch.completed_at = null;
    if (status === "verified") {
      patch.verified_at = now;
      patch.verified_by = auth.user.id;
    }
    let query = db.from("tasks").update(patch).eq("id", task.id).eq("updated_at", task.updated_at);
    if (auth.role === "field_worker") query = query.eq("assigned_to", auth.user.id);
    const result = await query.select("*").maybeSingle<Task>();
    if (!result.error && !result.data)
      throw new OperationError("CONFLICT", "The assignment has changed. Refresh and retry.");
    return apiSuccess(read(result), "Task updated");
  });
}
