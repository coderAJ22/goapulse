import type {
  ConfidenceLevel,
  DataSourceType,
  Destination,
  Facility,
  Incident,
  PressureSnapshot,
  RecommendationStatus,
  RecommendationTarget,
  Zone,
} from "@/types/database";
import type {
  IncidentPriority,
  IntelligenceRecommendation,
  InterventionOutcome,
  PressureHistoryPoint,
  PressureScoreResult,
  RedirectSimulation,
  ZoneAnalysis,
  ZoneOutlookEntry,
} from "@/types/intelligence";
import { findPossibleDuplicateIncidents } from "../utils/incident-duplicates.ts";
import { BUSY_SCORE, findAlternatives, type AlternativeMatch } from "./alternatives.ts";
import { classifyIncident, prioritizeIncident } from "./incident-classifier.ts";
import { buildOutlook } from "./outlook.ts";
import { describeZone } from "./plain-language.ts";
import { calculatePressureScore } from "./pressure-engine.ts";
import {
  buildAuthorityRecommendations,
  buildTouristRecommendations,
  mergeWithStored,
  toStoredItem,
} from "./recommendations.ts";
import { simulateRedirect } from "./redirect.ts";
import * as repo from "./repository.ts";
import type { DbClient } from "./repository.ts";
import { computeFacilityStrain, computeIncidentLoad, isImpairedFacility } from "./signals.ts";
import { buildPressureTrends, evaluateIntervention } from "./trends.ts";
import { fetchZoneWeather } from "./weather.ts";
import {
  ageInMinutes,
  analyzeZone,
  classifyFreshness,
  lowerConfidenceIfStale,
  newestFirst,
  rankZones,
} from "./zone-analysis.ts";

const HOUR = 3_600_000;

type DestinationSummary = Pick<Destination, "id" | "slug" | "name" | "timezone" | "is_demo">;
const summarize = ({ id, slug, name, timezone, is_demo }: Destination): DestinationSummary => ({
  id,
  slug,
  name,
  timezone,
  is_demo,
});

function findZone<T extends { slug: string }>(
  zones: T[],
  idOf: (zone: T) => string,
  value: string
): T {
  const match = zones.find((z) => z.slug === value || idOf(z) === value.toLowerCase());
  if (!match) throw new repo.IntelligenceError("NOT_FOUND", `Zone "${value}" was not found.`);
  return match;
}

interface PrioritizedIncident {
  incident: Incident;
  priority: IncidentPriority;
}

function prioritizeAll(incidents: Incident[], zones: ZoneAnalysis[], now: Date): PrioritizedIncident[] {
  const scoreByZone = new Map(zones.map((z) => [z.zone_id, z.score]));
  return incidents
    .map((incident) => ({
      incident,
      priority: prioritizeIncident(incident, {
        zoneScore: scoreByZone.get(incident.zone_id) ?? null,
        duplicateCount: findPossibleDuplicateIncidents(incident, incidents).length,
        now,
      }),
    }))
    .sort((a, b) => b.priority.score - a.priority.score);
}

async function analyzeDestination(db: DbClient, destination: Destination, staff: boolean, now: Date) {
  const zones = await repo.getZones(db, destination.id);
  const [snapshots, facilities, incidents, weather] = await Promise.all([
    repo.getRecentSnapshots(db, zones),
    repo.getFacilities(db, destination.id),
    staff ? repo.getActiveIncidents(db, destination.id) : Promise.resolve([]),
    fetchZoneWeather(zones),
  ]);

  let analyses = rankZones(
    zones.map((zone) => analyzeZone(zone, snapshots.get(zone.id) ?? [], now, weather.get(zone.id)))
  );
  const prioritized = prioritizeAll(incidents, analyses, now);

  if (staff) {
    analyses = analyses.map((zone) => {
      const zoneFacilities = facilities.filter((f) => f.zone_id === zone.zone_id);
      const zoneIncidents = prioritized.filter((p) => p.incident.zone_id === zone.zone_id);
      return {
        ...zone,
        operations: {
          active_incidents: zoneIncidents.length,
          urgent_incidents: zoneIncidents.filter((p) => p.priority.priority === "urgent").length,
          facilities_total: zoneFacilities.length,
          facilities_impaired: zoneFacilities.filter(isImpairedFacility).length,
        },
      };
    });
  }
  return { analyses, facilities, prioritized, snapshots };
}

/** How far back "usual" looks. A whole week covers every weekday once. */
const USUAL_DAYS = 7;

/** Adds everyday wording to each zone. Scores and order stay as they are. */
async function addPlainLanguage(
  db: DbClient,
  destination: Destination,
  zones: ZoneAnalysis[],
  facilities: Facility[],
  now: Date
): Promise<ZoneAnalysis[]> {
  const [readings, places] = await Promise.all([
    repo.getScoresBetween(db, destination.id, new Date(now.getTime() - USUAL_DAYS * 24 * HOUR), now),
    repo.getPlaces(db, destination.id),
  ]);
  const bestAlternative = (zone: ZoneAnalysis): AlternativeMatch | null => {
    if (zone.score === null || zone.score < BUSY_SCORE) return null;
    // An old reading elsewhere is no basis for sending someone there.
    const current = zones.filter((z) => z.freshness !== "stale");
    return (
      places
        .filter((p) => p.zone_id === zone.zone_id)
        .flatMap((p) => findAlternatives(p, places, current, facilities, { limit: 1 }))
        .sort((a, b) => b.score - a.score || a.distance_km - b.distance_km)[0] ?? null
    );
  };
  return zones.map((zone) => ({
    ...zone,
    plain_language: describeZone(zone, {
      destination: destination.name,
      timeZone: destination.timezone,
      zones,
      readings,
      alternative: bestAlternative(zone),
    }),
  }));
}

export async function getZoneRankings(
  db: DbClient,
  options: { destination: string; zone?: string; staff: boolean; now?: Date }
): Promise<{ destination: DestinationSummary; zones: ZoneAnalysis[] }> {
  const now = options.now ?? new Date();
  const destination = await repo.getDestination(db, options.destination);
  const { analyses: ranked, facilities } = await analyzeDestination(db, destination, options.staff, now);
  const analyses = await addPlainLanguage(db, destination, ranked, facilities, now);
  return {
    destination: summarize(destination),
    zones: options.zone ? [findZone(analyses, (z) => z.zone_id, options.zone)] : analyses,
  };
}

const toHistory = (snapshots: PressureSnapshot[]): PressureHistoryPoint[] =>
  newestFirst(snapshots)
    .reverse()
    .map(({ recorded_at, pressure_score, pressure_level, source, is_demo }) => ({
      recorded_at,
      pressure_score,
      pressure_level,
      source,
      is_demo,
    }));

export async function getOutlook(
  db: DbClient,
  options: { destination: string; zone?: string; staff: boolean; now?: Date }
): Promise<{ destination: DestinationSummary; is_demo: boolean; zones: ZoneOutlookEntry[] }> {
  const now = options.now ?? new Date();
  const destination = await repo.getDestination(db, options.destination);
  const { analyses: ranked, facilities, snapshots } = await analyzeDestination(db, destination, options.staff, now);
  const analyses = await addPlainLanguage(db, destination, ranked, facilities, now);
  const selected = options.zone ? [findZone(analyses, (z) => z.zone_id, options.zone)] : analyses;
  return {
    destination: summarize(destination),
    is_demo: selected.some((z) => z.is_demo),
    zones: selected.map((zone) => {
      const own = snapshots.get(zone.zone_id) ?? [];
      return { zone, outlook: buildOutlook(zone.name, own, now), history: toHistory(own) };
    }),
  };
}

/** Scenario only. Nothing is stored. */
export async function getRedirectSimulation(
  db: DbClient,
  options: { destination: string; from: string; to: string; sharePercent: number; now?: Date }
): Promise<{ destination: DestinationSummary; simulation: RedirectSimulation }> {
  const { destination, zones } = await getZoneRankings(db, { ...options, staff: false });
  const from = findZone(zones, (z) => z.zone_id, options.from);
  const to = findZone(zones, (z) => z.zone_id, options.to);
  const outcome = simulateRedirect(from, to, options.sharePercent);
  if (!outcome.ok) throw new repo.IntelligenceError("VALIDATION_ERROR", outcome.reason);
  return { destination, simulation: outcome.simulation };
}

export async function getZonePressure(
  db: DbClient,
  options: { zoneId: string; staff: boolean; now?: Date }
): Promise<{
  destination: DestinationSummary;
  zone: ZoneAnalysis;
  history: PressureHistoryPoint[];
}> {
  const now = options.now ?? new Date();
  const zone = await repo.getZoneById(db, options.zoneId);
  const destination = await repo.getDestinationById(db, zone.destination_id);
  const [{ analyses: ranked, facilities }, snapshots] = await Promise.all([
    analyzeDestination(db, destination, options.staff, now),
    repo.getRecentSnapshots(db, [zone]),
  ]);
  const analyses = await addPlainLanguage(db, destination, ranked, facilities, now);
  return {
    destination: summarize(destination),
    zone: findZone(analyses, (z) => z.zone_id, zone.id),
    history: toHistory(snapshots.get(zone.id) ?? []),
  };
}

export async function getOverview(
  db: DbClient,
  options: { destination: string; staff: boolean; now?: Date }
) {
  const now = options.now ?? new Date();
  const destination = await repo.getDestination(db, options.destination);
  const { analyses: ranked, facilities, prioritized } = await analyzeDestination(db, destination, options.staff, now);
  const analyses = await addPlainLanguage(db, destination, ranked, facilities, now);
  const scored = analyses.filter((z) => z.score !== null);
  const brief = (zone: ZoneAnalysis | undefined) =>
    zone
      ? {
          zone_id: zone.zone_id,
          slug: zone.slug,
          name: zone.name,
          score: zone.score,
          level: zone.level,
          trend: zone.trend,
          plain_language: zone.plain_language,
        }
      : null;
  const levels = { low: 0, moderate: 0, elevated: 0, high: 0, critical: 0 };
  for (const zone of scored) if (zone.level) levels[zone.level] += 1;

  return {
    destination: summarize(destination),
    is_demo: scored.some((z) => z.is_demo),
    average_score:
      scored.length > 0 ? Math.round(scored.reduce((s, z) => s + (z.score ?? 0), 0) / scored.length) : null,
    zones_by_level: levels,
    zones_without_data: analyses.length - scored.length,
    stale_zones: scored.filter((z) => z.freshness === "stale").length,
    busiest_zone: brief(scored[0]),
    calmest_zone: brief(scored.at(-1)),
    weather_alerts: analyses
      .filter((z) => z.weather && z.weather.level !== "none")
      .map((z) => ({ zone_id: z.zone_id, name: z.name, weather: z.weather })),
    ...(options.staff
      ? {
          operations: {
            active_incidents: prioritized.length,
            urgent_incidents: prioritized.filter((p) => p.priority.priority === "urgent").length,
            facilities_total: facilities.length,
            facilities_impaired: facilities.filter(isImpairedFacility).length,
            priority_incidents: prioritized.slice(0, 5).map(({ incident, priority }) => ({
              id: incident.id,
              title: incident.title,
              zone_id: incident.zone_id,
              category: incident.category,
              severity: incident.severity,
              status: incident.status,
              is_demo: incident.is_demo,
              priority,
            })),
          },
        }
      : {}),
  };
}

export async function getRecommendations(
  db: DbClient,
  options: {
    destination: string;
    audience: RecommendationTarget;
    status: RecommendationStatus;
    zone?: string;
    place?: string;
    limit: number;
    now?: Date;
  }
): Promise<{ destination: DestinationSummary; recommendations: IntelligenceRecommendation[] }> {
  const now = options.now ?? new Date();
  const destination = await repo.getDestination(db, options.destination);

  let items: IntelligenceRecommendation[];
  let zoneId: string | undefined;
  if (options.status === "active") {
    const [{ analyses, facilities }, places, stored] = await Promise.all([
      analyzeDestination(db, destination, false, now),
      repo.getPlaces(db, destination.id),
      repo.getStoredRecommendations(db, destination.id, options.audience),
    ]);
    if (options.zone) zoneId = findZone(analyses, (z) => z.zone_id, options.zone).zone_id;
    const input = { destinationId: destination.id, zones: analyses, places, facilities, now };
    const computed =
      options.audience === "tourist"
        ? buildTouristRecommendations(input, { perPlace: options.place ? 5 : 2 })
        : buildAuthorityRecommendations(input);
    items = mergeWithStored(computed, stored);
  } else {
    // Accepted, dismissed and expired rows are a record of past decisions, so nothing is recomputed.
    if (options.zone) {
      zoneId = findZone(await repo.getZones(db, destination.id), (z: Zone) => z.id, options.zone).id;
    }
    const stored = await repo.getStoredRecommendations(db, destination.id, options.audience, options.status);
    items = stored.map(toStoredItem);
  }

  return {
    destination: summarize(destination),
    recommendations: items
      .filter((r) => !zoneId || r.zone_id === zoneId)
      .filter((r) => !options.place || r.source_place_id === options.place)
      .slice(0, options.limit),
  };
}

export type NewSnapshot = Omit<PressureSnapshot, "id" | "created_at">;

export interface ZoneRecalculation {
  result: PressureScoreResult;
  is_demo: boolean;
  previous_score: number | null;
  change: number | null;
  warnings: string[];
  snapshot: NewSnapshot;
}

/**
 * Recalculates a zone from its current incidents and facilities. Visitor and
 * traffic values come from the caller, or carry over from the last snapshot
 * because no live feed exists. This returns a snapshot and does not store it.
 */
export async function recalculateZone(
  db: DbClient,
  options: { zoneId: string; occupancyRatio?: number; trafficIndex?: number; now?: Date }
): Promise<ZoneRecalculation> {
  const now = options.now ?? new Date();
  const zone = await repo.getZoneById(db, options.zoneId);
  const destination = await repo.getDestinationById(db, zone.destination_id);
  const [snapshots, facilities, incidents] = await Promise.all([
    repo.getRecentSnapshots(db, [zone]),
    repo.getFacilities(db, destination.id),
    repo.getActiveIncidents(db, destination.id, zone.id),
  ]);
  const previous = newestFirst(snapshots.get(zone.id) ?? [])[0] ?? null;
  const warnings: string[] = [];

  /** Keeps the original observation time when a value is carried over repeatedly. */
  const resolve = (name: "occupancy" | "traffic", supplied: number | undefined, carried: number | null) => {
    if (supplied !== undefined) {
      return { value: supplied, source: "manual" as DataSourceType, observedAt: now.toISOString() };
    }
    if (!previous || carried === null) {
      warnings.push(`No ${name} value is available, so it was left out of the score.`);
      return { value: null, source: null, observedAt: null };
    }
    const original = previous.signal_breakdown?.[`${name}_observed_at`];
    const observedAt = typeof original === "string" ? original : previous.recorded_at;
    if (classifyFreshness(ageInMinutes(observedAt, now)) === "stale") {
      warnings.push(`The ${name} value was carried over from ${observedAt} and is out of date.`);
    }
    const originalSource = previous.signal_breakdown?.[`${name}_source`];
    return {
      value: carried,
      source: (typeof originalSource === "string" ? originalSource : previous.source) as DataSourceType,
      observedAt,
    };
  };
  const occupancy = resolve("occupancy", options.occupancyRatio, previous?.occupancy_ratio ?? null);
  const traffic = resolve("traffic", options.trafficIndex, previous?.traffic_index ?? null);

  const isDemo =
    destination.is_demo ||
    occupancy.source === "demo" ||
    traffic.source === "demo" ||
    incidents.some((i) => i.is_demo);
  const recordedAt = now.toISOString();
  const incidentLoad = computeIncidentLoad(incidents);
  const facilityStrain = computeFacilityStrain(facilities.filter((f) => f.zone_id === zone.id));
  const calculated = calculatePressureScore({
    zoneId: zone.id,
    occupancyRatio: occupancy.value,
    incidentLoad,
    facilityStrain,
    trafficIndex: traffic.value,
    source: isDemo ? "demo" : "computed",
    recordedAt,
  });

  const oldestInput = [occupancy.observedAt, traffic.observedAt]
    .filter((v): v is string => v !== null)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];
  const confidence: ConfidenceLevel = oldestInput
    ? lowerConfidenceIfStale(calculated.confidence, classifyFreshness(ageInMinutes(oldestInput, now)))
    : calculated.confidence;
  const result = { ...calculated, confidence };

  return {
    result,
    is_demo: isDemo,
    previous_score: previous?.pressure_score ?? null,
    change: previous ? result.score - previous.pressure_score : null,
    warnings,
    snapshot: {
      destination_id: destination.id,
      zone_id: zone.id,
      place_id: null,
      pressure_score: result.score,
      pressure_level: result.level,
      occupancy_ratio: occupancy.value,
      incident_weight: incidentLoad,
      facility_strain: facilityStrain,
      traffic_index: traffic.value,
      signal_breakdown: {
        method: "recalculated",
        formula: result.summaryFormula,
        active_incidents: incidents.length,
        occupancy_source: occupancy.source,
        occupancy_observed_at: occupancy.observedAt,
        traffic_source: traffic.source,
        traffic_observed_at: traffic.observedAt,
      },
      source: result.source,
      confidence,
      is_demo: isDemo,
      recorded_at: recordedAt,
    },
  };
}

/** `adminDb` must be the service role client, since no RLS policy allows snapshot inserts. */
export async function saveSnapshot(adminDb: DbClient, snapshot: NewSnapshot): Promise<PressureSnapshot> {
  const { data, error } = await adminDb.from("pressure_snapshots").insert(snapshot).select("*").single();
  if (error || !data) {
    console.error(`[intelligence] Failed to save snapshot: ${error?.message ?? "no row returned"}`);
    throw new repo.IntelligenceError("INTERNAL_ERROR", "Could not save the pressure snapshot.");
  }
  return data as PressureSnapshot;
}

/** Classifies a stored incident, with duplicates and priority. Staff only. */
export async function assessIncident(db: DbClient, options: { incidentId: string; now?: Date }) {
  const now = options.now ?? new Date();
  const incident = await repo.getIncidentById(db, options.incidentId);
  const zone = await repo.getZoneById(db, incident.zone_id);
  const since = new Date(new Date(incident.created_at).getTime() - 24 * HOUR);
  const [nearby, snapshots] = await Promise.all([
    repo.getRecentIncidents(db, zone.id, since),
    repo.getRecentSnapshots(db, [zone]),
  ]);
  const classification = classifyIncident(incident);
  const possibleDuplicates = findPossibleDuplicateIncidents(incident, nearby);
  return {
    incident_id: incident.id,
    is_demo: incident.is_demo,
    classification,
    possible_duplicates: possibleDuplicates,
    priority: prioritizeIncident(
      { ...incident, severity: classification.severity },
      {
        zoneScore: snapshots.get(zone.id)?.[0]?.pressure_score ?? null,
        duplicateCount: possibleDuplicates.length,
        now,
      }
    ),
  };
}

/** Stores the suggestion only. Staff still decide the actual category and severity. */
export async function saveClassification(
  db: DbClient,
  incidentId: string,
  classification: ReturnType<typeof classifyIncident>
): Promise<void> {
  const { data, error } = await db
    .from("incidents")
    .update({ ai_classification: { ...classification, classified_at: new Date().toISOString() } })
    .eq("id", incidentId)
    .select("id");
  if (error || !data || data.length === 0) {
    console.error(`[intelligence] Failed to save classification: ${error?.message ?? "no row updated"}`);
    throw new repo.IntelligenceError("INTERNAL_ERROR", "Could not save the classification.");
  }
}

export async function getPressureTrends(
  db: DbClient,
  options: { destination: string; zone?: string; hours: number; intervalMinutes: number; now?: Date }
) {
  const now = options.now ?? new Date();
  const destination = await repo.getDestination(db, options.destination);
  const allZones = await repo.getZones(db, destination.id);
  const zones = options.zone ? [findZone(allZones, (z) => z.id, options.zone)] : allZones;
  const from = new Date(now.getTime() - options.hours * HOUR);
  const ids = new Set(zones.map((z) => z.id));
  const snapshots = (await repo.getSnapshotsBetween(db, destination.id, from, now)).filter((s) =>
    ids.has(s.zone_id)
  );
  return {
    destination: summarize(destination),
    from: from.toISOString(),
    to: now.toISOString(),
    interval_minutes: options.intervalMinutes,
    is_demo: snapshots.some((s) => s.is_demo),
    ...buildPressureTrends(zones, snapshots, options.intervalMinutes),
  };
}

export async function getInterventionOutcomes(
  db: DbClient,
  options: { destination: string; zone?: string; days: number; now?: Date }
): Promise<{ destination: DestinationSummary; outcomes: InterventionOutcome[]; insufficient_timing: number }> {
  const now = options.now ?? new Date();
  const destination = await repo.getDestination(db, options.destination);
  const zones = await repo.getZones(db, destination.id);
  const zoneId = options.zone ? findZone(zones, (z) => z.id, options.zone).id : undefined;
  const since = new Date(now.getTime() - options.days * 24 * HOUR);
  const tasks = (await repo.getVerifiedTasks(db, destination.id, since)).filter(
    (t) => !zoneId || t.zone_id === zoneId
  );
  const starts = tasks.flatMap((t) => (t.started_at ? [new Date(t.started_at).getTime()] : []));
  if (starts.length === 0) {
    return { destination: summarize(destination), outcomes: [], insufficient_timing: tasks.length };
  }

  const [snapshots, statuses] = await Promise.all([
    repo.getSnapshotsBetween(db, destination.id, new Date(Math.min(...starts) - 6 * HOUR), now),
    repo.getIncidentStatuses(
      db,
      tasks.flatMap((t) => (t.incident_id ? [t.incident_id] : []))
    ),
  ]);
  const statusById = new Map(statuses.map((s) => [s.id, s.status]));
  const outcomes = tasks
    .map((task) =>
      evaluateIntervention(task, zones, snapshots, statusById.get(task.incident_id ?? "") ?? null)
    )
    .filter((o): o is InterventionOutcome => o !== null);
  return {
    destination: summarize(destination),
    outcomes,
    insufficient_timing: tasks.length - outcomes.length,
  };
}
