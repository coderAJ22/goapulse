import assert from "node:assert/strict";
import { test } from "node:test";
import { actionInstructions, buildBriefing, nearestWorking, type BriefingInput } from "../lib/intelligence/briefing.ts";
import { analyzeZone, rankZones } from "../lib/intelligence/zone-analysis.ts";
import type { Facility, Incident, PressureSnapshot, Task, Zone } from "../types/database.ts";

const now = new Date("2026-12-31T06:00:00Z");
const stamp = now.toISOString();

const zone = (id: string, name: string): Zone => ({
  id, destination_id: "d", slug: id, name, zone_type: "coastal", description: null,
  center_lat: 15.5, center_lng: 73.8, boundary_geojson: null, recommended_capacity: 1000,
  is_active: true, created_at: stamp, updated_at: stamp,
});

const reading = (zoneId: string, score: number, occupancy: number, traffic: number, at = stamp): PressureSnapshot => ({
  id: zoneId + at, destination_id: "d", zone_id: zoneId, place_id: null, pressure_score: score,
  pressure_level: score >= 70 ? "high" : "low", occupancy_ratio: occupancy, incident_weight: 0,
  facility_strain: 0, traffic_index: traffic, signal_breakdown: {}, source: "demo",
  confidence: "medium", is_demo: true, recorded_at: at, created_at: at,
});

const facility = (id: string, zoneId: string, status: Facility["status"], lat = 15.5): Facility => ({
  id, destination_id: "d", zone_id: zoneId, place_id: null, name: id, facility_type: "drinking_water",
  status, lat, lng: 73.8, capacity_notes: null, last_checked_at: null, created_at: stamp, updated_at: stamp,
});

const incident: Incident = {
  id: "i1", destination_id: "d", zone_id: "busy", place_id: null, reporter_id: null,
  title: "Broken glass", description: "Glass on the path", category: "safety", severity: "high",
  status: "reported", lat: null, lng: null, photo_url: null, ai_classification: null, source: "demo",
  is_demo: true, resolved_at: null, created_at: stamp, updated_at: stamp,
};

function input(overrides: Partial<BriefingInput> = {}, at = stamp): BriefingInput {
  const zones = [zone("busy", "Busy Beach"), zone("calm", "Calm Cove")];
  const snapshots = [reading("busy", 78, 1.2, 0.8, at), reading("calm", 20, 0.2, 0.1, at)];
  return {
    destination: { id: "d", slug: "goa", name: "Goa", timezone: "Asia/Kolkata" },
    analyses: rankZones(zones.map((z) => analyzeZone(z, snapshots.filter((s) => s.zone_id === z.id), now))),
    snapshots,
    places: [],
    facilities: [facility("Tap A", "busy", "offline"), facility("Tap B", "busy", "operational", 15.504)],
    incidents: [incident],
    tasks: [],
    staff: true,
    now,
    ...overrides,
  };
}

test("staff get actions for reports, broken facilities, crowds and traffic", () => {
  const { actions } = buildBriefing(input());
  assert.deepEqual(new Set(actions.map((a) => a.kind)), new Set(["incident", "facility", "crowd", "traffic"]));
  assert.ok(actions.every((a) => a.steps.length > 0 && a.why.length > 0 && a.task_id === null));
  const crowd = actions.find((a) => a.kind === "crowd")!;
  assert.ok(crowd.steps.some((s) => s.includes("Calm Cove")), "crowd action names somewhere calmer");
});

test("visitors never receive actions", () => {
  const briefing = buildBriefing(input({ staff: false }));
  assert.equal(briefing.actions.length, 0);
  assert.equal(briefing.zones.length, 2);
});

test("a broken facility points people to the nearest working one", () => {
  const briefing = buildBriefing(input());
  const busy = briefing.zones.find((z) => z.zone_id === "busy")!;
  assert.match(busy.facility_notices[0], /Tap A is closed.*Tap B, about 400 m away/);
  const broken = facility("Tap A", "busy", "offline");
  assert.equal(nearestWorking(broken, [broken]), null);
});

test("an open task marks the action as covered and moves it to the end", () => {
  const task = { id: "t1", zone_id: "busy", incident_id: "i1", facility_id: null, title: "x", status: "pending" } as Task;
  const { actions } = buildBriefing(input({ tasks: [task] }));
  assert.equal(actions.at(-1)!.task_id, "t1");
  assert.equal(actions.at(-1)!.kind, "incident");
});

test("old readings never trigger crowd or traffic work", () => {
  const old = new Date(now.getTime() - 12 * 3_600_000).toISOString();
  const { actions } = buildBriefing(input({}, old));
  assert.deepEqual(new Set(actions.map((a) => a.kind)), new Set(["incident", "facility"]));
});

test("task instructions carry the steps, the reason and the visitor message", () => {
  const [action] = buildBriefing(input()).actions;
  const text = actionInstructions(action);
  assert.match(text, /What to do:\n1\. /);
  assert.match(text, /Why: /);
  assert.match(text, /Tell visitors: /);
});
