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

export function destinations() {
  return api<Destination[]>("/api/destinations");
}

export async function loadOperations(destination: Destination) {
  const id = destination.id;
  const [incidents, tasks, workspace] = await Promise.all([
    allPages<Incident>("/api/incidents?destination=" + id),
    allPages<Task>("/api/tasks?destination=" + id),
    api<{ zones: Zone[]; facilities: Facility[]; places: Location[]; workers: Worker[] }>(
      "/api/command/workspace?destination=" + id,
    ),
  ]);
  return { destination, incidents, tasks, ...workspace, loaded: new Date().toISOString() };
}
export type Operations = Awaited<ReturnType<typeof loadOperations>>;

export type Intelligence = {
  readings: Reading[];
  suggestions: Suggestion[];
  points: Point[];
  demo: boolean;
  stored: boolean;
};

// Prefer the Intelligence service. If it is absent, display stored outputs verbatim.
// Never fill gaps with newly calculated scores or locally generated advice.
export async function loadIntelligence(
  destination: Destination,
  zones: Zone[],
): Promise<Intelligence> {
  const query = "?destination=" + encodeURIComponent(destination.slug);
  const recommendations = (audience: string) =>
    api<{ recommendations: Suggestion[] }>(
      "/api/intelligence/recommendations" + query + "&audience=" + audience,
    );
  const [ranking, authority, tourist, trends] = await Promise.allSettled([
    api<{ zones: Reading[] }>("/api/intelligence/zones" + query),
    recommendations("authority"),
    recommendations("tourist"),
    api<{ points: Point[]; is_demo: boolean }>(
      "/api/analytics/pressure-trends" + query + "&hours=24",
    ),
  ]);
  const stored = [ranking, authority, tourist, trends].some((r) => r.status === "rejected");
  const saved = stored
    ? await api<{ snapshots: PressureSnapshot[]; recommendations: Recommendation[] }>(
        "/api/command/stored?destination=" + destination.id,
      )
    : { snapshots: [], recommendations: [] };
  const { snapshots } = saved;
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
    else
      suggestions.push(
        ...saved.recommendations
          .filter((r) => r.target_audience === audience)
          .map((r) => ({ ...r, is_persisted: true })),
      );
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
