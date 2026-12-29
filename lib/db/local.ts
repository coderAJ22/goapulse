import path from "node:path";
import { refreshLiveReadings } from "../intelligence/demo/live-readings.ts";
import { seedDemoData } from "../intelligence/demo/seed-database.ts";
import type { User } from "./accounts.ts";
import { dataRoot, lockDataFolder, openDatabase, type Database } from "./engine.ts";
import { FileStore } from "./files.ts";
import { createClient, type DbClient, type Runner } from "./query.ts";

export type DbRole = "anon" | "authenticated" | "service_role";

/** Each piece of work runs in one transaction as the given role, which is what the policies check. */
export function runAs(database: Database, role: DbRole, userId: string | null): Runner {
  return (work) =>
    database.transaction(async (sql) => {
      await sql.query(
        "select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true), set_config('role', $2, true)",
        [userId ?? "", role]
      );
      return work(sql);
    });
}

export interface UserDb extends DbClient {
  user: User | null;
  files: FileStore;
}

export function clientFor(database: Database, user: User | null): UserDb {
  const runner = runAs(database, user ? "authenticated" : "anon", user?.id ?? null);
  return { ...createClient(runner), user, files: new FileStore(runner) };
}

/** Skips the access policies. For server work that has already checked the caller's role. */
export const adminClientFor = (database: Database): DbClient => createClient(runAs(database, "service_role", null));

/** Creates the demo data on first use. */
export async function prepare(database: Database, now = new Date()): Promise<Database> {
  const { rows } = await database.query("select 1 from public.destinations limit 1");
  if (rows.length === 0) await database.transaction((sql) => seedDemoData(sql, now));
  return database;
}

const LIVE_INTERVAL_MS = 60_000;

async function start(): Promise<Database> {
  // `next build` renders pages in several processes, and only one may open the files.
  if (process.env.NEXT_PHASE === "phase-production-build") {
    throw new Error("The local database is not available during the build.");
  }
  lockDataFolder();
  const database = await prepare(await openDatabase(path.join(dataRoot(), "postgres")));
  if (process.env.DEMO_LIVE_READINGS !== "off") {
    const refresh = () =>
      refreshLiveReadings(adminClientFor(database), new Date()).catch((error) =>
        console.error("[demo] Could not update the live readings; trying again in a minute.", error)
      );
    await refresh();
    setInterval(refresh, LIVE_INTERVAL_MS).unref();
  }
  return database;
}

// Kept on globalThis because the dev server reloads modules, and the files must be opened once.
const shared = globalThis as typeof globalThis & { placepulseDatabase?: Promise<Database> };

export function getDatabase(): Promise<Database> {
  shared.placepulseDatabase ??= start().catch((error) => {
    shared.placepulseDatabase = undefined;
    throw error;
  });
  return shared.placepulseDatabase;
}
