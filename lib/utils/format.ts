import type { PressureLevel } from "@/types/database";

export function formatScore(score: number): string {
  return `${Math.round(Math.max(0, Math.min(100, score)))}`;
}

export function formatTimestamp(isoString: string, locale = "en-IN"): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function getPressureLevelLabel(level: PressureLevel): string {
  const labels: Record<PressureLevel, string> = {
    low: "Low",
    moderate: "Moderate",
    elevated: "Elevated",
    high: "High",
    critical: "Critical",
  };
  return labels[level];
}
