import { readFileSync } from "node:fs";
import path from "node:path";
import type {
  DataSourceType,
  Destination,
  Facility,
  Place,
  PressureSnapshot,
  Recommendation,
  Zone,
} from "@/types/database";
import type {
  IntelligenceRecommendation,
  ZoneAnalysis,
} from "@/types/intelligence";
import { getLocalAnalyses, getLocalRecommendations } from "@/lib/demo/local-intelligence";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import { parseSeed } from "@/lib/intelligence/demo/seed-parser";
import {
  buildTouristRecommendations,
  mergeWithStored,
} from "@/lib/intelligence/recommendations";
import {
  getRecommendations,
  getZoneRankings,
} from "@/lib/intelligence/service";
import { fetchZoneWeather } from "@/lib/intelligence/weather";
import { analyzeZone, rankZones } from "@/lib/intelligence/zone-analysis";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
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

export interface ExploreDataProvenance {
  isFixtureFallback: boolean;
  source: DataSourceType;
  confidence: "low" | "medium" | "high";
  fetchedAt: string;
  note: string;
  poweredBy: "supabase+intelligence" | "seed+intelligence" | "fixture_fallback";
}

export interface ExploreDataset {
  destination: Destination;
  zones: Zone[];
  zoneAnalyses: ZoneAnalysis[];
  places: Place[];
  facilities: Facility[];
  pressureSnapshots: PressureSnapshot[];
  recommendations: IntelligenceRecommendation[];
  alerts: typeof DEMO_PUBLIC_ALERTS;
  provenance: ExploreDataProvenance;
}

export interface EnrichedPlace extends Place {
  zone: Zone | undefined;
  zoneAnalysis: ZoneAnalysis | undefined;
  pressure: PressureSnapshot | undefined;
  facilities: Facility[];
  recommendations: IntelligenceRecommendation[];
}

function getRows<T>(tables: ReturnType<typeof parseSeed>, name: string): T[] {
  return (tables.find((t) => t.table === name)?.rows ?? []) as unknown as T[];
}

async function buildSeedPoweredDataset(destinationSlug: string): Promise<ExploreDataset> {
  if (isLocalDemoMode()) {
    const store = getLocalStore();
    const { destination, zones, snapshots, analyses, now } = await getLocalAnalyses(
      destinationSlug,
      { includeWeather: true }
    );
    const { recommendations } = await getLocalRecommendations({
      destination: destination.slug,
      audience: "tourist",
      status: "active",
      limit: 20,
    });
    const latestSnapshots = analyses
      .map((z) => z.snapshot)
      .filter((s): s is PressureSnapshot => s !== null);

    return {
      destination,
      zones,
      zoneAnalyses: analyses,
      places: store.places.filter((p) => p.destination_id === destination.id),
      facilities: store.facilities.filter((f) => f.destination_id === destination.id),
      pressureSnapshots: latestSnapshots.length > 0 ? latestSnapshots : snapshots,
      recommendations,
      alerts: DEMO_PUBLIC_ALERTS,
      provenance: {
        isFixtureFallback: true,
        source: "demo",
        confidence: "low",
        fetchedAt: now.toISOString(),
        poweredBy: "seed+intelligence",
        note: "Local demo mode: powered live by lib/intelligence + in-memory seed store (simulated Goa data; connect Supabase .env.local later for persistence).",
      },
    };
  }
  const now = new Date();
  const seedPath = path.join(process.cwd(), "supabase", "seed.sql");
  const sql = readFileSync(seedPath, "utf8");
  const tables = parseSeed(sql, now);

  const destinations = getRows<Destination>(tables, "destinations");
  const destination =
    destinations.find((d) => d.slug === destinationSlug) ?? destinations[0];
  const zones = getRows<Zone>(tables, "zones").filter(
    (z) => z.destination_id === destination.id
  );
  const places = getRows<Place>(tables, "places").filter(
    (p) => p.destination_id === destination.id
  );
  const facilities = getRows<Facility>(tables, "facilities").filter(
    (f) => f.destination_id === destination.id
  );
  const allSnapshots = getRows<PressureSnapshot>(tables, "pressure_snapshots").filter(
    (s) => s.destination_id === destination.id && s.place_id === null
  );
  const storedRecs = getRows<Recommendation>(tables, "recommendations").filter(
    (r) => r.destination_id === destination.id && r.target_audience === "tourist"
  );

  const weatherByZone = await fetchZoneWeather(zones);

  const zoneAnalyses = rankZones(
    zones.map((zone) =>
      analyzeZone(
        zone,
        allSnapshots.filter((s) => s.zone_id === zone.id),
        now,
        weatherByZone.get(zone.id) ?? null
      )
    )
  );

  const latestSnapshots = zoneAnalyses
    .map((z) => z.snapshot)
    .filter((s): s is PressureSnapshot => s !== null);

  const computedRecs = buildTouristRecommendations({
    destinationId: destination.id,
    zones: zoneAnalyses,
    places,
    facilities,
    now,
  });
  const recommendations = mergeWithStored(computedRecs, storedRecs);

  return {
    destination,
    zones,
    zoneAnalyses,
    places,
    facilities,
    pressureSnapshots: latestSnapshots,
    recommendations,
    alerts: DEMO_PUBLIC_ALERTS,
    provenance: {
      isFixtureFallback: true,
      source: "demo",
      confidence: "low",
      fetchedAt: now.toISOString(),
      poweredBy: "seed+intelligence",
      note: "Powered live by Member 2's lib/intelligence engine reading supabase/seed.sql (simulated Goa data; connect Supabase .env.local for live DB).",
    },
  };
}

function getEmergencyFixtureDataset(): ExploreDataset {
  const now = new Date(FIXTURE_GENERATED_AT);
  const zoneAnalyses = rankZones(
    DEMO_ZONES.map((zone) =>
      analyzeZone(
        zone,
        DEMO_PRESSURE_SNAPSHOTS.filter((s) => s.zone_id === zone.id),
        now,
        null
      )
    )
  );
  return {
    destination: DEMO_DESTINATION_GOA,
    zones: DEMO_ZONES,
    zoneAnalyses,
    places: DEMO_PLACES,
    facilities: DEMO_FACILITIES,
    pressureSnapshots: DEMO_PRESSURE_SNAPSHOTS,
    recommendations: DEMO_RECOMMENDATIONS.map((r) => ({
      ...r,
      is_persisted: false,
      reasons: [r.rationale],
      distance_km: null,
      suitability: null,
    })),
    alerts: DEMO_PUBLIC_ALERTS,
    provenance: {
      isFixtureFallback: true,
      source: "demo",
      confidence: "low",
      fetchedAt: FIXTURE_GENERATED_AT,
      poweredBy: "fixture_fallback",
      note: "Showing backup Goa demo fixtures.",
    },
  };
}

/**
 * Server-side data loader for Explore pages.
 * Always computes zone rankings, trends, factors, weather advisories, and
 * calmer alternatives via Member 2's `lib/intelligence` engine:
 *  - When Supabase is configured: reads DB through Intelligence service.
 *  - When Supabase is not configured: parses `supabase/seed.sql` directly and
 *    runs the exact same Intelligence engine functions (zero drift).
 */
export async function loadExploreDataset(
  destinationSlug = "goa"
): Promise<ExploreDataset> {
  if (!isSupabaseServerConfigured()) {
    try {
      return await buildSeedPoweredDataset(destinationSlug);
    } catch (error) {
      console.warn("[explore] Falling back to static fixtures:", error);
      return getEmergencyFixtureDataset();
    }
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
      return await buildSeedPoweredDataset(destinationSlug);
    }

    const [zonesRes, placesRes, facilitiesRes, rankingsRes, recsRes] =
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
        getZoneRankings(supabase, {
          destination: destinationSlug,
          staff: false,
        }),
        getRecommendations(supabase, {
          destination: destinationSlug,
          audience: "tourist",
          status: "active",
          limit: 20,
        }),
      ]);

    const zones = zonesRes.data ?? [];
    const places = placesRes.data ?? [];
    if (zones.length === 0 || places.length === 0) {
      return await buildSeedPoweredDataset(destinationSlug);
    }

    const latestSnapshots = rankingsRes.zones
      .map((z) => z.snapshot)
      .filter((s): s is PressureSnapshot => s !== null);
    const hasOnlyDemo =
      rankingsRes.zones.length === 0 ||
      rankingsRes.zones.every((z) => z.is_demo);

    return {
      destination,
      zones,
      zoneAnalyses: rankingsRes.zones,
      places,
      facilities: facilitiesRes.data ?? [],
      pressureSnapshots: latestSnapshots,
      recommendations: recsRes.recommendations,
      alerts: [],
      provenance: {
        isFixtureFallback: false,
        source: destination.is_demo || hasOnlyDemo ? "demo" : "computed",
        confidence: hasOnlyDemo ? "low" : "medium",
        fetchedAt: new Date().toISOString(),
        poweredBy: "supabase+intelligence",
        note: hasOnlyDemo
          ? "Loaded from shared Supabase DB and analyzed by lib/intelligence (records currently flagged is_demo = true)."
          : "Loaded from shared Supabase DB and analyzed by lib/intelligence.",
      },
    };
  } catch (error) {
    console.warn("[explore] Supabase load failed; using seed+intelligence:", error);
    try {
      return await buildSeedPoweredDataset(destinationSlug);
    } catch {
      return getEmergencyFixtureDataset();
    }
  }
}

export function enrichPlaces(dataset: ExploreDataset): EnrichedPlace[] {
  const zoneById = new Map(dataset.zones.map((z) => [z.id, z]));
  const analysisByZone = new Map(dataset.zoneAnalyses.map((a) => [a.zone_id, a]));

  return dataset.places.map((place) => {
    const analysis = analysisByZone.get(place.zone_id);
    return {
      ...place,
      zone: zoneById.get(place.zone_id),
      zoneAnalysis: analysis,
      pressure: analysis?.snapshot ?? undefined,
      facilities: dataset.facilities.filter(
        (f) =>
          f.place_id === place.id || (!f.place_id && f.zone_id === place.zone_id)
      ),
      recommendations: dataset.recommendations.filter(
        (r) =>
          r.source_place_id === place.id ||
          (!r.source_place_id && r.zone_id === place.zone_id)
      ),
    };
  });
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
