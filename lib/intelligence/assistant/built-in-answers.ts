import type { FacilityType, PlaceCategory } from "@/types/database";
import { pageFor, PAGES, type PageKey } from "./pages.ts";
import { lookUpDistance, lookUpFacilities, lookUpPlaceDetails, lookUpTypicalDay } from "./data-lookups.ts";
import { lookUpAlternatives, lookUpPlaces, lookUpZones, mentions, mentionsZone, normalize, type LookupContext } from "./lookups.ts";

/**
 * Answers common questions by fixed rules when the AI cannot be used. It
 * recognises a few kinds of question and says so when it does not.
 */
export interface BuiltInAnswer {
  text: string;
  places: Array<{ id: string; name: string }>;
  page?: PageKey;
}

type Zones = Awaited<ReturnType<typeof lookUpZones>>;
type Zone = Zones["zones"][number];
type Place = Awaited<ReturnType<typeof lookUpPlaces>>["places"][number];

export const CANNOT_ANSWER =
  "I can't answer that while the AI is unavailable. I can still help with crowds, calmer alternatives, best times, places, facilities and distances in Goa.";

const HELP =
  "Hi! Ask me where it's quiet, how busy an area is, when to go, where to go instead, what a place is like, how far apart two places are, where to find toilets, parking or first aid, or ask me to take you to any page.";
const EMERGENCY = "In an emergency, call 112 now.";
const REPORT = "To report a problem such as litter or a broken facility, use the Report page under Explore.";

const FACILITY_WORDS: Array<[FacilityType, RegExp, string]> = [
  ["restroom", /\b(toilets?|restrooms?|washrooms?|bathrooms?|loo)\b/, "Toilets"],
  ["parking", /\bpark(ing)?\b/, "Parking"],
  ["medical", /\b(medical|first aid|doctor|clinic|hospital)\b/, "Medical help"],
  ["lifeguard", /\blife ?guards?\b/, "Lifeguards"],
  ["drinking_water", /\b(drinking water|water (point|station|refill)|paani)\b/, "Drinking water"],
  ["waste_station", /\b(bins?|dustbins?|waste station)\b/, "Waste stations"],
  ["info_desk", /\b(info(rmation)? (desk|centre|center))\b/, "Information desks"],
  ["transit_stop", /\b(bus(es)?|transit)\b/, "Bus and transit stops"],
];

const CATEGORY_WORDS: Array<[PlaceCategory | null, string | null, RegExp]> = [
  ["beach", null, /\bbeach(es)?\b/],
  [null, "fort", /\bforts?\b/],
  [null, "church", /\bchurch(es)?\b/],
  ["heritage", null, /\b(heritage|history|historic\w*)\b/],
  ["market", null, /\b(markets?|shopping)\b/],
  ["nature", null, /\b(nature|wildlife|waterfalls?)\b/],
  ["viewpoint", null, /\b(view ?points?|sunset)\b/],
  ["cultural", null, /\b(culture|cultural|temples?)\b/],
];

const listNames = (names: string[]) => names.map((name) => `- ${name}`).join("\n");

function describe(zone: Zone): string {
  if (!zone.feels_like) return `${zone.name} has no reading right now.`;
  return [
    `${zone.name}: ${zone.feels_like.charAt(0).toLowerCase()}${zone.feels_like.slice(1)}.`,
    zone.compared_with_usual ? `${zone.compared_with_usual}.` : "",
    zone.out_of_date ? "This reading is out of date." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export async function answerFromRules(
  context: LookupContext,
  rawQuestion: string,
  selectedZone?: string
): Promise<BuiltInAnswer> {
  const question = normalize(rawQuestion);
  if (/\b(emergency|drowning|drowned|accident|ambulance|police)\b/.test(question)) return { text: EMERGENCY, places: [] };
  const page = pageFor(question);
  if (page === "report" || /\b(report|complain\w*|broken|overflowing|litter\w*|dirty)\b/.test(question)) {
    return { text: REPORT, places: [], page: page ?? "report" };
  }
  if (page) return { text: `Here is the ${PAGES[page].name} page. ${PAGES[page].help}`, places: [], page };
  if (/^(hi|hii+|hello|hey|namaste|help)\b/.test(question) || /\bwhat can you (do|help)\b/.test(question)) {
    return { text: HELP, places: [] };
  }
  if (/^(thanks|thank you|thx|ok thanks)\b/.test(question)) return { text: "You're welcome. Enjoy Goa!", places: [] };

  const [status, { places }] = await Promise.all([lookUpZones(context), lookUpPlaces(context, {}, Infinity)]);
  const finish = (
    text: string,
    linked: Place[] | BuiltInAnswer["places"] = [],
    fromReadings = true
  ): BuiltInAnswer => ({
    text: fromReadings && status.simulated_data ? `${text}\n\nCrowd readings are simulated for this demo.` : text,
    places: linked.map(({ id, name }) => ({ id, name })),
  });

  /** Places named in the question, in the order they appear. */
  const named = places
    .filter((p) => mentions(question, p.name))
    .sort((a, b) => question.indexOf(normalize(a.name).split(" ")[0]) - question.indexOf(normalize(b.name).split(" ")[0]));
  const place = [...named].sort((a, b) => b.name.length - a.name.length)[0];
  const here = /\b(this (area|zone|place)|here|yahan)\b/.test(question)
    ? status.zones.find((z) => z.zone === selectedZone)
    : undefined;
  const zone =
    status.zones.find((z) => z.zone === place?.zone) ?? status.zones.find((z) => mentionsZone(question, z)) ?? here;

  if (place && /\b(instead|alternatives?|avoid|other than|similar|jagah|badle)\b/.test(question)) {
    const { alternatives } = await lookUpAlternatives(context, place.name);
    const best = alternatives.slice(0, 3);
    return best.length > 0
      ? finish(`Calmer than ${place.name} right now:\n${listNames(best.map((a) => a.name))}`, best)
      : finish(`No calmer match for ${place.name} right now. It may not be busy at the moment.`, [place]);
  }

  if (named.length >= 2 && /\b(far|distance|drive|reach|get from|how long)\b/.test(question)) {
    const [from, to] = named;
    const trip = await lookUpDistance(context, from.name, to.name);
    if ("rough_drive" in trip) {
      return finish(
        `${from.name} to ${to.name} is about ${trip.straight_line_km} km in a straight line, ${trip.rough_drive} by road.`,
        [from, to],
        false
      );
    }
  }

  if (place && /\b(open\w*|clos(e|es|ing)|timings?|tickets?|entry|fees?|price|cost)\b/.test(question)) {
    return finish(`This site doesn't list opening hours or prices for ${place.name}. Please check locally.`, [place], false);
  }

  const facility = FACILITY_WORDS.find(([, words]) => words.test(question));
  if (facility) {
    const [type, , label] = facility;
    const near = place?.name ?? zone?.zone;
    if (!near) return finish(`Tell me which beach or area, and I'll look for ${label.toLowerCase()} there.`, [], false);
    const found = await lookUpFacilities(context, { type, near });
    if (found.total === 0) return finish(`No ${label.toLowerCase()} are listed for ${found.where ?? near}.`, [], false);
    const lines = found.facilities.map((f) => `${f.name} (${f.status === "operational" ? "working" : f.status})`);
    return finish(`${label} listed for ${found.where}:\n${listNames(lines)}`, place ? [place] : [], false);
  }

  if (zone && /\b(best time|what time|when|timing to|kab)\b/.test(question)) {
    const day = await lookUpTypicalDay(context, place?.name ?? zone.zone);
    const window = place?.best_visit_window ? `Listed best time for ${place.name}: ${place.best_visit_window}.\n` : "";
    if (day.quietest_hours && day.busiest_hours) {
      return finish(
        `${window}In the past week, ${day.area} was usually quietest around ${day.quietest_hours.join(", ")} and busiest around ${day.busiest_hours.join(", ")}.`,
        place ? [place] : []
      );
    }
  }

  const aboutVisiting =
    /\b(busy|busiest|crowd\w*|quiet\w*|calm\w*|peaceful|empty|packed|rush|bheed|shant|shaant|khali|best|worth|visit|go)\b/.test(question);
  if (zone && aboutVisiting) {
    const timing = place?.best_visit_window ? `\nListed best time for ${place.name}: ${place.best_visit_window}.` : "";
    return finish(`${describe(zone)} ${zone.tip ?? ""}${timing}`.trim(), place ? [place] : []);
  }

  if (place) {
    const details = await lookUpPlaceDetails(context, place.name);
    if ("facilities" in details && details.place) {
      const { description, address, usual_visit_minutes: minutes } = details.place;
      const lines = [`${place.name}: ${description ?? "No description is listed."}`];
      if (address) lines.push(`Where: ${address}.`);
      if (minutes) lines.push(`A visit usually takes about ${minutes} minutes.`);
      if (place.best_visit_window) lines.push(`Best time: ${place.best_visit_window}.`);
      return finish(lines.join("\n"), [place], false);
    }
  }

  const current = status.zones.filter((z) => z.feels_like && !z.out_of_date);
  const quiet =
    /\b(quiet\w*|calm\w*|peaceful|empty|shant|shaant|khali|less crowded|not (too )?(busy|crowded)|kam bheed|bheed kam)\b/.test(question);
  const bestNow = /\bbest\b/.test(question) && /\bbeach(es)?\b/.test(question);
  if ((quiet || bestNow) && current.length > 0) {
    const calmest = [...current].reverse().slice(0, 3);
    if (/\bbeach(es)?\b/.test(question)) {
      const beaches = calmest
        .flatMap((z) => places.filter((p) => p.zone === z.zone && p.category === "beach"))
        .slice(0, 3);
      if (beaches.length > 0) return finish(`Beaches in the calmest areas right now:\n${listNames(beaches.map((b) => b.name))}`, beaches);
    }
    return finish(`Calmest areas right now:\n${listNames(calmest.map((z) => z.name))}`);
  }
  if (/\b(busy|busiest|crowd\w*|packed|bheed)\b/.test(question) && current.length > 0) {
    return finish(`Busiest right now is ${describe(current[0])}`);
  }

  const kind = CATEGORY_WORDS.find(([, , words]) => words.test(question));
  if (kind) {
    const [category, search] = kind;
    const matches = places
      .filter((p) => (category ? p.category === category : normalize(p.name).includes(search!)))
      .filter((p) => !zone || p.zone === zone.zone)
      .slice(0, 6);
    const where = zone ? ` in ${zone.name}` : "";
    return matches.length > 0
      ? finish(`Listed${where}:\n${listNames(matches.map((p) => p.name))}`, matches, false)
      : finish(`This site doesn't list any of those${where}.`, [], false);
  }
  return { text: CANNOT_ANSWER, places: [] };
}
