import type { NextResponse } from "next/server";
import type { User } from "@/lib/db/accounts";
import type { UserDb } from "@/lib/db/local";
import { createServerDb } from "@/lib/db/server";
import { apiError } from "@/lib/utils/api-response";
import type { Profile, UserRole } from "@/types/database";

export type AuthGuardSuccess = {
  ok: true;
  db: UserDb;
  user: User;
  profile: Profile | null;
  role: UserRole;
};

export type AuthGuardFailure = {
  ok: false;
  response: NextResponse;
};

export type AuthGuardResult = AuthGuardSuccess | AuthGuardFailure;

/** Verifies the session on the server. Never trusts client-sent roles or user IDs. */
export async function requireAuth(): Promise<AuthGuardResult> {
  const db = await createServerDb();
  if (!db.user) {
    return { ok: false, response: apiError("UNAUTHORIZED", "Authentication required.") };
  }

  const { data: profile } = await db
    .from("profiles")
    .select("*")
    .eq("id", db.user.id)
    .maybeSingle<Profile>();

  return { ok: true, db, user: db.user, profile: profile ?? null, role: profile?.role ?? "tourist" };
}

/** Returns 401 when signed out and 403 when the profile's role is not permitted. */
export async function requireRole(allowedRoles: readonly UserRole[]): Promise<AuthGuardResult> {
  const result = await requireAuth();
  if (!result.ok) return result;
  if (!allowedRoles.includes(result.role)) {
    return {
      ok: false,
      response: apiError("FORBIDDEN", "Your account role does not have access to this resource."),
    };
  }
  return result;
}
