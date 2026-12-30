import { apiError, apiSuccess } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { clearLocalSession, LOCAL_SESSION_COOKIE } from "@/lib/demo/local-auth";

export async function POST(request: Request) {
  if (isLocalDemoMode(request)) {
    await clearLocalSession();
    const response = apiSuccess({ signedOut: true }, "Signed out");
    response.cookies.delete(LOCAL_SESSION_COOKIE);
    return response;
  }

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
