import { CoastHero } from "@/components/shared/coast-hero";
import { CoastFooter } from "@/components/shared/coast-footer";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/intelligence/auto-refresh";
import { IntelligenceDashboard } from "@/components/intelligence/intelligence-dashboard";
import { SiteHeader } from "@/components/shared/site-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import { IntelligenceError } from "@/lib/intelligence/repository";
import { getOutlook } from "@/lib/intelligence/service";
import { createServerDb } from "@/lib/db/server";

export const metadata: Metadata = { title: "Intelligence" };
export const dynamic = "force-dynamic";

type LoadResult =
  | { ok: true; data: Awaited<ReturnType<typeof getOutlook>>; loadedAt: string }
  | { ok: false; message: string };

async function load(): Promise<LoadResult> {
  try {
    const now = new Date();
    const data = await getOutlook(await createServerDb(), {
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
    <div className="coastal">
      <SiteHeader />
      <CoastHero
        title="Visitor"
        accent="intelligence"
        image="chapora-fort"
        tag="Goa · Destination pressure"
        script="Travel in balance"
        subtitle="See how busy each area feels, how that compares with usual, and where to go instead."
      >
        <AutoRefresh
          loadedAt={result.ok ? result.loadedAt : new Date().toISOString()}
          timeZone={result.ok ? result.data.destination.timezone : "Asia/Kolkata"}
        />
      </CoastHero>
      <main className="pp-wrap pp-work pp-intel">
        {result.ok ? (
          <IntelligenceDashboard
            entries={result.data.zones}
            destinationName={result.data.destination.name}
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
            <CardContent className="text-sm text-[var(--muted-foreground)]">
              Reload the page to try again.
            </CardContent>
          </Card>
        )}
      </main>
      <CoastFooter />
    </div>
  );
}
