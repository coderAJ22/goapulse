import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { openDatabase, type Database } from "../lib/db/engine.ts";
import { adminClientFor, prepare } from "../lib/db/local.ts";
import type { DbClient } from "../lib/db/query.ts";
import { refreshLiveReadings } from "../lib/intelligence/demo/live-readings.ts";
import { simulateVisitors, ZONE_PROFILES } from "../lib/intelligence/demo/visitor-model.ts";
import { classifyPressureLevel } from "../lib/intelligence/pressure-engine.ts";
import {
  getInterventionOutcomes,
  getOutlook,
  getPressureTrends,
  getRecommendations,
  getRedirectSimulation,
  getZoneRankings,
  recalculateZone,
  saveSnapshot,
} from "../lib/intelligence/service.ts";
import type { PressureSnapshot, Task } from "../types/database.ts";

// Weather is not under test, and tests should not depend on the network.
globalThis.fetch = () => Promise.reject(new Error("offline"));

/** A Tuesday at 18:00 in Goa. */
const NOW = new Date("2026-12-29T12:30:00.000Z");
const MINUTE = 60_000;
const later = (minutes: number) => new Date(NOW.getTime() + minutes * MINUTE);
const HUB = "22222222-2222-2222-2222-000000000001";
const goa = { destination: "goa", staff: true };

let database: Database;
let db: DbClient;
before(async () => {
  database = await prepare(await openDatabase(), NOW);
  db = adminClientFor(database);
});
after(() => database.close());

const readings = async () => (await db.from("pressure_snapshots").select("*").returns<PressureSnapshot[]>()).data!;

test("every zone has two weeks of hourly readings and one current reading", async () => {
  const all = await readings();
  assert.equal(all.length, 8 * (14 * 24 + 1));
  for (const r of all) {
    assert.ok(r.is_demo && r.source === "demo" && r.confidence === "low");
    assert.equal(r.pressure_level, classifyPressureLevel(r.pressure_score));
  }
  assert.ok(new Set(all.map((r) => r.pressure_level)).size >= 4, "scores cover most levels");
});

test("visitors change smoothly, follow the time of day and repeat for the same moment", () => {
  for (const slug of Object.keys(ZONE_PROFILES)) {
    const day = Array.from({ length: 7 * 24 * 60 }, (_, m) => simulateVisitors(slug, later(m))!);
    day.slice(1).forEach((v, i) => {
      assert.ok(Math.abs(v.occupancy - day[i].occupancy) <= 0.05, `${slug} jumps at minute ${i}`);
      assert.ok(v.traffic >= 0 && v.traffic <= 1);
    });
    const at = (hourUtc: number) => simulateVisitors(slug, new Date(Date.UTC(2026, 11, 29, hourUtc)))!.occupancy;
    assert.ok(at(6) > at(22), `${slug} is busier before noon than before dawn`);
  }
  assert.deepEqual(simulateVisitors("north-coast-hub", NOW), simulateVisitors("north-coast-hub", new Date(NOW)));
  assert.equal(simulateVisitors("unknown-zone", NOW), null);
});

test("the Intelligence features all have data to work with", async () => {
  const { zones } = await getZoneRankings(db, { ...goa, now: NOW });
  assert.equal(zones.length, 8);
  assert.ok(zones.every((z) => z.freshness === "fresh" && z.score !== null));
  assert.equal(zones[0].slug, "north-coast-hub");
  assert.ok(zones[0].score! - zones[7].score! >= 25, "busy and calm zones differ clearly");

  const outlook = await getOutlook(db, { ...goa, now: NOW });
  assert.ok(outlook.zones.every((z) => z.outlook.status === "estimated"));
  const advice = await getRecommendations(db, { destination: "goa", audience: "tourist", status: "active", limit: 50, now: NOW });
  assert.ok(advice.recommendations.length > 0);
  const trends = await getPressureTrends(db, { destination: "goa", hours: 168, intervalMinutes: 60, now: NOW });
  assert.ok(trends.points.length >= 168);
  const { simulation } = await getRedirectSimulation(db, { destination: "goa", from: "north-coast-hub", to: "mandrem-arambol", sharePercent: 10, now: NOW });
  assert.ok(simulation.from.change < 0);
  const { outcomes } = await getInterventionOutcomes(db, { destination: "goa", days: 14, now: NOW });
  assert.ok(outcomes.length > 20 && outcomes.every((o) => o.assessment !== "insufficient_data"));
});

test("finished demo work is dated by the given time, not by the computer clock", async () => {
  const { data } = await db.from("tasks").select("*").eq("status", "verified").returns<Task[]>();
  assert.ok(data!.length > 20);
  for (const task of data!) assert.ok(Date.parse(task.completed_at!) <= NOW.getTime(), `${task.title} finishes in the future`);
});

test("every zone is described in everyday words next to its unchanged score", async () => {
  const { zones } = await getZoneRankings(db, { ...goa, now: NOW });
  for (const zone of zones) {
    assert.equal(zone.score, zone.snapshot!.pressure_score);
    assert.ok(zone.plain_language!.signals.every((s) => s.text));
    assert.equal(zone.plain_language!.comparison.versus_usual!.basis, "same_time_of_day");
    assert.match(zone.plain_language!.basis, /Simulated demo data/);
    assert.doesNotMatch(JSON.stringify(zone.plain_language), /NaN|undefined|Infinity/);
  }
  assert.match(zones[0].plain_language!.comparison.across_zones!, /^Busiest zone in Goa/);
  assert.match(zones[7].plain_language!.comparison.across_zones!, /^Calmest zone in Goa/);
  const [one] = (await getZoneRankings(db, { ...goa, zone: HUB, now: NOW })).zones;
  assert.deepEqual(one.plain_language, zones.find((z) => z.zone_id === HUB)!.plain_language);
});

test("a refresh rewrites the current reading, and closing incidents lowers the score", async () => {
  const count = (await readings()).length;
  const score = async () => (await getZoneRankings(db, { ...goa, zone: HUB, now: later(1) })).zones[0].score!;
  await refreshLiveReadings(db, later(1));
  const before = await score();
  assert.equal((await readings()).length, count);
  await db.from("incidents").update({ status: "resolved", resolved_at: later(1).toISOString() }).eq("zone_id", HUB);
  await refreshLiveReadings(db, later(1));
  assert.ok((await score()) <= before - 10, "the score drops once the reports are resolved");
});

test("hours missed while the app was closed are filled in", async () => {
  const count = (await readings()).length;
  await refreshLiveReadings(db, later(5 * 60 + 1));
  assert.equal((await readings()).length, count + 5 * 8);
});

test("a score saved by staff is kept for 30 minutes", async () => {
  const start = 6 * 60;
  const { snapshot } = await recalculateZone(db, { zoneId: HUB, occupancyRatio: 1.5, now: later(start) });
  const saved = await saveSnapshot(db, snapshot);
  const current = async (minutes: number) => {
    await refreshLiveReadings(db, later(minutes));
    return (await getZoneRankings(db, { ...goa, zone: HUB, now: later(minutes) })).zones[0].snapshot!.id;
  };
  assert.equal(await current(start + 29), saved.id);
  assert.notEqual(await current(start + 31), saved.id);
});
