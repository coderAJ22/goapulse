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
import { getLocalOutlook } from "@/lib/demo/local-intelligence";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getOutlook } from "@/lib/intelligence/service";

const querySchema = z.object({ destination: destinationSchema, zone: referenceSchema.optional() });

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    if (isLocalDemoMode()) {
      const data = await getLocalOutlook(query.data);
      return apiSuccess(data, "Short-term outlook loaded (local demo).", {
        meta: { source: "demo", confidence: "low" },
      });
    }
    const { db, staff } = await getViewer();
    const data = await getOutlook(db, { ...query.data, staff });
    return apiSuccess(data, "Short-term outlook loaded.", {
      meta: { source: data.is_demo ? "demo" : "computed", confidence: "low" },
    });
  });
}
