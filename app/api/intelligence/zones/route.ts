import { z } from "zod";
import { apiSuccess } from "@/lib/utils/api-response";
import {
  destinationSchema,
  getViewer,
  handle,
  parseQuery,
  referenceSchema,
  validationError,
} from "@/lib/intelligence/http";
import { getZoneRankings } from "@/lib/intelligence/service";

const querySchema = z.object({ destination: destinationSchema, zone: referenceSchema.optional() });

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    const { db, staff } = await getViewer();
    const data = await getZoneRankings(db, { ...query.data, staff });
    return apiSuccess(data, "Zone pressure rankings loaded.", {
      meta: { source: data.zones.some((z) => z.is_demo) ? "demo" : "computed" },
    });
  });
}
