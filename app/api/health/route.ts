import { apiSuccess } from "@/lib/utils/api-response";
import { getPlatformEnvStatus } from "@/lib/supabase/env";

export async function GET() {
  const envStatus = getPlatformEnvStatus();

  return apiSuccess(
    {
      service: "placepulse",
      status: "ok",
      environment: process.env.NODE_ENV ?? "development",
      supabaseConfigured: envStatus.supabasePublicConfigured,
      platform: envStatus,
      pilotDestination: envStatus.defaultDestination,
    },
    "PlacePulse API foundation is healthy",
    {
      meta: {
        source: "computed",
        confidence: "high",
      },
    }
  );
}
