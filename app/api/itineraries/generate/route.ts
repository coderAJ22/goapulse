import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  enrichPlaces,
  estimateDriveMinutes,
  haversineDistanceKm,
  loadExploreDataset,
} from "@/components/explore/lib/explore-api";
import { generateItinerarySchema } from "@/components/explore/lib/validation";
import type { PressureLevel } from "@/types/database";

export interface GeneratedItineraryStop {
  day: number;
  order: number;
  place_id: string;
  name: string;
  category: string;
  zone_name: string;
  suggested_time: string;
  duration_min: number;
  travel_from_prev_km: number | null;
  travel_from_prev_min: number | null;
  pressure_level: PressureLevel | null;
  pressure_score: number | null;
  note: string;
  activity_hint: string;
  alternative_place_id: string | null;
  alternative_name: string | null;
}

export interface GeneratedItineraryResult {
  title: string;
  destination_id: string;
  destination_name: string;
  duration_days: number;
  budget: string;
  pace: string;
  avoid_high_pressure: boolean;
  generation_mode: "llm" | "deterministic_fallback";
  provenance_note: string;
  source: "demo" | "computed";
  confidence: "low" | "medium";
  stops: GeneratedItineraryStop[];
}

const SLOT_TIMES: Record<"relaxed" | "moderate" | "packed", string[]> = {
  relaxed: ["08:30", "15:30"],
  moderate: ["08:00", "12:00", "16:30"],
  packed: ["07:00", "10:30", "14:00", "17:00"],
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("BAD_REQUEST", "Invalid JSON body.");
  }

  const parsed = generateItinerarySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Check planner inputs.", {
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const input = parsed.data;
  const dataset = await loadExploreDataset(input.destinationSlug);
  const enriched = enrichPlaces(dataset);

  if (enriched.length === 0) {
    return apiError("NOT_FOUND", "No destination places available to plan.");
  }

  const normalizedInterests = input.interests.map((i) => i.toLowerCase());
  const slotsPerDay = SLOT_TIMES[input.pace];
  const targetStopCount = Math.min(
    enriched.length,
    Math.max(2, slotsPerDay.length * input.durationDays)
  );

  // Score candidate fit (interest match + optional low-pressure preference).
  // NOTE: Does NOT compute a new destination pressure score; strictly consumes
  // the existing zone pressure snapshot.
  const ranked = [...enriched].sort((a, b) => {
    const aInterest =
      normalizedInterests.includes(a.category.toLowerCase()) ||
      a.tags.some((t) => normalizedInterests.includes(t.toLowerCase()))
        ? 1
        : 0;
    const bInterest =
      normalizedInterests.includes(b.category.toLowerCase()) ||
      b.tags.some((t) => normalizedInterests.includes(t.toLowerCase()))
        ? 1
        : 0;

    if (bInterest !== aInterest) return bInterest - aInterest;

    if (input.avoidHighPressure) {
      const aScore = a.pressure?.pressure_score ?? 50;
      const bScore = b.pressure?.pressure_score ?? 50;
      if (aScore !== bScore) return aScore - bScore;
    }

    return Number(b.is_alternative_candidate) - Number(a.is_alternative_candidate);
  });

  // Order selected places geographically (nearest neighbor) for realistic routing.
  const selectedPool = ranked.slice(0, targetStopCount);
  const ordered: typeof selectedPool = [];
  const remaining = [...selectedPool];

  let current = remaining.shift();
  while (current) {
    ordered.push(current);
    if (remaining.length === 0) break;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const d = haversineDistanceKm(
        current.lat,
        current.lng,
        remaining[i].lat,
        remaining[i].lng
      );
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    current = remaining.splice(bestIdx, 1)[0];
  }

  const placeById = new Map(enriched.map((p) => [p.id, p]));
  const stops: GeneratedItineraryStop[] = ordered.map((place, index) => {
    const day = Math.floor(index / slotsPerDay.length) + 1;
    const slotIdx = index % slotsPerDay.length;
    const prev = index > 0 ? ordered[index - 1] : null;
    const isSameDay = prev && Math.floor((index - 1) / slotsPerDay.length) + 1 === day;
    const distKm =
      prev && isSameDay
        ? haversineDistanceKm(prev.lat, prev.lng, place.lat, place.lng)
        : null;

    const altRec = place.recommendations.find((r) => r.suggested_place_id);
    const altPlace = altRec?.suggested_place_id
      ? placeById.get(altRec.suggested_place_id)
      : undefined;

    const budgetTip =
      input.budget === "budget"
        ? "Look for public transit stops and free heritage walks."
        : input.budget === "comfort"
          ? "Pre-arrange point-to-point cab drop-off to avoid parking strain."
          : "Pair local cafés with off-peak entry windows.";

    return {
      day,
      order: index + 1,
      place_id: place.id,
      name: place.name,
      category: place.category,
      zone_name: place.zone?.name ?? "Goa zone",
      suggested_time: slotsPerDay[slotIdx],
      duration_min: place.avg_visit_duration_min ?? 90,
      travel_from_prev_km: distKm,
      travel_from_prev_min: distKm !== null ? estimateDriveMinutes(distKm) : null,
      pressure_level: place.pressure?.pressure_level ?? null,
      pressure_score: place.pressure?.pressure_score ?? null,
      note: place.best_visit_window
        ? `Best window: ${place.best_visit_window}. ${budgetTip}`
        : budgetTip,
      activity_hint:
        place.tags.length > 0
          ? `Suggested focus: ${place.tags.slice(0, 3).join(", ")}`
          : "Explore surroundings and local facilities",
      alternative_place_id: altPlace && altPlace.id !== place.id ? altPlace.id : null,
      alternative_name: altPlace && altPlace.id !== place.id ? altPlace.name : null,
    };
  });

  const hasAiKey = Boolean(process.env.AI_PROVIDER_API_KEY);
  const result: GeneratedItineraryResult = {
    title: `${input.durationDays}-Day ${input.avoidHighPressure ? "Balanced" : "Classic"} ${dataset.destination.name} Plan`,
    destination_id: dataset.destination.id,
    destination_name: dataset.destination.name,
    duration_days: input.durationDays,
    budget: input.budget,
    pace: input.pace,
    avoid_high_pressure: input.avoidHighPressure,
    generation_mode: "deterministic_fallback",
    provenance_note: hasAiKey
      ? "Built deterministically from PlacePulse destination data; connect your preferred AI provider endpoint in this route to add narrative summaries without altering zone scores."
      : "No AI_PROVIDER_API_KEY configured — generated deterministically from available Goa destination data and zone pressure snapshots.",
    source: dataset.provenance.source === "demo" ? "demo" : "computed",
    confidence: dataset.provenance.source === "demo" ? "low" : "medium",
    stops,
  };

  return apiSuccess(result, "Itinerary generated", {
    meta: {
      source: dataset.provenance.source === "demo" ? "demo" : "computed",
      confidence: result.confidence,
    },
  });
}
