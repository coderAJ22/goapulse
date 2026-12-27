import type { Facility, Incident, IncidentSeverity } from "@/types/database";
import { findPossibleDuplicateIncidents } from "../utils/incident-duplicates.ts";

/**
 * Turns raw incidents and facilities into the 0-1 signals used by the pressure
 * engine. The weights are prototype assumptions, not calibrated values.
 */
const SEVERITY_POINTS: Record<IncidentSeverity, number> = {
  low: 1,
  medium: 3,
  high: 5,
  critical: 8,
};

/** Higher means more incidents are needed before the signal saturates. */
const INCIDENT_SATURATION = 8.5;

/** Stricter than the advisory matcher, because a match here lowers the load. */
const SAME_EVENT_MIN_SCORE = 0.6;

export function isActiveIncident(incident: Pick<Incident, "status">): boolean {
  return incident.status !== "resolved" && incident.status !== "dismissed";
}

/** Active incidents with repeat reports of one event collapsed to the most severe. */
export function distinctActiveIncidents(incidents: Incident[]): Incident[] {
  const kept: Incident[] = [];
  const bySeverity = incidents
    .filter(isActiveIncident)
    .sort((a, b) => SEVERITY_POINTS[b.severity] - SEVERITY_POINTS[a.severity]);

  for (const incident of bySeverity) {
    const sameCategory = kept.filter((k) => k.category === incident.category);
    const matches = findPossibleDuplicateIncidents(incident, sameCategory, {
      minScore: SAME_EVENT_MIN_SCORE,
    });
    if (matches.length === 0) kept.push(incident);
  }
  return kept;
}

/** 0 with no active incidents, approaching 1 as severity-weighted load grows. */
export function computeIncidentLoad(incidents: Incident[]): number {
  const points = distinctActiveIncidents(incidents).reduce(
    (sum, incident) => sum + SEVERITY_POINTS[incident.severity],
    0
  );
  return Math.round((1 - Math.exp(-points / INCIDENT_SATURATION)) * 1000) / 1000;
}

export function isImpairedFacility(facility: Pick<Facility, "status">): boolean {
  return facility.status === "degraded" || facility.status === "offline";
}

/**
 * Degraded or offline facilities as a share of those with a known status.
 * Null (signal missing) when nothing is known, rather than a false zero.
 */
export function computeFacilityStrain(facilities: Facility[]): number | null {
  const known = facilities.filter((f) => f.status !== "unknown");
  if (known.length === 0) return null;
  return Math.round((known.filter(isImpairedFacility).length / known.length) * 1000) / 1000;
}
