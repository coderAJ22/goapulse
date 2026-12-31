import type {
  Destination,
  Facility,
  Incident,
  Place,
  PressureSnapshot,
  Profile,
  Recommendation,
  Task,
  TaskEvidence,
  Zone,
} from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import type { Briefing } from "@/types/intelligence";
import { allPages, api } from "@/components/command/client";

export type TaskDetail = {
  task: Task;
  incident: Incident | null;
  facility: Facility | null;
  evidence: TaskEvidence[];
};
export type Worker = Pick<Profile, "id" | "full_name" | "email" | "assigned_destination_id">;
export type Location = Pick<Place, "id" | "name" | "zone_id" | "lat" | "lng" | "image_url">;
export type Reading = {
  zone_id: string;
  snapshot: PressureSnapshot | null;
  explanation?: string;
  freshness?: string | null;
  trend?: { direction: string; delta: number | null };
};
export type Suggestion = Recommendation & { is_persisted?: boolean };
export type Point = { time: string } & Record<string, string | number | null>;

interface DemoBootstrapPayload {
  destinations: Destination[];
  zones: Zone[];
  places: Location[];
  facilities: Facility[];
  workers: Worker[];
  incidents: Incident[];
  tasks: Task[];
  loaded: string;
}

export function rows<T>({ data, error }: { data: T[] | null; error: unknown }) {
  if (error || !data)
    throw new Error("Unable to load operational data. Check the connection and retry.");
  return data;
}

export async function destinations(localDemo = false) {
  if (localDemo) {
    const payload = await api<DemoBootstrapPayload>("/api/demo/bootstrap");
    return payload.destinations;
  }
  return rows(
    await createClient()
      .from("destinations")
      .select("*")
      .eq("is_active", true)
      .order("name")
      .returns<Destination[]>(),
  );
}

export async function loadOperations(destination: Destination, localDemo = false) {
  if (localDemo) {
    const payload = await api<DemoBootstrapPayload>("/api/demo/bootstrap");
    const id = destination.id;
    return {
      destination,
      incidents: payload.incidents.filter((i) => i.destination_id === id),
      tasks: payload.tasks.filter((t) => t.destination_id === id),
      zones: payload.zones.filter((z) => z.destination_id === id),
      facilities: payload.facilities.filter((f) => f.destination_id === id),
      places: payload.places,
      workers: payload.workers.filter(
        (w) => !w.assigned_destination_id || w.assigned_destination_id === id,
      ),
      loaded: payload.loaded,
    };
  }
  const db = createClient();
  const id = destination.id;
  const [incidents, tasks, zones, facilities, places, workers] = await Promise.all([
    allPages<Incident>("/api/incidents?destination=" + id),
    allPages<Task>("/api/tasks?destination=" + id),
    db
      .from("zones")
      .select("*")
      .eq("destination_id", id)
      .eq("is_active", true)
      .order("name")
      .returns<Zone[]>(),
    db.from("facilities").select("*").eq("destination_id", id).order("name").returns<Facility[]>(),
    db
      .from("places")
      .select("id,name,zone_id,lat,lng,image_url")
      .eq("destination_id", id)
      .returns<Location[]>(),
    db
      .from("profiles")
      .select("id,full_name,email,assigned_destination_id")
      .eq("role", "field_worker")
      .order("full_name")
      .returns<Worker[]>(),
  ]);
  return {
    destination,
    incidents,
    tasks,
    zones: rows(zones),
    facilities: rows(facilities),
    places: rows(places),
    workers: rows(workers).filter(
      (w) => !w.assigned_destination_id || w.assigned_destination_id === id,
    ),
    loaded: new Date().toISOString(),
  };
}
export type Operations = Awaited<ReturnType<typeof loadOperations>>;

export type Intelligence = {
  readings: Reading[];
  suggestions: Suggestion[];
  points: Point[];
  demo: boolean;
  stored: boolean;
  /** Actions and everyday wording. Absent if the service could not be reached. */
  briefing?: Briefing;
};

export function briefFor(intel: Intelligence | undefined, zoneId: string) {
  return intel?.briefing?.zones.find((z) => z.zone_id === zoneId);
}

// Prefer the Intelligence service. If it is absent, display stored outputs verbatim.
// Never fill gaps with newly calculated scores or locally generated advice.
export async function loadIntelligence(
  destination: Destination,
  zones: Zone[],
  localDemo = false,
): Promise<Intelligence> {
  const query = "?destination=" + encodeURIComponent(destination.slug);
  const recommendations = (audience: string) =>
    api<{ recommendations: Suggestion[] }>(
      "/api/intelligence/recommendations" + query + "&audience=" + audience,
    );
  const briefingRequest = api<Briefing>("/api/intelligence/briefing" + query).catch(() => undefined);
  const [ranking, authority, tourist, trends] = await Promise.allSettled([
    api<{ zones: Reading[] }>("/api/intelligence/zones" + query),
    recommendations("authority"),
    recommendations("tourist"),
    api<{ points: Point[]; is_demo: boolean }>(
      "/api/analytics/pressure-trends" + query + "&hours=24",
    ),
  ]);

  if (localDemo) {
    const suggestions: Suggestion[] = [];
    if (authority.status === "fulfilled") suggestions.push(...authority.value.recommendations);
    if (tourist.status === "fulfilled") suggestions.push(...tourist.value.recommendations);
    return {
      readings: ranking.status === "fulfilled" ? ranking.value.zones : [],
      suggestions,
      points: trends.status === "fulfilled" ? trends.value.points : [],
      demo: true,
      stored: false,
      briefing: await briefingRequest,
    };
  }

  const db = createClient();
  const stored = [ranking, authority, tourist, trends].some((r) => r.status === "rejected");
  const snapshots =
    ranking.status === "rejected" || trends.status === "rejected"
      ? rows(
          await db
            .from("pressure_snapshots")
            .select("*")
            .eq("destination_id", destination.id)
            .is("place_id", null)
            .order("recorded_at", { ascending: false })
            .limit(1000)
            .returns<PressureSnapshot[]>(),
        )
      : [];
  const readings =
    ranking.status === "fulfilled"
      ? ranking.value.zones
      : zones.map((z) => ({
          zone_id: z.id,
          snapshot: snapshots.find((s) => s.zone_id === z.id) ?? null,
        }));
  const suggestions: Suggestion[] = [];
  for (const [audience, response] of [
    ["authority", authority],
    ["tourist", tourist],
  ] as const) {
    if (response.status === "fulfilled") suggestions.push(...response.value.recommendations);
    else {
      const now = new Date().toISOString();
      const saved = rows(
        await db
          .from("recommendations")
          .select("*")
          .match({ destination_id: destination.id, target_audience: audience, status: "active" })
          .lte("valid_from", now)
          .or("valid_until.is.null,valid_until.gt." + now)
          .order("priority_score", { ascending: false })
          .returns<Recommendation[]>(),
      );
      suggestions.push(...saved.map((s) => ({ ...s, is_persisted: true })));
    }
  }
  const times = new Map<string, Point>();
  if (trends.status === "rejected") {
    const cutoff = Date.now() - 86400000;
    for (const s of snapshots.toReversed()) {
      const zone = zones.find((z) => z.id === s.zone_id);
      if (!zone || Date.parse(s.recorded_at) < cutoff) continue;
      const point = times.get(s.recorded_at) ?? { time: s.recorded_at };
      point[zone.slug] = s.pressure_score;
      times.set(s.recorded_at, point);
    }
  }
  return {
    readings,
    suggestions,
    stored,
    briefing: await briefingRequest,
    points: trends.status === "fulfilled" ? trends.value.points : [...times.values()],
    demo: trends.status === "fulfilled" ? trends.value.is_demo : snapshots.some((s) => s.is_demo),
  };
}

export function isOpen(incident: Incident) {
  return !["resolved", "dismissed"].includes(incident.status);
}
export function workerName(workers: Worker[], id: string | null) {
  const worker = workers.find((w) => w.id === id);
  return worker?.full_name || worker?.email || (id ? "Assigned worker" : "Unassigned");
}
export function zoneName(zones: Zone[], id: string) {
  return zones.find((z) => z.id === id)?.name ?? "Unknown zone";
}
