import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type {
  Facility,
  Incident,
  Place,
  PressureSnapshot,
  Recommendation,
  Task,
  Zone,
} from "../types/database.ts";
import { findAlternatives, SUITABILITY_WEIGHTS } from "../lib/intelligence/alternatives.ts";
import { parseSeed } from "../lib/intelligence/demo/seed-parser.ts";
import {
  classifyIncident,
  prioritizeIncident,
} from "../lib/intelligence/incident-classifier.ts";
import { calculatePressureScore } from "../lib/intelligence/pressure-engine.ts";
import {
  buildAuthorityRecommendations,
  buildTouristRecommendations,
  mergeWithStored,
} from "../lib/intelligence/recommendations.ts";
import {
  computeFacilityStrain,
  computeIncidentLoad,
  distinctActiveIncidents,
} from "../lib/intelligence/signals.ts";
import { buildPressureTrends, evaluateIntervention } from "../lib/intelligence/trends.ts";
import { toAdvisory } from "../lib/intelligence/weather.ts";
import { analyzeZone, computeTrend, rankZones } from "../lib/intelligence/zone-analysis.ts";

// The team's demo seed doubles as the fixture, so these tests also catch seed drift.
const NOW = new Date("2026-12-28T12:00:00.000Z");
const seed = parseSeed(readFileSync(new URL("../database/seed.sql", import.meta.url), "utf8"), NOW);
const rows = <T>(table: string) =>
  seed.filter((t) => t.table === table).flatMap((t) => t.rows) as unknown as T[];

const zones = rows<Zone>("zones");
const places = rows<Place>("places");
const facilities = rows<Facility>("facilities");
const incidents = rows<Incident>("incidents");
const snapshots = rows<PressureSnapshot>("pressure_snapshots");
const tasks = rows<Task>("tasks");
const stored = rows<Recommendation>("recommendations").map((r) => ({
  ...r,
  created_at: NOW.toISOString(),
  updated_at: NOW.toISOString(),
}));

const zone = (slug: string) => zones.find((z) => z.slug === slug)!;
const place = (slug: string) => places.find((p) => p.slug === slug)!;
const NORTH = zone("north-coast-hub");
const DESTINATION = NORTH.destination_id;

function analyzeAll(snaps = snapshots, now = NOW) {
  return rankZones(zones.map((z) => analyzeZone(z, snaps.filter((s) => s.zone_id === z.id), now)));
}

test("seed parser reads every table and re-bases timestamps", () => {
  assert.equal(facilities.length, 11);
  assert.equal(snapshots.length, 24);
  assert.equal(incidents.length, 7);
  assert.equal(tasks.length, 4);
  assert.deepEqual(place("agonda-beach").tags, ["beach", "quiet", "eco", "nature"]);
  const newest = Math.max(...snapshots.map((s) => new Date(s.recorded_at).getTime()));
  assert.equal(NOW.getTime() - newest, 15 * 60_000);
  assert.throws(() => parseSeed("drop table public.zones;", NOW), /Unsupported seed SQL/);
});

test("every seeded score and level matches the pressure formula", () => {
  for (const s of snapshots) {
    const result = calculatePressureScore({
      zoneId: s.zone_id,
      occupancyRatio: s.occupancy_ratio,
      incidentLoad: s.incident_weight,
      facilityStrain: s.facility_strain,
      trafficIndex: s.traffic_index,
      source: s.source,
      recordedAt: s.recorded_at,
    });
    assert.ok(
      Math.abs(result.score - s.pressure_score) <= 1,
      `${s.id}: stored ${s.pressure_score}, formula ${result.score}`
    );
  }
});

test("incident load ignores closed reports and counts repeat reports once", () => {
  assert.equal(computeIncidentLoad([]), 0);
  const resolved = incidents.find((i) => i.status === "resolved")!;
  assert.equal(computeIncidentLoad([resolved]), 0);

  const open = { ...resolved, status: "reported" as const };
  const repeat = incidents.find((i) => i.title.startsWith("Trash overflowing"))!;
  assert.equal(distinctActiveIncidents([open, repeat]).length, 1);
  assert.equal(computeIncidentLoad([open, repeat]), computeIncidentLoad([repeat]));

  const all = computeIncidentLoad(incidents.filter((i) => i.zone_id === NORTH.id));
  assert.ok(all > computeIncidentLoad([repeat]) && all < 1);
});

test("facility strain excludes unknown status and reports missing data as null", () => {
  const north = facilities.filter((f) => f.zone_id === NORTH.id);
  assert.equal(computeFacilityStrain(north), 0.4);
  assert.equal(computeFacilityStrain(north.map((f) => ({ ...f, status: "unknown" as const }))), null);
  assert.equal(computeFacilityStrain([]), null);
});

test("zones are ranked by pressure with trend, freshness and an honest demo label", () => {
  const ranked = analyzeAll();
  assert.deepEqual(
    ranked.map((z) => [z.slug, z.score]),
    [["north-coast-hub", 74], ["chapora-anjuna", 54], ["panaji-heritage", 35], ["south-coast-calm", 18]]
  );
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].freshness, "fresh");
  assert.equal(ranked[0].trend.direction, "rising");
  assert.equal(ranked[0].trend.delta, 5);
  assert.match(ranked[0].explanation, /simulated demo data/);
});

test("old readings are stale and lose confidence; zones without data are unranked", () => {
  const later = new Date(NOW.getTime() + 12 * 3_600_000);
  const trusted = snapshots.map((s) => ({ ...s, confidence: "high" as const }));
  assert.equal(analyzeAll(trusted)[0].confidence, "high");
  assert.equal(analyzeAll(trusted, later)[0].freshness, "stale");
  assert.equal(analyzeAll(trusted, later)[0].confidence, "low");

  const last = analyzeAll(snapshots.filter((s) => s.zone_id !== NORTH.id)).at(-1)!;
  assert.equal(last.slug, "north-coast-hub");
  assert.equal(last.score, null);
  assert.equal(last.rank, null);
});

test("a recompute minutes after the last reading does not create a false trend", () => {
  const [a, b] = snapshots.filter((s) => s.zone_id === NORTH.id).slice(-2);
  const recomputed = { ...b, id: "new", pressure_score: 74, recorded_at: NOW.toISOString() };
  assert.equal(computeTrend([a, b, recomputed]).compared_to, a.recorded_at);
  assert.equal(computeTrend([b, recomputed]).direction, "unknown");
});

test("alternatives are calmer, flagged as candidates and never in a busy zone", () => {
  const weights = Object.values(SUITABILITY_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(weights - 1) < 1e-9);

  const matches = findAlternatives(place("baga-beach"), places, analyzeAll(), facilities);
  assert.equal(matches[0].suggested.slug, "benaulim-beach");
  for (const m of matches) {
    assert.ok(m.suggested.is_alternative_candidate);
    assert.ok(m.suggested_zone.score! < 50);
    assert.equal(m.reasons.length, 4);
  }

  const busyEverywhere = analyzeAll().map((z) => ({ ...z, score: 80 }));
  assert.deepEqual(findAlternatives(place("baga-beach"), places, busyEverywhere, facilities), []);
  assert.deepEqual(findAlternatives(place("benaulim-beach"), places, analyzeAll(), facilities), []);
});

test("stored recommendations lend their id, and dismissed ones stay hidden", () => {
  const input = { destinationId: DESTINATION, zones: analyzeAll(), places, facilities, now: NOW };
  const computed = buildTouristRecommendations(input);
  const key = (r: Recommendation) => r.source_place_id === place("baga-beach").id &&
    r.suggested_place_id === place("benaulim-beach").id;

  const tourist = stored.filter((r) => r.target_audience === "tourist");
  const merged = mergeWithStored(computed, tourist);
  const match = merged.find(key)!;
  assert.equal(match.id, "66666666-6666-6666-6666-000000000001");
  assert.equal(match.is_persisted, true);
  assert.equal(new Set(merged.map((r) => r.id)).size, merged.length);
  assert.ok(merged.every((r) => r.is_demo && r.source === "demo"));

  const dismissed = tourist.map((r) => ({ ...r, status: "dismissed" as const }));
  assert.equal(mergeWithStored(computed, dismissed).some(key), false);
});

test("authority recommendations cover the busy zone first", () => {
  const input = { destinationId: DESTINATION, zones: analyzeAll(), places, facilities, now: NOW };
  const recs = buildAuthorityRecommendations(input);
  assert.equal(recs[0].zone_id, NORTH.id);
  assert.equal(recs[0].recommendation_type, "resource_deployment");
  assert.ok(recs.some((r) => r.recommendation_type === "traffic_control"));
  assert.ok(recs.some((r) => r.recommendation_type === "facility_action"));
  assert.ok(recs.every((r) => r.target_audience === "authority"));
});

test("classifier agrees with the category of every seeded incident", () => {
  for (const incident of incidents) {
    assert.equal(classifyIncident(incident).category, incident.category, incident.title);
  }
});

test("classifier handles new wording, negation and unknown text", () => {
  const classify = (title: string, description: string) => classifyIncident({ title, description });
  const cases: Array<[string, string, string, string]> = [
    ["Swimmer drowning off the beach", "Person caught in a rip current, lifeguard needed", "safety", "critical"],
    ["Garbage dumped near dunes", "Plastic and rubbish left by the path", "waste", "medium"],
    ["Toilet out of order", "The restroom at the plaza is locked", "facility_issue", "medium"],
    ["Sewage running onto the beach", "Strong smell and polluted water", "environment", "high"],
    ["Something odd", "Please have a look", "other", "medium"],
  ];
  for (const [title, description, category, severity] of cases) {
    const result = classify(title, description);
    assert.deepEqual([result.category, result.severity], [category, severity], title);
  }
  assert.equal(classify("Cars blocking parking exit", "Nobody was injured").severity, "medium");
  assert.equal(classify("Something odd", "Please have a look").confidence, "low");
});

test("priority rises with severity, zone pressure and repeat reports, up to 100", () => {
  const base = { severity: "medium", status: "reported", created_at: NOW.toISOString() } as const;
  const quiet = prioritizeIncident(base, { zoneScore: 10, duplicateCount: 0, now: NOW });
  const busy = prioritizeIncident(base, { zoneScore: 90, duplicateCount: 2, now: NOW });
  assert.ok(busy.score > quiet.score);
  const worst = prioritizeIncident(
    { ...base, severity: "critical", created_at: "2026-12-01T00:00:00.000Z" },
    { zoneScore: 100, duplicateCount: 9, now: NOW }
  );
  assert.equal(worst.score, 100);
  assert.equal(worst.priority, "urgent");
});

test("trends give one sorted row per bucket and leave gaps as null", () => {
  const { points, series } = buildPressureTrends(zones, snapshots, 60);
  assert.equal(points.length, 6);
  assert.deepEqual([...points].sort((a, b) => a.time.localeCompare(b.time)), points);
  assert.equal(points.at(-1)!["north-coast-hub"], 74);
  assert.equal(series.find((s) => s.zone_id === NORTH.id)!.maximum, 81);

  const partial = buildPressureTrends(zones, snapshots.filter((s) => s.zone_id === NORTH.id), 60);
  assert.equal(partial.points[0]["south-coast-calm"], null);
});

test("outcomes compare windows without claiming cause", () => {
  const task = tasks.find((t) => t.status === "verified")!;
  const outcome = evaluateIntervention(task, zones, snapshots, "resolved")!;
  assert.deepEqual(outcome.before, { average_score: 78, samples: 2 });
  assert.deepEqual(outcome.during, { average_score: 69, samples: 1 });
  assert.deepEqual(outcome.after, { average_score: 74, samples: 1 });
  assert.equal(outcome.change, -4);
  assert.equal(outcome.assessment, "no_clear_change");
  assert.match(outcome.caveat, /does not show that the task caused/);
  assert.equal(evaluateIntervention(task, zones, [], null)!.assessment, "insufficient_data");
  assert.equal(evaluateIntervention({ ...task, started_at: null }, zones, snapshots, null), null);
});

test("weather levels come from conditions", () => {
  const calm = { time: 1_798_000_000, temperature_2m: 29, apparent_temperature: 31, weather_code: 1, wind_gusts_10m: 15 };
  assert.equal(toAdvisory(calm).level, "none");
  assert.equal(toAdvisory({ ...calm, weather_code: 61 }).level, "caution");
  assert.equal(toAdvisory({ ...calm, weather_code: 95 }).level, "warning");
  assert.equal(toAdvisory({ ...calm, wind_gusts_10m: null }).wind_gust_kmh, null);
});
