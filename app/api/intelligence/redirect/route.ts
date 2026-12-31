import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { getLocalRedirect } from "@/lib/demo/local-intelligence";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import {
  destinationSchema,
  getViewer,
  handle,
  parseQuery,
  referenceSchema,
  validationError,
} from "@/lib/intelligence/http";
import { MAX_SHARE_PERCENT } from "@/lib/intelligence/redirect";
import { getRedirectSimulation } from "@/lib/intelligence/service";

const querySchema = z.object({
  destination: destinationSchema,
  from: referenceSchema,
  to: referenceSchema,
  share: z.coerce.number().int().min(1).max(MAX_SHARE_PERCENT).default(20),
});

/** Read-only scenario built from public zone readings. Nothing is stored. */
export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    const { share, ...options } = query.data;
    if (isLocalDemoMode()) {
      const res = await getLocalRedirect({ ...options, sharePercent: share });
      if (!res.ok) return apiError("BAD_REQUEST", res.message);
      return apiSuccess(res.data, "Redirect scenario calculated (local demo, not saved).", {
        meta: { source: "demo", confidence: "low" },
      });
    }
    const { db } = await getViewer();
    const data = await getRedirectSimulation(db, { ...options, sharePercent: share });
    return apiSuccess(data, "Redirect scenario calculated (not saved).", {
      meta: { source: data.simulation.is_demo ? "demo" : "computed", confidence: "low" },
    });
  });
}
