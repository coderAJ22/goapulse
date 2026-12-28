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
import { apiSuccess } from "@/lib/utils/api-response";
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
  return handle(staff, (auth) =>
    list(auth, "tasks", filters.parse(Object.fromEntries(new URL(request.url).searchParams))),
  );
}

export function POST(request: Request) {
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
