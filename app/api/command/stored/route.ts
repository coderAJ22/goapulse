import { handle, managers, read, uuid } from "@/app/api/tasks/_lib/http";
import { apiSuccess } from "@/lib/utils/api-response";
import type { PressureSnapshot, Recommendation } from "@/types/database";

/** Saved readings and advice, which Command shows if an Intelligence endpoint fails. */
export function GET(request: Request) {
  return handle(managers, async ({ db }) => {
    const id = uuid.parse(new URL(request.url).searchParams.get("destination"));
    const now = new Date().toISOString();
    const [snapshots, recommendations] = await Promise.all([
      db
        .from("pressure_snapshots")
        .select("*")
        .eq("destination_id", id)
        .is("place_id", null)
        .order("recorded_at", { ascending: false })
        .limit(1000)
        .returns<PressureSnapshot[]>(),
      db
        .from("recommendations")
        .select("*")
        .match({ destination_id: id, status: "active" })
        .lte("valid_from", now)
        .or("valid_until.is.null,valid_until.gt." + now)
        .order("priority_score", { ascending: false })
        .returns<Recommendation[]>(),
    ]);
    return apiSuccess({ snapshots: read(snapshots), recommendations: read(recommendations) });
  });
}
