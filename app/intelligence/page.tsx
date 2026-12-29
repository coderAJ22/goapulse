import type { Metadata } from "next";
import { AutoRefresh } from "@/components/intelligence/auto-refresh";
import { IntelligenceDashboard } from "@/components/intelligence/intelligence-dashboard";
import { SiteHeader } from "@/components/shared/site-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { getLocalOutlook } from "@/lib/demo/local-intelligence";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { IntelligenceError } from "@/lib/intelligence/repository";
import { getOutlook } from "@/lib/intelligence/service";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Intelligence" };
export const dynamic = "force-dynamic";

type LoadResult =
  | { ok: true; data: Awaited<ReturnType<typeof getOutlook>>; loadedAt: string }
  | { ok: false; message: string };

async function load(): Promise<LoadResult> {
  if (isLocalDemoMode()) {
    try {
      const now = new Date();
      const data = await getLocalOutlook({
        destination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa",
        includeWeather: true,
        now,
      });
      return {
        ok: true,
        data: {
          destination: data.destination,
          is_demo: true,
          zones: data.zones,
        },
        loadedAt: now.toISOString(),
      };
    } catch (error) {
      console.error("[intelligence] Local demo failed to load", error);
      return { ok: false, message: "Could not load local demo zone data." };
    }
  }
  if (!isSupabaseServerConfigured()) return { ok: false, message: "Supabase is not configured yet." };
  try {
    const now = new Date();
    const data = await getOutlook(await createServerSupabaseClient(), {
      destination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa",
      // Public page: staff-only operations data is never requested here.
      staff: false,
      now,
    });
    return { ok: true, data, loadedAt: now.toISOString() };
  } catch (error) {
    if (error instanceof IntelligenceError) return { ok: false, message: error.message };
    console.error("[intelligence] Page failed to load", error);
    return { ok: false, message: "Something went wrong while loading zone data." };
  }
}

export default async function IntelligencePage() {
  const result = await load();
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Visitor flow{result.ok ? ` in ${result.data.destination.name}` : ""}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-[var(--muted-foreground)]">
            See which zones are under pressure, where they are heading, and what happens if visitors are redirected.
          </p>
          <AutoRefresh
            loadedAt={new Date().toISOString()}
            timeZone={result.ok ? result.data.destination.timezone : "Asia/Kolkata"}
          />
        </div>
        {result.ok ? (
          <IntelligenceDashboard
            entries={result.data.zones}
            isDemo={result.data.is_demo}
            timeZone={result.data.destination.timezone}
            loadedAt={result.loadedAt}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Zone data is unavailable</CardTitle>
              <CardDescription>{result.message}</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-[var(--muted-foreground)]">Reload the page to try again.</CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
