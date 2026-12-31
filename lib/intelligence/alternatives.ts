import type { Facility, Place } from "@/types/database";
import type { SuitabilityBreakdown, ZoneAnalysis } from "@/types/intelligence";
import { isImpairedFacility } from "./signals.ts";

/** Prototype assumptions. They add up to 1. */
export const SUITABILITY_WEIGHTS = {
  pressure_relief: 0.4,
  similarity: 0.25,
  proximity: 0.2,
  facilities: 0.15,
} as const;

/** Suggest alternatives once a place's zone is at least "elevated". */
export const BUSY_SCORE = 50;
/** A suggestion must be at least this much calmer. */
const MIN_RELIEF = 10;
const FULL_RELIEF = 60;
const MAX_DISTANCE_KM = 80;

export interface AlternativeMatch {
  source: Place;
  suggested: Place;
  source_zone: ZoneAnalysis;
  suggested_zone: ZoneAnalysis;
  score: number;
  distance_km: number;
  suitability: SuitabilityBreakdown;
  reasons: string[];
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Straight-line distance, not road distance. */
export function distanceKm(
  a: Pick<Place, "lat" | "lng">,
  b: Pick<Place, "lat" | "lng">
): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

function similarity(a: Place, b: Place): number {
  const shared = a.tags.filter((tag) => b.tags.includes(tag)).length;
  const union = new Set([...a.tags, ...b.tags]).size;
  return (a.category === b.category ? 0.6 : 0) + 0.4 * (union === 0 ? 0 : shared / union);
}

/**
 * Ranks calmer places for one busy place. Only places flagged
 * `is_alternative_candidate` qualify, and never in a zone that is itself busy,
 * so visitors are not pushed from one crowded area to another.
 */
export function findAlternatives(
  source: Place,
  places: Place[],
  zones: ZoneAnalysis[],
  facilities: Facility[],
  options: { limit?: number; onlyWhenBusy?: boolean } = {}
): AlternativeMatch[] {
  const zoneById = new Map(zones.map((z) => [z.zone_id, z]));
  const sourceZone = zoneById.get(source.zone_id);
  if (!sourceZone || sourceZone.score === null) return [];
  if ((options.onlyWhenBusy ?? true) && sourceZone.score < BUSY_SCORE) return [];

  const matches: AlternativeMatch[] = [];
  for (const candidate of places) {
    if (candidate.id === source.id || candidate.zone_id === source.zone_id) continue;
    if (!candidate.is_active || !candidate.is_alternative_candidate) continue;

    const zone = zoneById.get(candidate.zone_id);
    if (!zone || zone.score === null || zone.score >= BUSY_SCORE) continue;
    const relief = sourceZone.score - zone.score;
    if (relief < MIN_RELIEF) continue;
    const distance = distanceKm(source, candidate);
    if (distance > MAX_DISTANCE_KM) continue;

    const known = facilities.filter((f) => f.place_id === candidate.id && f.status !== "unknown");
    const working = known.filter((f) => !isImpairedFacility(f)).length;
    const suitability: SuitabilityBreakdown = {
      pressure_relief: round2(clamp01(relief / FULL_RELIEF)),
      similarity: round2(similarity(source, candidate)),
      proximity: round2(clamp01(1 - distance / MAX_DISTANCE_KM)),
      facilities: known.length === 0 ? 0 : round2(working / known.length),
    };
    const total = (Object.keys(SUITABILITY_WEIGHTS) as Array<keyof SuitabilityBreakdown>).reduce(
      (sum, key) => sum + suitability[key] * SUITABILITY_WEIGHTS[key],
      0
    );

    const reasons = [
      `${zone.name} is at ${zone.score}/100, ${relief} points below ${sourceZone.name}`,
      source.category === candidate.category
        ? `Also a ${candidate.category} destination`
        : `A different kind of visit (${candidate.category})`,
      `About ${distance} km away in a straight line`,
      known.length === 0
        ? "No facility information available"
        : `${working} of ${known.length} listed facilities working`,
    ];
    if (zone.weather && zone.weather.level !== "none") {
      reasons.push(`Weather note: ${zone.weather.summary}`);
    }

    matches.push({
      source,
      suggested: candidate,
      source_zone: sourceZone,
      suggested_zone: zone,
      score: Math.round(total * 100),
      distance_km: distance,
      suitability,
      reasons,
    });
  }

  return matches
    .sort((a, b) => b.score - a.score || a.distance_km - b.distance_km)
    .slice(0, options.limit ?? 3);
}
