import { handle, managers, read, uuid } from "@/app/api/tasks/_lib/http";
import { apiSuccess } from "@/lib/utils/api-response";
import type { Facility, Place, Profile, Zone } from "@/types/database";

/** Zones, facilities, places and field workers for the Command dashboard. */
export function GET(request: Request) {
  return handle(managers, async ({ db }) => {
    const id = uuid.parse(new URL(request.url).searchParams.get("destination"));
    const [zones, facilities, places, workers] = await Promise.all([
      db.from("zones").select("*").eq("destination_id", id).eq("is_active", true).order("name").returns<Zone[]>(),
      db.from("facilities").select("*").eq("destination_id", id).order("name").returns<Facility[]>(),
      db
        .from("places")
        .select("id,name,zone_id,lat,lng,image_url")
        .eq("destination_id", id)
        .returns<Pick<Place, "id" | "name" | "zone_id" | "lat" | "lng" | "image_url">[]>(),
      db
        .from("profiles")
        .select("id,full_name,email,assigned_destination_id")
        .eq("role", "field_worker")
        .order("full_name")
        .returns<Pick<Profile, "id" | "full_name" | "email" | "assigned_destination_id">[]>(),
    ]);
    return apiSuccess({
      zones: read(zones),
      facilities: read(facilities),
      places: read(places),
      workers: read(workers).filter((w) => !w.assigned_destination_id || w.assigned_destination_id === id),
    });
  });
}
