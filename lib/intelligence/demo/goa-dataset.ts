import type {
  FacilityStatus,
  FacilityType,
  IncidentCategory,
  IncidentSeverity,
  PlaceCategory,
} from "@/types/database";
import { GOA_OFFSET } from "./visitor-model.ts";

/**
 * Generated demo data that extends database/seed.sql: more Goa zones and places,
 * and two weeks of reports with the field work that closed them. The places are
 * real, with approximate positions. Capacities, facility states and every report
 * are invented.
 */
const GOA = "11111111-1111-1111-1111-111111111111";
const HOUR = 3_600_000;
const MINUTE = 60_000;
const DAYS = 13;

const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const seededZone = (n: number) => `22222222-2222-2222-2222-${String(n).padStart(12, "0")}`;
const seededPlace = (n: number) => `33333333-3333-3333-3333-${String(n).padStart(12, "0")}`;
const newPlace = (n: number) => id("bbbb0002", n);

const ZONES: Array<[n: number, slug: string, name: string, type: string, description: string, lat: number, lng: number, capacity: number]> = [
  [5, "candolim-aguada", "Candolim & Aguada", "coastal_mixed", "Long resort beach running south to the seventeenth-century fort at Aguada.", 15.506, 73.767, 9500],
  [6, "mandrem-arambol", "Mandrem–Arambol", "coastal_low_density", "Quieter far-north beaches with a sweet-water lagoon and a slower pace.", 15.671, 73.709, 6500],
  [7, "colva-majorda", "Colva–Majorda", "coastal_mixed", "Wide family beaches close to Margao, busiest at weekends.", 15.292, 73.909, 8000],
  [8, "mollem-dudhsagar", "Mollem & Dudhsagar", "nature", "Forest, wildlife sanctuary and waterfall with limited jeep access.", 15.345, 74.27, 2500],
];

const PLACES: Array<[n: number, zone: number, slug: string, name: string, category: PlaceCategory, description: string, lat: number, lng: number, address: string, capacity: number, window: string, minutes: number, tags: string[], calmer: boolean]> = [
  [1, 5, "candolim-beach", "Candolim Beach", "beach", "Long, open beach with shacks and easy parking behind the dunes.", 15.518, 73.7626, "Candolim, Bardez, North Goa", 5000, "07:00–10:00", 120, ["beach", "family", "dining"], false],
  [2, 5, "fort-aguada", "Fort Aguada", "heritage", "Portuguese-era fort and lighthouse above the Mandovi estuary.", 15.4926, 73.7737, "Sinquerim, Bardez, North Goa", 1800, "09:30–11:30", 75, ["heritage", "viewpoint", "history"], false],
  [3, 6, "arambol-beach", "Arambol Beach", "beach", "Relaxed northern beach with evening music and a short walk to the lagoon.", 15.6847, 73.7033, "Arambol, Pernem, North Goa", 3500, "08:00–11:00", 150, ["beach", "calm", "music", "nature"], true],
  [4, 6, "mandrem-beach", "Mandrem Beach", "beach", "Wide, quiet sand separated from the village by a shallow creek.", 15.658, 73.713, "Mandrem, Pernem, North Goa", 2500, "All day (off-peak)", 150, ["beach", "quiet", "eco", "family"], true],
  [5, 7, "colva-beach", "Colva Beach", "beach", "Popular South Goa beach that fills up at weekends.", 15.2767, 73.913, "Colva, Salcete, South Goa", 4500, "07:00–10:00", 120, ["beach", "family", "dining"], false],
  [6, 7, "majorda-beach", "Majorda Beach", "beach", "Broad beach north of Colva with space to spread out.", 15.311, 73.904, "Majorda, Salcete, South Goa", 3000, "07:00–11:00", 150, ["beach", "calm", "family"], true],
  [7, 8, "dudhsagar-falls", "Dudhsagar Falls", "nature", "Four-tier waterfall in the forest, reached by jeep from Kulem.", 15.3144, 74.3143, "Sonaulim, South Goa", 1200, "09:00–12:00", 180, ["nature", "waterfall", "adventure"], false],
  [8, 2, "basilica-of-bom-jesus", "Basilica of Bom Jesus", "heritage", "World Heritage church in Old Goa, busiest around late morning.", 15.5009, 73.9116, "Old Goa, Tiswadi, North Goa", 2200, "09:00–10:30", 60, ["heritage", "culture", "history"], true],
  [9, 3, "anjuna-beach", "Anjuna Beach", "beach", "Rocky, lively beach known for its Wednesday flea market.", 15.5739, 73.7407, "Anjuna, Bardez, North Goa", 3500, "08:00–11:00", 120, ["beach", "lively", "markets"], false],
  [10, 4, "palolem-beach", "Palolem Beach", "beach", "Sheltered crescent with calm water, kayaks and beach huts.", 15.01, 74.0232, "Palolem, Canacona, South Goa", 3200, "07:30–11:00", 180, ["beach", "calm", "family", "water-sports"], true],
];

const FACILITIES: Array<[n: number, zone: number, place: string, name: string, type: FacilityType, status: FacilityStatus, lat: number, lng: number]> = [
  [1, 5, newPlace(1), "Candolim Beach Parking", "parking", "operational", 15.5185, 73.7645],
  [2, 5, newPlace(1), "Candolim Lifeguard Post", "lifeguard", "operational", 15.5178, 73.762],
  [3, 5, newPlace(2), "Aguada Visitor Restrooms", "restroom", "degraded", 15.4931, 73.7745],
  [4, 5, newPlace(2), "Sinquerim Waste Point", "waste_station", "operational", 15.4985, 73.7678],
  [5, 6, newPlace(3), "Arambol Lifeguard Post", "lifeguard", "operational", 15.6843, 73.7028],
  [6, 6, newPlace(3), "Arambol Village Parking", "parking", "operational", 15.6852, 73.7061],
  [7, 6, newPlace(4), "Mandrem Water Refill Point", "drinking_water", "operational", 15.6584, 73.7146],
  [8, 7, newPlace(5), "Colva Beach Restrooms", "restroom", "degraded", 15.277, 73.9142],
  [9, 7, newPlace(5), "Colva Circle Parking", "parking", "operational", 15.2775, 73.9158],
  [10, 7, newPlace(6), "Majorda Lifeguard Post", "lifeguard", "operational", 15.3108, 73.9034],
  [11, 8, newPlace(7), "Kulem Jeep Stand", "transit_stop", "operational", 15.334, 74.247],
  [12, 8, newPlace(7), "Dudhsagar Trail First-Aid", "medical", "degraded", 15.3158, 74.3105],
  [13, 8, newPlace(7), "Mollem Forest Info Desk", "info_desk", "operational", 15.377, 74.227],
  [14, 2, newPlace(8), "Old Goa Coach Parking", "parking", "operational", 15.5021, 73.9102],
  [15, 2, newPlace(8), "Old Goa Restrooms", "restroom", "degraded", 15.5014, 73.9125],
  [16, 3, newPlace(9), "Anjuna Market Parking", "parking", "operational", 15.5746, 73.743],
  [17, 3, newPlace(9), "Anjuna Lifeguard Post", "lifeguard", "operational", 15.5735, 73.7402],
  [18, 4, newPlace(10), "Palolem Lifeguard Post", "lifeguard", "operational", 15.0098, 74.0228],
];

/** Where reports happen, and how often relative to each other. */
const SPOTS: Array<[zone: number, place: string, name: string, lat: number, lng: number, weight: number]> = [
  [1, seededPlace(1), "Baga Beach", 15.5553, 73.7517, 6],
  [1, seededPlace(2), "Calangute Beach", 15.5439, 73.7553, 6],
  [2, seededPlace(3), "Fontainhas", 15.4959, 73.8318, 2],
  [2, newPlace(8), "Old Goa", 15.5009, 73.9116, 2],
  [3, seededPlace(4), "Chapora Fort", 15.6056, 73.7364, 3],
  [3, newPlace(9), "Anjuna Beach", 15.5739, 73.7407, 3],
  [4, newPlace(10), "Palolem Beach", 15.01, 74.0232, 1],
  [5, newPlace(1), "Candolim Beach", 15.518, 73.7626, 3],
  [5, newPlace(2), "Fort Aguada", 15.4926, 73.7737, 2],
  [6, newPlace(3), "Arambol Beach", 15.6847, 73.7033, 1],
  [7, newPlace(5), "Colva Beach", 15.2767, 73.913, 2],
  [8, newPlace(7), "Dudhsagar Falls", 15.3144, 74.3143, 2],
];

interface Kind {
  category: IncidentCategory;
  severity: IncidentSeverity;
  title: string;
  description: string;
  task: string;
  result: string;
}
const KINDS: Kind[] = [
  { category: "waste", severity: "medium", title: "Overflowing bins near", description: "Bins are full and litter is spreading onto the path.", task: "Clear overflowing bins near", result: "Bins emptied and the path swept." },
  { category: "traffic", severity: "high", title: "Traffic jam at the approach to", description: "Cars are blocking the road and the parking area is full.", task: "Manage the traffic queue at", result: "Queue cleared and overflow parking opened." },
  { category: "overcrowding", severity: "medium", title: "Heavy crowd at the entrance of", description: "The entrance is crowded and people are struggling to get through.", task: "Set up a crowd lane at", result: "Separate entry and exit lanes marked." },
  { category: "safety", severity: "high", title: "Slippery steps at", description: "The steps are slippery and someone was nearly injured.", task: "Make the steps safe at", result: "Steps cleaned and a warning sign placed." },
  { category: "facility_issue", severity: "low", title: "Restroom out of water at", description: "The public toilet has no running water.", task: "Restore the water supply at", result: "Water tank refilled and taps checked." },
  { category: "infrastructure", severity: "medium", title: "Broken street light near", description: "The street light is broken and the walkway is dark after sunset.", task: "Repair the street light near", result: "Lamp replaced and tested." },
];

/** Reports still open when the data is created: [spot, kind, hours ago, status]. */
const OPEN_REPORTS: Array<[spot: number, kind: number, hoursAgo: number, status: "reported" | "triaged"]> = [
  [7, 0, 2.5, "reported"],
  [8, 2, 5, "triaged"],
  [10, 4, 7, "reported"],
  [11, 3, 3.5, "triaged"],
  [5, 1, 1.5, "reported"],
];

/** Small seeded generator, so everyone on the team gets the same data. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateGoaData(now: Date, team: { authority: string; workers: string[] }) {
  const random = createRandom(20261229);
  const between = (low: number, high: number) => low + random() * (high - low);
  const iso = (time: number) => new Date(time).toISOString();
  const checked = iso(now.getTime() - 40 * MINUTE);

  const zones = ZONES.map(([n, slug, name, zone_type, description, center_lat, center_lng, recommended_capacity]) => ({
    id: seededZone(n), destination_id: GOA, slug, name, zone_type, description, center_lat, center_lng, recommended_capacity,
  }));
  const places = PLACES.map(
    ([n, zone, slug, name, category, description, lat, lng, address, recommended_capacity, best_visit_window, avg_visit_duration_min, tags, is_alternative_candidate]) => ({
      id: newPlace(n), destination_id: GOA, zone_id: seededZone(zone), slug, name, category, description, lat, lng, address,
      recommended_capacity, best_visit_window, avg_visit_duration_min, tags, is_alternative_candidate,
    })
  );
  const facilities = FACILITIES.map(([n, zone, place_id, name, facility_type, status, lat, lng]) => ({
    id: id("bbbb0003", n), destination_id: GOA, zone_id: seededZone(zone), place_id, name, facility_type, status, lat, lng,
    capacity_notes: "Demo: generated facility record", last_checked_at: checked,
  }));

  const incidents: Array<Record<string, unknown>> = [];
  const updates: Array<Record<string, unknown>> = [];
  const tasks: Array<Record<string, unknown>> = [];
  const evidence: Array<Record<string, unknown>> = [];

  const addIncident = (spot: (typeof SPOTS)[number], kind: Kind, created: number, status: string, resolved: number | null) => {
    const [zone, place_id, name, lat, lng] = spot;
    const incident = {
      id: id("bbbb0004", incidents.length + 1), destination_id: GOA, zone_id: seededZone(zone), place_id,
      title: `${kind.title} ${name}`, description: `Demo report: ${kind.description}`,
      category: kind.category, severity: kind.severity, status,
      lat: Number((lat + between(-0.0015, 0.0015)).toFixed(5)), lng: Number((lng + between(-0.0015, 0.0015)).toFixed(5)),
      source: "demo", is_demo: true, resolved_at: resolved === null ? null : iso(resolved), created_at: iso(created),
    };
    incidents.push(incident);
    return incident;
  };
  const addUpdate = (incident_id: string, previous_status: string, new_status: string, note: string, time: number) =>
    updates.push({
      id: id("bbbb0005", updates.length + 1), incident_id, author_id: team.authority, previous_status, new_status,
      note: `Demo update: ${note}`, created_at: iso(time),
    });

  const weighted = SPOTS.flatMap((spot) => Array<typeof spot>(spot[5]).fill(spot));
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  const localMidnight = Math.floor((now.getTime() + GOA_OFFSET) / (24 * HOUR)) * 24 * HOUR - GOA_OFFSET;

  for (let day = DAYS; day >= 1; day -= 1) {
    const reports = 3 + Math.floor(random() * 3);
    for (let i = 0; i < reports; i += 1) {
      const spot = pick(weighted);
      const kind = pick(KINDS);
      const created = localMidnight - day * 24 * HOUR + between(8, 19) * HOUR;
      const triaged = created + between(10, 45) * MINUTE;
      const assigned = triaged + between(5, 40) * MINUTE;
      const started = assigned + between(15, 90) * MINUTE;
      const completed = started + between(40, 150) * MINUTE;
      const verified = completed + between(10, 60) * MINUTE;
      const worker = pick(team.workers);
      // Reports from last night may not be finished yet when the data is created in the morning.
      if (verified > now.getTime()) continue;

      const incident = addIncident(spot, kind, created, "resolved", verified);
      addUpdate(incident.id, "reported", "triaged", "Report confirmed.", triaged);
      addUpdate(incident.id, "triaged", "assigned", "Field crew assigned.", assigned);
      addUpdate(incident.id, "assigned", "in_progress", "Crew on site.", started);
      addUpdate(incident.id, "in_progress", "resolved", "Work checked and closed.", verified);
      const task = {
        id: id("bbbb0006", tasks.length + 1), destination_id: GOA, zone_id: incident.zone_id, incident_id: incident.id,
        assigned_to: worker, assigned_by: team.authority, title: `${kind.task} ${spot[2]}`,
        instructions: "Demo task: complete the work and add a note or photo.",
        priority: kind.severity === "high" ? "high" : kind.severity === "low" ? "low" : "medium",
        status: "verified", due_at: iso(assigned + 6 * HOUR), started_at: iso(started), completed_at: iso(completed),
        verified_at: iso(verified), verified_by: team.authority, is_demo: true, created_at: iso(assigned),
      };
      tasks.push(task);
      evidence.push({
        id: id("bbbb0007", evidence.length + 1), task_id: task.id, submitted_by: worker, evidence_type: "note",
        notes: `Demo evidence: ${kind.result}`, lat: incident.lat, lng: incident.lng, verified: true,
        review_notes: "Demo verification: work confirmed.", created_at: iso(completed - 5 * MINUTE),
      });
    }
  }

  for (const [spot, kind, hoursAgo, status] of OPEN_REPORTS) {
    const created = now.getTime() - hoursAgo * HOUR;
    const incident = addIncident(SPOTS[spot], KINDS[kind], created, status, null);
    if (status === "triaged") addUpdate(incident.id, "reported", "triaged", "Report confirmed.", created + 20 * MINUTE);
  }

  return { zones, places, facilities, incidents, incident_updates: updates, tasks, task_evidence: evidence };
}
