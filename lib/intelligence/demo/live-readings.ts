import type { DbClient } from "../../db/query.ts";
import type { Destination, Facility, Incident, PressureSnapshot, Zone } from "@/types/database";
import { isActiveIncident } from "../signals.ts";
import { openAt, simulateReading, ZONE_PROFILES } from "./visitor-model.ts";

/**
 * Keeps the demo readings current while the app runs. Each zone has one "now"
 * row, rewritten every minute, and one history row per hour. Hours missed while
 * the app was closed are filled in at the next start.
 */
const HOUR = 3_600_000;
export const HISTORY_DAYS = 14;
/** A score staff recalculated and saved stays current this long before the simulation resumes. */
const STAFF_HOLD_MS = 30 * 60_000;

// The ids are derived from the zone and hour, so writing the same reading twice changes nothing.
const zonePart = (zone: Zone) => zone.id.slice(-4);
const currentId = (zone: Zone) => `dddddddd-0000-4000-8000-${zonePart(zone).padStart(12, "0")}`;
const hourId = (zone: Zone, hour: number) =>
  `cccccccc-0000-4000-8000-${zonePart(zone)}${String(hour / HOUR).padStart(8, "0")}`;
const FIRST_HOUR_ID = "cccccccc-0000-4000-8000-000000000000";
const LAST_HOUR_ID = "cccccccc-0000-4000-8000-ffffffffffff";

async function rows<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error || data === null) throw new Error(error?.message ?? "No data returned.");
  return data;
}

export function hourlyHistory(
  zone: Zone,
  incidents: Incident[],
  facilities: Facility[],
  from: Date,
  to: Date
): Array<Record<string, unknown>> {
  const readings: Array<Record<string, unknown>> = [];
  for (let time = Math.ceil(from.getTime() / HOUR) * HOUR; time <= to.getTime(); time += HOUR) {
    const at = new Date(time);
    const reading = simulateReading(zone, openAt(incidents, at), facilities, at);
    if (reading) readings.push({ id: hourId(zone, time), ...reading });
  }
  return readings;
}

async function refreshZone(db: DbClient, zone: Zone, incidents: Incident[], facilities: Facility[], now: Date) {
  const [latest] = await rows<PressureSnapshot[]>(
    db.from("pressure_snapshots").select("*").eq("zone_id", zone.id).is("place_id", null)
      .order("recorded_at", { ascending: false }).limit(1).returns<PressureSnapshot[]>()
  );
  const savedByStaff = latest?.signal_breakdown?.method === "recalculated";
  if (savedByStaff && now.getTime() - Date.parse(latest.recorded_at) < STAFF_HOLD_MS) return;

  const [lastHour] = await rows<Array<{ recorded_at: string }>>(
    db.from("pressure_snapshots").select("recorded_at").eq("zone_id", zone.id)
      .gte("id", FIRST_HOUR_ID).lte("id", LAST_HOUR_ID)
      .order("recorded_at", { ascending: false }).limit(1).returns<Array<{ recorded_at: string }>>()
  );
  const oldest = now.getTime() - HISTORY_DAYS * 24 * HOUR;
  const from = new Date(Math.max(oldest, lastHour ? Date.parse(lastHour.recorded_at) + 1 : oldest));
  const current = simulateReading(zone, incidents.filter(isActiveIncident), facilities, now);
  const readings = [...hourlyHistory(zone, incidents, facilities, from, now), { id: currentId(zone), ...current }];
  const { error } = await db.from("pressure_snapshots").upsert(readings, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

export async function refreshLiveReadings(db: DbClient, now: Date): Promise<void> {
  const destinations = await rows<Destination[]>(
    db.from("destinations").select("*").eq("is_demo", true).returns<Destination[]>()
  );
  for (const { id } of destinations) {
    const [zones, facilities, incidents] = await Promise.all([
      rows<Zone[]>(db.from("zones").select("*").eq("destination_id", id).returns<Zone[]>()),
      rows<Facility[]>(db.from("facilities").select("*").eq("destination_id", id).returns<Facility[]>()),
      rows<Incident[]>(db.from("incidents").select("*").eq("destination_id", id).returns<Incident[]>()),
    ]);
    for (const zone of zones.filter((z) => ZONE_PROFILES[z.slug])) {
      const own = <T extends { zone_id: string }>(items: T[]) => items.filter((i) => i.zone_id === zone.id);
      await refreshZone(db, zone, own(incidents), own(facilities), now);
    }
  }
}
