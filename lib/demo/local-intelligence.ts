import { buildOutlook } from "@/lib/intelligence/outlook";
import {
  buildAuthorityRecommendations,
  buildTouristRecommendations,
  mergeWithStored,
} from "@/lib/intelligence/recommendations";
import { simulateRedirect } from "@/lib/intelligence/redirect";
import { isImpairedFacility } from "@/lib/intelligence/signals";
import { buildPressureTrends, evaluateIntervention } from "@/lib/intelligence/trends";
import { fetchZoneWeather } from "@/lib/intelligence/weather";
import { analyzeZone, rankZones } from "@/lib/intelligence/zone-analysis";
import { findPossibleDuplicateIncidents } from "@/lib/utils/incident-duplicates";
import { prioritizeIncident } from "@/lib/intelligence/incident-classifier";
import type {
  Destination,
  PressureSnapshot,
  RecommendationStatus,
  RecommendationTarget,
  Zone,
} from "@/types/database";
import type {
  InterventionOutcome,
  ZoneAnalysis,
  ZoneOutlookEntry,
} from "@/types/intelligence";
import {
  findLocalDestination,
  getLocalSnapshotsWithLive,
  getLocalStore,
} from "./local-store";

type DestSummary = Pick<Destination, "id" | "slug" | "name" | "timezone" | "is_demo">;
const summarize = ({ id, slug, name, timezone, is_demo }: Destination): DestSummary => ({
  id,
  slug,
  name,
  timezone,
  is_demo,
});

function pickZone(zones: Zone[], ref?: string | null) {
  if (!ref) return null;
  return zones.find((z) => z.slug === ref || z.id === ref.toLowerCase()) ?? null;
}

export async function getLocalAnalyses(
  destinationSlug?: string,
  options: { includeWeather?: boolean; staff?: boolean; now?: Date } = {}
) {
  const now = options.now ?? new Date();
  const store = getLocalStore();
  const destination = findLocalDestination(destinationSlug);
  const zones = store.zones.filter((z) => z.destination_id === destination.id);
  const snapshots = getLocalSnapshotsWithLive(now).filter(
    (s) => s.destination_id === destination.id && s.place_id === null
  );
  const weather = options.includeWeather
    ? await fetchZoneWeather(zones)
    : new Map();

  let analyses: ZoneAnalysis[] = rankZones(
    zones.map((zone) =>
      analyzeZone(
        zone,
        snapshots.filter((s) => s.zone_id === zone.id),
        now,
        weather.get(zone.id) ?? null
      )
    )
  );

  if (options.staff) {
    const activeIncidents = store.incidents.filter(
      (i) =>
        i.destination_id === destination.id &&
        !["resolved", "dismissed"].includes(i.status)
    );
    const scoreByZone = new Map(analyses.map((z) => [z.zone_id, z.score]));
    analyses = analyses.map((z) => {
      const zFac = store.facilities.filter((f) => f.zone_id === z.zone_id);
      const zInc = activeIncidents.filter((i) => i.zone_id === z.zone_id);
      const urgent = zInc.filter(
        (inc) =>
          prioritizeIncident(inc, {
            zoneScore: scoreByZone.get(inc.zone_id) ?? null,
            duplicateCount: findPossibleDuplicateIncidents(inc, activeIncidents)
              .length,
            now,
          }).priority === "urgent"
      ).length;
      return {
        ...z,
        operations: {
          active_incidents: zInc.length,
          urgent_incidents: urgent,
          facilities_total: zFac.length,
          facilities_impaired: zFac.filter(isImpairedFacility).length,
        },
      };
    });
  }

  return { destination, zones, snapshots, analyses, now };
}

export async function getLocalOutlook(options: {
  destination?: string;
  zone?: string;
  includeWeather?: boolean;
  now?: Date;
}) {
  const { destination, zones, snapshots, analyses, now } = await getLocalAnalyses(
    options.destination,
    { includeWeather: options.includeWeather ?? false, now: options.now }
  );
  const filtered = options.zone
    ? analyses.filter((a) => a.slug === options.zone || a.zone_id === options.zone)
    : analyses;

  const entries: ZoneOutlookEntry[] = filtered.map((analysis) => {
    const zoneSnapshots = snapshots.filter((s) => s.zone_id === analysis.zone_id);
    const history = [...zoneSnapshots]
      .sort(
        (a, b) =>
          new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
      )
      .map(({ recorded_at, pressure_score, pressure_level, source, is_demo }) => ({
        recorded_at,
        pressure_score,
        pressure_level,
        source,
        is_demo,
      }));
    return {
      zone: analysis,
      outlook: buildOutlook(analysis.name, zoneSnapshots, now),
      history,
    };
  });

  return {
    destination: summarize(destination),
    is_demo: true,
    generated_at: now.toISOString(),
    zones: entries,
    zoneCount: zones.length,
  };
}

export async function getLocalRedirect(options: {
  destination?: string;
  from: string;
  to: string;
  sharePercent: number;
}) {
  const { destination, analyses } = await getLocalAnalyses(options.destination);
  const fromZone = analyses.find(
    (z) => z.slug === options.from || z.zone_id === options.from
  );
  const toZone = analyses.find(
    (z) => z.slug === options.to || z.zone_id === options.to
  );
  if (!fromZone || !toZone) {
    return { ok: false as const, message: "Selected zone was not found." };
  }
  const result = simulateRedirect(fromZone, toZone, options.sharePercent);
  if (!result.ok) return { ok: false as const, message: result.reason };
  return {
    ok: true as const,
    data: {
      destination: summarize(destination),
      simulation: result.simulation,
    },
  };
}

export async function getLocalRecommendations(options: {
  destination?: string;
  zone?: string;
  place?: string;
  audience: RecommendationTarget;
  status?: RecommendationStatus;
  limit?: number;
}) {
  const store = getLocalStore();
  const { destination, zones, analyses, now } = await getLocalAnalyses(
    options.destination
  );
  const places = store.places.filter((p) => p.destination_id === destination.id);
  const facilities = store.facilities.filter(
    (f) => f.destination_id === destination.id
  );
  const stored = store.recommendations.filter(
    (r) =>
      r.destination_id === destination.id &&
      r.target_audience === options.audience &&
      (!options.status || r.status === options.status)
  );

  const computed =
    options.audience === "authority"
      ? buildAuthorityRecommendations({
          destinationId: destination.id,
          zones: analyses,
          places,
          facilities,
          now,
        })
      : buildTouristRecommendations({
          destinationId: destination.id,
          zones: analyses,
          places,
          facilities,
          now,
        });

  let merged = mergeWithStored(computed, stored);
  const targetZone = pickZone(zones, options.zone);
  if (targetZone) merged = merged.filter((r) => r.zone_id === targetZone.id);
  if (options.place) {
    merged = merged.filter((r) => r.source_place_id === options.place);
  }

  return {
    destination: summarize(destination),
    recommendations: merged.slice(0, options.limit ?? 20),
    is_demo: true,
  };
}

export async function getLocalTrends(options: {
  destination?: string;
  zone?: string;
  hours?: number;
  intervalMinutes?: number;
}) {
  const { destination, zones, snapshots, now } = await getLocalAnalyses(
    options.destination
  );
  const hours = options.hours ?? 24;
  const from = new Date(now.getTime() - hours * 3_600_000);
  const filteredZones = options.zone
    ? zones.filter((z) => z.slug === options.zone || z.id === options.zone)
    : zones;
  const scopedSnapshots: PressureSnapshot[] = snapshots.filter(
    (s) => new Date(s.recorded_at) >= from
  );
  const trends = buildPressureTrends(
    filteredZones,
    scopedSnapshots,
    options.intervalMinutes ?? 60
  );

  return {
    destination: summarize(destination),
    hours,
    interval_minutes: options.intervalMinutes ?? 60,
    is_demo: true,
    ...trends,
  };
}

export async function getLocalInterventions(options: {
  destination?: string;
  zone?: string;
  days?: number;
}) {
  const store = getLocalStore();
  const { destination, zones, snapshots } = await getLocalAnalyses(
    options.destination
  );
  const targetZone = pickZone(zones, options.zone);
  const verifiedTasks = store.tasks.filter(
    (t) =>
      t.destination_id === destination.id &&
      t.status === "verified" &&
      (!targetZone || t.zone_id === targetZone.id)
  );
  const outcomes = verifiedTasks
    .map((task) => {
      const incident = store.incidents.find((i) => i.id === task.incident_id);
      return evaluateIntervention(
        task,
        zones,
        snapshots,
        incident?.status ?? null
      );
    })
    .filter((o): o is InterventionOutcome => o !== null);

  return {
    destination: summarize(destination),
    is_demo: true,
    outcomes,
  };
}
