import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { mapDatabaseError, parseSearchParams } from "@/lib/utils/validation";
import type { Place } from "@/types/database";

const placeCategorySchema = z.enum([
  "beach",
  "heritage",
  "nature",
  "market",
  "viewpoint",
  "cultural",
  "transit",
  "other",
]);

const querySchema = z.object({
  destination: z.string().trim().min(1).max(100).optional(),
  zone: z.string().trim().min(1).max(100).optional(),
  category: placeCategorySchema.optional(),
  alternativeOnly: z.enum(["true", "false"]).optional(),
  q: z.string().trim().max(120).optional(),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase environment variables are not configured yet."
    );
  }

  const parsed = parseSearchParams(new URL(request.url).searchParams, querySchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { destination, zone, category, alternativeOnly, q } = parsed.data;
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from("places")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (destination) {
    if (UUID_REGEX.test(destination)) {
      query = query.eq("destination_id", destination);
    } else {
      const { data: destRow, error: destError } = await supabase
        .from("destinations")
        .select("id")
        .eq("slug", destination)
        .eq("is_active", true)
        .maybeSingle<{ id: string }>();

      if (destError) {
        return mapDatabaseError(destError, "Unable to resolve destination.");
      }
      if (!destRow) {
        return apiSuccess([], "No places found for destination", {
          meta: { total: 0 },
        });
      }
      query = query.eq("destination_id", destRow.id);
    }
  }

  if (zone) {
    if (UUID_REGEX.test(zone)) {
      query = query.eq("zone_id", zone);
    } else {
      const { data: zoneRow, error: zoneError } = await supabase
        .from("zones")
        .select("id")
        .eq("slug", zone)
        .eq("is_active", true)
        .maybeSingle<{ id: string }>();

      if (zoneError) {
        return mapDatabaseError(zoneError, "Unable to resolve zone.");
      }
      if (!zoneRow) {
        return apiSuccess([], "No places found for zone", {
          meta: { total: 0 },
        });
      }
      query = query.eq("zone_id", zoneRow.id);
    }
  }

  if (category) {
    query = query.eq("category", category);
  }

  if (alternativeOnly === "true") {
    query = query.eq("is_alternative_candidate", true);
  }

  if (q) {
    const safeQuery = q.replace(/[%_,()]/g, " ").trim();
    if (safeQuery) {
      query = query.or(`name.ilike.%${safeQuery}%,description.ilike.%${safeQuery}%`);
    }
  }

  const { data, error } = await query.returns<Place[]>();
  if (error) {
    return mapDatabaseError(error, "Unable to load places.");
  }

  const places = data ?? [];
  return apiSuccess(places, "Places loaded", {
    meta: {
      total: places.length,
      source: "live",
      confidence: "medium",
    },
  });
}

