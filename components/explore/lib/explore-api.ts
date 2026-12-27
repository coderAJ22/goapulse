import type {
  DataSourceType,
  Destination,
  Facility,
  Place,
  PressureSnapshot,
  Recommendation,
  Zone,
} from "@/types/database";
import {
  DEMO_DESTINATION_GOA,
  DEMO_FACILITIES,
  DEMO_PLACES,
  DEMO_PRESSURE_SNAPSHOTS,
  DEMO_PUBLIC_ALERTS,
  DEMO_RECOMMENDATIONS,
  DEMO_ZONES,
  FIXTURE_GENERATED_AT,
} from "./explore-fixtures";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ExploreDataProvenance {
  isFixtureFallback: boolean;
  source: DataSourceType;
  confidence: "low" | "medium" | "high";
  fetchedAt: string;
  note: string;
}

export interface ExploreDataset {
  destination: Destination;
  zones: Zone[];
  places: Place[];
  facilities: Facility[];
  pressureSnapshots: PressureSnapshot[];
  recommendations: Recommendation[];
  alerts: typeof DEMO_PUBLIC_ALERTS;
  provenance: ExploreDataProvenance;
}

export interface EnrichedPlace extends Place {
  zone: Zone | undefined;
  pressure: PressureSnapshot | undefined;
  facilities: Facility[];
  recommendations: Recommendation[];
}

function getDemoDataset(): ExploreDataset {
  return {
    destination: DEMO_DESTINATION_GOA,
    zones: DEMO_ZONES,
    places: DEMO_PLACES,
    facilities: DEMO_FACILITIES,
    pressureSnapshots: DEMO_PRESSURE_SNAPSHOTS,
    recommendations: DEMO_RECOMMENDATIONS,
    alerts: DEMO_PUBLIC_ALERTS,
    provenance: {
      isFixtureFallback: true,
      source: "demo",
      confidence: "low",
      fetchedAt: FIXTURE_GENERATED_AT,
      note: "Showing clearly labeled Goa development fixtures aligned with supabase/seed.sql. Live Supabase / Intelligence APIs will replace these automatically when configured.",
    },
  };
}

/**
 * Server-side data loader for Explore pages.
 * Reads directly from Supabase when configured; otherwise falls back to clearly
 * labeled Goa demo fixtures (never pretends fixture data is live).
 */
export async function loadExploreDataset(
  destinationSlug = "goa"
): Promise<ExploreDataset> {
  if (!isSupabaseServerConfigured()) {
    return getDemoDataset();
  }

  try {
    const supabase = await createServerSupabaseClient();

    const { data: destination, error: destError } = await supabase
      .from("destinations")
      .select("*")
      .eq("slug", destinationSlug)
      .eq("is_active", true)
      .maybeSingle<Destination>();

    if (destError || !destination) {
      return getDemoDataset();
    }

    const [zonesRes, placesRes, facilitiesRes, snapshotsRes, recsRes] =
      await Promise.all([
        supabase
          .from("zones")
          .select("*")
          .eq("destination_id", destination.id)
          .eq("is_active", true)
          .returns<Zone[]>(),
        supabase
          .from("places")
          .select("*")
          .eq("destination_id", destination.id)
          .eq("is_active", true)
          .returns<Place[]>(),
        supabase
          .from("facilities")
          .select("*")
          .eq("destination_id", destination.id)
          .returns<Facility[]>(),
        supabase
          .from("pressure_snapshots")
          .select("*")
          .eq("destination_id", destination.id)
          .order("recorded_at", { ascending: false })
          .limit(50)
          .returns<PressureSnapshot[]>(),
        supabase
          .from("recommendations")
          .select("*")
          .eq("destination_id", destination.id)
          .eq("target_audience", "tourist")
          .eq("status", "active")
          .returns<Recommendation[]>(),
      ]);

    const zones = zonesRes.data ?? [];
    const places = placesRes.data ?? [];
    if (zones.length === 0 || places.length === 0) {
      return getDemoDataset();
    }

    // Deduplicate latest snapshot per zone without computing any competing score.
    const latestByZone = new Map<string, PressureSnapshot>();
    for (const snap of snapshotsRes.data ?? []) {
      if (!snap.place_id && !latestByZone.has(snap.zone_id)) {
        latestByZone.set(snap.zone_id, snap);
      }
    }

    const hasOnlyDemo = Array.from(latestByZone.values()).every((s) => s.is_demo);

    return {
      destination,
      zones,
      places,
      facilities: facilitiesRes.data ?? [],
      pressureSnapshots: Array.from(latestByZone.values()),
      recommendations: recsRes.data ?? [],
      alerts: [],
      provenance: {
        isFixtureFallback: false,
        source: destination.is_demo || hasOnlyDemo ? "demo" : "computed",
        confidence: hasOnlyDemo ? "low" : "medium",
        fetchedAt: new Date().toISOString(),
        note: hasOnlyDemo
          ? "Loaded from shared Supabase database (records currently flagged is_demo = true)."
          : "Loaded from shared Supabase database.",
      },
    };
  } catch {
    return getDemoDataset();
  }
}

export function enrichPlaces(dataset: ExploreDataset): EnrichedPlace[] {
  const zoneById = new Map(dataset.zones.map((z) => [z.id, z]));
  const pressureByZone = new Map<string, PressureSnapshot>();
  for (const snap of dataset.pressureSnapshots) {
    if (!snap.place_id && !pressureByZone.has(snap.zone_id)) {
      pressureByZone.set(snap.zone_id, snap);
    }
  }

  return dataset.places.map((place) => ({
    ...place,
    zone: zoneById.get(place.zone_id),
    pressure: pressureByZone.get(place.zone_id),
    facilities: dataset.facilities.filter(
      (f) => f.place_id === place.id || (!f.place_id && f.zone_id === place.zone_id)
    ),
    recommendations: dataset.recommendations.filter(
      (r) => r.source_place_id === place.id || (!r.source_place_id && r.zone_id === place.zone_id)
    ),
  }));
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateDriveMinutes(distanceKm: number): number {
  // Coastal Goa average road speed estimate (~30 km/h) for planner display only.
  return Math.max(10, Math.round((distanceKm / 30) * 60));
}
