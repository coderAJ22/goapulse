import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { ItineraryPlanner } from "@/components/explore/itinerary-planner";
import { loadExploreDataset } from "@/components/explore/lib/explore-api";

export const metadata = {
  title: "Trip Planner",
  description:
    "Plan a pressure-aware Goa itinerary with suggested visit order, travel-time estimates, and calmer alternatives.",
};

export default async function ExplorePlannerPage() {
  const dataset = await loadExploreDataset("goa");

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="planner" />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            AI Itinerary Planner
          </h1>
          <p className="max-w-2xl text-sm text-[var(--muted-foreground)]">
            Build a realistic {dataset.destination.name} schedule ordered by
            geography and zone conditions. Uses a server-side provider when
            configured, with a transparent data-backed fallback.
          </p>
        </div>

        <FixtureBanner provenance={dataset.provenance} />

        <ItineraryPlanner
          destinationSlug={dataset.destination.slug}
          destinationName={dataset.destination.name}
        />
      </main>
    </div>
  );
}
