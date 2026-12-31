import { z } from "zod";
import { apiSuccess } from "@/lib/utils/api-response";
import { destinationSchema, getViewer, handle, parseQuery, validationError } from "@/lib/intelligence/http";
import { getOverview } from "@/lib/intelligence/service";

const querySchema = z.object({ destination: destinationSchema });

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    const { db, staff } = await getViewer();
    const data = await getOverview(db, { ...query.data, staff });
    return apiSuccess(data, "Destination overview loaded.", {
      meta: { source: data.is_demo ? "demo" : "computed" },
    });
  });
}
