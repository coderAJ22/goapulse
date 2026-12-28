import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { Incident, IncidentUpdate } from "@/types/database";

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase is not configured yet. Showing demo lifecycle preview only."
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
        "Sign in to track your submitted reports and verified updates."
      );
    }

    const { data: incidents, error } = await supabase
      .from("incidents")
      .select("*")
      .eq("reporter_id", user.id)
      .order("created_at", { ascending: false })
      .returns<Incident[]>();

    if (error) {
      return apiError("INTERNAL_ERROR", "Unable to load submitted reports.");
    }

    const ids = (incidents ?? []).map((i) => i.id);
    let updates: IncidentUpdate[] = [];
    if (ids.length > 0) {
      const updatesRes = await supabase
        .from("incident_updates")
        .select("*")
        .in("incident_id", ids)
        .order("created_at", { ascending: true })
        .returns<IncidentUpdate[]>();
      updates = updatesRes.data ?? [];
    }

    const combined = (incidents ?? []).map((incident) => ({
      incident,
      updates: updates.filter((u) => u.incident_id === incident.id),
    }));

    return apiSuccess(combined, "Reports loaded", {
      meta: { total: combined.length, source: "live", confidence: "high" },
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Unexpected error loading reports.");
  }
}
