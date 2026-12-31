import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PressureSnapshot, Zone } from "../types/database.ts";
import { parseSeed } from "../lib/intelligence/demo/seed-parser.ts";
import { buildOutlook } from "../lib/intelligence/outlook.ts";
import { simulateRedirect } from "../lib/intelligence/redirect.ts";
import { analyzeZone } from "../lib/intelligence/zone-analysis.ts";

const NOW = new Date("2026-12-28T12:00:00.000Z");
const seed = parseSeed(readFileSync(new URL("../supabase/seed.sql", import.meta.url), "utf8"), NOW);
const rows = <T>(table: string) =>
  seed.filter((t) => t.table === table).flatMap((t) => t.rows) as unknown as T[];
const zones = rows<Zone>("zones");
const snapshots = rows<PressureSnapshot>("pressure_snapshots");

const own = (slug: string) => {
  const zone = zones.find((z) => z.slug === slug)!;
  return snapshots.filter((s) => s.zone_id === zone.id);
};
const analyze = (slug: string, change: Partial<PressureSnapshot> = {}) =>
  analyzeZone(zones.find((z) => z.slug === slug)!, own(slug).map((s) => ({ ...s, ...change })), NOW);

const NORTH = "north-coast-hub";
const SOUTH = "south-coast-calm";

/** Readings listed oldest first as [hours ago, score]. */
const series = (...points: Array<[number, number]>): PressureSnapshot[] =>
  points.map(([hours, score]) => ({
    ...own(NORTH)[0],
    pressure_score: score,
    recorded_at: new Date(NOW.getTime() - hours * 3_600_000).toISOString(),
  }));

function run(from: string, to: string, share: number) {
  const outcome = simulateRedirect(analyze(from), analyze(to), share);
  assert.ok(outcome.ok);
  return outcome.simulation;
}

test("moving 20% from the hub to the south helps without overloading it", () => {
  const result = run(NORTH, SOUTH, 20);
  assert.equal(result.visitors_moved, 4248);
  assert.deepEqual([result.from.before.score, result.from.after.score], [74, 68]);
  assert.deepEqual([result.to.before.score, result.to.after.score], [18, 33]);
  assert.equal(result.verdict, "helps");
  assert.equal(result.is_demo, true);
  assert.equal(result.persisted, false);
});

test("no visitors are created or lost", () => {
  const { from, to } = run(NORTH, SOUTH, 35);
  const before = from.before.visitors + to.before.visitors;
  assert.ok(Math.abs(before - (from.after.visitors + to.after.visitors)) <= 1);
});

test("max_safe_percent is the exact point before the receiving zone overloads", () => {
  const safe = run(NORTH, SOUTH, 20).max_safe_percent;
  assert.equal(safe, 23);
  assert.equal(run(NORTH, SOUTH, safe).verdict, "helps");
  const over = run(NORTH, SOUTH, safe + 1);
  assert.equal(over.verdict, "shifts_problem");
  assert.match(over.warnings[0], /recommended capacity/);
});

test("a receiving zone that is already busy is never safe", () => {
  const result = run(NORTH, "chapora-anjuna", 1);
  assert.equal(result.verdict, "shifts_problem");
  assert.equal(result.max_safe_percent, 0);
});

test("tiny moves are reported as a small effect", () => {
  assert.equal(run(NORTH, SOUTH, 5).verdict, "small_effect");
});

test("invalid scenarios are refused with a reason", () => {
  const north = analyze(NORTH);
  const south = analyze(SOUTH);
  assert.equal(simulateRedirect(north, north, 20).ok, false);
  for (const share of [0, -5, 51, Number.NaN]) assert.equal(simulateRedirect(north, south, share).ok, false);
  assert.equal(simulateRedirect(analyze(NORTH, { occupancy_ratio: null }), south, 20).ok, false);
  assert.equal(simulateRedirect(north, { ...south, recommended_capacity: null }, 20).ok, false);
});

test("the outlook on seeded data does not overclaim", () => {
  const north = buildOutlook("North", own(NORTH), NOW);
  assert.equal(north.status, "estimated");
  assert.equal(north.direction, "rising");
  assert.equal(north.projected_score, 78);
  assert.equal(north.crossing, null);
  assert.equal(north.confidence, "low");
  assert.ok(north.range!.low <= 78 && north.range!.high >= 78);

  const anjuna = buildOutlook("Anjuna", own("chapora-anjuna"), NOW);
  assert.equal(anjuna.direction, "falling");
  assert.deepEqual([anjuna.crossing?.level, anjuna.crossing?.direction], ["moderate", "down"]);

  assert.equal(buildOutlook("South", own(SOUTH), NOW).projected_score, 18);
});

test("a steep rise reports when the next level could be reached", () => {
  const outlook = buildOutlook("Test", series([4, 61], [2, 71], [0, 77]), NOW);
  assert.deepEqual(outlook.crossing, { level: "critical", direction: "up", in_hours: 2.5 });
  assert.equal(outlook.projected_score, 86);
  // The same readings seen an hour later leave an hour less.
  const later = buildOutlook("Test", series([4, 61], [2, 71], [0, 77]), new Date(NOW.getTime() + 3_600_000));
  assert.equal(later.crossing?.in_hours, 1.5);
});

test("scores stay within 0-100 and critical has no higher level", () => {
  const outlook = buildOutlook("Test", series([4, 60], [2, 80], [0, 98]), NOW);
  assert.equal(outlook.projected_score, 100);
  assert.equal(outlook.crossing, null);
});

test("quick recalculations do not look like a steep trend", () => {
  const outlook = buildOutlook("Test", series([8, 60], [4, 60], [0.05, 60], [0, 66]), NOW);
  assert.equal(outlook.change_per_hour, 1.5);
});

test("missing or old readings give no estimate", () => {
  assert.equal(buildOutlook("Test", [], NOW).status, "insufficient_data");
  assert.equal(buildOutlook("Test", series([4, 50], [0, 60]), NOW).status, "insufficient_data");
  const stale = buildOutlook("Test", series([15, 50], [11, 55], [7, 60]), NOW);
  assert.equal(stale.status, "stale_data");
  assert.equal(stale.projected_score, null);
});
