import "server-only";
import { requireRole, type AuthGuardSuccess } from "@/lib/supabase/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/env";
import { getLocalSnapshotsWithLive, getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import { getLocalSessionProfile } from "@/lib/demo/local-auth";
import { getAuditEntries, recordAuditEvent } from "./audit-log";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { accessError, type Edit } from "./validation";
import { activeTask, type Snapshot, type Tables, type Reading } from "./model";

export async function adminAccess(request?: Request) {
  if (isLocalDemoMode(request)) {
    const profile = await getLocalSessionProfile(request);
    if (!profile) {
      return {
        ok: false as const,
        response: apiError("UNAUTHORIZED", "Sign in with an administrator email and password."),
      };
    }
    if (profile.role !== "admin") {
      return {
        ok: false as const,
        response: apiError("FORBIDDEN", "Administrator access required."),
      };
    }
    return { ok: true as const, session: null };
  }
  const result = await requireRole(["admin"]);
  if (!result.ok) return result;
  return { ok: true as const, session: result };
}
const sampleId = "00000000-0000-0000-0000-000000000004";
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
export async function snapshot(session: AuthGuardSuccess | null): Promise<Snapshot> {
  const captured = new Date().toISOString();
  const actor = session
    ? {
        id: session.user.id,
        name: session.profile?.full_name || session.user.email || "Administrator",
      }
    : { id: sampleId, name: "Demo Admin" };
  const partial: string[] = [];
  if (!session) {
    const store = getLocalStore();
    const sample = <K extends keyof Tables>(k: K): Tables[K][] =>
      store[k].map(
        (row) =>
          ({
            ...Object.fromEntries(
              columns[k].split(",").map((field) => [field, Reflect.get(row, field) ?? null]),
            ),
            updated_at: row.updated_at || ("created_at" in row && row.created_at) || store.seededAt,
          }) as Tables[K],
      );
    const profiles = sample("profiles");
    profiles.push({
      id: sampleId,
      full_name: actor.name,
      email: "admin@local-demo.placepulse",
      role: "admin",
      assigned_destination_id: null,
      assigned_zone_id: null,
      created_at: store.seededAt,
      updated_at: store.seededAt,
    });
    return {
      actor,
      mode: "sample",
      catalogWrite: true,
      captured,
      partial,
      profiles,
      destinations: sample("destinations"),
      zones: sample("zones"),
      places: sample("places"),
      facilities: sample("facilities"),
      incidents: sample("incidents"),
      tasks: sample("tasks"),
      auditLog: getAuditEntries(),
      readings: getLocalSnapshotsWithLive(new Date(captured))
        .filter((s) => !s.place_id)
        .map(({ zone_id, pressure_score, recorded_at, source, confidence, is_demo }) => ({
          zone_id,
          pressure_score,
          recorded_at,
          source,
          confidence,
          is_demo,
        })),
    };
  }
  const db = session.supabase;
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
    catalogWrite: isServiceRoleConfigured(),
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
export async function updateRecord(session: AuthGuardSuccess | null, edit: Edit) {
  const { table, id, version, ...fields } = edit;
  const now = new Date().toISOString();
  const values = table === "facilities" ? { ...fields, last_checked_at: now } : fields;
  if (edit.table === "profiles") {
    const issue = accessError(edit, session?.user.id ?? sampleId);
    if (issue) return apiError("FORBIDDEN", issue);
    const dest = edit.assigned_destination_id,
      zone = edit.assigned_zone_id;
    const store = session ? null : getLocalStore();
    if (dest) {
      const valid = session
        ? (
            await session.supabase
              .from("destinations")
              .select("id")
              .eq("id", dest)
              .eq("is_active", true)
              .maybeSingle()
          ).data
        : store?.destinations.find((d) => d.id === dest && d.is_active);
      if (!valid) return apiError("VALIDATION_ERROR", "Choose an active destination.");
    }
    if (zone) {
      const valid = session
        ? (
            await session.supabase
              .from("zones")
              .select("id")
              .eq("id", zone)
              .eq("destination_id", dest)
              .eq("is_active", true)
              .maybeSingle()
          ).data
        : store?.zones.find((z) => z.id === zone && z.destination_id === dest && z.is_active);
      if (!valid) return apiError("VALIDATION_ERROR", "That zone is outside this destination.");
    }
    const assignments = session
      ? await session.supabase
          .from("tasks")
          .select("destination_id,zone_id")
          .eq("assigned_to", id)
          .not("status", "in", "(verified,cancelled)")
      : { data: store?.tasks.filter((t) => t.assigned_to === id && activeTask(t)) };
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
  if (!session) {
    const store = getLocalStore();
    const row = store[table].find((item) => item.id === id);
    if (!row) return apiError("NOT_FOUND", "Record not found.");
    if ((row.updated_at || row.created_at || store.seededAt) !== version) return conflict();
    Object.assign(row, values, { updated_at: now });
  } else {
    // Profile writes use the signed-in session and existing admin RLS. Catalog tables
    // only have public SELECT policies. Never accept arbitrary table or column names.
    if (table !== "profiles" && !isServiceRoleConfigured())
      return apiError(
        "SERVICE_UNAVAILABLE",
        "Catalog editing requires a configured server client.",
      );
    const db = table === "profiles" ? session.supabase : createAdminSupabaseClient();
    const query = db.from(table).update(values).eq("id", id).eq("updated_at", version);
    // The admin client bypasses RLS, so apply the same active catalog scope as the read policies.
    if (table === "destinations" || table === "places" || table === "zones")
      query.eq("is_active", true);
    const { data, error } = await query.select("id").maybeSingle();
    if (error) return apiError("INTERNAL_ERROR", "The database could not save this change.");
    if (!data) return conflict();
  }
  recordAuditEvent({
    actor: session?.profile?.full_name || session?.user.email || "Administrator",
    action: `${table}.update`,
    target: id,
    details: `Updated fields: ${Object.keys(fields).join(", ") || "none"}`,
  });
  return apiSuccess({ id }, "Changes saved", { meta: { source: session ? "live" : "demo" } });
}
