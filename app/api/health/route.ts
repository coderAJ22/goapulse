import { apiSuccess } from "@/lib/utils/api-response";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";

export async function GET() {
  const supabaseConfigured = isSupabaseServerConfigured();

  return apiSuccess(
    {
      service: "placepulse",
      status: "ok",
      environment: process.env.NODE_ENV ?? "development",
      supabaseConfigured,
      pilotDestination: "goa",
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
