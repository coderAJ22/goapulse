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
import { getLocalAnalyses } from "@/lib/demo/local-intelligence";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getZoneRankings } from "@/lib/intelligence/service";

const querySchema = z.object({ destination: destinationSchema, zone: referenceSchema.optional() });

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    if (isLocalDemoMode()) {
      const { destination, analyses } = await getLocalAnalyses(query.data.destination, {
        includeWeather: true,
        staff: true,
      });
      const zones = query.data.zone
        ? analyses.filter(
            (z) => z.slug === query.data.zone || z.zone_id === query.data.zone
          )
        : analyses;
      return apiSuccess(
        {
          destination: {
            id: destination.id,
            slug: destination.slug,
            name: destination.name,
            timezone: destination.timezone,
            is_demo: true,
          },
          zones,
        },
        "Zone pressure rankings loaded (local demo).",
        { meta: { source: "demo", confidence: "low" } }
      );
    }
    const { db, staff } = await getViewer();
    const data = await getZoneRankings(db, { ...query.data, staff });
    return apiSuccess(data, "Zone pressure rankings loaded.", {
      meta: { source: data.zones.some((z) => z.is_demo) ? "demo" : "computed" },
    });
  });
}
