import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";

export async function GET() {
  if (!isLocalDemoMode()) {
    return apiError("NOT_FOUND", "Local demo mode is disabled when Supabase is configured.");
  }

  const store = getLocalStore();
  return apiSuccess(
    {
      destinations: store.destinations,
      zones: store.zones,
      places: store.places.map(({ id, name, zone_id, lat, lng, image_url }) => ({
        id,
        name,
        zone_id,
        lat,
        lng,
        image_url,
      })),
      facilities: store.facilities,
      workers: store.profiles
        .filter((p) => p.role === "field_worker")
        .map(({ id, full_name, email, assigned_destination_id }) => ({
          id,
          full_name,
          email,
          assigned_destination_id,
        })),
      incidents: store.incidents,
      tasks: store.tasks,
      loaded: new Date().toISOString(),
    },
    "Local demo data loaded",
    {
      meta: { source: "demo", confidence: "low" },
    }
  );
}
