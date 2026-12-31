import {CoastFooter} from "@/components/shared/coast-footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Flag,
  MapPin,
  Route,
  Users,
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
import { AlternativesPanel } from "@/components/explore/alternatives-panel";
import { BeforeYouGo } from "@/components/intelligence/before-you-go";
import { ExploreMapWrapper } from "@/components/explore/explore-map-wrapper";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { FacilityList } from "@/components/explore/facility-list";
import { FixtureBanner } from "@/components/explore/fixture-banner";
import { PlaceCard } from "@/components/explore/place-card";
import { PressurePanel } from "@/components/explore/pressure-panel";
import { SavePlaceButton } from "@/components/explore/save-place-button";
import { PLACE_CATEGORY_LABEL } from "@/components/explore/lib/category-map";
import {
  enrichPlaces,
  haversineDistanceKm,
  loadExploreDataset,
} from "@/components/explore/lib/explore-api";

export const metadata = {title: "Destination guide"};

interface PlaceDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function PlaceDetailPage({ params }: PlaceDetailPageProps) {
  const { id } = await params;
  const dataset = await loadExploreDataset("goa");
  const enriched = enrichPlaces(dataset);

  const place = enriched.find((p) => p.slug === id || p.id === id);
  if (!place) {
    notFound();
  }

  const nearby = enriched
    .filter((p) => p.id !== place.id)
    .map((p) => ({
      place: p,
      distanceKm: haversineDistanceKm(place.lat, place.lng, p.lat, p.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  const zoneAlerts = dataset.alerts.filter((a) => a.zone_id === place.zone_id);

  return (
    <div className="coastal pp-detail">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="discover" />

      <main className="pp-wrap pp-work">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Explore</span>
          </Link>
          <DataSourceBadge
            source={dataset.provenance.source}
            confidence={dataset.provenance.confidence}
          />
        </div>

        <FixtureBanner provenance={dataset.provenance} />

        {/* Header + Hero Photo */}
        <section className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
            {place.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={place.image_url}
                alt={place.name}
                className="aspect-[16/10] h-full w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/10] flex-col items-center justify-center bg-[#f1f5f9] px-6 text-center">
                <MapPin className="h-7 w-7 text-[var(--primary)]" aria-hidden="true" />
                <span className="mt-2 text-sm font-medium text-[var(--foreground)]">
                  {place.name}
                </span>
                <span className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                  Photo unavailable
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">
                  {PLACE_CATEGORY_LABEL[place.category]}
                </Badge>
                {place.is_alternative_candidate ? (
                  <Badge className="border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]">
                    Calmer alternative
                  </Badge>
                ) : null}
                {place.pressure ? (
                  <StatusBadge
                    level={place.pressure.pressure_level}
                    score={place.pressure.pressure_score}
                  />
                ) : null}
              </div>

              <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
                {place.name}
              </h1>

              <p className="flex items-center gap-1.5 text-sm text-[var(--muted-foreground)]">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{place.address ?? place.zone?.name ?? "Goa, India"}</span>
              </p>

              <p className="text-sm leading-6 text-[var(--muted-foreground)]">
                {place.description}
              </p>

              <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                <div className="rounded-md bg-[var(--surface-muted)] px-3 py-2 text-xs">
                  <span className="flex items-center gap-1 text-[var(--muted-foreground)]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Best visit window
                  </span>
                  <span className="mt-0.5 block font-semibold text-[var(--foreground)]">
                    {place.best_visit_window ?? "Early morning recommended"}
                  </span>
                </div>
                <div className="rounded-md bg-[var(--surface-muted)] px-3 py-2 text-xs">
                  <span className="flex items-center gap-1 text-[var(--muted-foreground)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Suggested capacity
                  </span>
                  <span className="mt-0.5 block font-semibold tabular-nums text-[var(--foreground)]">
                    {place.recommended_capacity
                      ? `${place.recommended_capacity.toLocaleString("en-IN")} visitors`
                      : "Not specified"}
                  </span>
                </div>
              </div>

              {place.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {place.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
              <SavePlaceButton placeId={place.id} placeName={place.name} />
              <Button asChild variant="outline">
                <Link href="/explore/planner">
                  <Route className="h-4 w-4" aria-hidden="true" />
                  Plan a visit
                </Link>
              </Button>
              <Button asChild>
                <Link href={`/explore/report?placeId=${place.id}`}>
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  Report issue
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Alerts */}
        {zoneAlerts.length > 0 ? (
          <section className="space-y-2">
            {zoneAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start gap-2.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs text-[#92400e]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{alert.title}</p>
                  <p className="mt-0.5">{alert.detail}</p>
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <BeforeYouGo zoneId={place.zone_id} />

        {/* Pressure + Alternatives */}
        <section className="grid gap-6 lg:grid-cols-2">
          <PressurePanel
            zone={place.zone}
            snapshot={place.pressure}
            analysis={place.zoneAnalysis}
          />
          <div className="space-y-4">
            {place.recommendations.length > 0 ? (
              <AlternativesPanel
                recommendations={place.recommendations}
                allPlaces={enriched}
                title="Calmer options and best times"
              />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Visitor outlook</CardTitle>
                  <CardDescription>
                    This zone currently shows no high-pressure redirection alerts
                    in the latest snapshot.
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-[var(--muted-foreground)]">
                  Estimated duration: {place.avg_visit_duration_min ?? 90} minutes ·
                  Coordinates: {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                </CardContent>
              </Card>
            )}
          </div>
        </section>

        {/* Facilities + Mini Map */}
        <section className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Nearby facilities & infrastructure</CardTitle>
              <CardDescription>
                Operational status from the shared facilities directory.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FacilityList facilities={place.facilities} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Location & surrounding zone</CardTitle>
              <CardDescription>
                {place.lat.toFixed(4)}° N, {place.lng.toFixed(4)}° E
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ExploreMapWrapper
                center={[place.lat, place.lng]}
                zoom={13}
                zones={place.zone ? [place.zone] : []}
                places={enriched}
                facilities={place.facilities}
                pressureSnapshots={place.pressure ? [place.pressure] : []}
                selectedPlaceId={place.id}
                showLayerControls={false}
                initialLayers={{ facilities: true, parking: true, zones: true }}
                heightClassName="h-[300px]"
              />
            </CardContent>
          </Card>
        </section>

        {/* Nearby Places */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
            Nearby destinations
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.map(({ place: np, distanceKm }) => (
              <div key={np.id} className="space-y-1.5">
                <PlaceCard place={np} compact />
                <p className="px-1 text-[11px] text-[var(--muted-foreground)]">
                  Approx. {distanceKm} km away (straight-line)
                </p>
              </div>
            ))}
          </div>
        </section>
      </main><CoastFooter/>
    </div>
  );
}
