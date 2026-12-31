import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/supabase/auth";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { ANALYST_ROLES, handle, uuidSchema, validationError } from "@/lib/intelligence/http";
import { calculatePressureScore } from "@/lib/intelligence/pressure-engine";
import { recalculateZone, saveSnapshot } from "@/lib/intelligence/service";

const ratio = z.number().finite().min(0).max(5);
const index = z.number().finite().min(0).max(1);

/** Recalculate a real zone. `persist: true` makes the result the zone's current score. */
const zoneSchema = z
  .object({
    zone_id: uuidSchema,
    occupancy_ratio: ratio.optional(),
    traffic_index: index.optional(),
    persist: z.boolean().default(false),
  })
  .strict();

/** What-if calculation from supplied values. Never stored. */
const signalsSchema = z
  .object({
    signals: z
      .object({
        occupancy_ratio: ratio.nullable(),
        incident_load: index.nullable(),
        facility_strain: index.nullable(),
        traffic_index: index.nullable(),
      })
      .strict()
      .refine((s) => Object.values(s).some((v) => v !== null), "Provide at least one signal"),
  })
  .strict();

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireRole(ANALYST_ROLES);
    if (!auth.ok) return auth.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError("BAD_REQUEST", "The request body is not valid JSON.");
    }

    if (typeof body === "object" && body !== null && "signals" in body) {
      const parsed = signalsSchema.safeParse(body);
      if (!parsed.success) return validationError(parsed.error);
      const { signals } = parsed.data;
      const result = calculatePressureScore({
        zoneId: "what-if",
        occupancyRatio: signals.occupancy_ratio,
        incidentLoad: signals.incident_load,
        facilityStrain: signals.facility_strain,
        trafficIndex: signals.traffic_index,
        source: "manual",
        recordedAt: new Date().toISOString(),
      });
      return apiSuccess({ mode: "what_if", persisted: false, result }, "What-if score calculated.", {
        meta: { source: "computed", confidence: result.confidence },
      });
    }

    const parsed = zoneSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    if (parsed.data.persist && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return apiError("SERVICE_UNAVAILABLE", "Saving pressure snapshots is not configured on this server.");
    }

    const { snapshot, ...calculation } = await recalculateZone(auth.supabase, {
      zoneId: parsed.data.zone_id,
      occupancyRatio: parsed.data.occupancy_ratio,
      trafficIndex: parsed.data.traffic_index,
    });
    const saved = parsed.data.persist ? await saveSnapshot(createAdminSupabaseClient(), snapshot) : null;
    return apiSuccess(
      { mode: "zone", persisted: saved !== null, snapshot_id: saved?.id ?? null, ...calculation },
      saved ? "Zone pressure recalculated and saved." : "Zone pressure recalculated (not saved).",
      {
        status: saved ? 201 : 200,
        meta: {
          source: calculation.is_demo ? "demo" : "computed",
          confidence: calculation.result.confidence,
        },
      }
    );
  });
}
