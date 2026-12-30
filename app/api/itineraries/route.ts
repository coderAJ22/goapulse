import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { createItinerarySchema } from "@/components/explore/lib/validation";
import {
  getLocalStore,
  isLocalDemoMode,
  LOCAL_DEMO_TOURIST_ID,
} from "@/lib/demo/local-store";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { SavedItinerary } from "@/types/database";

export async function GET(request: Request) {
  if (isLocalDemoMode(request)) {
    const store = getLocalStore();
    return apiSuccess(store.itineraries, "Local demo itineraries loaded", {
      meta: { total: store.itineraries.length, source: "demo", confidence: "low" },
    });
  }
  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase is not configured yet. Itineraries saved in this session are kept locally in your browser."
    );
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError(
        "UNAUTHORIZED",
        "Sign in to view your saved cloud itineraries."
      );
    }

    const { data, error } = await supabase
      .from("saved_itineraries")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .returns<SavedItinerary[]>();

    if (error) {
      return apiError("INTERNAL_ERROR", "Unable to load itineraries.");
    }

    return apiSuccess(data ?? [], "Itineraries loaded", {
      meta: { total: data?.length ?? 0, source: "live", confidence: "high" },
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Unexpected error loading itineraries.");
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("BAD_REQUEST", "Invalid JSON body.");
  }

  const parsed = createItinerarySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Check itinerary details.", {
      details: parsed.error.flatten().fieldErrors,
    });
  }

  if (isLocalDemoMode(request)) {
    const store = getLocalStore();
    const now = new Date().toISOString();
    const itinerary: SavedItinerary = {
      id: crypto.randomUUID(),
      user_id: LOCAL_DEMO_TOURIST_ID,
      destination_id: parsed.data.destination_id,
      title: parsed.data.title,
      visit_date: parsed.data.visit_date ?? null,
      preferences: parsed.data.preferences ?? {},
      stops: parsed.data.stops,
      notes: parsed.data.notes ?? null,
      created_at: now,
      updated_at: now,
    };
    store.itineraries.unshift(itinerary);
    return apiSuccess(itinerary, "Itinerary saved in local demo mode", {
      status: 201,
      meta: { source: "demo", confidence: "low" },
    });
  }

  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase is not configured yet. Save trips locally in demo mode until Member 4 connects Supabase."
    );
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError(
        "UNAUTHORIZED",
        "Sign in to save itineraries to your account."
      );
    }

    const { data, error } = await supabase
      .from("saved_itineraries")
      .insert({
        user_id: user.id,
        destination_id: parsed.data.destination_id,
        title: parsed.data.title,
        visit_date: parsed.data.visit_date ?? null,
        preferences: parsed.data.preferences ?? {},
        stops: parsed.data.stops,
        notes: parsed.data.notes ?? null,
      })
      .select("*")
      .single<SavedItinerary>();

    if (error || !data) {
      return apiError("INTERNAL_ERROR", "Could not save itinerary.");
    }

    return apiSuccess(data, "Itinerary saved", { status: 201 });
  } catch {
    return apiError("INTERNAL_ERROR", "Unexpected error saving itinerary.");
  }
}
