import { readFileSync } from "node:fs";
import path from "node:path";
import { parseSeed } from "@/lib/intelligence/demo/seed-parser";
import { liveReading } from "@/lib/intelligence/demo/live-reading";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import type {
  Destination,
  Facility,
  Incident,
  IncidentUpdate,
  Place,
  PressureSnapshot,
  Profile,
  Recommendation,
  SavedItinerary,
  Task,
  TaskEvidence,
  Zone,
} from "@/types/database";

export const LOCAL_DEMO_AUTHORITY_ID = "00000000-0000-0000-0000-000000000001";
export const LOCAL_DEMO_WORKER_ID = "00000000-0000-0000-0000-000000000002";
export const LOCAL_DEMO_TOURIST_ID = "00000000-0000-0000-0000-000000000003";

export interface LocalDemoStore {
  seededAt: string;
  destinations: Destination[];
  zones: Zone[];
  places: Place[];
  facilities: Facility[];
  baseSnapshots: PressureSnapshot[];
  incidents: Incident[];
  incidentUpdates: IncidentUpdate[];
  recommendations: Recommendation[];
  tasks: Task[];
  taskEvidence: TaskEvidence[];
  itineraries: SavedItinerary[];
  profiles: Profile[];
}

declare global {
  var __placepulseLocalDemoStore: LocalDemoStore | undefined;
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Ensures local demo mode only accepts requests addressed to a loopback host.
 */
export function isLoopbackRequest(request: Request): boolean {
  const rawHost = request.headers.get("host")?.trim().toLowerCase();
  if (!rawHost) return false;
  const host = rawHost.startsWith("[")
    ? rawHost.slice(0, rawHost.indexOf("]") + 1)
    : rawHost.split(":")[0];
  return LOOPBACK_HOSTS.has(host);
}

/**
 * In development, local demo mode activates when Supabase environment variables
 * are not configured. Adding `.env.local` later switches the entire platform
 * back to real Supabase Postgres, Auth, and Storage with zero code removal.
 */
export function isLocalDemoMode(request?: Request): boolean {
  const enabled =
    !isSupabaseServerConfigured() &&
    process.env.DISABLE_LOCAL_DEMO !== "true" &&
    process.env.NODE_ENV !== "production";

  if (!enabled) return false;
  return request ? isLoopbackRequest(request) : true;
}

function getRows<T>(tables: ReturnType<typeof parseSeed>, name: string): T[] {
  return (tables.find((t) => t.table === name)?.rows ?? []) as unknown as T[];
}

function createInitialStore(): LocalDemoStore {
  const now = new Date();
  const seedPath = path.join(process.cwd(), "supabase", "seed.sql");
  const sql = readFileSync(seedPath, "utf8");
  const tables = parseSeed(sql, now);

  const destinations = getRows<Destination>(tables, "destinations");
  const goaId = destinations[0]?.id ?? "11111111-1111-1111-1111-111111111111";
  const zones = getRows<Zone>(tables, "zones");
  const places = getRows<Place>(tables, "places");
  const facilities = getRows<Facility>(tables, "facilities");
  const baseSnapshots = getRows<PressureSnapshot>(tables, "pressure_snapshots");
  const incidents = getRows<Incident>(tables, "incidents");
  const incidentUpdates = getRows<IncidentUpdate>(tables, "incident_updates");
  const recommendations = getRows<Recommendation>(tables, "recommendations");
  const rawTasks = getRows<Task>(tables, "tasks");
  const taskEvidence = getRows<TaskEvidence>(tables, "task_evidence");

  const tasks: Task[] = rawTasks.map((t) => ({
    ...t,
    assigned_to: t.assigned_to ?? LOCAL_DEMO_WORKER_ID,
    assigned_by: t.assigned_by ?? LOCAL_DEMO_AUTHORITY_ID,
  }));

  const ts = now.toISOString();
  const profiles: Profile[] = [
    {
      id: LOCAL_DEMO_AUTHORITY_ID,
      email: "authority@local-demo.placepulse",
      full_name: "Demo Authority",
      role: "authority",
      phone: null,
      avatar_url: null,
      assigned_destination_id: goaId,
      assigned_zone_id: null,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: LOCAL_DEMO_WORKER_ID,
      email: "field@local-demo.placepulse",
      full_name: "Demo Field Crew Lead",
      role: "field_worker",
      phone: null,
      avatar_url: null,
      assigned_destination_id: goaId,
      assigned_zone_id: zones[0]?.id ?? null,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: LOCAL_DEMO_TOURIST_ID,
      email: "tourist@local-demo.placepulse",
      full_name: "Demo Traveller",
      role: "tourist",
      phone: null,
      avatar_url: null,
      assigned_destination_id: null,
      assigned_zone_id: null,
      created_at: ts,
      updated_at: ts,
    },
  ];

  return {
    seededAt: ts,
    destinations,
    zones,
    places,
    facilities,
    baseSnapshots,
    incidents,
    incidentUpdates,
    recommendations,
    tasks,
    taskEvidence,
    itineraries: [],
    profiles,
  };
}

export function getLocalStore(): LocalDemoStore {
  if (!globalThis.__placepulseLocalDemoStore) {
    globalThis.__placepulseLocalDemoStore = createInitialStore();
  }
  return globalThis.__placepulseLocalDemoStore;
}

/**
 * Returns historical seeded snapshots plus a live, smoothly drifting current
 * reading for each zone using Hemin's `liveReading()` helper.
 */
export function getLocalSnapshotsWithLive(now = new Date()): PressureSnapshot[] {
  const store = getLocalStore();
  const liveRows: PressureSnapshot[] = [];

  store.zones.forEach((zone, index) => {
    const zoneHistory = store.baseSnapshots
      .filter((s) => s.zone_id === zone.id && s.place_id === null)
      .sort(
        (a, b) =>
          new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
      );
    const seedLatest = zoneHistory[0];
    if (!seedLatest) return;

    const live = liveReading(seedLatest, index, now);
    liveRows.push({
      id: `live-demo-${zone.slug}`,
      destination_id: seedLatest.destination_id,
      zone_id: zone.id,
      place_id: null,
      ...live,
      created_at: live.recorded_at,
    });
  });

  return [...liveRows, ...store.baseSnapshots];
}

export function findLocalDestination(slugOrId?: string | null): Destination {
  const store = getLocalStore();
  if (!slugOrId) return store.destinations[0];
  return (
    store.destinations.find(
      (d) => d.slug === slugOrId || d.id === slugOrId
    ) ?? store.destinations[0]
  );
}
