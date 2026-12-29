import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Compass,
  Flag,
  Leaf,
  Map as MapIcon,
  Route,
  ShieldCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/shared/ui/badge";
import { Button } from "@/components/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import { ExploreMapWrapper } from "@/components/explore/explore-map-wrapper";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import {
  enrichPlaces,
  loadExploreDataset,
} from "@/components/explore/lib/explore-api";
import { PLACE_CATEGORY_LABEL } from "@/components/explore/lib/category-map";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Experience the place",
    description:
      "Tourists discover Goa beaches, heritage quarters, and facilities with transparent crowd estimates and calmer alternatives.",
    icon: Compass,
  },
  {
    step: "02",
    title: "Understand the place",
    description:
      "PlacePulse Intelligence combines explainable occupancy, incident, facility, and traffic signals into a clear zone pressure score.",
    icon: Activity,
  },
  {
    step: "03",
    title: "Improve the place",
    description:
      "Issues reported by visitors flow into Command & Field teams, returning verified resolution updates directly to travellers.",
    icon: ShieldCheck,
  },
] as const;

export const dynamic = "force-dynamic";

/**
 * NOTE: Per docs/MODULE_OWNERSHIP.md, app/page.tsx is shared with Member 4.
 * Upgraded on feat/explore as project lead to deliver the unified PlacePulse
 * landing page; request Member 4 review before merging to main.
 */
export default async function HomePage() {
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);
  const featured = enriched.slice(0, 3);
  const fontainhasPlace = enriched.find((p) => p.slug === "fontainhas");
  const rankedZones = dataset.zoneAnalyses;
  const topBusy = rankedZones[0];
  const calmest = [...rankedZones].reverse().find((z) => z.score !== null);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader />

      <main className="mx-auto max-w-7xl space-y-16 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {/* Hero */}
        <section className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">Pilot destination: Goa</Badge>
              <DataSourceBadge
                source={dataset.provenance.source}
                confidence={dataset.provenance.confidence}
              />
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-5xl sm:leading-[1.1]">
                Experience the place.
                <br />
                Understand the place.
                <br />
                <span className="text-[var(--primary)]">Improve the place.</span>
              </h1>
              <p className="max-w-xl text-base leading-7 text-[var(--muted-foreground)]">
                PlacePulse connects travellers, destination authorities, and field
                teams through one shared intelligence layer—helping you discover
                Goa beyond the rush while protecting the places you love.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/explore">
                  <span>Explore Goa</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/explore/planner">
                  <Route className="h-4 w-4" aria-hidden="true" />
                  <span>Plan a balanced trip</span>
                </Link>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link href="/explore/report">
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>Report an issue</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--surface-muted)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/explore/fontainhas.jpg"
                alt="Quiet morning heritage street in Fontainhas, Panaji, Goa"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--foreground)]">
                  Fontainhas Latin Quarter, Panaji
                </p>
                <p className="text-[var(--muted-foreground)]">
                  Recommended calmer alternative · Best window 08:00–11:00
                </p>
              </div>
              {fontainhasPlace?.pressure ? (
                <StatusBadge
                  level={fontainhasPlace.pressure.pressure_level}
                  score={fontainhasPlace.pressure.pressure_score}
                />
              ) : null}
            </div>
          </div>
        </section>

        <FixtureBanner provenance={dataset.provenance} />

        {/* Featured Goa Destinations */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                Featured Goa destinations
              </h2>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Compare crowd estimates, facilities, and calmer nearby alternatives
                before you head out.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/explore">
                <span>View all {enriched.length} places</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {featured.map((place) => (
              <Link
                key={place.id}
                href={`/explore/places/${place.slug}`}
                className="group flex flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--surface-muted)]">
                  {place.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={place.image_url}
                      alt={place.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : null}
                  <div className="absolute left-3 top-3">
                    <Badge className="border-white/60 bg-white/90 text-[var(--foreground)] backdrop-blur-sm">
                      {PLACE_CATEGORY_LABEL[place.category]}
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-base font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)]">
                    {place.name}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    {place.zone?.name}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-4">
                    {place.pressure ? (
                      <StatusBadge
                        level={place.pressure.pressure_level}
                        score={place.pressure.pressure_score}
                      />
                    ) : null}
                    <span className="text-xs font-medium text-[var(--primary)]">
                      Explore &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Map Preview + Condition Highlights */}
        <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <MapIcon className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  <span>Goa Zone Explorer Map</span>
                </CardTitle>
                <CardDescription>
                  Inspect pressure zones, parking lots, and calmer alternatives.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/explore/map">Open full map</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <ExploreMapWrapper
                center={[dataset.destination.center_lat, dataset.destination.center_lng]}
                zoom={dataset.destination.default_zoom}
                zones={dataset.zones}
                places={enriched}
                facilities={dataset.facilities}
                pressureSnapshots={dataset.pressureSnapshots}
                heightClassName="h-[360px]"
              />
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="text-base">Goa condition highlights</CardTitle>
              <CardDescription>
                Zone snapshots from the shared PlacePulse Intelligence schema.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              {rankedZones.map((analysis) => (
                <div
                  key={analysis.zone_id}
                  className="flex items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--background)] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--foreground)]">
                      {analysis.rank ? `#${analysis.rank} ` : ""}
                      {analysis.name}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {analysis.source
                        ? `Source: ${analysis.source} · ${analysis.confidence} conf.`
                        : "Awaiting data"}
                      {analysis.trend.direction !== "unknown"
                        ? ` · ${analysis.trend.direction}`
                        : ""}
                      {analysis.weather?.temperature_c !== null &&
                      analysis.weather?.temperature_c !== undefined
                        ? ` · ${Math.round(analysis.weather.temperature_c)}°C`
                        : ""}
                    </p>
                  </div>
                  {analysis.level && analysis.score !== null ? (
                    <StatusBadge
                      level={analysis.level}
                      score={analysis.score}
                    />
                  ) : (
                    <Badge variant="outline">Pending</Badge>
                  )}
                </div>
              ))}

              <div className="mt-auto rounded-md border border-[#bbf7d0] bg-[#f0fdf4] p-3.5 text-xs text-[#166534]">
                <p className="flex items-center gap-1.5 font-semibold">
                  <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                  Redistribution tip
                </p>
                <p className="mt-1 leading-5">
                  {topBusy && calmest && topBusy.zone_id !== calmest.zone_id
                    ? `${topBusy.name} is currently rank #1 (${topBusy.score}/100 ${topBusy.level}). Travellers looking for a calmer corridor can consider ${calmest.name} (${calmest.score}/100 ${calmest.level}).`
                    : "Explore zone rankings and calmer alternatives inside PlacePulse Explore."}
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* How PlacePulse Works */}
        <section className="space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              How PlacePulse works
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              One shared platform connecting three operational experiences.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-[#f0fdfa] text-[var(--primary)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-[var(--muted-foreground)]">
                        {item.step}
                      </span>
                    </div>
                    <CardTitle className="pt-2 text-base">{item.title}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Role Entry Points */}
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-[var(--foreground)]">
                Built for tourists, authorities, and field crews
              </h2>
              <p className="text-sm text-[var(--muted-foreground)]">
                Switch between connected PlacePulse modules running on the same
                database and intelligence contracts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button asChild>
                <Link href="/explore">Explore</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/command">Command</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/field">Field</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
