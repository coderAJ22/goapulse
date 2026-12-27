import type { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { apiError } from "@/lib/utils/api-response";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export type AuthGuardSuccess = {
  ok: true;
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  user: User;
  profile: Profile | null;
  role: UserRole;
};

export type AuthGuardFailure = {
  ok: false;
  response: NextResponse;
};

export type AuthGuardResult = AuthGuardSuccess | AuthGuardFailure;

/**
 * Verifies Supabase configuration and active user session on the server.
 * Never trusts client-sent roles or user IDs.
 */
export async function requireAuth(): Promise<AuthGuardResult> {
  if (!isSupabaseServerConfigured()) {
    return {
      ok: false,
      response: apiError(
        "SERVICE_UNAVAILABLE",
        "Supabase environment variables are not configured yet."
      ),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: apiError("UNAUTHORIZED", "Authentication required."),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  return {
    ok: true,
    supabase,
    user,
    profile: profile ?? null,
    role: profile?.role ?? "tourist",
  };
}

/**
 * Enforces server-side RBAC for protected API endpoints.
 * Returns 503 when Supabase is unconfigured, 401 when signed out, and
 * 403 when the authenticated user's profile role is not permitted.
 */
export async function requireRole(
  allowedRoles: readonly UserRole[]
): Promise<AuthGuardResult> {
  const result = await requireAuth();
  if (!result.ok) {
    return result;
  }

  if (!allowedRoles.includes(result.role)) {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN",
        "Your account role does not have access to this resource."
      ),
    };
  }

  return result;
}
