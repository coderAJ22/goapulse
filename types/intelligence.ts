import type {
  ConfidenceLevel,
  DataSourceType,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  PressureLevel,
  PressureSnapshot,
  Recommendation,
  RecommendationTarget,
  RecommendationType,
  TaskPriority,
} from "./database";

/**
 * Deterministic numeric inputs used to calculate an explainable pressure score.
 * Keep this strictly separate from LLM-generated prose explanations.
 */
export interface PressureSignalInput {
  zoneId: string;
  /** Ratio of estimated visitors to recommended capacity (0.0 to 2.0+). */
  occupancyRatio: number | null;
  /** Normalized incident load in the zone (0.0 to 1.0). */
  incidentLoad: number | null;
  /** Ratio of degraded/offline facilities to total facilities (0.0 to 1.0). */
  facilityStrain: number | null;
  /** Normalized traffic/access congestion index (0.0 to 1.0). */
  trafficIndex: number | null;
  source: DataSourceType;
  recordedAt: string;
}

export interface PressureFactorBreakdown {
  key: "occupancy" | "incidents" | "facilities" | "traffic";
  label: string;
  normalizedValue: number;
  weight: number;
  contribution: number;
}

export interface PressureScoreResult {
  zoneId: string;
  score: number;
  level: PressureLevel;
  confidence: ConfidenceLevel;
  source: DataSourceType;
  recordedAt: string;
  factors: PressureFactorBreakdown[];
  summaryFormula: string;
}

export interface RecommendationDraft {
  zoneId: string;
  targetAudience: RecommendationTarget;
  recommendationType: RecommendationType;
  title: string;
  rationale: string;
  priorityScore: number;
  suggestedPlaceId?: string;
  source: DataSourceType;
  confidence: ConfidenceLevel;
}

/* ------------------------------------------------------------------ */
/* Response shapes for /api/intelligence/* and /api/analytics/*        */
/* snake_case matches the database rows other modules already consume. */
/* ------------------------------------------------------------------ */

export type Freshness = "fresh" | "aging" | "stale";
export type TrendDirection = "rising" | "falling" | "steady" | "unknown";

export interface ZoneTrend {
  direction: TrendDirection;
  delta: number | null;
  compared_to: string | null;
}

/** Shown next to the pressure score. It never changes the score. */
export interface WeatherAdvisory {
  level: "none" | "caution" | "warning";
  summary: string;
  temperature_c: number | null;
  wind_gust_kmh: number | null;
  observed_at: string;
  source: "partner_api";
  attribution: string;
}

export interface ZoneOperations {
  active_incidents: number;
  urgent_incidents: number;
  facilities_total: number;
  facilities_impaired: number;
}

export interface PlainSignal {
  key: PressureFactorBreakdown["key"];
  label: string;
  /** Null when the signal has no reading. */
  text: string | null;
}

export interface UsualComparison {
  text: string;
  /** Current score minus the usual score. */
  difference: number;
  usual_score: number;
  basis: "same_time_of_day" | "all_day";
  readings_used: number;
}

/** Everyday wording for a zone's reading. Rule-based, and never an input to the score. */
export interface ZonePlainLanguage {
  headline: string;
  analogy: string | null;
  signals: PlainSignal[];
  comparison: {
    across_zones: string | null;
    versus_usual: UsualComparison | null;
  };
  tip: string;
  /** Data origin, confidence and limits. Show it wherever the wording is shown. */
  basis: string;
}

export interface ZoneAnalysis {
  zone_id: string;
  slug: string;
  name: string;
  plain_language?: ZonePlainLanguage;
  zone_type: string;
  center_lat: number;
  center_lng: number;
  recommended_capacity: number | null;
  /** 1 = highest pressure. Null when the zone has no snapshot. */
  rank: number | null;
  score: number | null;
  level: PressureLevel | null;
  confidence: ConfidenceLevel;
  source: DataSourceType | null;
  is_demo: boolean;
  recorded_at: string | null;
  age_minutes: number | null;
  freshness: Freshness | null;
  trend: ZoneTrend;
  factors: PressureFactorBreakdown[];
  explanation: string;
  formula: string | null;
  snapshot: PressureSnapshot | null;
  weather: WeatherAdvisory | null;
  /** Staff only. */
  operations?: ZoneOperations;
}

/** Everything a person needs to know about a zone, in everyday words. */
export interface ZoneBrief {
  zone_id: string;
  name: string;
  score: number | null;
  level: PressureLevel | null;
  stale: boolean;
  is_demo: boolean;
  recorded_at: string | null;
  headline: string;
  why: Array<{ label: string; text: string }>;
  comparison: string[];
  outlook: string;
  outlook_direction: TrendDirection;
  rising_to: PressureLevel | null;
  visitor_tip: string;
  facility_notices: string[];
  basis: string;
}

export type ActionKind = "incident" | "facility" | "crowd" | "traffic" | "prepare" | "weather";

/** A suggested piece of work. A person decides whether to dispatch it. */
export interface BriefingAction {
  key: string;
  kind: ActionKind;
  zone_id: string;
  title: string;
  why: string[];
  steps: string[];
  visitor_message: string;
  priority: TaskPriority;
  priority_score: number;
  incident_id: string | null;
  facility_id: string | null;
  /** Set when an open task already covers it. */
  task_id: string | null;
}

export interface Briefing {
  destination_id: string;
  generated_at: string;
  is_demo: boolean;
  zones: ZoneBrief[];
  /** Empty for visitors. */
  actions: BriefingAction[];
}

export interface SuitabilityBreakdown {
  pressure_relief: number;
  similarity: number;
  proximity: number;
  facilities: number;
}

/** A Recommendation row plus the evidence behind it. */
export interface IntelligenceRecommendation extends Recommendation {
  /** False when the id is synthetic and must not be used as a foreign key. */
  is_persisted: boolean;
  reasons: string[];
  distance_km: number | null;
  suitability: SuitabilityBreakdown | null;
}

export interface IncidentClassification {
  category: IncidentCategory;
  severity: IncidentSeverity;
  confidence: ConfidenceLevel;
  method: "rules";
  matched_terms: string[];
  rationale: string;
  suggested_action: string;
}

export interface IncidentPriority {
  score: number;
  priority: TaskPriority;
  reasons: string[];
}

export interface PressureTrendSeries {
  zone_id: string;
  slug: string;
  name: string;
  minimum: number | null;
  maximum: number | null;
  average: number | null;
  trend: ZoneTrend;
}

export interface OutcomeWindow {
  average_score: number | null;
  samples: number;
}

export interface InterventionOutcome {
  task_id: string;
  task_title: string;
  zone_id: string;
  zone_name: string;
  started_at: string;
  completed_at: string;
  before: OutcomeWindow;
  during: OutcomeWindow;
  after: OutcomeWindow;
  change: number | null;
  /** Average change in the other zones over the same windows, for context. */
  other_zones_change: number | null;
  assessment: "lower" | "higher" | "no_clear_change" | "insufficient_data";
  linked_incident_status: IncidentStatus | null;
  is_demo: boolean;
  caveat: string;
}

/* Visitor assistant */

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantPlaceLink {
  name: string;
  href: string;
}

export type AssistantBasis = "ai" | "ai_web" | "built_in";

/** One line of the /api/intelligence/chat stream. */
export type AssistantEvent =
  | { type: "status"; text: string }
  | { type: "text"; text: string }
  | { type: "done"; places: AssistantPlaceLink[]; pages?: AssistantPlaceLink[]; basis: AssistantBasis }
  | { type: "error"; message: string };

/* Short-term outlook and visitor redirect simulator */

export interface OutlookCrossing {
  level: PressureLevel;
  direction: "up" | "down";
  in_hours: number;
}

/** A rough estimate from recent readings, not a trained forecast. */
export interface ZoneOutlook {
  status: "estimated" | "insufficient_data" | "stale_data";
  horizon_hours: number;
  direction: TrendDirection;
  change_per_hour: number | null;
  projected_score: number | null;
  projected_level: PressureLevel | null;
  /** Where the score lands if the fastest recent fall or rise repeats. */
  range: { low: number; high: number } | null;
  crossing: OutlookCrossing | null;
  readings_used: number;
  confidence: "low";
  is_demo: boolean;
  summary: string;
  caveat: string;
}

export type PressureHistoryPoint = Pick<
  PressureSnapshot,
  "recorded_at" | "pressure_score" | "pressure_level" | "source" | "is_demo"
>;

export interface ZoneOutlookEntry {
  zone: ZoneAnalysis;
  outlook: ZoneOutlook;
  history: PressureHistoryPoint[];
}

export interface RedirectZoneState {
  score: number;
  level: PressureLevel;
  visitors: number;
  /** Visitors divided by recommended capacity. */
  occupancy_ratio: number;
}

export interface RedirectZoneEffect {
  zone_id: string;
  slug: string;
  name: string;
  before: RedirectZoneState;
  after: RedirectZoneState;
  change: number;
}

export interface RedirectSimulation {
  share_percent: number;
  visitors_moved: number;
  from: RedirectZoneEffect;
  to: RedirectZoneEffect;
  distance_km: number;
  verdict: "helps" | "small_effect" | "shifts_problem";
  summary: string;
  warnings: string[];
  /** Largest whole percentage that does not overload the receiving zone. */
  max_safe_percent: number;
  is_demo: boolean;
  persisted: false;
  caveat: string;
}
