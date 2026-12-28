import type {
  RedirectSimulation,
  RedirectZoneEffect,
  RedirectZoneState,
  ZoneAnalysis,
} from "@/types/intelligence";
import { BUSY_SCORE, distanceKm } from "./alternatives.ts";
import { calculatePressureScore, classifyPressureLevel } from "./pressure-engine.ts";
import { MEANINGFUL_CHANGE } from "./zone-analysis.ts";

/**
 * "What if we move some visitors from A to B?" Pure and side-effect free, so the
 * page can run it in the browser and the API can run it on the server.
 */
export const MAX_SHARE_PERCENT = 50;

export const REDIRECT_CAVEAT =
  "Scenario, not a prediction. Only visitor numbers change; incidents, facilities and traffic are held at their latest values, and everyone redirected is assumed to go.";

export type RedirectOutcome =
  | { ok: true; simulation: RedirectSimulation }
  | { ok: false; reason: string };

interface Baseline {
  zone: ZoneAnalysis;
  score: number;
  capacity: number;
  ratio: number;
}

function toBaseline(zone: ZoneAnalysis): Baseline | null {
  const ratio = zone.snapshot?.occupancy_ratio ?? null;
  if (zone.score === null || ratio === null || !zone.recommended_capacity) return null;
  return { zone, score: zone.score, capacity: zone.recommended_capacity, ratio };
}

function formulaTotal(zone: ZoneAnalysis, ratio: number): number {
  const { factors } = calculatePressureScore({
    zoneId: zone.zone_id,
    occupancyRatio: ratio,
    incidentLoad: zone.snapshot?.incident_weight ?? null,
    facilityStrain: zone.snapshot?.facility_strain ?? null,
    trafficIndex: zone.snapshot?.traffic_index ?? null,
    source: "computed",
    recordedAt: zone.recorded_at ?? "",
  });
  return factors.reduce((sum, f) => sum + f.contribution, 0);
}

function applyVisitors(base: Baseline, visitorChange: number): RedirectZoneEffect {
  const afterRatio = Math.max(0, base.ratio + visitorChange / base.capacity);
  // The change is applied to the stored score, so "before" always matches the rest of the app.
  const shift = formulaTotal(base.zone, afterRatio) - formulaTotal(base.zone, base.ratio);
  const afterScore = Math.round(Math.max(0, Math.min(100, base.score + shift)));
  const state = (score: number, ratio: number): RedirectZoneState => ({
    score,
    level: classifyPressureLevel(score),
    visitors: Math.round(ratio * base.capacity),
    occupancy_ratio: Math.round(ratio * 1000) / 1000,
  });
  return {
    zone_id: base.zone.zone_id,
    slug: base.zone.slug,
    name: base.zone.name,
    before: state(base.score, base.ratio),
    after: state(afterScore, afterRatio),
    change: afterScore - base.score,
  };
}

function overloadReasons({ name, before, after }: RedirectZoneEffect): string[] {
  const reasons: string[] = [];
  if (after.occupancy_ratio > 1) {
    reasons.push(`${name} would be at ${Math.round(after.occupancy_ratio * 100)}% of its recommended capacity.`);
  }
  if (after.score >= BUSY_SCORE && after.occupancy_ratio > before.occupancy_ratio) {
    reasons.push(`${name} would be at ${after.score}/100 (${after.level}), too busy to be a calm alternative.`);
  }
  return reasons;
}

export function simulateRedirect(from: ZoneAnalysis, to: ZoneAnalysis, sharePercent: number): RedirectOutcome {
  if (from.zone_id === to.zone_id) return { ok: false, reason: "Choose two different zones." };
  if (!Number.isFinite(sharePercent) || sharePercent < 1 || sharePercent > MAX_SHARE_PERCENT) {
    return { ok: false, reason: `The share must be between 1% and ${MAX_SHARE_PERCENT}%.` };
  }
  const source = toBaseline(from);
  const target = toBaseline(to);
  if (!source || !target) {
    const missing = source ? to.name : from.name;
    return { ok: false, reason: `${missing} has no visitor reading or recommended capacity to simulate with.` };
  }

  const visitorsAt = (percent: number) => (source.ratio * source.capacity * percent) / 100;
  const moved = visitorsAt(sharePercent);
  const fromEffect = applyVisitors(source, -moved);
  const toEffect = applyVisitors(target, moved);
  const overload = overloadReasons(toEffect);

  let maxSafe = 0;
  while (
    maxSafe < MAX_SHARE_PERCENT &&
    overloadReasons(applyVisitors(target, visitorsAt(maxSafe + 1))).length === 0
  ) {
    maxSafe += 1;
  }

  const warnings = [...overload];
  if (source.ratio > 1.5) {
    warnings.push(`${from.name} is above 150% of capacity, where the visitor signal is capped, so its relief is understated.`);
  }
  for (const zone of [from, to]) {
    if (zone.freshness === "stale") warnings.push(`The latest reading for ${zone.name} is over 6 hours old.`);
  }

  const verdict =
    overload.length > 0 ? "shifts_problem" : fromEffect.change > -MEANINGFUL_CHANGE ? "small_effect" : "helps";
  const summary = {
    helps: `${from.name} drops ${-fromEffect.change} points and ${to.name} stays within its limits.`,
    small_effect: `${from.name} changes by less than ${MEANINGFUL_CHANGE} points, which is too small to count as a clear improvement.`,
    shifts_problem: `This moves the problem: ${to.name} would become too busy.`,
  }[verdict];

  return {
    ok: true,
    simulation: {
      share_percent: sharePercent,
      visitors_moved: Math.round(moved),
      from: fromEffect,
      to: toEffect,
      distance_km: distanceKm(
        { lat: from.center_lat, lng: from.center_lng },
        { lat: to.center_lat, lng: to.center_lng }
      ),
      verdict,
      summary,
      warnings,
      max_safe_percent: maxSafe,
      is_demo: from.is_demo || to.is_demo,
      persisted: false,
      caveat: REDIRECT_CAVEAT,
    },
  };
}
