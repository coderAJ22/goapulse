import type { DbClient } from "../db/query.ts";
import type {
  Destination,
  Facility,
  Incident,
  Place,
  PressureSnapshot,
  Recommendation,
  RecommendationStatus,
  RecommendationTarget,
  Task,
  Zone,
} from "@/types/database";

/**
 * Database reads for Intelligence. The caller supplies the client, so row level
 * security applies as the signed-in user unless an admin client is passed.
 */
export type { DbClient };

export class IntelligenceError extends Error {
  readonly code: "NOT_FOUND" | "VALIDATION_ERROR" | "INTERNAL_ERROR" | "SERVICE_UNAVAILABLE";

  constructor(code: IntelligenceError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

type QueryResult = PromiseLike<{ data: unknown; error: { message: string } | null }>;

async function read<T>(query: QueryResult, what: string): Promise<T> {
  const { data, error } = await query;
  if (error) {
    console.error(`[intelligence] Failed to read ${what}: ${error.message}`);
    throw new IntelligenceError("INTERNAL_ERROR", `Could not load ${what}.`);
  }
  return data as T;
}

const SNAPSHOTS_PER_ZONE = 12;
/** Rows are read in pages of this size. */
const PAGE_SIZE = 1000;
const MAX_PAGES = 10;

export async function getDestination(db: DbClient, slug: string): Promise<Destination> {
  const row = await read<Destination | null>(
    db.from("destinations").select("*").eq("slug", slug).eq("is_active", true).maybeSingle(),
    "destination"
  );
  if (!row) throw new IntelligenceError("NOT_FOUND", `Destination "${slug}" was not found.`);
  return row;
}

export async function getDestinationById(db: DbClient, id: string): Promise<Destination> {
  const row = await read<Destination | null>(
    db.from("destinations").select("*").eq("id", id).eq("is_active", true).maybeSingle(),
    "destination"
  );
  if (!row) throw new IntelligenceError("NOT_FOUND", "Destination was not found.");
  return row;
}

export async function getZoneById(db: DbClient, id: string): Promise<Zone> {
  const row = await read<Zone | null>(
    db.from("zones").select("*").eq("id", id).eq("is_active", true).maybeSingle(),
    "zone"
  );
  if (!row) throw new IntelligenceError("NOT_FOUND", "Zone was not found.");
  return row;
}

export function getZones(db: DbClient, destinationId: string): Promise<Zone[]> {
  return read(
    db.from("zones").select("*").eq("destination_id", destinationId).eq("is_active", true).order("name"),
    "zones"
  );
}

export function getPlaces(db: DbClient, destinationId: string): Promise<Place[]> {
  return read(
    db.from("places").select("*").eq("destination_id", destinationId).eq("is_active", true).order("name"),
    "places"
  );
}

export function getFacilities(db: DbClient, destinationId: string): Promise<Facility[]> {
  return read(
    db.from("facilities").select("*").eq("destination_id", destinationId).order("name"),
    "facilities"
  );
}

/** Queried per zone so a frequently updated zone cannot crowd out the others. */
export async function getRecentSnapshots(
  db: DbClient,
  zones: Zone[]
): Promise<Map<string, PressureSnapshot[]>> {
  const lists = await Promise.all(
    zones.map((zone) =>
      read<PressureSnapshot[]>(
        db
          .from("pressure_snapshots")
          .select("*")
          .eq("zone_id", zone.id)
          .is("place_id", null)
          .order("recorded_at", { ascending: false })
          .limit(SNAPSHOTS_PER_ZONE),
        "pressure snapshots"
      )
    )
  );
  return new Map(zones.map((zone, index) => [zone.id, lists[index]]));
}

export function getSnapshotsBetween(db: DbClient, destinationId: string, from: Date, to: Date) {
  return readSnapshotPages<PressureSnapshot>(db, "*", destinationId, from, to);
}

/** Scores only, for averages over many readings. */
export function getScoresBetween(db: DbClient, destinationId: string, from: Date, to: Date) {
  return readSnapshotPages<Pick<PressureSnapshot, "zone_id" | "recorded_at" | "pressure_score">>(
    db,
    "zone_id,recorded_at,pressure_score",
    destinationId,
    from,
    to
  );
}

async function readSnapshotPages<T>(
  db: DbClient,
  columns: string,
  destinationId: string,
  from: Date,
  to: Date
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await read<T[]>(
      db
        .from("pressure_snapshots")
        .select(columns)
        .eq("destination_id", destinationId)
        .is("place_id", null)
        .gte("recorded_at", from.toISOString())
        .lte("recorded_at", to.toISOString())
        .order("recorded_at", { ascending: false })
        .order("id")
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
      "pressure snapshots"
    );
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
  console.warn("[intelligence] Snapshot limit reached; the oldest readings were left out.");
  return rows;
}

/** Row level security returns nothing here for tourists. Call it for staff only. */
export function getActiveIncidents(
  db: DbClient,
  destinationId: string,
  zoneId?: string
): Promise<Incident[]> {
  let query = db
    .from("incidents")
    .select("*")
    .eq("destination_id", destinationId)
    .not("status", "in", "(resolved,dismissed)");
  if (zoneId) query = query.eq("zone_id", zoneId);
  return read(query.order("created_at", { ascending: false }), "incidents");
}

/** Includes resolved reports, because a repeat report may follow a recent fix. */
export function getRecentIncidents(db: DbClient, zoneId: string, since: Date): Promise<Incident[]> {
  return read(
    db.from("incidents").select("*").eq("zone_id", zoneId).gte("created_at", since.toISOString()),
    "incidents"
  );
}

export async function getIncidentById(db: DbClient, id: string): Promise<Incident> {
  const row = await read<Incident | null>(
    db.from("incidents").select("*").eq("id", id).maybeSingle(),
    "incident"
  );
  if (!row) throw new IntelligenceError("NOT_FOUND", "Incident was not found.");
  return row;
}

export function getStoredRecommendations(
  db: DbClient,
  destinationId: string,
  audience: RecommendationTarget,
  status?: RecommendationStatus
): Promise<Recommendation[]> {
  let query = db
    .from("recommendations")
    .select("*")
    .eq("destination_id", destinationId)
    .eq("target_audience", audience);
  if (status) query = query.eq("status", status);
  return read(query.order("priority_score", { ascending: false }), "recommendations");
}

export function getVerifiedTasks(db: DbClient, destinationId: string, since: Date): Promise<Task[]> {
  return read(
    db
      .from("tasks")
      .select("*")
      .eq("destination_id", destinationId)
      .eq("status", "verified")
      .gte("completed_at", since.toISOString())
      .order("completed_at", { ascending: false }),
    "tasks"
  );
}

export function getIncidentStatuses(
  db: DbClient,
  ids: string[]
): Promise<Array<Pick<Incident, "id" | "status">>> {
  if (ids.length === 0) return Promise.resolve([]);
  return read(db.from("incidents").select("id,status").in("id", ids), "incidents");
}
