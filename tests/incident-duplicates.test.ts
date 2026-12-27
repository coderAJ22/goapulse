import test from "node:test";
import assert from "node:assert/strict";
import { findPossibleDuplicateIncidents } from "../lib/utils/incident-duplicates.ts";
import type { IncidentCandidate } from "../lib/utils/incident-duplicates.ts";

const BASE: IncidentCandidate = {
  id: "inc-2",
  destination_id: "dest-goa",
  zone_id: "zone-north",
  title: "Trash overflowing beside Baga Creek bridge path",
  description: "Waste bins overflowing near Baga Creek walkway blocking pedestrians.",
  category: "waste",
  status: "reported",
  lat: 15.5584,
  lng: 73.7526,
  created_at: "2026-12-27T12:00:00.000Z",
};

test("findPossibleDuplicateIncidents flags nearby similar waste reports", () => {
  const candidates: IncidentCandidate[] = [
    {
      id: "inc-1",
      destination_id: "dest-goa",
      zone_id: "zone-north",
      title: "Overflowing waste bin near Baga Creek walkway",
      description: "Bins at Baga Creek are full and litter spills onto the footpath.",
      category: "waste",
      status: "triaged",
      lat: 15.5582,
      lng: 73.7524,
      created_at: "2026-12-27T09:00:00.000Z",
    },
    {
      id: "inc-other-zone",
      destination_id: "dest-goa",
      zone_id: "zone-south",
      title: "Overflowing waste bin near Baga Creek walkway",
      description: "Same text but different zone.",
      category: "waste",
      status: "reported",
      lat: 15.2577,
      lng: 73.9225,
      created_at: "2026-12-27T11:00:00.000Z",
    },
    {
      id: "inc-old",
      destination_id: "dest-goa",
      zone_id: "zone-north",
      title: "Overflowing waste bin near Baga Creek walkway",
      description: "Outside 24-hour window.",
      category: "waste",
      status: "resolved",
      lat: 15.5582,
      lng: 73.7524,
      created_at: "2026-12-20T09:00:00.000Z",
    },
    {
      id: "inc-dismissed",
      destination_id: "dest-goa",
      zone_id: "zone-north",
      title: "Overflowing waste bin near Baga Creek walkway",
      description: "Already dismissed.",
      category: "waste",
      status: "dismissed",
      lat: 15.5582,
      lng: 73.7524,
      created_at: "2026-12-27T10:00:00.000Z",
    },
  ];

  const matches = findPossibleDuplicateIncidents(BASE, candidates);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, "inc-1");
  assert.ok(matches[0].similarity_score >= 0.45);
  assert.ok(matches[0].distance_m !== null && matches[0].distance_m < 100);
  assert.ok(matches[0].reason.includes("same category"));
});
