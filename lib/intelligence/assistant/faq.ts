import type { PageKey } from "./pages.ts";

/**
 * Written answers for questions that need no lookup. Keep them general: do not
 * add prices, timings or local rules that nobody has checked.
 *
 * Each pattern is matched against the normalized question (lower case, no
 * punctuation). The first match wins.
 */
export interface FaqAnswer {
  words: RegExp;
  text: string;
  page?: PageKey;
}

export const SCORE_EXPLANATION =
  "The crowd score runs from 0 to 100, and higher means more pressure on an area. It combines how full the area is (40%), open incidents (25%), the state of facilities (20%) and traffic (15%). Readings in this demo are simulated.";

export const FAQ: FaqAnswer[] = [
  /* About the assistant and the site */
  {
    words: /\b(who|what) are you\b|\bwhat is this (chat|bot|assistant)\b|\bare you (a )?(bot|human|real|robot|ai)\b/,
    text: "I'm the GOA Pulse assistant, a demo chat that answers from written replies and this site's data. I'm not a person.",
  },
  {
    words: /\bwhat is (this (site|website|app)|goa pulse|place ?pulse)\b|\bwhat does this (site|website|app) do\b/,
    text: "GOA Pulse helps you find places in Goa, see how busy each area is, pick calmer alternatives and report problems.",
  },
  {
    words: /\b(is (this|the) (data|info\w*|reading\w*) (real|live|accurate|true)|real (time )?data|live data|where (does|is) (the|this) data)\b/,
    text: "No. The crowd readings are simulated for this demo, so don't plan a real trip around them.",
  },
  {
    words: /\bhow (do|does) (you|this|it) (know|work|calculate|measure)\b|\bhow (is|are) (the )?(crowd|score|reading)s? (calculated|measured|worked out)\b|\b(crowd|pressure) score\b.*\b(mean\w*|work\w*|calculat\w*)\b|^what (is|does) (the |a )?(crowd |pressure )?score( mean)?$|\bout of 100\b/,
    text: SCORE_EXPLANATION,
    page: "intelligence",
  },
  {
    words: /\b(do|must) i (need|have to (create|make)) (an )?(account|log ?in|sign ?in)\b|\bneed (an )?account\b|\bis (it|this) free\b/,
    text: "You can browse places, the map and crowd readings without an account. Sending a report needs sign-in.",
    page: "login",
  },
  {
    words: /\b(save|bookmark|favou?rite)\b.*\b(place|trip|route|beach)s?\b/,
    text: "Yes. Save places from Explore and routes from the Trip Planner, then find them under My Trips.",
    page: "explore",
  },
  {
    words: /\b(plan\b.*\b(trip|day|route|visit)|day plan|itinerary|one day (in|trip))\b/,
    text: "Use the Trip Planner: pick your interests and pace, and it generates a route you can save.",
    page: "planner",
  },

  /* Greetings */
  { words: /^good (morning|afternoon|evening)\b/, text: "Hello! Ask me where it's quiet, what to see, or how to use this site." },
  { words: /^(bye|goodbye|see you|good night)\b/, text: "Goodbye. Enjoy Goa!" },
  { words: /^(ok|okay|cool|great|nice|got it|accha|theek hai)$/, text: "Anything else? You can ask about crowds, places or facilities." },

  /* Goa basics */
  {
    words: /\b(time of (the )?year|season|which month|best month|monsoon)\b/,
    text: "November to February is the cooler, drier season and the busiest one. June to September is the monsoon, when the sea is rough and waterfalls are at their fullest.",
  },
  {
    words: /\b(weather|rain\w*|temperature|forecast|humid\w*)\b/,
    text: "I don't have a weather forecast. Check the India Meteorological Department or a weather app before you go.",
  },
  {
    words: /\b(swim\w*|sea safe|safe (in|at) the sea|tides?|currents?)\b/,
    text: "Swim only where lifeguards are on duty, follow their flags, and stay out of the water during the monsoon, at night or after drinking. In an emergency, call 112.",
  },
  {
    words: /\b(wear|dress|clothes|clothing)\b/,
    text: "At churches and temples, cover your shoulders and knees. Beachwear is for the beach, so carry something to put over it.",
  },
  {
    words: /\b(alcohol|drink(ing)? (beer|liquor)|beer|liquor|smok\w*)\b/,
    text: "I don't have checked rules on this. Follow the signs where you are and ask local staff or police.",
  },
  {
    words: /\b(how (do|can|to) (i |we )?(get|reach|come|travel) (to )?goa|reach goa|flights?|trains?|airport|railway)\b/,
    text: "Goa has two airports, Dabolim and Mopa, and long-distance trains stop at Madgaon and other stations. This site doesn't list timetables or fares.",
  },
  {
    words: /\b(get(ting)? around|travel (in|around|within)|rent\w*|scooter|bike|taxi|cab|auto ?rickshaw)\b/,
    text: "People mostly get around by taxi, rented scooter or car, and local bus. For a rental, you need a valid licence and should wear a helmet. This site doesn't list rental shops or fares.",
  },
  {
    words: /\b(hotels?|hostels?|resorts?|accommodation|where (to|can i|should i) stay|homestays?)\b/,
    text: "This site doesn't list places to stay.",
  },
  {
    words: /\b(atm|cash machine|bank|money exchange|currency)\b/,
    text: "This site doesn't list ATMs or banks. A map app will show the nearest one.",
  },
  {
    words: /\b(lost|stolen|theft|missing) (my )?(wallet|phone|bag|passport|purse|card|luggage)\b|\b(wallet|phone|bag|passport|purse) (was |got |is )?(lost|stolen|missing)\b/,
    text: "Report it at the nearest police station and keep a copy of the complaint. Block any bank cards or SIM straight away. If you are in danger, call 112.",
  },
  {
    words: /\b(wheel ?chair|accessib\w*|disabled|step free)\b/,
    text: "This site doesn't have accessibility information yet. Please check with the place before you go.",
  },
];
