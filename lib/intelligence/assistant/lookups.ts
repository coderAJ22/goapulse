import type { Place } from "@/types/database";
import { describeOutlook } from "../plain-language.ts";
import * as repo from "../repository.ts";
import type { DbClient } from "../repository.ts";
import { getOutlook, getRecommendations } from "../service.ts";

/**
 * Read-only lookups the assistant can make. They return what the public pages
 * already show: `staff` is always false, so operations data can never reach a
 * visitor through the chat, whoever is signed in.
 */
export interface LookupContext {
  db: DbClient;
  destination: string;
  now?: Date;
}

const MAX_PLACES = 12;

export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Kept short, because the free AI plan limits how much text can be sent each minute. */
export async function lookUpZones({ db, destination, now = new Date() }: LookupContext) {
  const data = await getOutlook(db, { destination, staff: false, now });
  return {
    destination: data.destination.name,
    local_time: new Intl.DateTimeFormat("en-GB", {
      timeZone: data.destination.timezone,
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
    }).format(now),
    simulated_data: data.is_demo,
    order: "busiest first",
    zones: data.zones.map(({ zone, outlook }) => ({
      zone: zone.slug,
      name: zone.name,
      level: zone.level,
      score_out_of_100: zone.score,
      feels_like: zone.plain_language?.analogy ?? null,
      crowd: zone.plain_language?.headline ?? null,
      compared_with_usual: zone.plain_language?.comparison.versus_usual?.text ?? null,
      next_few_hours: describeOutlook(outlook),
      tip: zone.plain_language?.tip ?? null,
      weather: zone.weather && zone.weather.level !== "none" ? zone.weather.summary : null,
      reading_age_minutes: zone.age_minutes,
      out_of_date: zone.freshness === "stale",
    })),
  };
}

async function loadPlaces({ db, destination }: LookupContext) {
  const { id } = await repo.getDestination(db, destination);
  const [places, zones] = await Promise.all([repo.getPlaces(db, id), repo.getZones(db, id)]);
  return { places, zoneById: new Map(zones.map((z) => [z.id, z])) };
}

export async function lookUpPlaces(
  context: LookupContext,
  filter: { search?: string | null; category?: string | null; zone?: string | null },
  limit = MAX_PLACES
) {
  const { places, zoneById } = await loadPlaces(context);
  const words = normalize(filter.search ?? "").split(" ").filter(Boolean);
  const matches = places.filter((place) => {
    const zone = zoneById.get(place.zone_id);
    if (filter.category && place.category !== filter.category) return false;
    if (filter.zone && zone?.slug !== filter.zone) return false;
    const text = normalize([place.name, place.description, place.address, zone?.name, ...place.tags].join(" "));
    return words.every((word) => text.includes(word));
  });
  return {
    total: matches.length,
    places: matches.slice(0, limit).map((place) => ({
      id: place.id,
      name: place.name,
      category: place.category,
      zone: zoneById.get(place.zone_id)?.slug ?? null,
      description: place.description,
      best_visit_window: place.best_visit_window,
      usual_visit_minutes: place.avg_visit_duration_min,
      tags: place.tags,
    })),
  };
}

/** An exact name wins, then a single partial match. Otherwise every partial match is returned. */
export function matchPlace(places: Place[], name: string): Place | Place[] {
  const wanted = normalize(name);
  if (!wanted) return [];
  const exact = places.find((p) => normalize(p.name) === wanted || normalize(p.slug) === wanted);
  if (exact) return exact;
  const partial = places.filter((p) => normalize(p.name).includes(wanted) || wanted.includes(normalize(p.name)));
  return partial.length === 1 ? partial[0] : partial;
}

/** Words too common to identify one place or zone. */
const GENERIC = new Set(
  "beach fort church market temple north south coast coastal hub calm goa the of and old new river hills hill island museum falls waterfall wildlife sanctuary".split(" ")
);

/** True when the text has the full name, or every distinctive word of it. Both are compared normalized. */
export function mentions(text: string, name: string): boolean {
  const padded = ` ${text} `;
  const wanted = normalize(name);
  if (wanted && padded.includes(` ${wanted} `)) return true;
  const distinctive = wanted.split(" ").filter((word) => word.length > 2 && !GENERIC.has(word));
  return distinctive.length > 0 && distinctive.every((word) => padded.includes(` ${word} `));
}

/** Zone names look like "North Coast Hub (Calangute–Baga)", and either locality identifies the zone. */
export const mentionsZone = (text: string, zone: { name: string }) =>
  zone.name.split(/[()–&,/]/).some((part) => normalize(part) && mentions(text, part));

export async function lookUpAlternatives(context: LookupContext, name: string) {
  const { places } = await loadPlaces(context);
  const match = matchPlace(places, name);
  if (Array.isArray(match)) {
    return {
      place: null,
      options: match.map((p) => p.name),
      alternatives: [],
      note:
        match.length === 0
          ? "No listed place has that name. Search the listed places instead."
          : "Several places match. Ask which one is meant.",
    };
  }

  const { recommendations } = await getRecommendations(context.db, {
    destination: context.destination,
    audience: "tourist",
    status: "active",
    place: match.id,
    limit: 5,
    now: context.now,
  });
  const placeById = new Map(places.map((p) => [p.id, p]));
  const alternatives = recommendations.flatMap((r) => {
    const suggested = r.suggested_place_id ? placeById.get(r.suggested_place_id) : undefined;
    return suggested
      ? [
          {
            id: suggested.id,
            name: suggested.name,
            category: suggested.category,
            reasons: r.reasons,
            simulated_data: r.is_demo,
          },
        ]
      : [];
  });
  return {
    place: { id: match.id, name: match.name, best_visit_window: match.best_visit_window },
    options: [],
    alternatives,
    note:
      alternatives.length > 0
        ? "Distances are straight lines, so the drive is longer."
        : "Nothing calmer is suggested. Either this area is not busy now, or no calmer match has a current reading.",
  };
}
