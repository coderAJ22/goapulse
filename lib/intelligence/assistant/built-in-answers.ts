import type { FacilityType, PlaceCategory } from "@/types/database";
import { FAQ, SCORE_EXPLANATION } from "./faq.ts";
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
  "I don't have an answer for that yet. Try asking about crowds, calmer places, best times, what to see, facilities or distances in Goa.";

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

/** A day or clock time other than now. The readings cannot answer for it. */
const OTHER_TIME =
  /\b(tomorrow|weekends?|weekdays?|next (week|month)|(mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2} ?(am|pm)|\d{1,2} baje)\b/;
const CROWD_WORDS = /\b(busy|busiest|crowd\w*|quiet\w*|calm\w*|peaceful|empty|packed|rush|bheed)\b/;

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
  const written = FAQ.find(({ words }) => words.test(question));
  if (written) return { text: written.text, places: [], page: written.page };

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

  /** Places tagged with any of these, in the area asked about if there is one. */
  const tagged = (...tags: string[]) =>
    places.filter((p) => p.tags.some((tag) => tags.includes(tag)) && (!zone || p.zone === zone.zone)).slice(0, 5);
  const suggest = (intro: string, matches: Place[]) =>
    matches.length > 0
      ? finish(`${intro}\n${listNames(matches.map((p) => p.name))}`, matches, false)
      : finish(`This site doesn't list any of those${zone ? ` in ${zone.name}` : ""}.`, [], false);

  if (/\b(eat|food|restaurants?|cafes?|dining|seafood|shacks?|khana)\b/.test(question)) {
    const dining = tagged("dining");
    const intro = "This site doesn't list restaurants or menus.";
    return dining.length > 0
      ? finish(`${intro} These places are tagged for dining:\n${listNames(dining.map((p) => p.name))}`, dining, false)
      : finish(intro, [], false);
  }
  if (/\b(night ?life|party|parties|clubs?|pubs?|bars?)\b/.test(question)) {
    const lively = tagged("lively");
    const intro = "This site doesn't list bars or clubs.";
    return lively.length > 0
      ? finish(`${intro} These places are tagged as lively:\n${listNames(lively.map((p) => p.name))}`, lively, false)
      : finish(intro, [], false);
  }
  if (/\b(kids?|child(ren)?|family|families)\b/.test(question)) return suggest("Tagged as good for families:", tagged("family"));
  if (/\b(hidden gems?|offbeat|off the beaten|less known|unexplored|secret)\b/.test(question)) {
    return suggest("Quieter picks, away from the usual crowds:", tagged("quiet", "calm", "eco"));
  }
  if (/\b(romantic|couples?|honeymoon)\b/.test(question)) {
    return suggest("This site doesn't mark places as romantic. If you want somewhere quiet, try:", tagged("quiet", "calm", "eco"));
  }
  if (!place && /\b(famous|popular|must (see|visit|do)|top (places|sights|attractions)|what (to|should i) see)\b/.test(question)) {
    return finish("Goa is best known for its beaches, old churches, the Latin quarter in Panaji, coastal forts and Dudhsagar Falls. Open Explore to browse them.", [], false);
  }
  const hours = named.length === 0 ? /\b([1-8]) (hours?|hrs?|ghante)\b/.exec(question) : null;
  if (hours) {
    const limit = Number(hours[1]) * 60;
    const short = places
      .filter((p) => p.usual_visit_minutes && p.usual_visit_minutes <= limit && (!zone || p.zone === zone.zone))
      .slice(0, 5);
    return suggest(`A visit to each of these usually fits in ${hours[1]} ${hours[1] === "1" ? "hour" : "hours"}, not counting travel:`, short);
  }

  if (/\b(vs|versus|or|compare|quieter|calmer|busier|better)\b/.test(question)) {
    const covered = new Set(named.map((p) => p.zone));
    const targets = [
      ...named.map((p) => ({ name: p.name, zone: status.zones.find((z) => z.zone === p.zone), place: p as Place | undefined })),
      ...status.zones
        .filter((z) => mentionsZone(question, z) && !covered.has(z.zone))
        .map((z) => ({ name: z.name, zone: z, place: undefined })),
    ];
    if (targets.length >= 2) {
      const [a, b] = targets;
      const linked = [a.place, b.place].filter((p): p is Place => Boolean(p));
      if (a.zone && a.zone.zone === b.zone?.zone) {
        return finish(`${a.name} and ${b.name} are both in ${a.zone.name}, so they share one crowd reading. ${describe(a.zone)}`, linked);
      }
      if (a.zone?.feels_like && b.zone?.feels_like && !a.zone.out_of_date && !b.zone.out_of_date) {
        const [calmer, busier] = a.zone.score_out_of_100! <= b.zone.score_out_of_100! ? [a, b] : [b, a];
        const verdict =
          calmer.zone!.score_out_of_100 === busier.zone!.score_out_of_100
            ? `${a.name} and ${b.name} are about as busy as each other right now.`
            : `${calmer.name} is in the calmer area right now.`;
        return finish(`${verdict}\n- ${a.name}: ${a.zone.feels_like}\n- ${b.name}: ${b.zone.feels_like}`, linked);
      }
      return finish(`I don't have a current reading for both ${a.name} and ${b.name}.`, linked);
    }
  }

  if (zone && /\bscore\b/.test(question) && zone.score_out_of_100 !== null) {
    return finish(`${zone.name} is at ${zone.score_out_of_100} out of 100. ${SCORE_EXPLANATION}`, place ? [place] : [], false);
  }

  if (OTHER_TIME.test(question) && CROWD_WORDS.test(question)) {
    const lead = "I can't forecast a particular day or time.";
    if (!zone) return finish(`${lead} Ask me about an area or beach and I'll tell you its usual quiet hours.`, [], false);
    const day = await lookUpTypicalDay(context, place?.name ?? zone.zone);
    const usual =
      day.quietest_hours && day.busiest_hours
        ? ` In the past week, ${day.area} was usually quietest around ${day.quietest_hours.join(", ")} and busiest around ${day.busiest_hours.join(", ")}.`
        : "";
    return finish(`${lead}${usual}`, place ? [place] : []);
  }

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

  if (place && /\b(near|nearby|around|close to)\b/.test(question) && /\b(places?|things?|see|do|visit|what|whats)\b/.test(question)) {
    const others = places.filter((p) => p.zone === place.zone && p.id !== place.id).slice(0, 5);
    return others.length > 0
      ? finish(`Also in ${zone?.name ?? "the same area"}:\n${listNames(others.map((p) => p.name))}`, others, false)
      : finish(`This site doesn't list other places near ${place.name}.`, [place], false);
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
