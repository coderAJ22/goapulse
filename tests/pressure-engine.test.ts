import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePressureScore,
  classifyPressureLevel,
} from "../lib/intelligence/pressure-engine.ts";

test("classifyPressureLevel maps score bands accurately", () => {
  assert.equal(classifyPressureLevel(0), "low");
  assert.equal(classifyPressureLevel(29), "low");
  assert.equal(classifyPressureLevel(30), "moderate");
  assert.equal(classifyPressureLevel(49), "moderate");
  assert.equal(classifyPressureLevel(50), "elevated");
  assert.equal(classifyPressureLevel(69), "elevated");
  assert.equal(classifyPressureLevel(70), "high");
  assert.equal(classifyPressureLevel(84), "high");
  assert.equal(classifyPressureLevel(85), "critical");
  assert.equal(classifyPressureLevel(100), "critical");
});

test("calculatePressureScore computes weighted demo score with low confidence", () => {
  const result = calculatePressureScore({
    zoneId: "zone-north",
    occupancyRatio: 1.18,
    incidentLoad: 0.72,
    facilityStrain: 0.6,
    trafficIndex: 0.85,
    source: "demo",
    recordedAt: "2026-12-27T12:00:00.000Z",
  });

  assert.equal(result.score, 74);
  assert.equal(result.level, "high");
  assert.equal(result.confidence, "low");
  assert.equal(result.factors.length, 4);
  assert.ok(result.summaryFormula.includes("occupancy"));
});

test("calculatePressureScore re-normalizes weights when signals are missing", () => {
  const result = calculatePressureScore({
    zoneId: "zone-partial",
    occupancyRatio: 0.75, // 0.5 normalized
    incidentLoad: null,
    facilityStrain: 0.5,
    trafficIndex: null,
    source: "sensor",
    recordedAt: "2026-12-27T12:00:00.000Z",
  });

  assert.equal(result.score, 50);
  assert.equal(result.level, "elevated");
  assert.equal(result.confidence, "medium");
  assert.equal(result.factors.length, 2);
});

test("calculatePressureScore handles empty signal sets safely", () => {
  const result = calculatePressureScore({
    zoneId: "zone-empty",
    occupancyRatio: null,
    incidentLoad: null,
    facilityStrain: null,
    trafficIndex: null,
    source: "manual",
    recordedAt: "2026-12-27T12:00:00.000Z",
  });

  assert.equal(result.score, 0);
  assert.equal(result.level, "low");
  assert.equal(result.confidence, "low");
  assert.equal(result.factors.length, 0);
});
