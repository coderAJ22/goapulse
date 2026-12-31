import type { Facility, FacilityType, Place, Zone } from "@/types/database";
import { distanceKm } from "../alternatives.ts";
import { describeDrive } from "../plain-language.ts";
import * as repo from "../repository.ts";
import { lookUpZones, matchPlace, mentionsZone, normalize, type LookupContext } from "./lookups.ts";

/**
 * More read-only lookups over public data. Incidents, tasks and accounts are
 * staff data and are deliberately not reachable from here.
 */
export const FACILITY_TYPES = [
  "restroom",
  "parking",
  "medical",
  "lifeguard",
  "waste_station",
  "drinking_water",
  "info_desk",
  "transit_stop",
] as const satisfies readonly FacilityType[];

const MAX_FACILITIES = 10;
const HISTORY_DAYS = 7;
/** Hours a visitor would plan around. Night readings would always win "quietest". */
const FIRST_HOUR = 6;
const LAST_HOUR = 21;

async function loadData({ db, destination }: LookupContext) {
  const { id, timezone } = await repo.getDestination(db, destination);
  const [places, zones, facilities] = await Promise.all([
    repo.getPlaces(db, id),
    repo.getZones(db, id),
    repo.getFacilities(db, id),
  ]);
  return { id, timezone, places, zones, facilities };
}

const summarizeFacility = (facility: Facility, zones: Zone[]) => ({
  name: facility.name,
  type: facility.facility_type,
  status: facility.status,
  area: zones.find((z) => z.id === facility.zone_id)?.name ?? null,
  note: facility.capacity_notes,
});

/** A zone named by its identifier or by one of the localities in its name. */
function matchZone(zones: Zone[], name: string): Zone | undefined {
  const wanted = normalize(name);
  return zones.find((z) => normalize(z.slug) === wanted || mentionsZone(wanted, z));
}

/** Resolves a place name, or explains why it could not. */
function findPlace(places: Place[], name: string) {
  const match = matchPlace(places, name);
  if (!Array.isArray(match)) return { place: match, problem: null };
  const problem = match.length
    ? { error: "Several places match. Ask which one is meant.", options: match.map((p) => p.name) }
    : { error: `No listed place is called "${name}".` };
  return { place: null, problem };
}

export async function lookUpPlaceDetails(context: LookupContext, name: string) {
  const { places, zones, facilities } = await loadData(context);
  const { place, problem } = findPlace(places, name);
  if (!place) return { place: null, ...problem };
  const zone = zones.find((z) => z.id === place.zone_id);
  const crowd = (await lookUpZones(context)).zones.find((z) => z.zone === zone?.slug);
  const own = facilities.filter((f) => f.place_id === place.id);
  return {
    place: {
      id: place.id,
      name: place.name,
      category: place.category,
      area: zone?.name ?? null,
      description: place.description,
      address: place.address,
      best_visit_window: place.best_visit_window,
      usual_visit_minutes: place.avg_visit_duration_min,
      tags: place.tags,
    },
    facilities: own.map((f) => summarizeFacility(f, zones)),
    crowd_in_area_now: crowd
      ? { feels_like: crowd.feels_like, level: crowd.level, simulated_data: true, out_of_date: crowd.out_of_date }
      : null,
    note: "Opening hours and prices are not listed on this site.",
  };
}

/** `near` is a place or zone name. A place with none of its own facilities falls back to its zone. */
export async function lookUpFacilities(context: LookupContext, filter: { type?: FacilityType | null; near?: string | null }) {
  const { places, zones, facilities } = await loadData(context);
  let matches = facilities.filter((f) => !filter.type || f.facility_type === filter.type);
  let where: string | null = null;
  if (filter.near) {
    const zone = matchZone(zones, filter.near);
    const { place, problem } = findPlace(places, filter.near);
    if (place) {
      const own = matches.filter((f) => f.place_id === place.id);
      matches = own.length ? own : matches.filter((f) => f.zone_id === place.zone_id);
      where = own.length ? place.name : (zones.find((z) => z.id === place.zone_id)?.name ?? place.name);
    } else if (zone) {
      matches = matches.filter((f) => f.zone_id === zone.id);
      where = zone.name;
    } else {
      return { where: null, total: 0, facilities: [], ...problem };
    }
  }
  const rank = { operational: 0, degraded: 1, unknown: 2, offline: 3 };
  return {
    where,
    total: matches.length,
    facilities: [...matches]
      .sort((a, b) => rank[a.status] - rank[b.status])
      .slice(0, MAX_FACILITIES)
      .map((f) => summarizeFacility(f, zones)),
  };
}

const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** Which hours have usually been quietest and busiest in one area, from the past week. */
export async function lookUpTypicalDay(context: LookupContext, area: string) {
  const { id, timezone, places, zones } = await loadData(context);
  const { place } = findPlace(places, area);
  const zone = matchZone(zones, area) ?? zones.find((z) => z.id === place?.zone_id);
  if (!zone) return { area: null, error: `No area or place is called "${area}".` };

  const now = context.now ?? new Date();
  const readings = await repo.getScoresBetween(context.db, id, new Date(now.getTime() - HISTORY_DAYS * 86_400_000), now);
  const hourOf = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hourCycle: "h23" });
  const byHour = new Map<number, number[]>();
  for (const reading of readings) {
    if (reading.zone_id !== zone.id) continue;
    const hour = Number(hourOf.format(new Date(reading.recorded_at)));
    if (hour >= FIRST_HOUR && hour <= LAST_HOUR) byHour.set(hour, [...(byHour.get(hour) ?? []), reading.pressure_score]);
  }
  const hours = [...byHour]
    .map(([hour, scores]) => ({ hour, score: scores.reduce((sum, s) => sum + s, 0) / scores.length }))
    .sort((a, b) => a.score - b.score);
  if (hours.length < 6) return { area: zone.name, error: "Not enough past readings yet." };

  const pick = (list: typeof hours) => list.slice(0, 3).map((h) => h.hour).sort((a, b) => a - b).map(formatHour);
  return {
    area: zone.name,
    quietest_hours: pick(hours),
    busiest_hours: pick([...hours].reverse()),
    days_of_history: HISTORY_DAYS,
    simulated_data: true,
  };
}

export async function lookUpDistance(context: LookupContext, from: string, to: string) {
  const { places } = await loadData(context);
  const start = findPlace(places, from);
  const end = findPlace(places, to);
  if (!start.place || !end.place) return { straight_line_km: null, ...(start.problem ?? end.problem) };
  const km = distanceKm(start.place, end.place);
  return {
    from: start.place.name,
    to: end.place.name,
    straight_line_km: km,
    rough_drive: describeDrive(km),
    note: "Estimated from a straight line, not from road directions or live traffic.",
  };
}
