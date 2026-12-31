import type { ConfidenceLevel, PressureSnapshot, Zone } from "@/types/database";
import type { Freshness, WeatherAdvisory, ZoneAnalysis, ZoneTrend } from "@/types/intelligence";
import { calculatePressureScore } from "./pressure-engine.ts";

const MINUTE = 60_000;
export const FRESH_MINUTES = 60;
export const STALE_MINUTES = 6 * 60;
/** Score changes smaller than this are treated as noise. */
export const MEANINGFUL_CHANGE = 5;
/** Compare against a reading at least this much older, so a quick recompute is not a "trend". */
const TREND_MIN_GAP_MINUTES = 60;

export function ageInMinutes(recordedAt: string, now: Date): number {
  return Math.max(0, Math.round((now.getTime() - new Date(recordedAt).getTime()) / MINUTE));
}

export function classifyFreshness(ageMinutes: number): Freshness {
  if (ageMinutes <= FRESH_MINUTES) return "fresh";
  return ageMinutes <= STALE_MINUTES ? "aging" : "stale";
}

export function lowerConfidenceIfStale(
  confidence: ConfidenceLevel,
  freshness: Freshness
): ConfidenceLevel {
  if (freshness === "stale") return "low";
  if (freshness === "aging" && confidence === "high") return "medium";
  return confidence;
}

export function newestFirst(snapshots: PressureSnapshot[]): PressureSnapshot[] {
  return [...snapshots].sort(
    (a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
  );
}

export function computeTrend(snapshots: PressureSnapshot[]): ZoneTrend {
  const [latest, ...older] = newestFirst(snapshots);
  const latestTime = latest ? new Date(latest.recorded_at).getTime() : 0;
  const previous = older.find(
    (s) => latestTime - new Date(s.recorded_at).getTime() >= TREND_MIN_GAP_MINUTES * MINUTE
  );
  if (!latest || !previous) return { direction: "unknown", delta: null, compared_to: null };

  const delta = latest.pressure_score - previous.pressure_score;
  const direction =
    delta >= MEANINGFUL_CHANGE ? "rising" : delta <= -MEANINGFUL_CHANGE ? "falling" : "steady";
  return { direction, delta, compared_to: previous.recorded_at };
}

export function analyzeZone(
  zone: Zone,
  snapshots: PressureSnapshot[],
  now: Date,
  weather: WeatherAdvisory | null = null
): ZoneAnalysis {
  const latest = newestFirst(snapshots)[0] ?? null;
  const base = {
    zone_id: zone.id,
    slug: zone.slug,
    name: zone.name,
    zone_type: zone.zone_type,
    center_lat: zone.center_lat,
    center_lng: zone.center_lng,
    recommended_capacity: zone.recommended_capacity,
    rank: null,
    trend: computeTrend(snapshots),
    weather,
  };

  if (!latest) {
    return {
      ...base,
      score: null,
      level: null,
      confidence: "low",
      source: null,
      is_demo: false,
      recorded_at: null,
      age_minutes: null,
      freshness: null,
      factors: [],
      explanation: "No pressure reading is available for this zone yet.",
      formula: null,
      snapshot: null,
    };
  }

  const breakdown = calculatePressureScore({
    zoneId: zone.id,
    occupancyRatio: latest.occupancy_ratio,
    incidentLoad: latest.incident_weight,
    facilityStrain: latest.facility_strain,
    trafficIndex: latest.traffic_index,
    source: latest.source,
    recordedAt: latest.recorded_at,
  });
  const age = ageInMinutes(latest.recorded_at, now);
  const freshness = classifyFreshness(age);
  const topFactors = [...breakdown.factors]
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 2)
    .map((f) => `${f.label.toLowerCase()} (${f.contribution} points)`);

  return {
    ...base,
    score: latest.pressure_score,
    level: latest.pressure_level,
    confidence: lowerConfidenceIfStale(latest.confidence, freshness),
    source: latest.source,
    is_demo: latest.is_demo,
    recorded_at: latest.recorded_at,
    age_minutes: age,
    freshness,
    factors: breakdown.factors,
    explanation:
      `${zone.name} is at ${latest.pressure_score}/100 (${latest.pressure_level})` +
      (topFactors.length > 0 ? `, driven mainly by ${topFactors.join(" and ")}.` : ".") +
      (latest.is_demo ? " Based on simulated demo data." : ""),
    formula: breakdown.summaryFormula,
    snapshot: latest,
  };
}

/** Highest pressure first. Zones without a reading go last and stay unranked. */
export function rankZones(zones: ZoneAnalysis[]): ZoneAnalysis[] {
  return [...zones]
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name))
    .map((zone, index) => ({ ...zone, rank: zone.score === null ? null : index + 1 }));
}
