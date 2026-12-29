import { CoastHero } from "@/components/shared/coast-hero";
import { CoastFooter } from "@/components/shared/coast-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { ExploreMapWrapper } from "@/components/explore/explore-map-wrapper";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { enrichPlaces, loadExploreDataset } from "@/components/explore/lib/explore-api";

export const metadata = {
  title: "Interactive Map",
  description:
    "Explore Goa destinations, pressure zones, parking locations, facilities, and calmer alternatives on OpenStreetMap.",
};

export default async function ExploreMapPage() {
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);

  return (
    <div className="coastal">
      <SiteHeader activePath="/explore" />
      <CoastHero
        title="Goa"
        accent="map"
        subtitle="Find beaches, parking and facilities. Select a marker for details."
        image="chapora-fort"
        tag="Explore Goa"
        script="Along the coast"
      />
      <ExploreSubnav active="map" />
      <main className="pp-wrap pp-work pp-map-work">
        <FixtureBanner provenance={dataset.provenance} />

        <div className="pp-panel pp-map-page">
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
            heightClassName="h-[58vh] min-h-[435px]"
          />
        </div>
      </main>
      <CoastFooter />
    </div>
  );
}

export const dynamic = "force-dynamic";
