import { CoastHero } from "@/components/shared/coast-hero";
import { CoastFooter } from "@/components/shared/coast-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { TripsDashboard } from "@/components/explore/trips-dashboard";
import { enrichPlaces, loadExploreDataset } from "@/components/explore/lib/explore-api";
import { requirePageAccess } from "@/lib/supabase/page-guard";

export const metadata = {
  title: "My Trips & Reports",
  description:
    "View saved destinations, planned itineraries, submitted issue reports, and verified authority updates.",
};

export default async function ExploreTripsPage() {
  await requirePageAccess("/explore/trips");
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);

  return (
    <div className="coastal">
      <SiteHeader activePath="/explore" />
      <CoastHero
        title="My"
        accent="trips"
        subtitle="Revisit saved places, pick up a planned route or track an issue you reported."
        image="benaulim-beach"
        tag="Your Goa collection"
        script="Keep exploring"
      />
      <ExploreSubnav active="trips" />
      <main className="pp-wrap pp-work pp-trips-work">
        <FixtureBanner provenance={dataset.provenance} />

        <TripsDashboard places={enriched} />
      </main>
      <CoastFooter />
    </div>
  );
}

export const dynamic = "force-dynamic";
