import type { PressureSnapshot, Task, Zone } from "@/types/database";
import type { InterventionOutcome, OutcomeWindow, PressureTrendSeries } from "@/types/intelligence";
import { computeTrend, MEANINGFUL_CHANGE } from "./zone-analysis.ts";

const HOUR = 3_600_000;
const round1 = (n: number) => Math.round(n * 10) / 10;
const time = (iso: string) => new Date(iso).getTime();

function mean(values: number[]): number | null {
  return values.length === 0 ? null : round1(values.reduce((a, b) => a + b, 0) / values.length);
}

/** One row per time bucket with a column per zone slug, ready for Recharts. */
export type TrendPoint = { time: string } & Record<string, string | number | null>;

export function buildPressureTrends(
  zones: Zone[],
  snapshots: PressureSnapshot[],
  intervalMinutes: number
): { points: TrendPoint[]; series: PressureTrendSeries[] } {
  const size = intervalMinutes * 60_000;
  const buckets = new Map<number, Map<string, number[]>>();
  for (const snapshot of snapshots) {
    const start = Math.floor(time(snapshot.recorded_at) / size) * size;
    const bucket = buckets.get(start) ?? new Map<string, number[]>();
    bucket.set(snapshot.zone_id, [...(bucket.get(snapshot.zone_id) ?? []), snapshot.pressure_score]);
    buckets.set(start, bucket);
  }

  const points = [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, bucket]) => {
      const point: TrendPoint = { time: new Date(start).toISOString() };
      for (const zone of zones) point[zone.slug] = mean(bucket.get(zone.id) ?? []);
      return point;
    });

  const series = zones.map((zone) => {
    const own = snapshots.filter((s) => s.zone_id === zone.id);
    const scores = own.map((s) => s.pressure_score);
    return {
      zone_id: zone.id,
      slug: zone.slug,
      name: zone.name,
      minimum: scores.length > 0 ? Math.min(...scores) : null,
      maximum: scores.length > 0 ? Math.max(...scores) : null,
      average: mean(scores),
      trend: computeTrend(own),
    };
  });

  return { points, series };
}

export const OUTCOME_CAVEAT =
  "This compares pressure before and after the task. It does not show that the task caused the change; time of day, weather and other activity also affect pressure.";

function windowAverage(snapshots: PressureSnapshot[], from: number, to: number): OutcomeWindow {
  const scores = snapshots
    .filter((s) => time(s.recorded_at) >= from && time(s.recorded_at) <= to)
    .map((s) => s.pressure_score);
  return { average_score: mean(scores), samples: scores.length };
}

const difference = (before: OutcomeWindow, after: OutcomeWindow) =>
  before.average_score === null || after.average_score === null
    ? null
    : round1(after.average_score - before.average_score);

/** Before/after view of one finished task. Null if it lacks start or finish times. */
export function evaluateIntervention(
  task: Task,
  zones: Zone[],
  snapshots: PressureSnapshot[],
  linkedIncidentStatus: InterventionOutcome["linked_incident_status"],
  windowHours = 6
): InterventionOutcome | null {
  if (!task.started_at || !task.completed_at) return null;
  const start = time(task.started_at);
  const end = time(task.completed_at);
  const span = windowHours * HOUR;

  const compare = (zoneId: string) => {
    const own = snapshots.filter((s) => s.zone_id === zoneId);
    const before = windowAverage(own, start - span, start - 1);
    const after = windowAverage(own, end + 1, end + span);
    return { before, during: windowAverage(own, start, end), after, change: difference(before, after) };
  };

  const zone = compare(task.zone_id);
  const others = zones
    .filter((z) => z.id !== task.zone_id)
    .map((z) => compare(z.id).change)
    .filter((c): c is number => c !== null);

  return {
    task_id: task.id,
    task_title: task.title,
    zone_id: task.zone_id,
    zone_name: zones.find((z) => z.id === task.zone_id)?.name ?? "Unknown zone",
    started_at: task.started_at,
    completed_at: task.completed_at,
    ...zone,
    other_zones_change: mean(others),
    assessment:
      zone.change === null
        ? "insufficient_data"
        : zone.change <= -MEANINGFUL_CHANGE
          ? "lower"
          : zone.change >= MEANINGFUL_CHANGE
            ? "higher"
            : "no_clear_change",
    linked_incident_status: linkedIncidentStatus,
    is_demo: task.is_demo || snapshots.some((s) => s.zone_id === task.zone_id && s.is_demo),
    caveat: OUTCOME_CAVEAT,
  };
}
