import type { ConfidenceLevel, PressureLevel } from "@/types/database";
import type {
  PressureFactorBreakdown,
  PressureScoreResult,
  PressureSignalInput,
} from "@/types/intelligence";

/**
 * Default weights for the explainable Destination Flow Pressure Score (0-100).
 * Member 2 (Intelligence) owns refinements and calibration of this module.
 *
 * IMPORTANT: Keep numeric scoring strictly separate from LLM-generated narratives.
 */
export const DEFAULT_PRESSURE_WEIGHTS = {
  occupancy: 0.4,
  incidents: 0.25,
  facilities: 0.2,
  traffic: 0.15,
} as const;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function classifyPressureLevel(score: number): PressureLevel {
  if (score >= 85) return "critical";
  if (score >= 70) return "high";
  if (score >= 50) return "elevated";
  if (score >= 30) return "moderate";
  return "low";
}

function deriveConfidence(presentSignals: number, source: PressureSignalInput["source"]): ConfidenceLevel {
  if (source === "demo") return "low";
  if (presentSignals >= 4) return "high";
  if (presentSignals >= 2) return "medium";
  return "low";
}

/**
 * Computes an explainable 0-100 pressure score from available numeric signals.
 * Missing signals are excluded and remaining weights are re-normalized so partial
 * data remains transparent rather than silently treated as zero.
 */
export function calculatePressureScore(
  input: PressureSignalInput
): PressureScoreResult {
  const candidates: Array<{
    key: PressureFactorBreakdown["key"];
    label: string;
    value: number | null;
    baseWeight: number;
  }> = [
    {
      key: "occupancy",
      label: "Visitor Occupancy Ratio",
      value: input.occupancyRatio === null ? null : clamp01(input.occupancyRatio / 1.5),
      baseWeight: DEFAULT_PRESSURE_WEIGHTS.occupancy,
    },
    {
      key: "incidents",
      label: "Active Incident Load",
      value: input.incidentLoad === null ? null : clamp01(input.incidentLoad),
      baseWeight: DEFAULT_PRESSURE_WEIGHTS.incidents,
    },
    {
      key: "facilities",
      label: "Facility Strain",
      value: input.facilityStrain === null ? null : clamp01(input.facilityStrain),
      baseWeight: DEFAULT_PRESSURE_WEIGHTS.facilities,
    },
    {
      key: "traffic",
      label: "Access & Traffic Index",
      value: input.trafficIndex === null ? null : clamp01(input.trafficIndex),
      baseWeight: DEFAULT_PRESSURE_WEIGHTS.traffic,
    },
  ];

  const available = candidates.filter(
    (item): item is typeof item & { value: number } => item.value !== null
  );
  const weightSum = available.reduce((sum, item) => sum + item.baseWeight, 0);

  if (available.length === 0 || weightSum === 0) {
    return {
      zoneId: input.zoneId,
      score: 0,
      level: "low",
      confidence: "low",
      source: input.source,
      recordedAt: input.recordedAt,
      factors: [],
      summaryFormula: "No numeric signals available for calculation.",
    };
  }

  const factors: PressureFactorBreakdown[] = available.map((item) => {
    const normalizedWeight = item.baseWeight / weightSum;
    const contribution = Math.round(item.value * normalizedWeight * 1000) / 10;
    return {
      key: item.key,
      label: item.label,
      normalizedValue: Math.round(item.value * 1000) / 1000,
      weight: Math.round(normalizedWeight * 1000) / 1000,
      contribution,
    };
  });

  const rawScore = factors.reduce((sum, factor) => sum + factor.contribution, 0);
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const summaryFormula = factors
    .map((f) => `${f.key}(${Math.round(f.normalizedValue * 100)} × ${Math.round(f.weight * 100)}%)`)
    .join(" + ");

  return {
    zoneId: input.zoneId,
    score,
    level: classifyPressureLevel(score),
    confidence: deriveConfidence(available.length, input.source),
    source: input.source,
    recordedAt: input.recordedAt,
    factors,
    summaryFormula,
  };
}
