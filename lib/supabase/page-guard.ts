import { redirect } from "next/navigation";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getLocalSessionProfile } from "@/lib/demo/local-auth";
import { requireAuth } from "@/lib/supabase/auth";
import type { Profile, UserRole } from "@/types/database";

export async function getCurrentPageProfile(): Promise<Profile | null> {
  if (isLocalDemoMode()) {
    return getLocalSessionProfile();
  }
  const auth = await requireAuth();
  return auth.ok ? auth.profile : null;
}

/**
 * Enforces server-side authentication and role checks on page routes.
 * - Unauthenticated users redirect to `/login?next=<returnPath>`
 * - Authenticated users without an allowed role redirect to `forbiddenRedirect`
 */
export async function requirePageAccess(
  returnPath: string,
  allowedRoles?: readonly UserRole[],
  forbiddenRedirect = "/explore"
): Promise<Profile> {
  const profile = await getCurrentPageProfile();
  if (!profile) {
    redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  }
  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    redirect(forbiddenRedirect);
  }
  return profile;
}

