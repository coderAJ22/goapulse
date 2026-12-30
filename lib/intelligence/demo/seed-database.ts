import { readFileSync } from "node:fs";
import path from "node:path";
import { createUser } from "../../db/accounts.ts";
import type { Sql } from "../../db/engine.ts";
import { createClient } from "../../db/query.ts";
import { generateGoaData } from "./goa-dataset.ts";
import { refreshLiveReadings } from "./live-readings.ts";

/** Demo sign-ins for the local database. They hold no real data and exist only on this machine. */
export const DEMO_PASSWORD = "placepulse-demo";
const DEMO_ACCOUNTS = [
  { n: 1, email: "tourist@placepulse.local", fullName: "Demo Tourist", role: "tourist", zone: null },
  { n: 2, email: "authority@placepulse.local", fullName: "Demo Authority", role: "authority", zone: null },
  { n: 3, email: "field@placepulse.local", fullName: "Demo Field Crew (North)", role: "field_worker", zone: 1 },
  { n: 4, email: "field2@placepulse.local", fullName: "Demo Field Crew (South)", role: "field_worker", zone: 4 },
  { n: 5, email: "admin@placepulse.local", fullName: "Demo Admin", role: "admin", zone: null },
] as const;

const accountId = (n: number) => `eeeeeeee-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GOA = "11111111-1111-1111-1111-111111111111";

/** Loads seed.sql, adds the generated Goa data and accounts, then two weeks of readings. */
export async function seedDemoData(sql: Sql, now: Date): Promise<void> {
  // The seed's times are relative to now(). Everything else uses `now`, so the seed has to as well.
  const seed = readFileSync(path.resolve("database/seed.sql"), "utf8");
  await sql.exec(seed.replaceAll("now()", `'${now.toISOString()}'::timestamptz`));

  const password = process.env.DEMO_PASSWORD?.trim() || DEMO_PASSWORD;
  for (const { n, email, fullName } of DEMO_ACCOUNTS) {
    await createUser(sql, { id: accountId(n), email, password, fullName });
  }

  const db = createClient((work) => work(sql));
  const [authority, ...workers] = [2, 3, 4].map(accountId);
  // Zones and places first, because the later tables refer to them.
  for (const [table, rows] of Object.entries(generateGoaData(now, { authority, workers }))) {
    const { error } = await db.from(table).insert(rows);
    if (error) throw new Error(`Could not load demo ${table}: ${error.message}`);
  }
  for (const { n, role, zone } of DEMO_ACCOUNTS) {
    await sql.query(
      "update public.profiles set role = $2::public.user_role, assigned_destination_id = $3, assigned_zone_id = $4 where id = $1",
      [accountId(n), role, role === "tourist" ? null : GOA, zone && `22222222-2222-2222-2222-${String(zone).padStart(12, "0")}`]
    );
  }

  // The seed's open tasks have no owner, so the field accounts would start with an empty list.
  await sql.query(
    `update public.tasks set assigned_by = $1,
       assigned_to = case when zone_id = '22222222-2222-2222-2222-000000000004' then $3::uuid else $2::uuid end
     where assigned_to is null and status in ('accepted', 'in_progress')`,
    [authority, ...workers]
  );

  // The seed's few hand-written readings would contradict the two weeks of hourly ones.
  await sql.query("delete from public.pressure_snapshots where is_demo");
  await refreshLiveReadings(db, now);
}
