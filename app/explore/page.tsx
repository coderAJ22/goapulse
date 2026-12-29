import Link from "next/link";
import { Flag, Route } from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { Button } from "@/components/shared/ui/button";
import { ExploreDirectory } from "@/components/explore/explore-directory";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { AlternativesPanel } from "@/components/explore/alternatives-panel";
import {
  enrichPlaces,
  loadExploreDataset,
} from "@/components/explore/lib/explore-api";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Explore Goa",
  description:
    "Discover Goa beaches, heritage sites, facilities, estimated crowd pressure, and quieter alternatives.",
};

export default async function ExplorePage() {
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);
  const touristAlternatives = dataset.recommendations.filter(
    (r) => r.target_audience === "tourist"
  );

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="discover" />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Explore {dataset.destination.name}
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-[var(--muted-foreground)]">
              Browse destinations with estimated zone pressure, nearby facilities,
              and calmer alternatives recommended by PlacePulse Intelligence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/explore/planner">
                <Route className="h-4 w-4" aria-hidden="true" />
                Plan itinerary
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/explore/report">
                <Flag className="h-4 w-4" aria-hidden="true" />
                Report issue
              </Link>
            </Button>
          </div>
        </div>

        <FixtureBanner provenance={dataset.provenance} />

        <ExploreDirectory
          center={[dataset.destination.center_lat, dataset.destination.center_lng]}
          zoom={dataset.destination.default_zoom}
          zones={dataset.zones}
          places={enriched}
          facilities={dataset.facilities}
          pressureSnapshots={dataset.pressureSnapshots}
        />

        <AlternativesPanel
          recommendations={touristAlternatives.slice(0, 6)}
          allPlaces={enriched}
          title="Recommended alternatives across Goa"
        />
      </main>
    </div>
  );
}
