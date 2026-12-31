import { apiSuccess } from "@/lib/utils/api-response";
import { getViewer, handle, uuidSchema, validationError } from "@/lib/intelligence/http";
import { getZonePressure } from "@/lib/intelligence/service";

export async function GET(_request: Request, context: { params: Promise<{ zoneId: string }> }) {
  return handle(async () => {
    const zoneId = uuidSchema.safeParse((await context.params).zoneId);
    if (!zoneId.success) return validationError(zoneId.error, "The zone id is not valid.");
    const { db, staff } = await getViewer();
    const data = await getZonePressure(db, { zoneId: zoneId.data, staff });
    return apiSuccess(data, "Zone pressure loaded.", {
      meta: { source: data.zone.is_demo ? "demo" : "computed", confidence: data.zone.confidence },
    });
  });
}
