import { isLocalDemoMode } from "@/lib/demo/local-store";
import { CoastHero } from "@/components/shared/coast-hero";
import { CoastFooter } from "@/components/shared/coast-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { ReportForm } from "@/components/explore/report-form";
import { loadExploreDataset } from "@/components/explore/lib/explore-api";
import { requirePageAccess } from "@/lib/supabase/page-guard";

export const metadata = {
  title: "Report an Issue",
  description:
    "Submit waste, facility, parking, safety, or infrastructure reports directly to destination authorities.",
};

interface ExploreReportPageProps {
  searchParams: Promise<{ placeId?: string }>;
}

export default async function ExploreReportPage({ searchParams }: ExploreReportPageProps) {
  await requirePageAccess("/explore/report");
  const { placeId } = await searchParams;
  const dataset = await loadExploreDataset("goa");

  return (
    <div className="coastal">
      <SiteHeader activePath="/explore" />
      <CoastHero
        title="Report an"
        accent="issue"
        subtitle="Tell the local team what happened and where. You can track your report in My Trips."
        image="calangute-beach"
        tag="Visitor support"
        script="A better Goa"
      />
      <ExploreSubnav active="report" />
      <main className="pp-wrap pp-work pp-report-work">
        <FixtureBanner provenance={dataset.provenance} />

        <div className="pp-report-grid">
          <ReportForm
            destination={dataset.destination}
            zones={dataset.zones}
            places={dataset.places}
            defaultPlaceId={placeId}
            demo={isLocalDemoMode()}
          />
          <aside className="pp-panel pp-help">
            <h2>What happens next?</h2>
            <ol>
              <li>
                <strong>Locate the issue</strong>
                <p>
                  Select a zone and the nearest landmark. Add a short description of what you saw.
                </p>
              </li>
              <li>
                <strong>Local review</strong>
                <p>The Command team checks the details and can assign a field worker.</p>
              </li>
              <li>
                <strong>Track progress</strong>
                <p>Open My Trips to check the latest status of your report.</p>
              </li>
            </ol>
            <a href="tel:112">In an emergency, call 112</a>
          </aside>
        </div>
      </main>
      <CoastFooter />
    </div>
  );
}

export const dynamic = "force-dynamic";
