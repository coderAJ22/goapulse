/**
 * Rebuilds the local database with fresh demo data. Stop the app first.
 *
 *   npm run db:reset            shows what would be deleted
 *   npm run db:reset -- --yes   deletes it and creates the demo data again
 */
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { dataRoot, lockDataFolder, openDatabase } from "./engine.ts";
import { prepare } from "./local.ts";

const TABLES = ["zones", "places", "pressure_snapshots", "incidents", "tasks", "saved_itineraries", "profiles"];

try {
  lockDataFolder();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const folder = path.join(dataRoot(), "postgres");
const files = path.join(dataRoot(), "files");

if (existsSync(folder) && !process.argv.includes("--yes")) {
  console.log(`This deletes every report, task, trip, account and uploaded photo in ${dataRoot()}.`);
  console.log("To continue: npm run db:reset -- --yes");
} else {
  rmSync(folder, { recursive: true, force: true });
  rmSync(files, { recursive: true, force: true });
  const database = await prepare(await openDatabase(folder));
  for (const table of TABLES) {
    const { rows } = await database.query<{ n: number }>(`select count(*)::int as n from public.${table}`);
    console.log(`${table}: ${rows[0].n}`);
  }
  await database.close();
  console.log("Local database ready.");
}
process.exit(0);
