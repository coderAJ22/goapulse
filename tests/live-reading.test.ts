import test from "node:test";
import assert from "node:assert/strict";
import { liveReading, VISITOR_SWING } from "../lib/intelligence/demo/live-reading.ts";
import { classifyPressureLevel } from "../lib/intelligence/pressure-engine.ts";

const HUB = {
  zone_id: "22222222-2222-2222-2222-000000000001",
  occupancy_ratio: 1.18,
  incident_weight: 0.72,
  facility_strain: 0.6,
  traffic_index: 0.85,
};
const START = Date.parse("2026-12-29T06:00:00.000Z");
const readings = Array.from({ length: 24 * 60 }, (_, minute) =>
  liveReading(HUB, 0, new Date(START + minute * 60_000))
);

test("live readings move but stay close to the seeded values all day", () => {
  assert.ok(new Set(readings.map((r) => r.pressure_score)).size > 3);
  for (const r of readings) {
    assert.ok(Math.abs(r.occupancy_ratio! - 1.18) <= 1.18 * VISITOR_SWING + 0.005);
    assert.ok(r.traffic_index! >= 0 && r.traffic_index! <= 1);
    assert.ok(Math.abs(r.pressure_score - 74) <= 6, `score ${r.pressure_score}`);
    assert.equal(r.pressure_level, classifyPressureLevel(r.pressure_score));
  }
});

test("live readings change gradually from one minute to the next", () => {
  readings.slice(1).forEach((r, i) => assert.ok(Math.abs(r.pressure_score - readings[i].pressure_score) <= 3));
});

test("live readings are always marked as demo data", () => {
  assert.ok(readings.every((r) => r.is_demo && r.source === "demo" && r.confidence === "low"));
});

test("missing signals stay missing", () => {
  const r = liveReading({ ...HUB, occupancy_ratio: null, traffic_index: null }, 0, new Date(START));
  assert.equal(r.occupancy_ratio, null);
  assert.equal(r.traffic_index, null);
});
