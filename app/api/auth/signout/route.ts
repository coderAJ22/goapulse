import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function POST() {
  if (!isSupabaseServerConfigured()) {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Supabase environment variables are not configured yet."
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    return apiError("INTERNAL_ERROR", "Unable to sign out right now.");
  }

  return apiSuccess({ signedOut: true }, "Signed out");
}
