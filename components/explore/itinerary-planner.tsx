"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Info,
  Leaf,
  Loader2,
  Navigation,
  Route,
} from "lucide-react";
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
import type { GeneratedItineraryResult } from "@/app/api/itineraries/generate/route";
import { cn } from "@/lib/utils/cn";
import { saveLocalItinerary } from "./lib/local-storage";
import { PLACE_CATEGORY_LABEL } from "./lib/category-map";

const INTEREST_OPTIONS = [
  { value: "beach", label: "Beaches" },
  { value: "heritage", label: "Heritage" },
  { value: "nature", label: "Nature & eco" },
  { value: "viewpoint", label: "Viewpoints" },
  { value: "dining", label: "Food & cafés" },
  { value: "adventure", label: "Adventure" },
  { value: "quiet", label: "Quiet escapes" },
];

interface ItineraryPlannerProps {
  destinationSlug: string;
  destinationName: string;
}

export function ItineraryPlanner({
  destinationSlug,
  destinationName,
}: ItineraryPlannerProps) {
  const [durationDays, setDurationDays] = useState(2);
  const [interests, setInterests] = useState<string[]>(["beach", "heritage"]);
  const [budget, setBudget] = useState<"budget" | "balanced" | "comfort">("balanced");
  const [pace, setPace] = useState<"relaxed" | "moderate" | "packed">("relaxed");
  const [avoidHighPressure, setAvoidHighPressure] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedItineraryResult | null>(null);
  const [saveState, setSaveState] = useState<{
    status: "idle" | "saving" | "saved_cloud" | "saved_local";
    message?: string;
  }>({ status: "idle" });

  function toggleInterest(value: string) {
    setInterests((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  }

  async function handleGenerate(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSaveState({ status: "idle" });

    try {
      const response = await fetch("/api/itineraries/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinationSlug,
          durationDays,
          interests: interests.length > 0 ? interests : ["beach"],
          budget,
          pace,
          avoidHighPressure,
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        setError(json.message ?? "Could not generate an itinerary right now.");
        return;
      }
      setResult(json.data as GeneratedItineraryResult);
    } catch {
      setError("Network error while building your itinerary. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!result) return;
    setSaveState({ status: "saving" });

    const stopsPayload = result.stops.map((s) => ({
      place_id: s.place_id,
      order: s.order,
      suggested_time: `Day ${s.day} · ${s.suggested_time}`,
      duration_min: s.duration_min,
      note: s.note,
    }));

    try {
      const response = await fetch("/api/itineraries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination_id: result.destination_id,
          title: result.title,
          preferences: {
            duration_days: result.duration_days,
            budget: result.budget,
            pace: result.pace,
            interests,
            avoid_high_pressure: result.avoid_high_pressure,
          },
          stops: stopsPayload,
          notes: result.provenance_note,
        }),
      });

      if (response.ok) {
        const saved = await response.json();
        setSaveState({
          status: "saved_cloud",
          message: saved.meta?.source === "demo" ? "Saved in My Trips for this demo session." : "Your itinerary is in My Trips.",
        });
        return;
      }
    } catch {
      // Fall through to clearly labeled browser-local save.
    }

    const now = new Date().toISOString();
    saveLocalItinerary({
      id: `local-${Date.now()}`,
      user_id: "local-demo-user",
      destination_id: result.destination_id,
      title: result.title,
      visit_date: null,
      preferences: {
        duration_days: result.duration_days,
        budget: result.budget,
        pace: result.pace,
        interests,
        avoid_high_pressure: result.avoid_high_pressure,
        storage: "local_browser",
      },
      stops: stopsPayload,
      notes: "Saved in this browser.",
      created_at: now,
      updated_at: now,
    });

    setSaveState({
      status: "saved_local",
      message:
        "Saved in this browser. Open My Trips to view your route.",
    });
  }

  const groupedByDay = result
    ? result.stops.reduce<Record<number, typeof result.stops>>((acc, stop) => {
        if (!acc[stop.day]) acc[stop.day] = [];
        acc[stop.day].push(stop);
        return acc;
      }, {})
    : {};

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <Route className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Plan your {destinationName} trip</span>
          </CardTitle>
          <CardDescription>
            Builds a geographically ordered plan that respects current zone
            pressure estimates.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="planner-days"
                className="text-xs font-medium text-[var(--foreground)]"
              >
                Duration
              </label>
              <select
                id="planner-days"
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/20"
              >
                <option value={1}>1 day</option>
                <option value={2}>2 days</option>
                <option value={3}>3 days</option>
                <option value={4}>4 days</option>
                <option value={5}>5 days</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[var(--foreground)]">
                Interests
              </span>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_OPTIONS.map((opt) => {
                  const active = interests.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleInterest(opt.value)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="planner-budget"
                  className="text-xs font-medium text-[var(--foreground)]"
                >
                  Budget
                </label>
                <select
                  id="planner-budget"
                  value={budget}
                  onChange={(e) =>
                    setBudget(e.target.value as "budget" | "balanced" | "comfort")
                  }
                  className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm text-[var(--foreground)]"
                >
                  <option value="budget">Budget</option>
                  <option value="balanced">Balanced</option>
                  <option value="comfort">Comfort</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="planner-pace"
                  className="text-xs font-medium text-[var(--foreground)]"
                >
                  Pace
                </label>
                <select
                  id="planner-pace"
                  value={pace}
                  onChange={(e) =>
                    setPace(e.target.value as "relaxed" | "moderate" | "packed")
                  }
                  className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm text-[var(--foreground)]"
                >
                  <option value="relaxed">Relaxed</option>
                  <option value="moderate">Moderate</option>
                  <option value="packed">Packed</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[var(--border)] bg-[var(--background)] p-3 text-xs">
              <input
                type="checkbox"
                checked={avoidHighPressure}
                onChange={(e) => setAvoidHighPressure(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
              />
              <span>
                <span className="block font-medium text-[var(--foreground)]">
                  Prioritise lower-pressure places
                </span>
                <span className="text-[var(--muted-foreground)]">
                  Steer routes toward calmer zones first based on Intelligence
                  snapshots.
                </span>
              </span>
            </label>

            {error ? (
              <p className="rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]">
                {error}
              </p>
            ) : null}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Building plan…
                </>
              ) : (
                "Generate itinerary"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {!result ? (
          <Card className="border-dashed">
            <CardContent className="pp-empty-route flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
              <Route
                className="h-8 w-8 text-[var(--muted-foreground)]/60"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-semibold text-[var(--foreground)]">
                Your Goa itinerary
              </h3>
              <p className="mt-1 max-w-md text-xs leading-5 text-[var(--muted-foreground)]">
                Choose your duration, interests, and crowd comfort preference to
                generate an ordered itinerary with estimated drive times and
                calmer alternatives.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg">{result.title}</CardTitle>
                      <DataSourceBadge
                        source={result.source}
                        confidence={result.confidence}
                      />
                    </div>
                    <CardDescription>
                      {result.stops.length} stops · {result.duration_days} day(s) ·{" "}
                      {result.budget} budget · {result.pace} pace
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSave}
                    disabled={
                      saveState.status === "saving" ||
                      saveState.status === "saved_cloud" ||
                      saveState.status === "saved_local"
                    }
                  >
                    {saveState.status === "saved_cloud" ||
                    saveState.status === "saved_local" ? (
                      <CheckCircle2 className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    ) : (
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {saveState.status === "saved_cloud" ||
                      saveState.status === "saved_local"
                        ? "Saved"
                        : "Save to My Trips"}
                    </span>
                  </Button>
                </div>
                <p className="mt-2 flex items-start gap-1.5 rounded-md bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{result.provenance_note}</span>
                </p>
                {saveState.message ? (
                  <p className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs text-[#166534]">
                    <span>{saveState.message}</span>
                    <Link href="/explore/trips" className="font-semibold underline">
                      View My Trips
                    </Link>
                  </p>
                ) : null}
              </CardHeader>
            </Card>

            {Object.entries(groupedByDay).map(([day, dayStops]) => (
              <div key={day} className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  Day {day}
                </h3>
                <ol className="space-y-3">
                  {dayStops.map((stop) => (
                    <li
                      key={`${stop.place_id}-${stop.order}`}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-white">
                              {stop.order}
                            </span>
                            <h4 className="text-sm font-semibold text-[var(--foreground)]">
                              {stop.name}
                            </h4>
                            <Badge variant="outline">
                              {PLACE_CATEGORY_LABEL[
                                stop.category as keyof typeof PLACE_CATEGORY_LABEL
                              ] ?? stop.category}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                            {stop.zone_name}
                          </p>
                        </div>
                        {stop.pressure_level ? (
                          <StatusBadge
                            level={stop.pressure_level}
                            score={stop.pressure_score ?? undefined}
                          />
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Start ~{stop.suggested_time} · {stop.duration_min} min
                        </span>
                        {stop.travel_from_prev_min !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                            ~{stop.travel_from_prev_min} min drive ({stop.travel_from_prev_km} km)
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-2 text-xs leading-5 text-[var(--foreground)]">
                        {stop.note}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                        {stop.activity_hint}
                      </p>

                      {stop.alternative_name ? (
                        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1 text-[11px] font-medium text-[#166534]">
                          <Leaf className="h-3 w-3" aria-hidden="true" />
                          <span>Calmer alternative: {stop.alternative_name}</span>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
