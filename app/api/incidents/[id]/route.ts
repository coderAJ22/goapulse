import { apiSuccess } from "@/lib/utils/api-response";
import { handle, body, read, uuid, managers, type Context } from "@/app/api/tasks/_lib/http";
import { change, getIncident, updateIncident } from "@/app/api/incidents/incident";

export function GET(_: Request, context: Context) {
  return handle(null, async (auth) => {
    const incident = await getIncident(auth, uuid.parse((await context.params).id));
    const updates = read(
      await auth.supabase
        .from("incident_updates")
        .select("*")
        .eq("incident_id", incident.id)
        .order("created_at"),
    );
    return apiSuccess({ incident, updates });
  });
}

export function PATCH(request: Request, context: Context) {
  return handle(managers, async (auth) => {
    const patch = change.parse(await body(request));
    const incident = await getIncident(auth, uuid.parse((await context.params).id));
    return apiSuccess(await updateIncident(auth, incident, patch), "Incident updated");
  });
}
