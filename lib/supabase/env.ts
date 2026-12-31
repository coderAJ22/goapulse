export interface SupabasePublicEnv {
  url: string;
  anonKey: string;
}

export function getSupabasePublicEnv(): SupabasePublicEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseEnvConfigured(): boolean {
  return getSupabasePublicEnv() !== null;
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

/**
 * Returns non-secret configuration diagnostics for health checks and setup pages.
 */
export function getPlatformEnvStatus() {
  return {
    supabasePublicConfigured: isSupabaseEnvConfigured(),
    supabaseAdminConfigured: isServiceRoleConfigured(),
    appUrlConfigured: Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim()),
    aiProviderConfigured: Boolean(process.env.AI_PROVIDER_API_KEY?.trim()),
    defaultDestination:
      process.env.NEXT_PUBLIC_DEFAULT_DESTINATION?.trim() || "goa",
  };
}

