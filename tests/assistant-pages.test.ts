import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { PAGE_KEYS, PAGES, pageFor } from "../lib/intelligence/assistant/pages.ts";

test("every page the assistant links to exists", () => {
  for (const key of PAGE_KEYS) assert.ok(existsSync(`app${PAGES[key].href.replace(/\/$/, "")}/page.tsx`), key);
});

test("requests to get somewhere find the page", () => {
  const cases = {
    "take me to the map": "map",
    "how do i report litter": "report",
    "i want to plan a trip": "planner",
    "where are my saved places": "trips",
    "open intelligence": "intelligence",
    "how do i sign in": "login",
    "map": "map",
  };
  for (const [question, page] of Object.entries(cases)) assert.equal(pageFor(question), page, question);
});

test("ordinary questions do not send the visitor elsewhere", () => {
  for (const question of [
    "where is it quiet right now",
    "when does fort aguada open",
    "where can i find toilets near calangute beach",
    "what is the weather forecast for goa tomorrow",
  ]) {
    assert.equal(pageFor(question), null, question);
  }
});
