import type { PressureLevel, PressureSnapshot } from "@/types/database";
import type {
  PlainSignal,
  RedirectSimulation,
  RedirectZoneEffect,
  UsualComparison,
  ZoneAnalysis,
  ZoneOutlook,
  ZonePlainLanguage,
} from "@/types/intelligence";
import { BUSY_SCORE, type AlternativeMatch } from "./alternatives.ts";
import { MEANINGFUL_CHANGE } from "./zone-analysis.ts";

/**
 * Everyday wording for numbers calculated elsewhere. Nothing here changes a
 * score. The text is fixed rules, not AI, and is safe to use in the browser.
 */

/** Rules of thumb for illustration. None of them is measured. */
export const PEOPLE_PER_BUS = 50;
const ROAD_FACTOR = 1.4;
const DRIVE_KMH = 35;

export const PLAIN_LANGUAGE_NOTE =
  "Comparisons are illustrations of the score, and travel times are rough rules of thumb, not measurements.";

const MOMENTS: Record<PressureLevel, { name: string; headline: string }> = {
  low: { name: "quiet weekday morning beach walk", headline: "Quiet, with plenty of room" },
  moderate: { name: "comfortable Saturday café", headline: "Comfortable, with some company" },
  elevated: { name: "busy weekend flea market", headline: "Busy, so expect some waiting" },
  high: { name: "packed sunset viewpoint", headline: "Crowded, so expect queues" },
  critical: { name: "festival-night gridlock", headline: "Overwhelmed, so best avoided for now" },
};
const LEVELS: PressureLevel[] = ["low", "moderate", "elevated", "high", "critical"];

const isNumber = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const average = (values: number[]) => values.reduce((sum, n) => sum + n, 0) / values.length;

export const describeMoment = (level: PressureLevel): string => MOMENTS[level].name;
export const describeAnalogy = (level: PressureLevel): string =>
  level === "critical" ? `Like ${MOMENTS[level].name}` : `Like a ${MOMENTS[level].name}`;

/** The score mixes crowds with problems, so the headline says so when the two disagree. */
function describeHeadline(level: PressureLevel, occupancy: number | null | undefined): string {
  if (isNumber(occupancy)) {
    const strained = LEVELS.indexOf(level) >= LEVELS.indexOf("elevated");
    if (strained && occupancy < 0.7) return "Not packed, but under strain from problems or traffic";
    if (!strained && occupancy >= 0.9) return "Full, but running smoothly";
  }
  return MOMENTS[level].headline;
}

/** A share such as 0.6 as a small fraction: [3, 5]. */
export function toSimpleFraction(share: number): [number, number] | null {
  if (!isNumber(share) || share <= 0) return null;
  if (share > 0.975) return [1, 1];
  const oneIn = Math.round(1 / share);
  if (oneIn >= 2 && Math.abs(1 / oneIn - share) <= 0.02) return [1, oneIn];
  for (const parts of [3, 4, 5, 10, 20]) {
    const count = Math.round(share * parts);
    if (count > 0 && count < parts && Math.abs(count / parts - share) <= 0.025) return [count, parts];
  }
  return [1, 1];
}

export function describeShare(percent: number): string {
  const fraction = toSimpleFraction(percent / 100);
  if (!fraction) return "no visitors";
  return fraction[1] === 1 ? "nearly all visitors" : `~${fraction[0]} in ${fraction[1]} visitors`;
}

/* Signals */

/** People for every 10 recommended places. */
export function toSeats(ratio: number | null | undefined): number | null {
  return isNumber(ratio) ? Math.max(0, Math.round(ratio * 10)) : null;
}

export function describeOccupancy(ratio: number | null | undefined): string | null {
  const seats = toSeats(ratio);
  if (seats === null) return null;
  if (seats === 0) return "Almost empty";
  if (seats === 10) return "Full, like a 10-seat table with every seat taken";
  return seats > 10 ? `Like ${seats} people at a 10-seat table` : `Like ${seats} of 10 seats taken`;
}

export function describeTraffic(index: number | null | undefined, coastal = false): string | null {
  if (!isNumber(index)) return null;
  if (index < 0.3) return "Roads are flowing, no extra time needed";
  if (index < 0.5) return "Light traffic, plan +5–10 min";
  if (index < 0.7) return "Busy roads, plan +10–20 min";
  if (index < 0.9) return `Slow ${coastal ? "coastal " : ""}crawl, plan +20–30 min`;
  return "Close to a standstill, plan +30–45 min";
}

export function describeFacilities(strain: number | null | undefined): string | null {
  if (!isNumber(strain)) return null;
  const fraction = toSimpleFraction(strain);
  if (!fraction) return "Parking, restrooms and other essentials are working";
  const [count, total] = fraction;
  if (total === 1) return "Nearly all essentials are strained, so plan to do without";
  const advice = strain >= 0.5 ? "expect waits for parking or restrooms" : "a short wait is possible";
  return `About ${count} in ${total} essentials ${count === 1 ? "is" : "are"} strained, ${advice}`;
}

export function describeIncidents(load: number | null | undefined): string | null {
  if (!isNumber(load)) return null;
  if (load <= 0) return "No open problems reported";
  if (load < 0.3) return "Minor upkeep under way, little effect on a visit";
  if (load < 0.6) return "Some open problems, small queues or detours possible";
  return "Serious or several open problems, expect queues or detours";
}

function describeSignals(zone: ZoneAnalysis): PlainSignal[] {
  const reading = zone.snapshot;
  const coastal = zone.zone_type.includes("coast");
  return [
    { key: "occupancy", label: "Crowd", text: describeOccupancy(reading?.occupancy_ratio) },
    { key: "traffic", label: "Getting there", text: describeTraffic(reading?.traffic_index, coastal) },
    { key: "facilities", label: "Facilities", text: describeFacilities(reading?.facility_strain) },
    { key: "incidents", label: "Problems on site", text: describeIncidents(reading?.incident_weight) },
  ];
}

/* Comparisons */

/**
 * Compares a zone with the calmest one. Multiples use visitors per recommended
 * capacity, because one score divided by another has no real meaning.
 */
export function compareAcrossZones(zone: ZoneAnalysis, zones: ZoneAnalysis[], destination: string): string | null {
  const usable = zones.filter((z) => z.score !== null && z.freshness !== "stale");
  if (usable.length < 2 || !usable.some((z) => z.zone_id === zone.zone_id)) return null;
  const score = zone.score!;
  const scores = usable.map((z) => z.score!);
  const lowest = Math.min(...scores);
  const highest = Math.max(...scores);
  if (lowest === highest) return `All zones in ${destination} are about the same right now`;
  if (score === lowest) {
    const tied = scores.filter((s) => s === lowest).length > 1;
    return `${tied ? "One of the calmest zones" : "Calmest zone"} in ${destination} right now`;
  }

  const calmest = usable.find((z) => z.score === lowest)!;
  const own = zone.snapshot?.occupancy_ratio;
  const other = calmest.snapshot?.occupancy_ratio;
  const times = isNumber(own) && isNumber(other) && other >= 0.05 ? Math.round((own / other) * 2) / 2 : null;
  const contrast =
    times !== null && times >= 1.5
      ? `about ${times}× as full as ${calmest.name}`
      : score - lowest >= MEANINGFUL_CHANGE
        ? `under more strain than ${calmest.name}`
        : `nearly as calm as ${calmest.name}`;
  if (score === highest) return `Busiest zone in ${destination} right now, ${contrast}`;
  return contrast[0].toUpperCase() + contrast.slice(1);
}

export type ScoreReading = Pick<PressureSnapshot, "zone_id" | "recorded_at" | "pressure_score">;

/** Readings this close to the current one are part of today, not of what is usual. */
const TODAY_HOURS = 12;
const HOUR = 3_600_000;
const MIN_SAME_TIME = 3;
const MIN_ALL_DAY = 12;

function localHours(timeZone: string): (iso: string) => number {
  const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone });
  return (iso) => Number(format.format(new Date(iso)));
}

function pastReadings(zone: ZoneAnalysis, readings: ScoreReading[]): ScoreReading[] {
  if (!zone.recorded_at) return [];
  const cutoff = Date.parse(zone.recorded_at) - TODAY_HOURS * HOUR;
  return readings.filter((r) => r.zone_id === zone.zone_id && Date.parse(r.recorded_at) <= cutoff);
}

/**
 * Compares with past days at the same time (within an hour), because every
 * evening is busier than the all-day average. Falls back to that average.
 */
export function compareWithUsual(zone: ZoneAnalysis, readings: ScoreReading[], timeZone: string): UsualComparison | null {
  if (zone.score === null || !zone.recorded_at) return null;
  const past = pastReadings(zone, readings);
  const hourOf = localHours(timeZone);
  const hour = hourOf(zone.recorded_at);
  const sameTime = past.filter((r) => [0, 1, 23].includes((hourOf(r.recorded_at) - hour + 24) % 24));
  const basis = sameTime.length >= MIN_SAME_TIME ? "same_time_of_day" : "all_day";
  const sample = basis === "same_time_of_day" ? sameTime : past;
  if (basis === "all_day" && sample.length < MIN_ALL_DAY) return null;

  const usual = Math.round(average(sample.map((r) => r.pressure_score)));
  const difference = zone.score - usual;
  const when = basis === "same_time_of_day" ? "usual for this time of day" : "its usual average";
  const text =
    Math.abs(difference) < MEANINGFUL_CHANGE
      ? `About ${when}`
      : `${difference > 0 ? "Busier" : "Calmer"} than ${when} (${difference > 0 ? "+" : "−"}${Math.abs(difference)})`;
  return { text, difference, usual_score: usual, basis, readings_used: sample.length };
}

const FIRST_VISIT_HOUR = 7;
const LAST_VISIT_HOUR = 20;
const CLEARLY_CALMER = 10;

/** The hour until which mornings are usually clearly calmer than now, or null. */
export function findCalmerBefore(zone: ZoneAnalysis, readings: ScoreReading[], timeZone: string): number | null {
  if (zone.score === null || !zone.recorded_at) return null;
  const hourOf = localHours(timeZone);
  const byHour = new Map<number, number[]>();
  for (const r of pastReadings(zone, readings)) {
    const hour = hourOf(r.recorded_at);
    byHour.set(hour, [...(byHour.get(hour) ?? []), r.pressure_score]);
  }
  let hour = FIRST_VISIT_HOUR;
  while (hour <= LAST_VISIT_HOUR) {
    const scores = byHour.get(hour);
    if (!scores || scores.length < MIN_SAME_TIME || average(scores) > zone.score - CLEARLY_CALMER) break;
    hour += 1;
  }
  // No calm morning, calm all day, or that window is still ahead or under way.
  if (hour === FIRST_VISIT_HOUR || hour > LAST_VISIT_HOUR || hourOf(zone.recorded_at) < hour) return null;
  return hour;
}

/* Travel */

type Point = { lat: number; lng: number };

/** Rough drive time from a straight line, to the nearest 5 minutes. */
export function estimateDriveMinutes(straightLineKm: number): number | null {
  if (!isNumber(straightLineKm) || straightLineKm < 0) return null;
  return Math.max(5, Math.round(((straightLineKm * ROAD_FACTOR) / DRIVE_KMH) * 12) * 5);
}

export function describeDrive(straightLineKm: number): string | null {
  const minutes = estimateDriveMinutes(straightLineKm);
  if (minutes === null) return null;
  if (minutes < 60) return `~${minutes} min`;
  const rest = minutes % 60;
  return `~${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}

export function compassDirection(from: Point, to: Point): "north" | "south" | "east" | "west" {
  const north = to.lat - from.lat;
  const east = (to.lng - from.lng) * Math.cos((from.lat * Math.PI) / 180);
  if (Math.abs(north) >= Math.abs(east)) return north >= 0 ? "north" : "south";
  return east >= 0 ? "east" : "west";
}

/** What a visitor could do about it. */
export function describeTip(zone: ZoneAnalysis, calmerBefore: number | null, alternative: AlternativeMatch | null): string {
  if (zone.score === null) return "Check conditions locally before you travel.";
  if (zone.freshness === "stale") return "This reading is over 6 hours old, so check conditions locally before you travel.";
  const weather = zone.weather && zone.weather.level !== "none" ? ` Weather note: ${zone.weather.summary}` : "";
  if (zone.score < BUSY_SCORE) return `No need to change your plans.${weather}`;

  const options: string[] = [];
  if (calmerBefore !== null) options.push(`visit before ${String(calmerBefore).padStart(2, "0")}:00, when it is usually calmer`);
  if (alternative) {
    const { source, suggested, distance_km } = alternative;
    options.push(`drive ${describeDrive(distance_km)} ${compassDirection(source, suggested)} to ${suggested.name}`);
  }
  if (options.length === 0) return `Allow extra time. No clearly calmer option stands out right now.${weather}`;
  const text = options.join(", or ");
  const there = alternative?.suggested_zone.weather;
  const thereNote = there && there.level !== "none" && !weather ? ` Weather note for ${alternative!.suggested.name}: ${there.summary}` : "";
  return `For a calmer trip, ${text}.${weather}${thereNote}`;
}

/* Whole zone */

export interface PlainLanguageContext {
  destination: string;
  timeZone: string;
  zones: ZoneAnalysis[];
  readings: ScoreReading[];
  alternative: AlternativeMatch | null;
}

function describeBasis(zone: ZoneAnalysis): string {
  if (zone.score === null) return "No reading yet.";
  const origin = zone.is_demo ? "Simulated demo data, not live counts" : "Based on the latest reading";
  return `${origin}. ${zone.confidence[0].toUpperCase()}${zone.confidence.slice(1)} confidence. ${PLAIN_LANGUAGE_NOTE}`;
}

export function describeZone(zone: ZoneAnalysis, context: PlainLanguageContext): ZonePlainLanguage {
  const { destination, timeZone, zones, readings, alternative } = context;
  const known = zone.score !== null && zone.level !== null;
  return {
    headline: known ? describeHeadline(zone.level!, zone.snapshot?.occupancy_ratio) : "No reading yet",
    analogy: known ? describeAnalogy(zone.level!) : null,
    signals: describeSignals(zone),
    comparison: {
      across_zones: compareAcrossZones(zone, zones, destination),
      versus_usual: compareWithUsual(zone, readings, timeZone),
    },
    tip: describeTip(zone, findCalmerBefore(zone, readings, timeZone), alternative),
    basis: describeBasis(zone),
  };
}

export function describeOutlook(outlook: ZoneOutlook): string {
  if (outlook.status !== "estimated") return outlook.summary;
  const { crossing, direction, horizon_hours } = outlook;
  if (crossing) {
    const when = crossing.in_hours < 1 ? "within the hour" : `in about ${crossing.in_hours} ${crossing.in_hours === 1 ? "hour" : "hours"}`;
    const change = crossing.direction === "up" ? "build up to" : "ease to";
    const article = crossing.level === "critical" ? "" : "a ";
    return `Could ${change} ${article}${describeMoment(crossing.level)} feel ${when} if this continues.`;
  }
  if (direction === "steady") return `Likely to feel much the same for the next ${horizon_hours} hours.`;
  return `${direction === "rising" ? "Getting busier" : "Easing off"}, but likely to feel similar for the next ${horizon_hours} hours.`;
}

/* Redirect simulator */

export function describeBuses(visitors: number): string {
  if (!isNumber(visitors) || visitors <= 0) return "no tour buses";
  if (visitors < PEOPLE_PER_BUS) return "less than one tour bus";
  const buses = Math.round(visitors / PEOPLE_PER_BUS);
  return `≈ ${buses.toLocaleString("en-IN")} tour ${buses === 1 ? "bus" : "buses"}`;
}

export function describeRedirectEffect({ before, after, change }: RedirectZoneEffect): string {
  const moment = (level: PressureLevel) => {
    const name = describeMoment(level);
    return name[0].toUpperCase() + name.slice(1);
  };
  // The score can stay moderate while a zone is over capacity, so the crowd is named here too.
  if (after.occupancy_ratio > 1 && after.occupancy_ratio > before.occupancy_ratio) {
    return `${moment(before.level)} → More people than it has room for`;
  }
  if (before.level !== after.level) return `${moment(before.level)} → ${moment(after.level)}`;
  if (Math.abs(change) < MEANINGFUL_CHANGE) return `${moment(before.level)}, with little change`;
  return `Still a ${describeMoment(before.level)}, but ${change < 0 ? "easier" : "busier"}`.replace("a festival", "festival");
}

export function describeRedirectVerdict({ verdict, from, to }: RedirectSimulation): string {
  if (verdict === "helps") return `This would help: ${from.name} eases, and ${to.name} still has room.`;
  if (verdict === "small_effect") return `Barely noticeable: ${from.name} would feel about the same.`;
  const crowd = to.after.occupancy_ratio > 1 ? describeOccupancy(to.after.occupancy_ratio) : describeAnalogy(to.after.level);
  return `This only moves the crowd: ${to.name} would be too busy. ${crowd}.`;
}
