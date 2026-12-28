"use server";

import { z } from "zod";
import { apiSuccess } from "@/lib/utils/api-response";
import {
  getTask,
  handle,
  managers,
  OperationError,
  read,
  uuid,
  validateWorker,
} from "@/app/api/tasks/_lib/http";
import { getIncident, recordDispatch } from "@/app/api/incidents/incident";
import type { ApiResponse } from "@/types/api";
import type { Task } from "@/types/database";

const assignment = z
  .object({ task: uuid, worker: uuid, version: z.string().datetime({ offset: true }) })
  .strict();

// Dispatch a pending task without changing the shared status-only PATCH contract.
export async function assignPending(input: z.infer<typeof assignment>): Promise<ApiResponse<Task>> {
  const response = await handle(managers, async (auth) => {
    const { task, worker, version } = assignment.parse(input);
    const before = await getTask(auth, task);
    if (before.status !== "pending" || before.updated_at !== version)
      throw new OperationError("CONFLICT", "Task changed. Refresh and retry.");
    const db = auth.supabase;
    await validateWorker(db, worker, before.destination_id);
    const incident = before.incident_id ? await getIncident(auth, before.incident_id) : null;
    if (incident && ["resolved", "dismissed"].includes(incident.status))
      throw new OperationError("CONFLICT", "Reopen the incident before dispatch.");
    const result = await db
      .from("tasks")
      .update({ assigned_to: worker, assigned_by: auth.user.id })
      .eq("id", task)
      .eq("updated_at", version)
      .eq("status", "pending")
      .select("*")
      .maybeSingle<Task>();
    if (!result.error && !result.data)
      throw new OperationError("CONFLICT", "Task changed. Refresh and retry.");
    const updated = read(result);
    if (incident) await recordDispatch(auth, incident, updated, before);
    return apiSuccess(updated, "Task assigned");
  });
  return response.json();
}
