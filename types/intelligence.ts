import type {
  ConfidenceLevel,
  DataSourceType,
  PressureLevel,
  RecommendationTarget,
  RecommendationType,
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
