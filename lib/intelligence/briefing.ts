import type {
  Destination,
  Facility,
  FacilityType,
  Incident,
  IncidentCategory,
  Place,
  PressureSnapshot,
  Task,
} from "@/types/database";
import type { ActionKind, Briefing, BriefingAction, ZoneAnalysis, ZoneBrief } from "@/types/intelligence";
import { BUSY_SCORE, distanceKm, findAlternatives } from "./alternatives.ts";
import { prioritizeIncident, toTaskPriority } from "./incident-classifier.ts";
import { buildOutlook } from "./outlook.ts";
import { describeOutlook, describeZone, type ScoreReading } from "./plain-language.ts";
import { simulateRedirect } from "./redirect.ts";
import { isActiveIncident, isImpairedFacility } from "./signals.ts";
import { findPossibleDuplicateIncidents } from "../utils/incident-duplicates.ts";

/**
 * Turns readings, reports and facility status into things people can act on:
 * what staff should do, and what visitors should be told. Fixed rules, no AI.
 * Nothing here changes a pressure score or writes to the database.
 */

const CROWDED = 0.9;
const CONGESTED = 0.7;
const REDIRECT_PERCENT = 20;

const CATEGORY_STEPS: Record<IncidentCategory, string[]> = {
  overcrowding: ["Go to the busiest entry point", "Guide people towards open space or a calmer spot"],
  waste: ["Clear the reported spot", "Check the nearest waste collection point is not full"],
  safety: ["Secure the area so nobody walks into it", "Call 112 if anyone is hurt or in danger"],
  infrastructure: ["Mark or cordon the damaged spot", "Note what repair is needed"],
  traffic: ["Keep the access road and emergency lane clear", "Point drivers to other parking"],
  environment: ["Keep people away from the affected area", "Report what you see to the environment team"],
  facility_issue: ["Check the facility and fix what you can", "Put up a notice if it stays closed"],
  other: ["Inspect the spot and describe what you find"],
};

const FACILITY_WORDS: Record<FacilityType, string> = {
  restroom: "restroom",
  parking: "parking",
  medical: "medical help",
  lifeguard: "lifeguard post",
  waste_station: "waste point",
  drinking_water: "drinking water",
  info_desk: "information desk",
  transit_stop: "transit stop",
};

/** Essentials whose loss can hurt someone come first. */
const CRITICAL_FACILITIES: FacilityType[] = ["medical", "lifeguard", "drinking_water"];

const CLOSED_TASKS: Task["status"][] = ["verified", "cancelled"];

/** A broken waste point is work for staff, not something a visitor plans around. */
const isVisitorFacing = (facility: Facility) => facility.facility_type !== "waste_station";

export interface BriefingInput {
  destination: Pick<Destination, "id" | "slug" | "name" | "timezone">;
  analyses: ZoneAnalysis[];
  /** Zone-level readings, a week's worth where available. */
  snapshots: PressureSnapshot[];
  places: Place[];
  facilities: Facility[];
  incidents: Incident[];
  tasks: Task[];
  /** Actions carry staff information, so visitors never receive them. */
  staff: boolean;
  now: Date;
}

/** The closest working facility of the same kind, preferring the same zone. */
export function nearestWorking(broken: Facility, facilities: Facility[]) {
  const working = facilities
    .filter((f) => f.id !== broken.id && f.facility_type === broken.facility_type && f.status === "operational")
    .map((facility) => ({ facility, km: distanceKm(broken, facility) }))
    .sort((a, b) => Number(a.facility.zone_id !== broken.zone_id) - Number(b.facility.zone_id !== broken.zone_id) || a.km - b.km);
  return working[0] ?? null;
}

const kmText = (km: number) => (km < 1 ? `${Math.max(1, Math.round(km * 10)) * 100} m` : `${Math.round(km * 10) / 10} km`);

function facilityNotice(broken: Facility, facilities: Facility[]): string {
  const what = FACILITY_WORDS[broken.facility_type];
  const state = broken.status === "offline" ? "closed" : "not fully working";
  const other = nearestWorking(broken, facilities);
  return other
    ? `${broken.name} is ${state}. Nearest working ${what}: ${other.facility.name}, about ${kmText(other.km)} away.`
    : `${broken.name} is ${state}. No other working ${what} is listed nearby, so plan ahead.`;
}

export function buildBriefing(input: BriefingInput): Briefing {
  const { destination, analyses, snapshots, places, facilities, staff, now } = input;
  const readings: ScoreReading[] = snapshots;
  const incidents = staff ? input.incidents.filter(isActiveIncident) : [];
  const openTasks = staff ? input.tasks.filter((t) => !CLOSED_TASKS.includes(t.status)) : [];
  const fresh = analyses.filter((z) => z.freshness !== "stale");

  const zones: ZoneBrief[] = analyses.map((zone) => {
    const alternative =
      zone.score === null || zone.score < BUSY_SCORE
        ? null
        : (places
            .filter((p) => p.zone_id === zone.zone_id)
            .flatMap((p) => findAlternatives(p, places, fresh, facilities, { limit: 1 }))
            .sort((a, b) => b.score - a.score || a.distance_km - b.distance_km)[0] ?? null);
    const words = describeZone(zone, {
      destination: destination.name,
      timeZone: destination.timezone,
      zones: analyses,
      readings,
      alternative,
    });
    const outlook = buildOutlook(
      zone.name,
      snapshots.filter((s) => s.zone_id === zone.zone_id),
      now,
    );
    const notices = facilities
      .filter((f) => f.zone_id === zone.zone_id && isImpairedFacility(f) && isVisitorFacing(f))
      .map((f) => facilityNotice(f, facilities));
    return {
      zone_id: zone.zone_id,
      name: zone.name,
      score: zone.score,
      level: zone.level,
      stale: zone.freshness === "stale",
      is_demo: zone.is_demo,
      recorded_at: zone.recorded_at,
      headline: words.headline,
      why: words.signals.flatMap((s) => (s.text ? [{ label: s.label, text: s.text }] : [])),
      comparison: [words.comparison.across_zones, words.comparison.versus_usual?.text].filter(
        (line): line is string => !!line,
      ),
      outlook: describeOutlook(outlook),
      outlook_direction: outlook.direction,
      rising_to: outlook.crossing?.direction === "up" ? outlook.crossing.level : null,
      visitor_tip: words.tip,
      facility_notices: notices,
      basis: words.basis,
    };
  });

  return {
    destination_id: destination.id,
    generated_at: now.toISOString(),
    is_demo: analyses.some((z) => z.is_demo),
    zones,
    actions: staff ? buildActions(input, zones, incidents, openTasks) : [],
  };
}

/** A ready-to-share message for the people in or heading to a zone. */
export function visitorMessage(zone: ZoneBrief): string {
  return [`${zone.name}: ${zone.headline}.`, zone.visitor_tip, ...zone.facility_notices].join(" ");
}

function buildActions(
  input: BriefingInput,
  briefs: ZoneBrief[],
  incidents: Incident[],
  openTasks: Task[],
): BriefingAction[] {
  const { analyses, facilities, now } = input;
  const actions: BriefingAction[] = [];

  for (const zone of analyses) {
    const brief = briefs.find((b) => b.zone_id === zone.zone_id)!;
    // Titles use the short name: "North Coast Hub", not "North Coast Hub (Calangute–Baga)".
    const short = zone.name.split(" (")[0];
    const inZone = incidents.filter((i) => i.zone_id === zone.zone_id);
    const zoneTasks = openTasks.filter((t) => t.zone_id === zone.zone_id);
    const add = (
      kind: ActionKind,
      action: Pick<BriefingAction, "title" | "why" | "steps" | "priority_score"> &
        Partial<Pick<BriefingAction, "incident_id" | "facility_id" | "task_id" | "visitor_message">>,
    ) => {
      const priority_score = Math.round(Math.min(100, action.priority_score));
      actions.push({
        incident_id: null,
        facility_id: null,
        task_id: zoneTasks.find((t) => t.title === action.title)?.id ?? null,
        visitor_message: visitorMessage(brief),
        ...action,
        key: [kind, zone.zone_id, action.incident_id ?? action.facility_id ?? "zone"].join(":"),
        kind,
        zone_id: zone.zone_id,
        priority_score,
        priority: toTaskPriority(priority_score),
      });
    };

    for (const incident of inZone) {
      const linked = openTasks.find((t) => t.incident_id === incident.id);
      const { score, reasons } = prioritizeIncident(incident, {
        zoneScore: zone.score,
        duplicateCount: findPossibleDuplicateIncidents(incident, inZone).length,
        now,
      });
      add("incident", {
        title: `Respond: ${incident.title}`.slice(0, 200),
        why: reasons,
        steps: [...CATEGORY_STEPS[incident.category], "Send a note or photo when it is done"],
        priority_score: score,
        incident_id: incident.id,
        ...(linked ? { task_id: linked.id } : {}),
      });
    }

    for (const facility of facilities.filter((f) => f.zone_id === zone.zone_id && isImpairedFacility(f))) {
      const linked = openTasks.find((t) => t.facility_id === facility.id);
      const other = nearestWorking(facility, facilities);
      add("facility", {
        title: `Restore ${facility.name}`.slice(0, 200),
        why: [`${facility.name} is ${facility.status}`, `Zone pressure is ${zone.score ?? "unknown"}`],
        steps: [
          `Check what is wrong with ${facility.name}`,
          other
            ? `Meanwhile, direct people to ${other.facility.name} (${kmText(other.km)})`
            : `Meanwhile, tell people there is no other ${FACILITY_WORDS[facility.facility_type]} nearby`,
          "Update the facility status once it works",
        ],
        visitor_message: isVisitorFacing(facility) ? facilityNotice(facility, facilities) : visitorMessage(brief),
        priority_score:
          30 +
          (zone.score ?? 0) * 0.4 +
          (facility.status === "offline" ? 15 : 0) +
          (CRITICAL_FACILITIES.includes(facility.facility_type) ? 15 : 0),
        facility_id: facility.id,
        ...(linked ? { task_id: linked.id } : {}),
      });
    }

    // An old reading is no basis for sending a crew or moving visitors.
    if (zone.score === null || zone.freshness === "stale") continue;
    const occupancy = zone.snapshot?.occupancy_ratio ?? null;
    const traffic = zone.snapshot?.traffic_index ?? null;

    if (occupancy !== null && occupancy >= CROWDED && zone.score >= BUSY_SCORE) {
      add("crowd", {
        title: `Manage the crowd in ${short}`,
        why: [
          `Visitors are at about ${Math.round(occupancy * 100)}% of recommended capacity`,
          `Zone pressure is ${zone.score}/100`,
        ],
        steps: [
          "Keep entry points and walkways moving",
          redirectStep(zone, analyses) ?? "Ask arriving visitors to come back later in the day",
          "Report back if it keeps building",
        ],
        priority_score: zone.score + 10,
      });
    }
    if (traffic !== null && traffic >= CONGESTED && zone.score >= BUSY_SCORE) {
      add("traffic", {
        title: `Ease traffic into ${short}`,
        why: [`Traffic index is ${Math.round(traffic * 100)}/100`, `Zone pressure is ${zone.score}/100`],
        steps: [...CATEGORY_STEPS.traffic, "Report back when the road is moving"],
        priority_score: zone.score + 5,
      });
    }
    if (brief.rising_to && LEVEL_RANK[brief.rising_to] >= LEVEL_RANK.elevated) {
      add("prepare", {
        title: `Get ready: ${short} is building up`,
        why: [brief.outlook.replace(/\.$/, ""), `Zone pressure is ${zone.score}/100 now`],
        steps: [
          "Position staff at entry points before the rush",
          "Check restrooms, water and waste points now",
          redirectStep(zone, analyses) ?? "Warn visitors that waits are likely",
        ],
        priority_score: zone.score + 5,
      });
    }
    if (zone.weather?.level === "warning") {
      add("weather", {
        title: `Weather safety check in ${short}`,
        why: [zone.weather.summary],
        steps: ["Warn people in exposed areas", "Check lifeguard and medical cover"],
        visitor_message: `${zone.name}: ${zone.weather.summary}`,
        priority_score: 80,
      });
    }
  }

  // Work nobody has picked up comes first.
  return actions.sort(
    (a, b) =>
      Number(!!a.task_id) - Number(!!b.task_id) || b.priority_score - a.priority_score || a.key.localeCompare(b.key),
  );
}

const LEVEL_RANK = { low: 0, moderate: 1, elevated: 2, high: 3, critical: 4 } as const;

/** Names the calmest zone that can take more people without becoming the problem. */
function redirectStep(from: ZoneAnalysis, analyses: ZoneAnalysis[]): string | null {
  const calmest = analyses
    .filter((z) => z.zone_id !== from.zone_id && z.score !== null && z.freshness !== "stale")
    .sort((a, b) => a.score! - b.score!);
  for (const to of calmest) {
    const outcome = simulateRedirect(from, to, REDIRECT_PERCENT);
    if (!outcome.ok) continue;
    const percent = Math.min(REDIRECT_PERCENT, outcome.simulation.max_safe_percent);
    if (percent > 0) return `Suggest ${to.name} to some visitors (it can take about ${percent}% of this crowd)`;
  }
  return null;
}

/** The task form text for an action, so a manager only has to pick a worker. */
export function actionInstructions(action: Pick<BriefingAction, "steps" | "why" | "visitor_message">): string {
  return [
    "What to do:",
    ...action.steps.map((step, i) => `${i + 1}. ${step}`),
    "",
    `Why: ${action.why.join("; ")}.`,
    "",
    `Tell visitors: ${action.visitor_message}`,
  ]
    .join("\n")
    .slice(0, 4000);
}
