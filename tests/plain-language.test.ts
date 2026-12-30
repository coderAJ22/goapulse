import test from "node:test";
import assert from "node:assert/strict";
import type { PressureSnapshot, Zone } from "../types/database.ts";
import type { ZoneAnalysis } from "../types/intelligence.ts";
import type { AlternativeMatch } from "../lib/intelligence/alternatives.ts";
import * as plain from "../lib/intelligence/plain-language.ts";
import { classifyPressureLevel } from "../lib/intelligence/pressure-engine.ts";
import { simulateRedirect } from "../lib/intelligence/redirect.ts";
import { analyzeZone } from "../lib/intelligence/zone-analysis.ts";

/** 18:00 in Goa. */
const NOW = new Date("2026-12-29T12:30:00.000Z");
const HOUR = 3_600_000;
const IST = "Asia/Kolkata";

function makeZone(name: string, score: number | null, reading: Partial<PressureSnapshot> = {}): ZoneAnalysis {
  const zone = {
    id: name, slug: name.toLowerCase(), name, zone_type: "coastal_mixed", center_lat: 15.5, center_lng: 73.8, recommended_capacity: 10_000,
  } as Zone;
  const snapshot = {
    zone_id: name, pressure_score: score, pressure_level: classifyPressureLevel(score ?? 0), occupancy_ratio: 0.5, incident_weight: 0.2,
    facility_strain: 0.2, traffic_index: 0.4, source: "demo", confidence: "low", is_demo: true, recorded_at: NOW.toISOString(), ...reading,
  } as PressureSnapshot;
  return analyzeZone(zone, score === null ? [] : [snapshot], NOW);
}

/** One reading per hour for the past week, scored by local hour. */
const week = (name: string, scoreAt: (hour: number) => number): plain.ScoreReading[] =>
  Array.from({ length: 7 * 24 }, (_, i) => {
    const time = NOW.getTime() - i * HOUR;
    return {
      zone_id: name,
      recorded_at: new Date(time).toISOString(),
      pressure_score: scoreAt(new Date(time + 5.5 * HOUR).getUTCHours()),
    };
  });

const context = (zones: ZoneAnalysis[], readings: plain.ScoreReading[] = []): plain.PlainLanguageContext => ({
  destination: "Goa", timeZone: IST, zones, readings, alternative: null,
});
const clean = (value: unknown) => assert.doesNotMatch(JSON.stringify(value), /NaN|undefined|Infinity/);

test("each level has its own everyday moment", () => {
  assert.equal(plain.describeAnalogy("low"), "Like a quiet weekday morning beach walk");
  assert.equal(plain.describeAnalogy("moderate"), "Like a comfortable Saturday café");
  assert.equal(plain.describeAnalogy("elevated"), "Like a busy weekend flea market");
  assert.equal(plain.describeAnalogy("high"), "Like a packed sunset viewpoint");
  assert.equal(plain.describeAnalogy("critical"), "Like festival-night gridlock");
});

test("signals become things a visitor would notice", () => {
  assert.equal(plain.describeOccupancy(1.18), "Like 12 people at a 10-seat table");
  assert.equal(plain.describeOccupancy(0.6), "Like 6 of 10 seats taken");
  assert.equal(plain.describeOccupancy(0), "Almost empty");
  assert.equal(plain.describeTraffic(0.85, true), "Slow coastal crawl, plan +20–30 min");
  assert.match(plain.describeFacilities(0.6)!, /^About 3 in 5 essentials are strained/);
  assert.match(plain.describeFacilities(1 / 3)!, /^About 1 in 3 essentials is strained/);
  assert.match(plain.describeFacilities(0)!, /are working$/);
  assert.equal(plain.describeIncidents(0), "No open problems reported");
});

test("missing or invalid signals give null, never NaN", () => {
  for (const value of [null, undefined, NaN, Infinity]) {
    for (const describe of [plain.describeOccupancy, plain.describeTraffic, plain.describeFacilities, plain.describeIncidents]) {
      assert.equal(describe(value), null);
    }
  }
  assert.equal(plain.describeDrive(NaN), null);
  assert.equal(plain.describeBuses(NaN), "no tour buses");

  const partial = makeZone("A", 40, { occupancy_ratio: null, traffic_index: null, facility_strain: null, incident_weight: null });
  const words = plain.describeZone(partial, context([partial, makeZone("B", 10)]));
  assert.ok(words.signals.every((s) => s.text === null));
  assert.equal(words.comparison.across_zones, "Busiest zone in Goa right now, under more strain than B");
  clean(words);
});

test("a zone without a reading is described without inventing one", () => {
  const empty = makeZone("A", null);
  const words = plain.describeZone(empty, context([empty, makeZone("B", 10)]));
  assert.equal(words.headline, "No reading yet");
  assert.equal(words.analogy, null);
  assert.deepEqual(words.comparison, { across_zones: null, versus_usual: null });
  clean(words);
});

test("the headline says so when crowds and score disagree", () => {
  const describe = (score: number, occupancy_ratio: number) => {
    const zone = makeZone("A", score, { occupancy_ratio });
    return plain.describeZone(zone, context([zone])).headline;
  };
  assert.match(describe(60, 0.3), /^Not packed/);
  assert.match(describe(27, 1), /^Full, but running smoothly/);
  assert.match(describe(75, 1.2), /^Crowded/);
});

test("zones are compared by how full they are, not by dividing scores", () => {
  const busy = makeZone("Busy", 74, { occupancy_ratio: 1.2 });
  const middle = makeZone("Middle", 40, { occupancy_ratio: 0.6 });
  const calm = makeZone("Calm", 10, { occupancy_ratio: 0.3 });
  const all = [busy, middle, calm];
  assert.equal(plain.compareAcrossZones(busy, all, "Goa"), "Busiest zone in Goa right now, about 4× as full as Calm");
  assert.equal(plain.compareAcrossZones(middle, all, "Goa"), "About 2× as full as Calm");
  assert.equal(plain.compareAcrossZones(calm, all, "Goa"), "Calmest zone in Goa right now");

  const empty = makeZone("Empty", 5, { occupancy_ratio: 0 });
  clean(plain.compareAcrossZones(busy, [busy, empty], "Goa"));
});

test("a single zone, ties and old readings are handled", () => {
  const only = makeZone("Only", 74);
  assert.equal(plain.compareAcrossZones(only, [only], "Goa"), null);
  const twin = makeZone("Twin", 74);
  assert.match(plain.compareAcrossZones(only, [only, twin], "Goa")!, /about the same/);
  const old = makeZone("Old", 5, { recorded_at: new Date(NOW.getTime() - 7 * HOUR).toISOString() });
  assert.equal(plain.compareAcrossZones(only, [only, old], "Goa"), null);
  assert.equal(plain.compareAcrossZones(old, [only, twin, old], "Goa"), null);
  assert.match(plain.describeZone(old, context([old])).tip, /over 6 hours old/);
});

test("usual means the same time of day on past days", () => {
  const evenings = week("A", (hour) => (hour >= 16 && hour <= 20 ? 60 : 20));
  const usual = plain.compareWithUsual(makeZone("A", 72), evenings, IST)!;
  assert.equal(usual.basis, "same_time_of_day");
  assert.equal(usual.usual_score, 60);
  assert.equal(usual.text, "Busier than usual for this time of day (+12)");
  assert.equal(plain.compareWithUsual(makeZone("A", 62), evenings, IST)!.text, "About usual for this time of day");
  assert.equal(plain.compareWithUsual(makeZone("A", 50), evenings, IST)!.text, "Calmer than usual for this time of day (−10)");
});

test("too little history gives no comparison, and today's readings do not count", () => {
  assert.equal(plain.compareWithUsual(makeZone("A", 72), [], IST), null);
  assert.equal(plain.compareWithUsual(makeZone("A", 72), week("A", () => 40).slice(0, 12), IST), null);
  assert.equal(plain.compareWithUsual(makeZone("A", 72), week("Other", () => 40), IST), null);
  const mornings = week("A", () => 40).filter((r) => new Date(Date.parse(r.recorded_at) + 5.5 * HOUR).getUTCHours() < 12);
  assert.equal(plain.compareWithUsual(makeZone("A", 72), mornings, IST)!.basis, "all_day");
});

test("a calmer time is suggested only when the past week shows one", () => {
  const busy = makeZone("A", 72);
  assert.equal(plain.findCalmerBefore(busy, week("A", (hour) => (hour < 10 ? 30 : 70)), IST), 10);
  assert.equal(plain.findCalmerBefore(busy, week("A", () => 70), IST), null);
  assert.equal(plain.findCalmerBefore(busy, week("A", () => 20), IST), null);
  assert.equal(plain.findCalmerBefore(busy, [], IST), null);
});

test("the tip pairs a calmer time with a calmer place", () => {
  const busy = makeZone("A", 72);
  const calm = makeZone("B", 10);
  const alternative = {
    source: { lat: 15.55, lng: 73.75 }, suggested: { lat: 15.45, lng: 73.76, name: "Calm Beach" }, suggested_zone: calm, distance_km: 11.2,
  } as unknown as AlternativeMatch;
  assert.equal(
    plain.describeTip(busy, 9, alternative),
    "For a calmer trip, visit before 09:00, when it is usually calmer, or drive ~25 min south to Calm Beach."
  );
  assert.match(plain.describeTip(busy, null, null), /^Allow extra time/);
  assert.match(plain.describeTip(calm, null, null), /No need to change your plans/);
  const stormy = { ...calm, weather: { level: "warning", summary: "Strong wind." } } as ZoneAnalysis;
  assert.match(plain.describeTip(stormy, null, null), /Weather note: Strong wind\./);
});

test("shares, buses and drives read naturally", () => {
  assert.equal(plain.describeShare(20), "~1 in 5 visitors");
  assert.equal(plain.describeShare(1), "~1 in 100 visitors");
  assert.equal(plain.describeShare(50), "~1 in 2 visitors");
  for (let percent = 1; percent <= 50; percent += 1) {
    const [count, parts] = plain.toSimpleFraction(percent / 100)!;
    assert.ok(Math.abs(count / parts - percent / 100) <= 0.025, `${percent}% is not ${count} in ${parts}`);
  }
  assert.equal(plain.describeBuses(1800), "≈ 36 tour buses");
  assert.equal(plain.describeBuses(50), "≈ 1 tour bus");
  assert.equal(plain.describeBuses(20), "less than one tour bus");
  assert.equal(plain.describeDrive(12), "~30 min");
  assert.equal(plain.describeDrive(37), "~1 h 30 min");
  assert.equal(plain.describeDrive(0), "~5 min");
});

test("a redirect is described before and after", () => {
  const from = makeZone("From", 74, { occupancy_ratio: 1.2 });
  const to = makeZone("To", 18, { occupancy_ratio: 0.3 });
  const run = (share: number) => {
    const outcome = simulateRedirect(from, to, share);
    assert.ok(outcome.ok);
    return outcome.simulation;
  };
  const helps = run(20);
  assert.equal(plain.describeRedirectEffect(helps.from), "Packed sunset viewpoint → Busy weekend flea market");
  assert.match(plain.describeRedirectVerdict(helps), /^This would help: From eases/);
  assert.match(plain.describeRedirectVerdict(run(1)), /^Barely noticeable/);
  assert.match(plain.describeRedirectVerdict({ ...helps, verdict: "shifts_problem" }), /^This only moves the crowd: To would be too busy/);
  const full = { ...helps.to, after: { ...helps.to.after, level: "moderate" as const, occupancy_ratio: 1.24 } };
  assert.match(plain.describeRedirectEffect(full), /→ More people than it has room for$/);
  const state = { ...helps.from.before, level: "critical" as const };
  assert.equal(
    plain.describeRedirectEffect({ ...helps.from, before: state, after: state, change: -6 }),
    "Still festival-night gridlock, but easier"
  );
});

test("wording always carries its data origin and leaves the score alone", () => {
  const zone = makeZone("A", 74);
  const before = structuredClone(zone);
  const words = plain.describeZone(zone, context([zone, makeZone("B", 10)], week("A", () => 50)));
  assert.match(words.basis, /Simulated demo data, not live counts\. Low confidence\./);
  assert.deepEqual(zone, before);
  clean(words);
});
