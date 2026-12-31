/** The pages the assistant can send a visitor to. Links only ever come from this list. */
export const PAGES = {
  home: { name: "Home", href: "/", help: "The front page, with search and shortcuts to each part of the site." },
  explore: { name: "Explore", href: "/explore", help: "Browse and filter places, and save the ones you like." },
  map: { name: "Map", href: "/explore/map", help: "Map of places, calmer picks, crowd zones, parking and facilities. Toggle layers and tap a marker." },
  planner: { name: "Trip Planner", href: "/explore/planner", help: "Pick interests and pace, generate a route, then save it." },
  report: { name: "Report an issue", href: "/explore/report", help: "Report litter, parking, safety or a broken facility: choose the area and nearest place, describe it, send. Sending needs sign-in." },
  trips: { name: "My Trips", href: "/explore/trips", help: "Saved places, saved routes and the status of your reports." },
  intelligence: { name: "Intelligence", href: "/intelligence", help: "How busy each area is, the next few hours, and where to send visitors instead." },
  command: { name: "Command", href: "/command", help: "Staff workspace for incidents and tasks. Needs an authority account." },
  field: { name: "Field", href: "/field", help: "Assignments for field workers. Needs a field worker account." },
  admin: { name: "Admin", href: "/admin", help: "Manage access, destinations and records. Needs an administrator account." },
  login: { name: "Sign in", href: "/login", help: "Sign in, or create a visitor account." },
} as const;

export type PageKey = keyof typeof PAGES;
export const PAGE_KEYS = Object.keys(PAGES) as [PageKey, ...PageKey[]];

export const pageLink = (key: PageKey) => ({ name: PAGES[key].name, href: PAGES[key].href });

export const SITE_GUIDE = PAGE_KEYS.map((key) => `- ${key}: ${PAGES[key].help}`).join("\n");

// First match wins, so the narrower subjects come before "explore" and "home".
const SUBJECTS: Array<[PageKey, RegExp]> = [
  ["trips", /\b(my trips?|my reports?|saved (places?|trips?|routes?)|track (my )?report)\b/],
  ["planner", /\b(planner|itinerary|plan (a |my )?(trip|day|visit|route))\b/],
  ["report", /\b(report|complain\w*)\b/],
  ["map", /\bmap\b/],
  ["login", /\b(sign ?in|log ?in|sign ?up|register|create (an )?account)\b/],
  ["intelligence", /\b(intelligence|visitor flow)\b/],
  ["command", /\bcommand\b/],
  ["field", /\bfield\b/],
  ["admin", /\badmin\b/],
  ["home", /\bhome\b/],
  ["explore", /\bexplore\b/],
];

const WANTS_PAGE =
  /\b(take me|go to|goto|open|navigate|show( me)?|where (is|are|can i find) (the|my)|where do i|how (do|can|to)|i (want|need) to|can i|page|dikhao|kholo)\b/;

/** The page a question asks to get to, if it is that kind of question. */
export function pageFor(question: string): PageKey | null {
  const subject = SUBJECTS.find(([, words]) => words.test(question))?.[0];
  if (!subject) return null;
  // A bare page name, such as "map" or "trip planner", is a request for that page too.
  return WANTS_PAGE.test(question) || question.split(/\s+/).length <= 3 ? subject : null;
}
