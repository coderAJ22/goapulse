import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { mapDatabaseError, slugSchema } from "@/lib/utils/validation";
import type { Destination, PressureSnapshot, Zone } from "@/types/database";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase environment variables are not configured yet."
    );
  }

  const { slug } = await context.params;
  const parsedSlug = slugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    return apiError("BAD_REQUEST", "Invalid destination slug.");
  }

  const supabase = await createServerSupabaseClient();

  const { data: destination, error: destinationError } = await supabase
    .from("destinations")
    .select("*")
    .eq("slug", parsedSlug.data)
    .eq("is_active", true)
    .maybeSingle<Destination>();

  if (destinationError) {
    return mapDatabaseError(destinationError, "Unable to load destination.");
  }

  if (!destination) {
    return apiError("NOT_FOUND", "Destination not found.");
  }

  const [zonesResult, snapshotsResult] = await Promise.all([
    supabase
      .from("zones")
      .select("*")
      .eq("destination_id", destination.id)
      .eq("is_active", true)
      .order("name", { ascending: true })
      .returns<Zone[]>(),
    supabase
      .from("pressure_snapshots")
      .select("*")
      .eq("destination_id", destination.id)
      .is("place_id", null)
      .order("recorded_at", { ascending: false })
      .returns<PressureSnapshot[]>(),
  ]);

  if (zonesResult.error) {
    return mapDatabaseError(zonesResult.error, "Unable to load destination zones.");
  }
  if (snapshotsResult.error) {
    return mapDatabaseError(snapshotsResult.error, "Unable to load zone pressure snapshots.");
  }

  const latestByZone = new Map<string, PressureSnapshot>();
  for (const snapshot of snapshotsResult.data ?? []) {
    if (!latestByZone.has(snapshot.zone_id)) {
      latestByZone.set(snapshot.zone_id, snapshot);
    }
  }

  const zones = (zonesResult.data ?? []).map((zone) => ({
    ...zone,
    latest_pressure: latestByZone.get(zone.id) ?? null,
  }));

  return apiSuccess(
    {
      destination,
      zones,
    },
    "Destination details loaded",
    {
      meta: {
        total: zones.length,
        source: destination.is_demo ? "demo" : "live",
        confidence: destination.is_demo ? "low" : "high",
      },
    }
  );
}

