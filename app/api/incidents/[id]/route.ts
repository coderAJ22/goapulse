import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";
import {
  getLocalStore,
  isLocalDemoMode,
  LOCAL_DEMO_AUTHORITY_ID,
} from "@/lib/demo/local-store";
import { handle, body, read, uuid, managers, type Context } from "@/app/api/tasks/_lib/http";
import { change, getIncident, updateIncident } from "@/app/api/incidents/incident";

export async function GET(request: Request, context: Context) {
  if (isLocalDemoMode(request)) {
    const id = (await context.params).id;
    const store = getLocalStore();
    const incident = store.incidents.find((i) => i.id === id);
    if (!incident) return apiError("NOT_FOUND", "Incident not found.");
    const updates = store.incidentUpdates
      .filter((u) => u.incident_id === id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    return apiSuccess({ incident, updates }, "Local demo incident loaded", {
      meta: { source: "demo" },
    });
  }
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

export async function PATCH(request: Request, context: Context) {
  if (isLocalDemoMode(request)) {
    const id = (await context.params).id;
    const store = getLocalStore();
    const incident = store.incidents.find((i) => i.id === id);
    if (!incident) return apiError("NOT_FOUND", "Incident not found.");
    const parsedPatch = await parseJsonBody(request, change);
    if (!parsedPatch.ok) return parsedPatch.response;
    const patch = parsedPatch.data;
    const previous = incident.status;
    const now = new Date().toISOString();
    if (patch.status) {
      incident.status = patch.status;
      if (patch.status === "resolved") incident.resolved_at = now;
    }
    if (patch.severity) incident.severity = patch.severity;
    incident.updated_at = now;
    if (patch.status || patch.note) {
      store.incidentUpdates.push({
        id: crypto.randomUUID(),
        incident_id: id,
        author_id: LOCAL_DEMO_AUTHORITY_ID,
        previous_status: previous,
        new_status: incident.status,
        note: patch.note ?? `Updated status to ${incident.status} (local demo).`,
        created_at: now,
      });
    }
    return apiSuccess(incident, "Incident updated (local demo)", {
      meta: { source: "demo" },
    });
  }
  return handle(managers, async (auth) => {
    const patch = change.parse(await body(request));
    const incident = await getIncident(auth, uuid.parse((await context.params).id));
    return apiSuccess(await updateIncident(auth, incident, patch), "Incident updated");
  });
}
