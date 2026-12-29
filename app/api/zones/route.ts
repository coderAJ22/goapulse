import { createServerDb } from "@/lib/db/server";
import { apiSuccess } from "@/lib/utils/api-response";
import { mapDatabaseError } from "@/lib/utils/validation";
import type { Zone } from "@/types/database";

/** Every active zone, across destinations. */
export async function GET() {
  const db = await createServerDb();
  const { data, error } = await db.from("zones").select("*").eq("is_active", true).order("name").returns<Zone[]>();
  if (error) return mapDatabaseError(error, "Unable to load zones.");
  return apiSuccess(data, "Zones loaded", { meta: { total: data.length } });
}
