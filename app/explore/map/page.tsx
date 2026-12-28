import { SiteHeader } from "@/components/shared/site-header";
import { ExploreMapWrapper } from "@/components/explore/explore-map-wrapper";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import {
  enrichPlaces,
  loadExploreDataset,
} from "@/components/explore/lib/explore-api";

export const metadata = {
  title: "Interactive Map",
  description:
    "Explore Goa destinations, pressure zones, parking locations, facilities, and calmer alternatives on OpenStreetMap.",
};

export default async function ExploreMapPage() {
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="map" />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Interactive {dataset.destination.name} Map
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Toggle zones, parking lots, facilities, and calmer alternatives. Tap
            any marker for condition details and direct links.
          </p>
        </div>

        <FixtureBanner provenance={dataset.provenance} />

        <ExploreMapWrapper
          center={[dataset.destination.center_lat, dataset.destination.center_lng]}
          zoom={dataset.destination.default_zoom}
          zones={dataset.zones}
          places={enriched}
          facilities={dataset.facilities}
          pressureSnapshots={dataset.pressureSnapshots}
          initialLayers={{
            places: true,
            alternatives: true,
            zones: true,
            parking: true,
            facilities: true,
          }}
          heightClassName="h-[calc(100vh-300px)] min-h-[420px]"
        />
      </main>
    </div>
  );
}
