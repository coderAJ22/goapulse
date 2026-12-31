"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  Heart,
  Route,
  Trash2,
} from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { Badge } from "@/components/shared/ui/badge";
import { Button } from "@/components/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import { cn } from "@/lib/utils/cn";
import { formatTimestamp } from "@/lib/utils/format";
import type { IncidentStatus, SavedItinerary } from "@/types/database";
import type { EnrichedPlace } from "./lib/explore-api";
import {
  DEMO_SAMPLE_REPORTS,
  type DemoReportWithUpdates,
} from "./lib/explore-fixtures";
import {
  deleteLocalItinerary,
  getLocalDemoReports,
  getLocalItineraries,
  getSavedPlaceIds,
  toggleSavedPlaceId,
} from "./lib/local-storage";
import { PlaceCard } from "./place-card";

type TripsTab = "saved" | "itineraries" | "reports";

const INCIDENT_STATUS_STYLE: Record<IncidentStatus, string> = {
  reported: "border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]",
  triaged: "border-[#fde68a] bg-[#fffbeb] text-[#92400e]",
  assigned: "border-[#fde68a] bg-[#fffbeb] text-[#92400e]",
  in_progress: "border-[#fed7aa] bg-[#fff7ed] text-[#9a3412]",
  resolved: "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]",
  dismissed: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]",
};

interface TripsDashboardProps {
  places: EnrichedPlace[];
}

export function TripsDashboard({ places }: TripsDashboardProps) {
  const [activeTab, setActiveTab] = useState<TripsTab>("saved");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [itineraries, setItineraries] = useState<Array<{ item: SavedItinerary; isLocal: boolean; isDemo?: boolean }>>([]);
  const [reports, setReports] = useState<Array<{ entry: DemoReportWithUpdates; isSample: boolean }>>([]);
  const [reportsNotice, setReportsNotice] = useState<string | null>(null);

  useEffect(() => {
    setSavedIds(getSavedPlaceIds());

    const localTrips = getLocalItineraries().map((item) => ({ item, isLocal: true }));
    setItineraries(localTrips);

    const localDemoReports = getLocalDemoReports().map((entry) => ({
      entry,
      isSample: true,
    }));
    const sampleFallback = DEMO_SAMPLE_REPORTS.map((entry) => ({
      entry,
      isSample: true,
    }));
    setReports([...localDemoReports, ...sampleFallback]);

    // Attempt live authenticated fetch; fall back silently to clearly labeled preview.
    void (async () => {
      try {
        const res = await fetch("/api/itineraries");
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            const cloudTrips = (json.data as SavedItinerary[]).map((item) => ({
              item,
              isLocal: false,
              isDemo: json.meta?.source === "demo",
            }));
            setItineraries([...cloudTrips, ...localTrips]);
          }
        }
      } catch {
        // Keep local trips.
      }

      try {
        const res = await fetch("/api/reports/mine");
        const json = await res.json();
        if (res.ok && json.success && Array.isArray(json.data)) {
          const liveReports = (json.data as DemoReportWithUpdates[]).map((entry) => ({
            entry,
            isSample: json.meta?.source === "demo" || entry.incident.is_demo,
          }));
          setReports(
            liveReports.length > 0
              ? liveReports
              : [...localDemoReports, ...sampleFallback]
          );
          if (liveReports.length === 0) {
            setReportsNotice(
              "No reports yet. See how a sample report progresses below."
            );
          }
        } else {
          setReportsNotice(
            "Sign in to view your reports. The examples below use sample data."
          );
        }
      } catch {
        setReportsNotice(
          "Unable to load your reports. The examples below use sample data."
        );
      }
    })();
  }, []);

  const savedPlaces = places.filter((p) => savedIds.includes(p.id));
  const placeById = new Map(places.map((p) => [p.id, p]));

  function handleToggleSave(placeId: string) {
    setSavedIds(toggleSavedPlaceId(placeId));
  }

  async function handleDeleteItinerary(id: string, isLocal: boolean) {
    if (isLocal) {
      const nextLocal = deleteLocalItinerary(id).map((item) => ({
        item,
        isLocal: true,
      }));
      setItineraries((prev) => [
        ...prev.filter((p) => !p.isLocal),
        ...nextLocal,
      ]);
      return;
    }

    const res = await fetch(`/api/itineraries/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItineraries((prev) => prev.filter((p) => p.item.id !== id));
    }
  }

  const tabs: Array<{ key: TripsTab; label: string; count: number; icon: typeof Heart }> = [
    { key: "saved", label: "Saved Places", count: savedPlaces.length, icon: Heart },
    { key: "itineraries", label: "Planned Itineraries", count: itineraries.length, icon: Route },
    { key: "reports", label: "My Reports", count: reports.length, icon: Flag },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-[var(--primary)] text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                  active ? "bg-white/20 text-white" : "bg-[var(--surface-muted)] text-[var(--foreground)]"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "saved" ? (
        savedPlaces.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="pp-empty-trips p-10 text-center">
              <Bookmark className="mx-auto h-7 w-7 text-[var(--muted-foreground)]/60" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[var(--foreground)]">
                No saved destinations yet
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Tap the heart icon on any Goa place to keep it handy here.
                Your saved places stay in this browser.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/explore">Browse destinations</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[var(--muted-foreground)]">
              Your saved places are stored in this browser.
            </p>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {savedPlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  isSaved
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          </div>
        )
      ) : null}

      {activeTab === "itineraries" ? (
        itineraries.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="pp-empty-trips p-10 text-center">
              <Route className="mx-auto h-7 w-7 text-[var(--muted-foreground)]/60" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[var(--foreground)]">
                No saved itineraries yet
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Generate a balanced Goa plan and click &ldquo;Save to My Trips&rdquo;.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/explore/planner">Open Trip Planner</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {itineraries.map(({ item, isLocal, isDemo }) => (
              <Card key={item.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription>
                        {item.stops.length} stops · Created{" "}
                        {formatTimestamp(item.created_at)}
                      </CardDescription>
                    </div>
                    <Badge variant={isLocal ? "warning" : "primary"}>
                      {isLocal ? "This browser" : isDemo ? "Demo session" : "Cloud saved"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ol className="space-y-1.5 text-xs text-[var(--foreground)]">
                    {item.stops.map((stop) => {
                      const place = placeById.get(stop.place_id);
                      return (
                        <li
                          key={`${item.id}-${stop.order}`}
                          className="flex items-center justify-between gap-2 rounded bg-[var(--surface-muted)] px-2.5 py-1.5"
                        >
                          <span className="font-medium">
                            {stop.order}. {place?.name ?? "Destination stop"}
                          </span>
                          <span className="text-[var(--muted-foreground)]">
                            {stop.suggested_time ?? ""}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteItinerary(item.id, isLocal)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {activeTab === "reports" ? (
        <div className="space-y-4">
          {reportsNotice ? (
            <p className="rounded-md border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
              {reportsNotice}
            </p>
          ) : null}

          <div className="space-y-4">
            {reports.map(({ entry, isSample }) => {
              const { incident, updates } = entry;
              const place = incident.place_id
                ? placeById.get(incident.place_id)
                : undefined;

              return (
                <Card key={incident.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base">{incident.title}</CardTitle>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${INCIDENT_STATUS_STYLE[incident.status]}`}
                          >
                            {incident.status === "resolved" ? (
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            ) : null}
                            {incident.status.replace("_", " ")}
                          </span>
                          {isSample ? (
                            <DataSourceBadge source="demo" confidence="low" />
                          ) : (
                            <DataSourceBadge source="manual" confidence="high" />
                          )}
                        </div>
                        <CardDescription>
                          {place?.name ?? "Goa zone"} · Category:{" "}
                          <span className="capitalize">
                            {incident.category.replace("_", " ")}
                          </span>{" "}
                          · Submitted {formatTimestamp(incident.created_at)}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-[var(--muted-foreground)]">
                      {incident.description}
                    </p>

                    {updates.length > 0 ? (
                      <div className="space-y-2 border-t border-[var(--border)] pt-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                          Status timeline & verified updates
                        </p>
                        <ol className="space-y-2">
                          {updates.map((upd) => (
                            <li
                              key={upd.id}
                              className="flex items-start justify-between gap-3 rounded-md bg-[var(--surface-muted)] px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold capitalize text-[var(--foreground)]">
                                  {upd.new_status.replace("_", " ")}
                                </span>
                                {upd.note ? (
                                  <span className="text-[var(--muted-foreground)]">
                                    {" "}
                                    — {upd.note}
                                  </span>
                                ) : null}
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {formatTimestamp(upd.created_at)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
