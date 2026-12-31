import type { PressureSnapshot } from "@/types/database";
import { calculatePressureScore } from "../pressure-engine.ts";

export type SeedReading = Pick<
  PressureSnapshot,
  "zone_id" | "occupancy_ratio" | "incident_weight" | "facility_strain" | "traffic_index"
>;

/** Largest change from the seeded value. Keeps each zone recognisable during a demo. */
export const VISITOR_SWING = 0.12;
export const TRAFFIC_SWING = 0.08;

const MINUTE = 60_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Moves smoothly between -1 and 1. The two periods differ so it does not visibly loop. */
function drift(now: Date, phase: number): number {
  const minutes = now.getTime() / MINUTE;
  return 0.7 * Math.sin((2 * Math.PI * minutes) / 24 + phase) + 0.3 * Math.sin((2 * Math.PI * minutes) / 7 + phase * 2);
}

/**
 * Simulated current reading: visitors and traffic move around their seeded
 * values. Incidents and facilities stay put, because their rows do not change.
 */
export function liveReading(seed: SeedReading, zoneIndex: number, now: Date) {
  const phase = zoneIndex * 1.7;
  const occupancy =
    seed.occupancy_ratio === null ? null : round2(seed.occupancy_ratio * (1 + VISITOR_SWING * drift(now, phase)));
  const traffic =
    seed.traffic_index === null
      ? null
      : round2(Math.max(0, Math.min(1, seed.traffic_index + TRAFFIC_SWING * drift(now, phase + 0.5))));
  const recordedAt = now.toISOString();
  const result = calculatePressureScore({
    zoneId: seed.zone_id,
    occupancyRatio: occupancy,
    incidentLoad: seed.incident_weight,
    facilityStrain: seed.facility_strain,
    trafficIndex: traffic,
    source: "demo",
    recordedAt,
  });
  return {
    pressure_score: result.score,
    pressure_level: result.level,
    occupancy_ratio: occupancy,
    incident_weight: seed.incident_weight,
    facility_strain: seed.facility_strain,
    traffic_index: traffic,
    signal_breakdown: { note: "Simulated live demo reading", formula: result.summaryFormula },
    source: "demo" as const,
    confidence: result.confidence,
    is_demo: true,
    recorded_at: recordedAt,
  };
}
