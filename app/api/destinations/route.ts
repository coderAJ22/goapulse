import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { mapDatabaseError, parseSearchParams } from "@/lib/utils/validation";
import type { Destination } from "@/types/database";

const querySchema = z.object({
  includeDemo: z.enum(["true", "false"]).optional(),
});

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

  const includeDemo = parsed.data.includeDemo !== "false";
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from("destinations")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (!includeDemo) {
    query = query.eq("is_demo", false);
  }

  const { data, error } = await query.returns<Destination[]>();
  if (error) {
    return mapDatabaseError(error, "Unable to load destinations.");
  }

  const destinations = data ?? [];
  const hasDemo = destinations.some((d) => d.is_demo);

  return apiSuccess(destinations, "Destinations loaded", {
    meta: {
      total: destinations.length,
      source: hasDemo ? "demo" : "live",
      confidence: hasDemo ? "low" : "high",
    },
  });
}

