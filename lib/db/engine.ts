import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/**
 * The local database: PostgreSQL running inside the Node process (PGlite), with
 * its files in `.data/`. Only one process may open those files at a time.
 */
export interface Sql {
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(text: string): Promise<unknown>;
}

export interface Database extends Sql {
  transaction<T>(run: (sql: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export const dataRoot = () => path.resolve(process.env.PLACEPULSE_DATA_DIR?.trim() || ".data");
const lockPath = () => path.join(dataRoot(), "database.lock");

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Two processes writing the same files would corrupt them, so the second one is refused. */
export function lockDataFolder() {
  mkdirSync(dataRoot(), { recursive: true });
  const file = lockPath();
  // "wx" fails if the file exists, so two processes starting together cannot both win.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      writeFileSync(file, String(process.pid), { flag: "wx" });
      process.once("exit", () => rmSync(file, { force: true }));
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const owner = Number(readFileSync(file, "utf8"));
      if (owner === process.pid) return;
      if (owner && isRunning(owner)) {
        throw new Error(
          `The local database is already open in another process (${owner}). Stop that app first. ` +
            `If nothing is running, delete ${file}.`
        );
      }
      rmSync(file, { force: true });
    }
  }
  throw new Error(`Could not lock the local database. Delete ${file} and try again.`);
}

/** Applies each file in database/migrations once, in name order. */
export async function migrate(db: Database, folder = path.resolve("database/migrations")) {
  await db.exec("create table if not exists public._migrations (name text primary key, applied_at timestamptz not null default now())");
  const applied = new Set((await db.query<{ name: string }>("select name from public._migrations")).rows.map((r) => r.name));
  for (const name of readdirSync(folder).filter((f) => f.endsWith(".sql")).sort()) {
    if (applied.has(name)) continue;
    const text = readFileSync(path.join(folder, name), "utf8");
    await db.transaction(async (sql) => {
      await sql.exec(text);
      await sql.query("insert into public._migrations (name) values ($1)", [name]);
    });
  }
}

/** Without a folder the database lives in memory, which is what the tests use. */
export async function openDatabase(folder?: string): Promise<Database> {
  if (folder && !existsSync(path.dirname(folder))) mkdirSync(path.dirname(folder), { recursive: true });
  const db = (await PGlite.create({ dataDir: folder, extensions: { pgcrypto } })) as unknown as Database;
  await db.exec("set timezone = 'UTC'");
  await migrate(db);
  return db;
}
