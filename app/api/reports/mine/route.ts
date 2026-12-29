import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { createServerDb } from "@/lib/db/server";
import type { Incident, IncidentUpdate } from "@/types/database";

export async function GET() {
  try {
    const db = await createServerDb();
    const user = db.user;

    if (!user) {
      return apiError(
        "UNAUTHORIZED",
        "Sign in to track your submitted reports and verified updates."
      );
    }

    const { data: incidents, error } = await db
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
      const updatesRes = await db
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
