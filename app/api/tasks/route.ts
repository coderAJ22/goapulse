import { z } from "zod";
import {
  handle,
  body,
  list,
  listFilters,
  managers,
  validateWorker,
  OperationError,
  read,
  staff,
  uuid,
} from "@/app/api/tasks/_lib/http";
import { newTask, taskStatuses, priorities } from "@/app/api/tasks/_lib/workflow";
import { getIncident, recordDispatch } from "@/app/api/incidents/incident";
import {
  getLocalStore,
  isLocalDemoMode,
  LOCAL_DEMO_AUTHORITY_ID,
  LOCAL_DEMO_WORKER_ID,
} from "@/lib/demo/local-store";
import { apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";
import type { Task } from "@/types/database";

const filters = listFilters
  .extend({
    status: z.enum(taskStatuses).optional(),
    priority: z.enum(priorities).optional(),
    incident_id: uuid.optional(),
    assigned_to: uuid.optional(),
  })
  .strict();

export function GET(request: Request) {
  if (isLocalDemoMode(request)) {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const store = getLocalStore();
    const filtered = store.tasks.filter((t) => {
      if (params.destination && t.destination_id !== params.destination) return false;
      if (params.zone && t.zone_id !== params.zone) return false;
      if (params.status && t.status !== params.status) return false;
      if (params.priority && t.priority !== params.priority) return false;
      if (params.incident_id && t.incident_id !== params.incident_id) return false;
      return true;
    });
    return apiSuccess(filtered, "Local demo tasks loaded", {
      meta: { total: filtered.length, page: 1, pageSize: 100, source: "demo" },
    });
  }
  return handle(staff, (auth) =>
    list(auth, "tasks", filters.parse(Object.fromEntries(new URL(request.url).searchParams))),
  );
}

export async function POST(request: Request) {
  if (isLocalDemoMode(request)) {
    const parsedInput = await parseJsonBody(request, newTask);
    if (!parsedInput.ok) return parsedInput.response;
    const input = parsedInput.data;
    const store = getLocalStore();
    const now = new Date().toISOString();
    const task: Task = {
      id: crypto.randomUUID(),
      destination_id: input.destination_id,
      zone_id: input.zone_id,
      incident_id: input.incident_id ?? null,
      facility_id: input.facility_id ?? null,
      recommendation_id: input.recommendation_id ?? null,
      assigned_to: input.assigned_to ?? LOCAL_DEMO_WORKER_ID,
      assigned_by: LOCAL_DEMO_AUTHORITY_ID,
      title: input.title,
      instructions: input.instructions ?? null,
      priority: input.priority,
      status: "pending",
      due_at: input.due_at ?? null,
      started_at: null,
      completed_at: null,
      verified_at: null,
      verified_by: null,
      is_demo: true,
      created_at: now,
      updated_at: now,
    };
    store.tasks.unshift(task);
    if (task.incident_id) {
      const incident = store.incidents.find((i) => i.id === task.incident_id);
      if (incident && incident.status !== "resolved") {
        const prev = incident.status;
        incident.status = "assigned";
        incident.updated_at = now;
        store.incidentUpdates.push({
          id: crypto.randomUUID(),
          incident_id: incident.id,
          author_id: LOCAL_DEMO_AUTHORITY_ID,
          previous_status: prev,
          new_status: "assigned",
          note: `Task dispatched in local demo mode: ${task.title}`,
          created_at: now,
        });
      }
    }
    return apiSuccess(task, "Task created (local demo)", {
      status: 201,
      meta: { source: "demo" },
    });
  }
  return handle(managers, async (auth) => {
    const input = newTask.parse(await body(request));
    const { supabase: db, user } = auth;
    const { destination_id, zone_id, incident_id, assigned_to, facility_id, recommendation_id } = input;
    const destination = read(
      await db
        .from("destinations")
        .select("is_demo")
        .eq("id", destination_id)
        .eq("is_active", true)
        .maybeSingle(),
    );
    read(
      await db
        .from("zones")
        .select("id")
        .eq("id", zone_id)
        .eq("destination_id", destination_id)
        .eq("is_active", true)
        .maybeSingle(),
    );
    if (assigned_to) await validateWorker(db, assigned_to, destination_id);
    const incident = incident_id ? await getIncident(auth, incident_id) : null;
    if (
      incident &&
      (incident.zone_id !== zone_id ||
        incident.destination_id !== destination_id ||
        ["resolved", "dismissed"].includes(incident.status))
    )
      throw new OperationError("CONFLICT", "Choose an open incident in this zone.");
    if (facility_id)
      read(
        await db
          .from("facilities")
          .select("id")
          .match({ id: facility_id, destination_id, zone_id })
          .maybeSingle(),
      );
    const recommendation = recommendation_id
      ? read(
          await db
            .from("recommendations")
            .select("is_demo")
            .match({ id: recommendation_id, destination_id, zone_id, target_audience: "authority" })
            .maybeSingle(),
        )
      : null;

    const task = read(
      await db
        .from("tasks")
        .insert({
          ...input,
          assigned_by: user.id,
          is_demo: destination.is_demo || !!incident?.is_demo || !!recommendation?.is_demo,
        })
        .select("*")
        .single<Task>(),
    );

    if (incident && assigned_to) await recordDispatch(auth, incident, task);
    return apiSuccess(task, "Task created", { status: 201 });
  });
}
