import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { mapDatabaseError, slugSchema } from "@/lib/utils/validation";
import type {
  Facility,
  Place,
  PressureSnapshot,
  Recommendation,
} from "@/types/database";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, context: RouteContext) {
  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase environment variables are not configured yet."
    );
  }

  const { id } = await context.params;
  const isUuid = UUID_REGEX.test(id);
  if (!isUuid && !slugSchema.safeParse(id).success) {
    return apiError("BAD_REQUEST", "Invalid place identifier.");
  }

  const supabase = await createServerSupabaseClient();

  const placeQuery = supabase
    .from("places")
    .select("*")
    .eq("is_active", true);

  const { data: place, error: placeError } = await (
    isUuid ? placeQuery.eq("id", id) : placeQuery.eq("slug", id)
  ).maybeSingle<Place>();

  if (placeError) {
    return mapDatabaseError(placeError, "Unable to load place.");
  }

  if (!place) {
    return apiError("NOT_FOUND", "Place not found.");
  }

  const [facilitiesResult, pressureResult, alternativesResult] =
    await Promise.all([
      supabase
        .from("facilities")
        .select("*")
        .eq("zone_id", place.zone_id)
        .or(`place_id.eq.${place.id},place_id.is.null`)
        .order("name", { ascending: true })
        .returns<Facility[]>(),
      supabase
        .from("pressure_snapshots")
        .select("*")
        .eq("zone_id", place.zone_id)
        .is("place_id", null)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .returns<PressureSnapshot[]>(),
      supabase
        .from("recommendations")
        .select("*")
        .eq("target_audience", "tourist")
        .eq("status", "active")
        .or(`source_place_id.eq.${place.id},zone_id.eq.${place.zone_id}`)
        .order("priority_score", { ascending: false })
        .returns<Recommendation[]>(),
    ]);

  if (facilitiesResult.error) {
    return mapDatabaseError(facilitiesResult.error, "Unable to load nearby facilities.");
  }
  if (pressureResult.error) {
    return mapDatabaseError(pressureResult.error, "Unable to load zone pressure snapshot.");
  }
  if (alternativesResult.error) {
    return mapDatabaseError(alternativesResult.error, "Unable to load recommendations.");
  }

  const latestPressure = pressureResult.data?.[0] ?? null;

  return apiSuccess(
    {
      place,
      facilities: facilitiesResult.data ?? [],
      latest_pressure: latestPressure,
      alternatives: alternativesResult.data ?? [],
    },
    "Place details loaded",
    {
      meta: {
        source: latestPressure?.is_demo ? "demo" : "live",
        confidence: latestPressure?.confidence ?? "low",
      },
    }
  );
}

