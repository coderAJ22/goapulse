import type { Facility, Incident } from "@/types/database";
import { calculatePressureScore } from "../pressure-engine.ts";
import { computeFacilityStrain, computeIncidentLoad } from "../signals.ts";

/**
 * Simulated visitors and traffic for the Goa demo. The shapes are invented to be
 * plausible (beaches fill towards sunset, heritage streets around midday). They
 * are not measurements, so every reading is stored as demo data.
 */
interface ZoneProfile {
  /** Visitors / recommended capacity at the busiest hour of an average day. */
  peak: number;
  /** Traffic index when empty, and how much a full zone adds. */
  traffic: [base: number, added: number];
  /** Busy periods: local hour, height (1 = the daily peak) and width in hours. */
  busy: Array<[hour: number, height: number, width: number]>;
}

export const ZONE_PROFILES: Record<string, ZoneProfile> = {
  "north-coast-hub": { peak: 1.22, traffic: [0.3, 0.6], busy: [[11, 0.7, 2.6], [18, 1, 2.8], [22, 0.65, 2]] },
  "panaji-heritage": { peak: 0.72, traffic: [0.28, 0.45], busy: [[11, 1, 2.4], [16.5, 0.85, 2.2]] },
  "chapora-anjuna": { peak: 0.98, traffic: [0.22, 0.65], busy: [[11, 0.45, 2.5], [17.5, 1, 2], [21.5, 0.5, 2]] },
  "south-coast-calm": { peak: 0.42, traffic: [0.1, 0.25], busy: [[10, 0.8, 2.4], [17, 1, 2.2]] },
  "candolim-aguada": { peak: 0.94, traffic: [0.25, 0.5], busy: [[11, 0.75, 2.5], [17.5, 1, 2.4]] },
  "mandrem-arambol": { peak: 0.6, traffic: [0.12, 0.35], busy: [[11, 0.7, 2.6], [17.5, 1, 2.4]] },
  "colva-majorda": { peak: 0.66, traffic: [0.18, 0.4], busy: [[10.5, 0.7, 2.4], [17.5, 1, 2.4]] },
  "mollem-dudhsagar": { peak: 0.86, traffic: [0.1, 0.5], busy: [[11.5, 1, 2.3]] },
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Goa is UTC+5:30 all year. */
export const GOA_OFFSET = 5.5 * HOUR;
/** Sunday first. */
const WEEKDAY = [1.14, 0.88, 0.86, 0.9, 0.94, 1.06, 1.18];
const QUIET = 0.1;

const round2 = (n: number) => Math.round(n * 100) / 100;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function dailyShape(profile: ZoneProfile, hour: number): number {
  const heights = profile.busy.map(([centre, height, width]) => {
    const gap = Math.abs(hour - centre);
    const distance = Math.min(gap, 24 - gap) / width;
    return height * Math.exp(-0.5 * distance * distance);
  });
  return Math.max(QUIET, ...heights);
}

/** Smooth variation between -1 and 1. The periods differ, so it does not visibly repeat. */
function drift(time: number, phase: number): number {
  const wave = (hours: number, shift: number) => Math.sin((2 * Math.PI * time) / (hours * HOUR) + phase * shift);
  return 0.5 * wave(31, 1) + 0.3 * wave(7.3, 2) + 0.2 * wave(0.4, 3);
}

/** Fixed per zone, so the same moment always gives the same reading. */
const phaseOf = (slug: string) => [...slug].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 17;

export function simulateVisitors(slug: string, at: Date): { occupancy: number; traffic: number } | null {
  const profile = ZONE_PROFILES[slug];
  if (!profile) return null;
  const local = at.getTime() + GOA_OFFSET;
  const hour = (local % DAY) / HOUR;
  // The day's factor blends into the next one, so nothing jumps at midnight.
  const day = new Date(local).getUTCDay();
  const blend = clamp01((hour - 20) / 4);
  const weekday = WEEKDAY[day] * (1 - blend) + WEEKDAY[(day + 1) % 7] * blend;
  const phase = phaseOf(slug);
  const fill = dailyShape(profile, hour) * weekday * (1 + 0.08 * drift(at.getTime(), phase));
  const [base, added] = profile.traffic;
  return {
    occupancy: round2(profile.peak * fill),
    traffic: round2(clamp01(base + added * fill + 0.04 * drift(at.getTime(), phase + 5))),
  };
}

/** One pressure reading: simulated visitors and traffic, plus the zone's own incidents and facilities. */
export function simulateReading(
  zone: { id: string; slug: string; destination_id: string },
  incidents: Incident[],
  facilities: Facility[],
  at: Date
) {
  const visitors = simulateVisitors(zone.slug, at);
  if (!visitors) return null;
  const incidentLoad = computeIncidentLoad(incidents);
  const facilityStrain = computeFacilityStrain(facilities);
  const recordedAt = at.toISOString();
  const result = calculatePressureScore({
    zoneId: zone.id,
    occupancyRatio: visitors.occupancy,
    incidentLoad,
    facilityStrain,
    trafficIndex: visitors.traffic,
    source: "demo",
    recordedAt,
  });
  return {
    destination_id: zone.destination_id,
    zone_id: zone.id,
    place_id: null,
    pressure_score: result.score,
    pressure_level: result.level,
    occupancy_ratio: visitors.occupancy,
    incident_weight: incidentLoad,
    facility_strain: facilityStrain,
    traffic_index: visitors.traffic,
    signal_breakdown: {
      note: "Simulated visitors and traffic; incidents and facilities come from the demo records",
      formula: result.summaryFormula,
      active_incidents: incidents.length,
    },
    source: "demo" as const,
    confidence: result.confidence,
    is_demo: true,
    recorded_at: recordedAt,
  };
}

/** Incidents that were open at a past moment, whatever their status is now. */
export function openAt(incidents: Incident[], at: Date): Incident[] {
  const time = at.getTime();
  return incidents
    .filter((i) => {
      if (Date.parse(i.created_at) > time) return false;
      if (i.resolved_at) return Date.parse(i.resolved_at) > time;
      return i.status !== "dismissed" && i.status !== "resolved";
    })
    .map((i) => ({ ...i, status: "reported" as const }));
}
