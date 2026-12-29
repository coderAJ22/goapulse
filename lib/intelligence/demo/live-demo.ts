/**
 * Keeps demo readings moving: updates each zone's current reading every minute
 * until stopped with Ctrl+C. Run refresh-demo.ts first so the history is recent.
 *
 *   node --env-file=.env.local lib/intelligence/demo/live-demo.ts --confirm <project-ref>
 *
 * (Node older than 22.18 also needs --experimental-strip-types.)
 *
 * It edits one seeded demo row per zone instead of adding a row each minute.
 * Pages read only the latest few rows, so minute-by-minute rows would push out
 * the hours of history the outlook needs. A history row is added every 5 hours.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { PressureSnapshot } from "@/types/database";
import { newestFirst } from "../zone-analysis.ts";
import { liveReading } from "./live-reading.ts";
import { parseSeed } from "./seed-parser.ts";

const INTERVAL_MS = 60_000;
/** At most 5 hours apart keeps three readings inside the outlook's 12-hour window. */
const HISTORY_GAP_MS = 5 * 3_600_000;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");

const projectRef = new URL(url).hostname.split(".")[0];
const confirmAt = process.argv.indexOf("--confirm");
if (confirmAt === -1 || process.argv[confirmAt + 1] !== projectRef) {
  fail(`This writes to the database every minute. To start, add: --confirm ${projectRef}`);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const seeded = parseSeed(
  readFileSync(new URL("../../../supabase/seed.sql", import.meta.url), "utf8"),
  new Date()
)
  .filter((t) => t.table === "pressure_snapshots")
  .flatMap((t) => t.rows) as unknown as PressureSnapshot[];
const current = [...new Set(seeded.map((s) => s.zone_id))].map(
  (zoneId) => newestFirst(seeded.filter((s) => s.zone_id === zoneId))[0]
);

async function updateZone(seed: PressureSnapshot, index: number, now: Date): Promise<string> {
  const reading = liveReading(seed, index, now);
  const updated = await db
    .from("pressure_snapshots")
    .update(reading)
    .eq("id", seed.id)
    .eq("is_demo", true)
    .select("id");
  if (updated.error) throw new Error(updated.error.message);
  if (updated.data.length === 0) fail("The seeded demo readings are missing. Run refresh-demo.ts first.");

  const previous = await db
    .from("pressure_snapshots")
    .select("recorded_at")
    .eq("zone_id", seed.zone_id)
    .is("place_id", null)
    .neq("id", seed.id)
    .order("recorded_at", { ascending: false })
    .limit(1);
  if (previous.error) throw new Error(previous.error.message);
  const last = previous.data[0]?.recorded_at;
  if (!last || now.getTime() - new Date(last).getTime() >= HISTORY_GAP_MS) {
    const { error } = await db
      .from("pressure_snapshots")
      .insert({ ...reading, destination_id: seed.destination_id, zone_id: seed.zone_id, place_id: null });
    if (error) throw new Error(error.message);
  }
  return String(reading.pressure_score);
}

console.log(`Updating ${current.length} demo zones in ${projectRef} every minute. Press Ctrl+C to stop.`);
async function tick() {
  const now = new Date();
  try {
    const scores = await Promise.all(current.map((seed, index) => updateZone(seed, index, now)));
    console.log(`${now.toLocaleTimeString()}  scores: ${scores.join(", ")}`);
  } catch (error) {
    // A dropped connection should not end the demo; the next minute tries again.
    console.error(`${now.toLocaleTimeString()}  update failed: ${error instanceof Error ? error.message : error}`);
  }
  setTimeout(tick, Math.max(0, INTERVAL_MS - (Date.now() - now.getTime())));
}
await tick();
