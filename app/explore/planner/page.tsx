import { CoastHero } from "@/components/shared/coast-hero";
import { CoastFooter } from "@/components/shared/coast-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { ItineraryPlanner } from "@/components/explore/itinerary-planner";
import { loadExploreDataset } from "@/components/explore/lib/explore-api";
import { requirePageAccess } from "@/lib/supabase/page-guard";

export const metadata = {
  title: "Trip Planner",
  description:
    "Plan a pressure-aware Goa itinerary with suggested visit order, travel-time estimates, and calmer alternatives.",
};

export default async function ExplorePlannerPage() {
  await requirePageAccess("/explore/planner");
  const dataset = await loadExploreDataset("goa");

  return (
    <div className="coastal">
      <SiteHeader activePath="/explore" />
      <CoastHero
        title="Trip"
        accent="planner"
        subtitle="Choose your interests and pace. Get a route with stops, travel times and quieter alternatives."
        image="baga-beach"
        tag="Plan your visit"
        script="Your day in Goa"
      />
      <ExploreSubnav active="planner" />
      <main className="pp-wrap pp-work pp-planner-work">
        <FixtureBanner provenance={dataset.provenance} />

        <ItineraryPlanner
          destinationSlug={dataset.destination.slug}
          destinationName={dataset.destination.name}
        />
      </main>
      <CoastFooter />
    </div>
  );
}

export const dynamic = "force-dynamic";
