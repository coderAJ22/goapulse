import type { IncidentCategory, IncidentStatus } from "@/types/database";

export interface IncidentCandidate {
  id: string;
  destination_id: string;
  zone_id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  status: IncidentStatus;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

export interface PossibleDuplicateMatch {
  id: string;
  title: string;
  category: IncidentCategory;
  status: IncidentStatus;
  distance_m: number | null;
  similarity_score: number;
  reason: string;
}

export interface DuplicateMatchOptions {
  /** Maximum time window in hours to compare incidents (default 24h). */
  windowHours?: number;
  /** Maximum distance in meters when both incidents have coordinates (default 500m). */
  maxDistanceMeters?: number;
  /** Minimum combined score (0..1) to return as a likely match (default 0.45). */
  minScore?: number;
  /** Maximum candidates returned (default 5). */
  limit?: number;
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "near",
  "are",
  "was",
  "were",
  "has",
  "have",
  "demo",
  "report",
  "issue",
  "area",
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length >= 3 && !STOP_WORDS.has(token))
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function distanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Advisory duplicate-incident detector (zero schema change required).
 * Returns likely matches for staff review; never drops or auto-merges reports.
 */
export function findPossibleDuplicateIncidents(
  target: IncidentCandidate,
  candidates: IncidentCandidate[],
  options: DuplicateMatchOptions = {}
): PossibleDuplicateMatch[] {
  const windowMs = (options.windowHours ?? 24) * 3600 * 1000;
  const maxDistance = options.maxDistanceMeters ?? 500;
  const minScore = options.minScore ?? 0.45;
  const limit = options.limit ?? 5;

  const targetTime = new Date(target.created_at).getTime();
  const targetTokens = tokenize(`${target.title} ${target.description}`);

  const matches: PossibleDuplicateMatch[] = [];

  for (const candidate of candidates) {
    if (candidate.id === target.id) continue;
    if (candidate.destination_id !== target.destination_id) continue;
    if (candidate.zone_id !== target.zone_id) continue;
    if (candidate.status === "dismissed") continue;

    const candidateTime = new Date(candidate.created_at).getTime();
    if (
      !Number.isNaN(targetTime) &&
      !Number.isNaN(candidateTime) &&
      Math.abs(targetTime - candidateTime) > windowMs
    ) {
      continue;
    }

    const sameCategory = candidate.category === target.category;
    const hasCoords =
      target.lat !== null &&
      target.lng !== null &&
      candidate.lat !== null &&
      candidate.lng !== null;
    const dist = hasCoords
      ? distanceMeters(target.lat!, target.lng!, candidate.lat!, candidate.lng!)
      : null;

    if (dist !== null && dist > maxDistance && !sameCategory) {
      continue;
    }

    const textScore = jaccardSimilarity(
      targetTokens,
      tokenize(`${candidate.title} ${candidate.description}`)
    );

    let score = 0;
    const reasons: string[] = [];

    if (sameCategory) {
      score += 0.3;
      reasons.push(`same category (${candidate.category})`);
    }
    if (dist !== null && dist <= maxDistance) {
      const proxWeight = 1 - dist / maxDistance;
      score += 0.35 * (0.4 + 0.6 * proxWeight);
      reasons.push(`${dist}m apart`);
    }
    if (textScore > 0) {
      score += 0.45 * Math.min(1, textScore * 1.6);
      if (textScore >= 0.25) {
        reasons.push("similar description");
      }
    }

    const rounded = Math.round(Math.min(1, score) * 100) / 100;
    if (rounded >= minScore && reasons.length > 0) {
      matches.push({
        id: candidate.id,
        title: candidate.title,
        category: candidate.category,
        status: candidate.status,
        distance_m: dist,
        similarity_score: rounded,
        reason: reasons.join(", "),
      });
    }
  }

  return matches
    .sort((a, b) => b.similarity_score - a.similarity_score)
    .slice(0, limit);
}
