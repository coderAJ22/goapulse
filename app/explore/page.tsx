import { SiteHeader } from "@/components/shared/site-header";
import { CoastFooter } from "@/components/shared/coast-footer";
import { ExploreDirectory } from "@/components/explore/explore-directory";
import { AlternativesPanel } from "@/components/explore/alternatives-panel";
import { enrichPlaces, loadExploreDataset } from "@/components/explore/lib/explore-api";

export const metadata = {
  title: "Explore Goa",
  description:
    "Discover Goa beaches, heritage sites, facilities, zone pressure and quieter alternatives.",
};
export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; zone?: string }>;
}) {
  const [dataset, params] = await Promise.all([loadExploreDataset("goa"), searchParams]);
  const places = enrichPlaces(dataset);
  const query = typeof params.q === "string" ? params.q : "";
  const region = dataset.zones.find((z) => z.slug === params.zone)?.id || "all";
  return (
    <div className="coastal">
      <SiteHeader activePath="/explore" />
      <main>
        <ExploreDirectory
          key={query + "-" + region}
          query={query}
          region={region}
          places={places}
          zones={dataset.zoneAnalyses}
          provenance={dataset.provenance}
        />
        <div className="pp-wrap pp-more">
          <AlternativesPanel
            recommendations={dataset.recommendations
              .filter((r) => r.target_audience === "tourist")
              .slice(0, 6)}
            allPlaces={places}
            title="Quieter alternatives across Goa"
          />
        </div>
      </main>
      <CoastFooter />
    </div>
  );
}

export const dynamic = "force-dynamic";
