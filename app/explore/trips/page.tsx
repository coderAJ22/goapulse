import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { TripsDashboard } from "@/components/explore/trips-dashboard";
import {
  enrichPlaces,
  loadExploreDataset,
} from "@/components/explore/lib/explore-api";

export const metadata = {
  title: "My Trips & Reports",
  description:
    "View saved destinations, planned itineraries, submitted issue reports, and verified authority updates.",
};

export default async function ExploreTripsPage() {
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="trips" />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            My Trips & Saved Places
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Keep track of bookmarked Goa spots, saved itineraries, submitted
            reports, and verified status updates.
          </p>
        </div>

        <FixtureBanner provenance={dataset.provenance} />

        <TripsDashboard places={enriched} />
      </main>
    </div>
  );
}
