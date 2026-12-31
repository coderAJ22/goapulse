import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { updateItinerarySchema } from "@/components/explore/lib/validation";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { SavedItinerary } from "@/types/database";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (isLocalDemoMode()) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError("BAD_REQUEST", "Invalid JSON body.");
    }
    const parsed = updateItinerarySchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Invalid itinerary update.", {
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const store = getLocalStore();
    const item = store.itineraries.find((i) => i.id === id);
    if (!item) return apiError("NOT_FOUND", "Itinerary not found.");
    Object.assign(item, parsed.data, { updated_at: new Date().toISOString() });
    return apiSuccess(item, "Itinerary updated (local demo)", {
      meta: { source: "demo" },
    });
  }
  if (!isSupabaseServerConfigured()) {
    return apiError("SERVICE_UNAVAILABLE", "Supabase is not configured yet.");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("BAD_REQUEST", "Invalid JSON body.");
  }

  const parsed = updateItinerarySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid itinerary update.", {
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError("UNAUTHORIZED", "Sign in to update itineraries.");
    }

    const { data, error } = await supabase
      .from("saved_itineraries")
      .update(parsed.data)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle<SavedItinerary>();

    if (error) {
      return apiError("INTERNAL_ERROR", "Could not update itinerary.");
    }
    if (!data) {
      return apiError("NOT_FOUND", "Itinerary not found.");
    }

    return apiSuccess(data, "Itinerary updated");
  } catch {
    return apiError("INTERNAL_ERROR", "Unexpected error updating itinerary.");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (isLocalDemoMode()) {
    const store = getLocalStore();
    const idx = store.itineraries.findIndex((i) => i.id === id);
    if (idx === -1) return apiError("NOT_FOUND", "Itinerary not found.");
    store.itineraries.splice(idx, 1);
    return apiSuccess({ id }, "Itinerary deleted (local demo)", {
      meta: { source: "demo" },
    });
  }
  if (!isSupabaseServerConfigured()) {
    return apiError("SERVICE_UNAVAILABLE", "Supabase is not configured yet.");
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError("UNAUTHORIZED", "Sign in to delete itineraries.");
    }

    const { error, count } = await supabase
      .from("saved_itineraries")
      .delete({ count: "exact" })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return apiError("INTERNAL_ERROR", "Could not delete itinerary.");
    }
    if (!count) {
      return apiError("NOT_FOUND", "Itinerary not found.");
    }

    return apiSuccess({ id }, "Itinerary deleted");
  } catch {
    return apiError("INTERNAL_ERROR", "Unexpected error deleting itinerary.");
  }
}
