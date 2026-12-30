import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { openDatabase, type Database } from "../lib/db/engine.ts";
import { adminClientFor, prepare } from "../lib/db/local.ts";
import type { DbClient } from "../lib/db/query.ts";
import { answerFromRules, CANNOT_ANSWER } from "../lib/intelligence/assistant/built-in-answers.ts";
import { lookUpDistance, lookUpFacilities, lookUpPlaceDetails, lookUpTypicalDay } from "../lib/intelligence/assistant/data-lookups.ts";

globalThis.fetch = () => Promise.reject(new Error("offline"));
const NOW = new Date("2026-12-29T12:30:00.000Z");
let database: Database;
let db: DbClient;
before(async () => {
  database = await prepare(await openDatabase(), NOW);
  db = adminClientFor(database);
});
after(() => database.close());
const context = () => ({ db, destination: "goa", now: NOW });

/**
 * Questions visitors might ask, each with what a good built-in answer contains.
 * Add a line here when a real question is answered badly.
 */
const QUESTIONS: Array<[question: string, expected: RegExp]> = [
  ["hi", /^Hi! Ask me/],
  ["What can you do?", /^Hi! Ask me/],
  ["thank you", /welcome/],
  ["Someone is drowning, help", /call 112/],
  ["Where can I report litter?", /Report page/],
  ["The toilet is broken", /Report page/],
  ["Where is it quiet right now?", /^Calmest areas/],
  ["bheed kam kahan hai?", /^Calmest areas/],
  ["Which area is the busiest?", /^Busiest right now/],
  ["Which beaches are quiet?", /^Beaches in the calmest/],
  ["Is Calangute crowded?", /^North Coast Hub/],
  ["Where should I go instead of Baga Beach?", /^Calmer than Baga Beach/],
  ["Baga ke badle kahan jaaye?", /Baga Beach/],
  ["When is the best time to visit Baga Beach?", /usually quietest around \d\d:00/],
  ["What time should I go to Colva?", /usually quietest/],
  ["Is Baga worth it this evening?", /Listed best time for Baga Beach/],
  ["Tell me about Baga Beach", /^Baga Beach: .*Where:/s],
  ["What are the opening hours of Baga Beach?", /doesn't list opening hours/],
  ["Is there parking at Baga Beach?", /Parking listed for/],
  ["toilets near Baga", /(Toilets listed for|No toilets are listed for)/],
  ["Where can I find a toilet?", /which beach or area/],
  ["How far is Baga Beach from Colva Beach?", /km in a straight line/],
  ["Show me some beaches", /^Listed:\n- /],
  ["Any forts to see?", /^Listed:\n- .*Fort/],
  ["markets in Goa", /(^Listed:|doesn't list any)/],
  ["good morning", /^Hello!/],
  ["bye", /^Goodbye/],
  ["ok", /^Anything else/],
  ["Who are you?", /GOA Pulse assistant/],
  ["What is this website?", /^GOA Pulse helps/],
  ["Is this data real?", /^No\. The crowd readings are simulated/],
  ["How do you know the crowd?", /^The crowd score/],
  ["What is the crowd score?", /^The crowd score/],
  ["What is the crowd score at Baga Beach?", /^North Coast Hub.* is at \d+ out of 100/],
  ["Do I need an account?", /without an account/],
  ["Can I save a place?", /My Trips/],
  ["Plan a one day trip", /Trip Planner/],
  ["What is the best time of year to visit Goa?", /^November to February/],
  ["How is the weather?", /don't have a weather forecast/],
  ["Will it rain today?", /don't have a weather forecast/],
  ["Is it safe to swim?", /lifeguards/],
  ["What should I wear to a church?", /shoulders and knees/],
  ["Is alcohol allowed on beaches?", /don't have checked rules/],
  ["How do I get to Goa?", /two airports/],
  ["Where can I rent a scooter?", /valid licence/],
  ["Where to stay?", /doesn't list places to stay/],
  ["Where is the nearest ATM?", /doesn't list ATMs/],
  ["I lost my wallet", /police station/],
  ["Any wheelchair accessible places?", /accessibility information/],
  ["Where to eat near Calangute?", /doesn't list restaurants/],
  ["Nightlife in Goa", /doesn't list bars or clubs/],
  ["Good places for kids", /^Tagged as good for families/],
  ["Show me some hidden gems", /^Quieter picks/],
  ["Romantic places", /doesn't mark places as romantic/],
  ["What is famous in Goa?", /^Goa is best known/],
  ["What can I do in 2 hours?", /fits in 2 hours/],
  ["Aguada vs Chapora, which is quieter?", /(calmer area|as busy as each other|share one crowd reading)/],
  ["Is Baga or Colva calmer?", /calmer area right now/],
  ["Places near Baga Beach", /^Also in North Coast Hub/],
  ["How crowded is it on weekends?", /can't forecast/],
  ["How busy will Panaji be at 6 pm?", /can't forecast.*usually quietest/],
];

test("visitor questions get the right kind of built-in answer", async () => {
  const wrong: string[] = [];
  for (const [question, expected] of QUESTIONS) {
    const { text } = await answerFromRules(context(), question);
    if (!expected.test(text)) wrong.push(`${question} -> ${text.slice(0, 80)}`);
  }
  assert.deepEqual(wrong, []);
});

test("general questions are left to the AI", async () => {
  for (const question of ["Who won the match?", "What is the best phone?", "Write me a poem"]) {
    assert.equal((await answerFromRules(context(), question, "south-coast-calm")).text, CANNOT_ANSWER, question);
  }
});

test("lookups read the database and report what they cannot find", async () => {
  const details = await lookUpPlaceDetails(context(), "Baga Beach");
  assert.ok("facilities" in details && details.facilities!.length > 0);
  assert.equal((await lookUpPlaceDetails(context(), "Eiffel Tower")).place, null);
  const parking = await lookUpFacilities(context(), { type: "parking", near: "Baga Beach" });
  assert.ok(parking.total > 0 && parking.facilities.every((f) => f.type === "parking"));
  assert.equal((await lookUpFacilities(context(), { near: "Narnia" })).total, 0);
  const day = await lookUpTypicalDay(context(), "north-coast-hub");
  assert.ok("quietest_hours" in day && day.quietest_hours!.length === 3);
  assert.equal((await lookUpDistance(context(), "Baga Beach", "Narnia")).straight_line_km, null);
});

test("no lookup exposes staff data", async () => {
  const all = JSON.stringify([
    await lookUpPlaceDetails(context(), "Baga Beach"),
    await lookUpFacilities(context(), {}),
    await lookUpTypicalDay(context(), "Baga Beach"),
  ]);
  assert.doesNotMatch(all, /incident|assigned|reporter|email|task_/i);
});