import { lookUpAlternatives, lookUpPlaces, lookUpZones, normalize, type LookupContext } from "./lookups.ts";

/**
 * Answers common questions by fixed rules when the AI cannot be used. It
 * recognises a few kinds of question and says so when it does not.
 */
export interface BuiltInAnswer {
  text: string;
  places: Array<{ id: string; name: string }>;
}

type Zones = Awaited<ReturnType<typeof lookUpZones>>;
type Zone = Zones["zones"][number];
type Place = Awaited<ReturnType<typeof lookUpPlaces>>["places"][number];

export const CANNOT_ANSWER =
  "I can't answer that while the AI is unavailable. I can still tell you where it's quiet, how busy an area is, or where to go instead of a busy place.";

/** Words too common to identify one place or zone. */
const GENERIC = new Set(
  "beach fort church market temple north south coast coastal hub calm goa the of and old new river hills hill island museum falls waterfall wildlife sanctuary".split(" ")
);

/** True when the question has the full name, or every distinctive word of it. */
function mentions(question: string, name: string): boolean {
  const padded = ` ${question} `;
  const wanted = normalize(name);
  if (wanted && padded.includes(` ${wanted} `)) return true;
  const distinctive = wanted.split(" ").filter((word) => word.length > 2 && !GENERIC.has(word));
  return distinctive.length > 0 && distinctive.every((word) => padded.includes(` ${word} `));
}

/** Zone names look like "North Coast Hub (Calangute–Baga)", and either locality identifies the zone. */
const mentionsZone = (question: string, zone: Zone) =>
  zone.name.split(/[()–&,/]/).some((part) => normalize(part) && mentions(question, part));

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
  const [status, { places }] = await Promise.all([lookUpZones(context), lookUpPlaces(context, {}, Infinity)]);
  const finish = (text: string, linked: Place[] | BuiltInAnswer["places"] = []): BuiltInAnswer => ({
    text: status.simulated_data ? `${text}\n\nCrowd readings are simulated for this demo.` : text,
    places: linked.map(({ id, name }) => ({ id, name })),
  });

  const place = places
    .filter((p) => mentions(question, p.name))
    .sort((a, b) => b.name.length - a.name.length)[0];

  if (place && /\b(instead|alternatives?|avoid|other than|similar|jagah|badle)\b/.test(question)) {
    const { alternatives } = await lookUpAlternatives(context, place.name);
    const best = alternatives.slice(0, 3);
    return best.length > 0
      ? finish(`Calmer than ${place.name} right now:\n${listNames(best.map((a) => a.name))}`, best)
      : finish(`No calmer match for ${place.name} right now. It may not be busy at the moment.`, [place]);
  }

  const zone =
    status.zones.find((z) => z.zone === place?.zone) ??
    status.zones.find((z) => mentionsZone(question, z)) ??
    (/\b(this (area|zone|place)|here|yahan)\b/.test(question)
      ? status.zones.find((z) => z.zone === selectedZone)
      : undefined);
  const aboutVisiting =
    /\b(busy|busiest|crowd\w*|quiet\w*|calm\w*|peaceful|empty|packed|rush|bheed|shant|shaant|khali|when|best|worth|visit|go)\b/.test(question);
  if (zone && aboutVisiting) {
    const timing = place?.best_visit_window ? `\nListed best time for ${place.name}: ${place.best_visit_window}.` : "";
    return finish(`${describe(zone)} ${zone.tip ?? ""}${timing}`.trim(), place ? [place] : []);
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
  return { text: CANNOT_ANSWER, places: [] };
}
