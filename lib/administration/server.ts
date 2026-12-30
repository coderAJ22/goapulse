import "server-only";
import { requireRole, type AuthGuardSuccess } from "@/lib/db/auth";
import { createAdminDb } from "@/lib/db/server";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { accessError, type Edit } from "./validation";
import { type Snapshot, type Tables, type Reading } from "./model";

export async function adminAccess() {
  const result = await requireRole(["admin"]);
  if (!result.ok) return result;
  return { ok: true as const, session: result };
}
const columns: Record<keyof Tables, string> = {
  profiles:
    "id,email,full_name,role,assigned_destination_id,assigned_zone_id,created_at,updated_at",
  destinations: "id,name,slug,country,description,is_demo,updated_at",
  zones: "id,destination_id,name,recommended_capacity,updated_at",
  places:
    "id,destination_id,zone_id,name,slug,category,description,best_visit_window,is_alternative_candidate,image_url,updated_at",
  facilities:
    "id,destination_id,zone_id,name,facility_type,status,capacity_notes,last_checked_at,updated_at",
  tasks:
    "id,destination_id,zone_id,title,instructions,status,priority,assigned_to,incident_id,created_at,updated_at,due_at,is_demo",
  incidents:
    "id,destination_id,zone_id,title,description,status,severity,created_at,updated_at,is_demo",
};
const measurements = "zone_id,pressure_score,recorded_at,source,confidence,is_demo";

// Only project the fields used by this workspace. No auth tokens, contact numbers or evidence URLs.
export async function snapshot(session: AuthGuardSuccess): Promise<Snapshot> {
  const captured = new Date().toISOString();
  const actor = {
    id: session.user.id,
    name: session.profile?.full_name || session.user.email || "Administrator",
  };
  const partial: string[] = [];
  const db = session.db;
  async function read<K extends keyof Tables>(key: K): Promise<Tables[K][]> {
    const { data, error, count } = await db
      .from(key)
      .select(columns[key], { count: "exact" })
      .order("updated_at", { ascending: false })
      .limit(1000);
    if (error || !data) throw new Error("Could not read " + key);
    if ((count ?? 0) > data.length) partial.push(key);
    return data as unknown as Tables[K][];
  }
  async function history(): Promise<Reading[]> {
    const { data, error, count } = await db
      .from("pressure_snapshots")
      .select(measurements, { count: "exact" })
      .is("place_id", null)
      .gte("recorded_at", new Date(Date.parse(captured) - 24 * 3600000).toISOString())
      .order("recorded_at", { ascending: false })
      .limit(1000);
    if (error || !data) throw new Error("Could not load readings");
    if ((count ?? 0) > data.length) partial.push("readings");
    return data;
  }
  const [profiles, destinations, zones, places, facilities, incidents, tasks, readings] =
    await Promise.all([
      read("profiles"),
      read("destinations"),
      read("zones"),
      read("places"),
      read("facilities"),
      read("incidents"),
      read("tasks"),
      history(),
    ]);
  return {
    actor,
    mode: "connected",
    catalogWrite: true,
    captured,
    partial,
    profiles,
    destinations,
    zones,
    places,
    facilities,
    incidents,
    tasks,
    readings,
  };
}

const conflict = () =>
  apiError("CONFLICT", "This record changed. Refresh the portal before saving again.");
export async function updateRecord(session: AuthGuardSuccess, edit: Edit) {
  const { table, id, version, ...fields } = edit;
  const now = new Date().toISOString();
  const values = table === "facilities" ? { ...fields, last_checked_at: now } : fields;
  if (edit.table === "profiles") {
    const issue = accessError(edit, session.user.id);
    if (issue) return apiError("FORBIDDEN", issue);
    const dest = edit.assigned_destination_id,
      zone = edit.assigned_zone_id;
    if (dest) {
      const { data } = await session.db
        .from("destinations")
        .select("id")
        .eq("id", dest)
        .eq("is_active", true)
        .maybeSingle();
      if (!data) return apiError("VALIDATION_ERROR", "Choose an active destination.");
    }
    if (zone) {
      const { data } = await session.db
        .from("zones")
        .select("id")
        .eq("id", zone)
        .eq("destination_id", dest)
        .eq("is_active", true)
        .maybeSingle();
      if (!data) return apiError("VALIDATION_ERROR", "That zone is outside this destination.");
    }
    const assignments = await session.db
      .from("tasks")
      .select("destination_id,zone_id")
      .eq("assigned_to", id)
      .not("status", "in", "(verified,cancelled)");
    if (!assignments.data)
      return apiError("SERVICE_UNAVAILABLE", "Could not confirm open assignments.");
    if (
      assignments.data.some(
        (t) =>
          edit.role !== "field_worker" || t.destination_id !== dest || (zone && zone !== t.zone_id),
      )
    )
      return apiError(
        "CONFLICT",
        "Finish or reassign this member’s open tasks before changing their access.",
      );
  }
  // Profile writes use the signed-in session and its admin policy. Catalog tables only have
  // public read policies. Never accept arbitrary table or column names.
  const db = table === "profiles" ? session.db : await createAdminDb();
  const query = db.from(table).update(values).eq("id", id).eq("updated_at", version);
  // The admin client skips the policies, so apply the same active catalog scope as the read policies.
  if (table === "destinations" || table === "places" || table === "zones") query.eq("is_active", true);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) return apiError("INTERNAL_ERROR", "The database could not save this change.");
  if (!data) return conflict();
  return apiSuccess({ id }, "Changes saved", { meta: { source: "live" } });
}
