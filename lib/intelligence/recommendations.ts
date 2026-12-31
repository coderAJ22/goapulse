import type { ConfidenceLevel, Facility, Place, Recommendation } from "@/types/database";
import type { IntelligenceRecommendation, ZoneAnalysis } from "@/types/intelligence";
import { BUSY_SCORE, findAlternatives } from "./alternatives.ts";
import { isImpairedFacility } from "./signals.ts";

const clampScore = (n: number) => Math.round(Math.max(0, Math.min(100, n)));

function weakest(...levels: ConfidenceLevel[]): ConfidenceLevel {
  if (levels.includes("low")) return "low";
  return levels.includes("medium") ? "medium" : "high";
}

type Draft = Pick<
  IntelligenceRecommendation,
  "zone_id" | "target_audience" | "recommendation_type" | "title" | "rationale" | "priority_score"
> &
  Partial<
    Pick<
      IntelligenceRecommendation,
      "source_place_id" | "suggested_place_id" | "reasons" | "distance_km" | "suitability" | "confidence"
    >
  >;

/** Computed rows get a readable synthetic id until they match a stored row. */
function build(zone: ZoneAnalysis, destinationId: string, now: Date, draft: Draft): IntelligenceRecommendation {
  const timestamp = now.toISOString();
  const key = [
    draft.recommendation_type,
    zone.slug,
    draft.source_place_id ?? "zone",
    draft.suggested_place_id ?? "none",
  ].join(":");
  return {
    id: `computed:${key}`,
    destination_id: destinationId,
    source_place_id: null,
    suggested_place_id: null,
    ai_summary: null,
    status: "active",
    source: zone.is_demo ? "demo" : "computed",
    confidence: zone.confidence,
    is_demo: zone.is_demo,
    valid_from: timestamp,
    valid_until: null,
    created_at: timestamp,
    updated_at: timestamp,
    is_persisted: false,
    reasons: [],
    distance_km: null,
    suitability: null,
    ...draft,
  };
}

interface RecommendationInput {
  destinationId: string;
  zones: ZoneAnalysis[];
  places: Place[];
  facilities: Facility[];
  now: Date;
}

export function buildTouristRecommendations(
  input: RecommendationInput,
  options: { perPlace?: number } = {}
): IntelligenceRecommendation[] {
  const { zones, places, facilities, destinationId, now } = input;
  const zoneById = new Map(zones.map((z) => [z.zone_id, z]));
  const output: IntelligenceRecommendation[] = [];

  for (const place of places) {
    const zone = zoneById.get(place.zone_id);
    if (!zone || zone.score === null || zone.score < BUSY_SCORE) continue;

    for (const match of findAlternatives(place, places, zones, facilities, { limit: options.perPlace ?? 2 })) {
      const other = match.suggested_zone;
      output.push({
        ...build(zone, destinationId, now, {
          zone_id: zone.zone_id,
          target_audience: "tourist",
          recommendation_type: "alternative_place",
          title: `Consider ${match.suggested.name} instead of ${place.name}`,
          rationale: `${match.reasons.join(". ")}.`,
          priority_score: match.score,
          source_place_id: place.id,
          suggested_place_id: match.suggested.id,
          reasons: match.reasons,
          distance_km: match.distance_km,
          suitability: match.suitability,
          confidence: weakest(zone.confidence, other.confidence),
        }),
        is_demo: zone.is_demo || other.is_demo,
        source: zone.is_demo || other.is_demo ? "demo" : "computed",
      });
    }

    if (place.best_visit_window) {
      const reasons = [
        `${zone.name} is at ${zone.score}/100 now`,
        `Listed best time to visit: ${place.best_visit_window}`,
      ];
      output.push(
        build(zone, destinationId, now, {
          zone_id: zone.zone_id,
          target_audience: "tourist",
          recommendation_type: "visit_timing",
          title: `Best time for ${place.name}: ${place.best_visit_window}`,
          rationale: `${reasons.join(". ")}.`,
          priority_score: clampScore(zone.score * 0.7),
          source_place_id: place.id,
          reasons,
        })
      );
    }
  }
  return byPriority(output);
}

export function buildAuthorityRecommendations(input: RecommendationInput): IntelligenceRecommendation[] {
  const { zones, facilities, destinationId, now } = input;
  const output: IntelligenceRecommendation[] = [];

  for (const zone of zones) {
    const { score, snapshot } = zone;
    if (score === null || !snapshot) continue;
    const add = (
      type: Draft["recommendation_type"],
      title: string,
      reasons: string[],
      priority: number
    ) =>
      output.push(
        build(zone, destinationId, now, {
          zone_id: zone.zone_id,
          target_audience: "authority",
          recommendation_type: type,
          title,
          rationale: `${reasons.join(". ")}.`,
          priority_score: clampScore(priority),
          reasons,
        })
      );
    const level = `Zone pressure is ${score}/100 (${zone.level})`;

    if (zone.level === "critical") {
      add("alert", `Critical pressure in ${zone.name}`, [level, "Consider limiting new arrivals until it eases"], 100);
    }
    const occupancy = snapshot.occupancy_ratio;
    if (occupancy !== null && occupancy >= 1) {
      add(
        "resource_deployment",
        `Deploy crowd and waste crews in ${zone.name}`,
        [level, `Estimated visitors are at ${Math.round(occupancy * 100)}% of recommended capacity`],
        score + 10
      );
    }
    const traffic = snapshot.traffic_index;
    if (traffic !== null && traffic >= 0.7 && score >= BUSY_SCORE) {
      add(
        "traffic_control",
        `Manage access roads into ${zone.name}`,
        [level, `Traffic index is ${Math.round(traffic * 100)}/100`],
        score + 5
      );
    }
    const impaired = facilities.filter((f) => f.zone_id === zone.zone_id && isImpairedFacility(f));
    if (impaired.length > 0) {
      const anyOffline = impaired.some((f) => f.status === "offline");
      add(
        "facility_action",
        `Restore ${impaired.length === 1 ? impaired[0].name : `${impaired.length} facilities`} in ${zone.name}`,
        [level, ...impaired.map((f) => `${f.name} is ${f.status}`)],
        30 + score * 0.5 + (anyOffline ? 15 : 0)
      );
    }
    if (zone.weather?.level === "warning") {
      add("alert", `Weather warning for ${zone.name}`, [zone.weather.summary, level], 80);
    }
  }
  return byPriority(output);
}

function byPriority(items: IntelligenceRecommendation[]): IntelligenceRecommendation[] {
  return items.sort((a, b) => b.priority_score - a.priority_score || a.id.localeCompare(b.id));
}

const matchKey = (r: Recommendation) =>
  [
    r.target_audience,
    r.recommendation_type,
    r.zone_id,
    r.source_place_id ?? "",
    r.recommendation_type === "alternative_place" ? (r.suggested_place_id ?? "") : "",
  ].join("|");

const toStoredItem = (row: Recommendation): IntelligenceRecommendation => ({
  ...row,
  is_persisted: true,
  reasons: [row.rationale],
  distance_km: null,
  suitability: null,
});

/**
 * Combines fresh results with stored rows:
 * - a matching active row lends its id, so tasks can reference it;
 * - a matching accepted or dismissed row hides the suggestion, respecting the staff decision;
 * - other stored rows appear only if a person wrote them, since old computed text goes stale.
 */
export function mergeWithStored(
  computed: IntelligenceRecommendation[],
  stored: Recommendation[]
): IntelligenceRecommendation[] {
  const storedByKey = new Map<string, Recommendation>();
  for (const row of stored) {
    const existing = storedByKey.get(matchKey(row));
    if (!existing || new Date(row.updated_at) > new Date(existing.updated_at)) {
      storedByKey.set(matchKey(row), row);
    }
  }

  const merged: IntelligenceRecommendation[] = [];
  const usedIds = new Set<string>();
  for (const item of computed) {
    const row = storedByKey.get(matchKey(item));
    if (row && !usedIds.has(row.id)) {
      if (row.status === "accepted" || row.status === "dismissed") continue;
      if (row.status === "active") {
        usedIds.add(row.id);
        merged.push({ ...item, id: row.id, is_persisted: true, created_at: row.created_at });
        continue;
      }
    }
    merged.push(item);
  }
  for (const row of stored) {
    if (row.source === "manual" && row.status === "active" && !usedIds.has(row.id)) {
      merged.push(toStoredItem(row));
    }
  }
  return byPriority(merged);
}

export { toStoredItem };
