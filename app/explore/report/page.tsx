import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { ReportForm } from "@/components/explore/report-form";
import { loadExploreDataset } from "@/components/explore/lib/explore-api";

export const metadata = {
  title: "Report an Issue",
  description:
    "Submit waste, facility, parking, safety, or infrastructure reports directly to destination authorities.",
};

interface ExploreReportPageProps {
  searchParams: Promise<{ placeId?: string }>;
}

export default async function ExploreReportPage({
  searchParams,
}: ExploreReportPageProps) {
  const { placeId } = await searchParams;
  const dataset = await loadExploreDataset("goa");

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="report" />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Help improve {dataset.destination.name}
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Reports you submit are validated against the shared API contract and
            routed to PlacePulse Command for triage and field dispatch.
          </p>
        </div>

        <FixtureBanner provenance={dataset.provenance} />

        <ReportForm
          destination={dataset.destination}
          zones={dataset.zones}
          places={dataset.places}
          defaultPlaceId={placeId}
        />
      </main>
    </div>
  );
}
