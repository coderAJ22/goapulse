/** Non-secret configuration details for the health check. */
export function getPlatformEnvStatus() {
  return {
    database: "local",
    appUrlConfigured: Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim()),
    aiProviderConfigured: Boolean(process.env.AI_PROVIDER_API_KEY?.trim()),
    defaultDestination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION?.trim() || "goa",
  };
}
