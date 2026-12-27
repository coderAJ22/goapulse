"use client";

import type { SavedItinerary } from "@/types/database";
import type { DemoReportWithUpdates } from "./explore-fixtures";

const FAVORITES_KEY = "placepulse:explore:favorites:v1";
const LOCAL_ITINERARIES_KEY = "placepulse:explore:local-itineraries:v1";
const LOCAL_REPORTS_KEY = "placepulse:explore:local-reports:v1";

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getSavedPlaceIds(): string[] {
  if (typeof window === "undefined") return [];
  return safeParse<string[]>(window.localStorage.getItem(FAVORITES_KEY), []);
}

export function toggleSavedPlaceId(placeId: string): string[] {
  if (typeof window === "undefined") return [];
  const current = new Set(getSavedPlaceIds());
  if (current.has(placeId)) {
    current.delete(placeId);
  } else {
    current.add(placeId);
  }
  const next = Array.from(current);
  window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  return next;
}

export function getLocalItineraries(): SavedItinerary[] {
  if (typeof window === "undefined") return [];
  return safeParse<SavedItinerary[]>(
    window.localStorage.getItem(LOCAL_ITINERARIES_KEY),
    []
  );
}

export function saveLocalItinerary(itinerary: SavedItinerary): SavedItinerary[] {
  if (typeof window === "undefined") return [];
  const current = getLocalItineraries().filter((i) => i.id !== itinerary.id);
  const next = [itinerary, ...current];
  window.localStorage.setItem(LOCAL_ITINERARIES_KEY, JSON.stringify(next));
  return next;
}

export function deleteLocalItinerary(id: string): SavedItinerary[] {
  if (typeof window === "undefined") return [];
  const next = getLocalItineraries().filter((i) => i.id !== id);
  window.localStorage.setItem(LOCAL_ITINERARIES_KEY, JSON.stringify(next));
  return next;
}

export function getLocalDemoReports(): DemoReportWithUpdates[] {
  if (typeof window === "undefined") return [];
  return safeParse<DemoReportWithUpdates[]>(
    window.localStorage.getItem(LOCAL_REPORTS_KEY),
    []
  );
}

export function addLocalDemoReport(
  entry: DemoReportWithUpdates
): DemoReportWithUpdates[] {
  if (typeof window === "undefined") return [];
  const next = [entry, ...getLocalDemoReports()];
  window.localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(next));
  return next;
}
