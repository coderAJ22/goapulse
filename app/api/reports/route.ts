import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { createReportSchema } from "@/components/explore/lib/validation";
import {
  getLocalStore,
  isLocalDemoMode,
  LOCAL_DEMO_TOURIST_ID,
} from "@/lib/demo/local-store";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { Incident } from "@/types/database";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("BAD_REQUEST", "Invalid JSON body.");
  }

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Please fix the highlighted report fields.", {
      details: parsed.error.flatten().fieldErrors,
    });
  }

  if (isLocalDemoMode(request)) {
    const store = getLocalStore();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const incident: Incident = {
      id,
      destination_id: parsed.data.destination_id,
      zone_id: parsed.data.zone_id,
      place_id: parsed.data.place_id ?? null,
      reporter_id: LOCAL_DEMO_TOURIST_ID,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      severity: parsed.data.category === "safety" ? "high" : "medium",
      status: "reported",
      lat: parsed.data.lat ?? null,
      lng: parsed.data.lng ?? null,
      photo_url: parsed.data.photo_url ?? null,
      ai_classification: null,
      source: "demo",
      is_demo: true,
      resolved_at: null,
      created_at: now,
      updated_at: now,
    };
    store.incidents.unshift(incident);
    store.incidentUpdates.push({
      id: crypto.randomUUID(),
      incident_id: id,
      author_id: LOCAL_DEMO_TOURIST_ID,
      previous_status: null,
      new_status: "reported",
      note: "Submitted in local demo mode — visible immediately in Command.",
      created_at: now,
    });
    return apiSuccess(
      incident,
      "Report saved in local demo mode and added to PlacePulse Command.",
      { status: 201, meta: { source: "demo", confidence: "low" } }
    );
  }

  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase is not configured yet. Connect shared Supabase credentials to persist reports into Command."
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
        "Sign in to submit an official report to the destination authority queue."
      );
    }

    const defaultSeverity =
      parsed.data.category === "safety" ? "high" : "medium";

    const { data, error } = await supabase
      .from("incidents")
      .insert({
        destination_id: parsed.data.destination_id,
        zone_id: parsed.data.zone_id,
        place_id: parsed.data.place_id ?? null,
        reporter_id: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        severity: defaultSeverity,
        status: "reported",
        lat: parsed.data.lat ?? null,
        lng: parsed.data.lng ?? null,
        photo_url: parsed.data.photo_url ?? null,
        source: "manual",
        is_demo: false,
      })
      .select("*")
      .single<Incident>();

    if (error || !data) {
      return apiError("INTERNAL_ERROR", "Unable to submit report right now.");
    }

    return apiSuccess(
      data,
      "Report submitted and queued for PlacePulse Command review.",
      {
        status: 201,
        meta: { source: "live", confidence: "high" },
      }
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Unexpected error submitting report.");
  }
}
