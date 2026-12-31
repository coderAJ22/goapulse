import type {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  TaskPriority,
} from "@/types/database";
import type { IncidentClassification, IncidentPriority } from "@/types/intelligence";

/**
 * Keyword rules. Terms match from the start of a word, so "litter" also matches
 * "littering". An AI provider could later sit in front of classifyIncident(),
 * with these rules as the fallback.
 */
const CATEGORY_TERMS: Record<Exclude<IncidentCategory, "other">, string[]> = {
  overcrowding: ["crowd", "overcrowd", "packed", "stampede", "queue", "too many people", "congested walkway"],
  waste: ["waste", "trash", "garbage", "litter", "rubbish", "bin ", "bins", "dump", "plastic"],
  safety: ["hazard", "slip", "unsafe", "danger", "injur", "drown", "rip current", "accident", "loose", "theft", "harass", "fire", "unconscious", "collapse", "lifeguard", "exposed wire", "electrocut"],
  infrastructure: ["pothole", "road damage", "street light", "streetlight", "sign", "plaque", "railing", "bridge damage", "broken step", "pavement", "faded"],
  traffic: ["traffic", "parking", "gridlock", "car ", "cars", "vehicle", "jam", "bus ", "double parked"],
  environment: ["oil spill", "sewage", "dead fish", "turtle", "pollut", "erosion", "algae", "tar ball", "dune", "mangrove", "wildlife", "smoke"],
  facility_issue: ["toilet", "restroom", "washroom", "shower", "tap ", "drinking water", "water leak", "dripping", "out of order", "refill station", "changing room", "kiosk"],
};

const CRITICAL_TERMS = ["drown", "unconscious", "not breathing", "fire", "collapse", "stampede", "electrocut", "gas leak", "missing child"];
const HIGH_TERMS = ["injur", "hazard", "danger", "slip", "gridlock", "exposed wire", "sewage", "oil spill", "rip current", "accident", "harass", "unsafe"];
const LOW_TERMS = ["minor", "faded", "dripping", "small", "cosmetic", "graffiti", "hard to read"];

const SUGGESTED_ACTION: Record<IncidentCategory, string> = {
  overcrowding: "Send crowd marshals and direct visitors to calmer nearby zones.",
  waste: "Send a sanitation crew and check the nearest waste collection point.",
  safety: "Send the nearest field worker to secure the spot, and call emergency services if anyone is hurt.",
  infrastructure: "Schedule a maintenance inspection and mark the spot if it affects access.",
  traffic: "Send a traffic marshal and open overflow parking or a diversion.",
  environment: "Alert the environment team and restrict access until it is assessed.",
  facility_issue: "Assign a facility technician and update the facility status.",
  other: "Review manually and set a category.",
};

/** Removes phrases such as "nobody was injured" so they do not raise severity. */
const NEGATED =
  /\b(?:no|nobody|no one|not|without|none)\b(?:\s+(?:is|was|were|one|any|been|got|visible|risk|of)){0,3}\s+(?:injur\w*|hurt|fire|danger\w*|hazard\w*|accident\w*)/g;

function normalize(text: string): string {
  const clean = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  return ` ${clean.replace(NEGATED, " ").trim()} `;
}

/** A trailing space in a term means "whole word only". */
const findTerms = (text: string, terms: string[]) => terms.filter((t) => text.includes(` ${t}`));

export function classifyIncident(input: {
  title: string;
  description: string;
}): IncidentClassification {
  const title = normalize(input.title);
  const description = normalize(input.description);
  const all = `${title}${description}`;

  const ranked = (Object.entries(CATEGORY_TERMS) as Array<[IncidentCategory, string[]]>)
    .map(([category, terms]) => {
      const inTitle = findTerms(title, terms);
      const inDescription = findTerms(description, terms);
      return {
        category,
        points: inTitle.length * 2 + inDescription.length,
        terms: [...new Set([...inTitle, ...inDescription])].map((t) => t.trim()),
      };
    })
    .sort((a, b) => b.points - a.points);

  const [best, second] = ranked;
  const category: IncidentCategory = best.points > 0 ? best.category : "other";

  const critical = findTerms(all, CRITICAL_TERMS);
  const high = findTerms(all, HIGH_TERMS);
  const low = findTerms(all, LOW_TERMS);
  let severity: IncidentSeverity = "medium";
  let severityReason = "no severity keywords found, so the default applies";
  if (critical.length > 0) {
    severity = "critical";
    severityReason = `critical terms: ${critical.join(", ")}`;
  } else if (high.length > 0) {
    severity = "high";
    severityReason = `high-risk terms: ${high.join(", ")}`;
  } else if (category === "safety") {
    severity = "high";
    severityReason = "safety reports start at high";
  } else if (low.length > 0) {
    severity = "low";
    severityReason = `minor-issue terms: ${low.join(", ")}`;
  }

  const lead = best.points - second.points;
  const confidence =
    best.points >= 4 && lead >= 2 ? "high" : best.points >= 2 && lead >= 1 ? "medium" : "low";

  return {
    category,
    severity,
    confidence,
    method: "rules",
    matched_terms: best.points > 0 ? best.terms : [],
    rationale:
      (best.points > 0
        ? `Category "${category}" matched: ${best.terms.join(", ")}. `
        : "No category keywords matched. ") + `Severity "${severity}": ${severityReason}.`,
    suggested_action: SUGGESTED_ACTION[category],
  };
}

const SEVERITY_BASE: Record<IncidentSeverity, number> = {
  low: 20,
  medium: 45,
  high: 70,
  critical: 90,
};

export function toTaskPriority(score: number): TaskPriority {
  if (score >= 85) return "urgent";
  if (score >= 65) return "high";
  return score >= 40 ? "medium" : "low";
}

/** Severity sets the base. Zone pressure, waiting time and repeat reports add to it. */
export function prioritizeIncident(
  incident: Pick<Incident, "severity" | "status" | "created_at">,
  context: { zoneScore: number | null; duplicateCount: number; now: Date }
): IncidentPriority {
  const reasons = [`${incident.severity} severity`];
  let score = SEVERITY_BASE[incident.severity];

  if (context.zoneScore !== null) {
    score += context.zoneScore / 10;
    if (context.zoneScore >= 50) reasons.push(`zone pressure is ${context.zoneScore}/100`);
  }
  if (incident.status === "reported" || incident.status === "triaged") {
    const hours = Math.max(
      0,
      (context.now.getTime() - new Date(incident.created_at).getTime()) / 3_600_000
    );
    score += Math.min(8, hours);
    if (hours >= 1) reasons.push(`unassigned for ${Math.floor(hours)} h`);
  }
  if (context.duplicateCount > 0) {
    score += Math.min(6, context.duplicateCount * 3);
    reasons.push(`${context.duplicateCount} similar report(s)`);
  }

  const rounded = Math.round(Math.min(100, score));
  return { score: rounded, priority: toTaskPriority(rounded), reasons };
}
