/**
 * Resets demo data to supabase/seed.sql with timestamps relative to now.
 * Run it shortly before a demo so readings are not stale.
 *
 *   node --env-file=.env.local lib/intelligence/demo/refresh-demo.ts
 *   node --env-file=.env.local lib/intelligence/demo/refresh-demo.ts --confirm <project-ref>
 *
 * (Node older than 22.18 also needs --experimental-strip-types.)
 *
 * Without --confirm it only reports what would change. With it, the project ref
 * must match the configured URL, so it cannot hit another project by accident.
 * Only rows with is_demo = true in the seeded destinations are deleted.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseSeed } from "./seed-parser.ts";

/** Children first. Updates and evidence go with their parent rows (on delete cascade). */
const DEMO_TABLES = ["tasks", "recommendations", "incidents", "pressure_snapshots"] as const;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");

const projectRef = new URL(url).hostname.split(".")[0];
const confirmAt = process.argv.indexOf("--confirm");
const confirmed = confirmAt !== -1;
if (confirmed && process.argv[confirmAt + 1] !== projectRef) {
  fail(`Refusing to continue: --confirm must be followed by the configured project ref (${projectRef}).`);
}

const seed = parseSeed(
  readFileSync(new URL("../../../supabase/seed.sql", import.meta.url), "utf8"),
  new Date()
);
const destinationIds = seed
  .filter((t) => t.table === "destinations")
  .flatMap((t) => t.rows.map((r) => String(r.id)));
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

console.log(`Project: ${projectRef}`);
console.log("Demo rows to delete:");
for (const table of DEMO_TABLES) {
  const total = await db
    .from(table)
    .select("id", { count: "exact", head: true })
    .in("destination_id", destinationIds);
  const demo = await db
    .from(table)
    .select("id", { count: "exact", head: true })
    .in("destination_id", destinationIds)
    .eq("is_demo", true);
  if (total.error || demo.error) fail(`Could not count ${table}.`);
  console.log(`  ${table}: ${demo.count} demo (${(total.count ?? 0) - (demo.count ?? 0)} other rows kept)`);
}
console.log("Seed rows to write:");
for (const { table, rows } of seed) console.log(`  ${table}: ${rows.length}`);

if (!confirmed) {
  console.log(`\nDry run only. To apply, add: --confirm ${projectRef}`);
} else {
  for (const table of DEMO_TABLES) {
    const { error } = await db
      .from(table)
      .delete()
      .in("destination_id", destinationIds)
      .eq("is_demo", true);
    if (error) fail(`Deleting demo ${table} failed: ${error.message}`);
  }
  for (const { table, rows } of seed) {
    const { error } = await db.from(table).upsert(rows, { onConflict: "id" });
    if (error) fail(`Writing ${table} failed: ${error.message}. Fix the cause and run this again.`);
  }
  console.log("\nDemo data refreshed.");
}
