import type { PressureLevel, PressureSnapshot } from "@/types/database";
import type { OutlookCrossing, TrendDirection, ZoneOutlook } from "@/types/intelligence";
import { classifyPressureLevel } from "./pressure-engine.ts";
import { ageInMinutes, classifyFreshness, MEANINGFUL_CHANGE, newestFirst } from "./zone-analysis.ts";

/**
 * Short-term outlook: continues the change between the last two readings.
 * Deliberately simple so staff can check it by hand. It knows nothing about
 * time of day, events or weather.
 */
export const OUTLOOK_HOURS = 3;
/** Level changes further away than this are not reported. */
const CROSSING_LIMIT_HOURS = 6;
const LOOKBACK_HOURS = 12;
const MIN_GAP_HOURS = 1;
const MIN_READINGS = 3;
const HOUR = 3_600_000;

export const OUTLOOK_CAVEAT =
  "Rough estimate that continues the latest change in a few readings. It does not account for time of day, events or weather.";

/** Lowest score of each level, matching classifyPressureLevel. */
const LEVEL_STARTS: Array<[PressureLevel, number]> = [
  ["low", 0],
  ["moderate", 30],
  ["elevated", 50],
  ["high", 70],
  ["critical", 85],
];

const time = (s: PressureSnapshot) => new Date(s.recorded_at).getTime();
const clampScore = (n: number) => Math.round(Math.max(0, Math.min(100, n)));

/** Newest first, at least an hour apart, so a quick recalculation is not read as a steep trend. */
function spacedReadings(snapshots: PressureSnapshot[]): PressureSnapshot[] {
  const kept: PressureSnapshot[] = [];
  for (const snapshot of newestFirst(snapshots)) {
    if (kept.length > 0) {
      if (time(kept[0]) - time(snapshot) > LOOKBACK_HOURS * HOUR) break;
      if (time(kept[kept.length - 1]) - time(snapshot) < MIN_GAP_HOURS * HOUR) continue;
    }
    kept.push(snapshot);
  }
  return kept;
}

/** Hours are counted from now, so the age of the latest reading is taken off. */
function findCrossing(score: number, perHour: number, ageHours: number): OutlookCrossing | null {
  const current = LEVEL_STARTS.findIndex(([level]) => level === classifyPressureLevel(score));
  const up = perHour > 0;
  const next = LEVEL_STARTS[up ? current + 1 : current - 1];
  if (!next || perHour === 0) return null;
  // Scores are whole numbers, so leaving a level means reaching one below its start.
  const target = up ? next[1] : LEVEL_STARTS[current][1] - 1;
  const inHours = Math.max(0, (target - score) / perHour - ageHours);
  if (inHours > CROSSING_LIMIT_HOURS) return null;
  return { level: next[0], direction: up ? "up" : "down", in_hours: Math.round(inHours * 2) / 2 };
}

const formatHours = (hours: number) =>
  hours < 1 ? "within the hour" : `in about ${hours} ${hours === 1 ? "hour" : "hours"}`;

export function buildOutlook(zoneName: string, snapshots: PressureSnapshot[], now: Date): ZoneOutlook {
  const readings = spacedReadings(snapshots);
  const latest = readings[0];
  const base = {
    horizon_hours: OUTLOOK_HOURS,
    readings_used: readings.length,
    confidence: "low" as const,
    is_demo: readings.some((r) => r.is_demo),
    caveat: OUTLOOK_CAVEAT,
  };
  const unavailable = (status: "insufficient_data" | "stale_data", summary: string): ZoneOutlook => ({
    ...base,
    status,
    direction: "unknown",
    change_per_hour: null,
    projected_score: null,
    projected_level: null,
    range: null,
    crossing: null,
    summary,
  });

  if (latest && classifyFreshness(ageInMinutes(latest.recorded_at, now)) === "stale") {
    return unavailable("stale_data", `The latest reading for ${zoneName} is too old for an outlook.`);
  }
  if (!latest || readings.length < MIN_READINGS) {
    return unavailable("insufficient_data", `${zoneName} needs at least ${MIN_READINGS} recent readings for an outlook.`);
  }

  const slopes = readings
    .slice(0, -1)
    .map((r, i) => (r.pressure_score - readings[i + 1].pressure_score) / ((time(r) - time(readings[i + 1])) / HOUR));
  const delta = latest.pressure_score - readings[1].pressure_score;
  const direction: TrendDirection =
    delta >= MEANINGFUL_CHANGE ? "rising" : delta <= -MEANINGFUL_CHANGE ? "falling" : "steady";
  // Small changes are noise elsewhere in the engine, so they are not projected here either.
  const perHour = direction === "steady" ? 0 : slopes[0];

  const score = latest.pressure_score;
  const ageHours = Math.max(0, (now.getTime() - time(latest)) / HOUR);
  const reach = OUTLOOK_HOURS + ageHours;
  const projected = clampScore(score + perHour * reach);
  const range = {
    low: clampScore(score + Math.min(perHour, ...slopes) * reach),
    high: clampScore(score + Math.max(perHour, ...slopes) * reach),
  };
  const crossing = findCrossing(score, perHour, ageHours);

  const summary = crossing
    ? crossing.direction === "up"
      ? `Could reach ${crossing.level} ${formatHours(crossing.in_hours)} if the rise continues.`
      : `Could ease to ${crossing.level} ${formatHours(crossing.in_hours)} if the fall continues.`
    : direction === "steady"
      ? `Little recent change; likely to stay near ${projected}.`
      : `${direction === "rising" ? "Rising" : "Falling"} towards ${projected} in ${OUTLOOK_HOURS} hours, with no change of level expected within ${CROSSING_LIMIT_HOURS} hours.`;

  return {
    ...base,
    status: "estimated",
    direction,
    change_per_hour: Math.round(perHour * 10) / 10,
    projected_score: projected,
    projected_level: classifyPressureLevel(projected),
    range,
    crossing,
    summary,
  };
}
