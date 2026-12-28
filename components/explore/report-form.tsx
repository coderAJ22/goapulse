"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  Flag,
  Image as ImageIcon,
  Info,
  Loader2,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import type { Destination, IncidentCategory, Place, Zone } from "@/types/database";
import { INCIDENT_CATEGORY_OPTIONS } from "./lib/category-map";
import { addLocalDemoReport } from "./lib/local-storage";
import { createReportSchema } from "./lib/validation";

interface ReportFormProps {
  destination: Destination;
  zones: Zone[];
  places: Place[];
  defaultPlaceId?: string;
}

export function ReportForm({
  destination,
  zones,
  places,
  defaultPlaceId,
}: ReportFormProps) {
  const initialPlace = defaultPlaceId
    ? places.find((p) => p.id === defaultPlaceId)
    : undefined;

  const [category, setCategory] = useState<IncidentCategory>("waste");
  const [zoneId, setZoneId] = useState<string>(
    initialPlace?.zone_id ?? zones[0]?.id ?? ""
  );
  const [placeId, setPlaceId] = useState<string>(initialPlace?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [lat, setLat] = useState<string>(
    initialPlace ? String(initialPlace.lat) : ""
  );
  const [lng, setLng] = useState<string>(
    initialPlace ? String(initialPlace.lng) : ""
  );
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    mode: "cloud" | "local_demo";
    title: string;
    message: string;
  } | null>(null);

  const zonePlaces = places.filter((p) => !zoneId || p.zone_id === zoneId);

  function handlePlaceChange(nextPlaceId: string) {
    setPlaceId(nextPlaceId);
    const chosen = places.find((p) => p.id === nextPlaceId);
    if (chosen) {
      setZoneId(chosen.zone_id);
      setLat(String(chosen.lat));
      setLng(String(chosen.lng));
    }
  }

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(position.coords.latitude.toFixed(5));
        setLng(position.coords.longitude.toFixed(5));
        setLocating(false);
      },
      () => {
        setError("Could not read your GPS coordinates. You can pick a place instead.");
        setLocating(false);
      }
    );
  }

  function handleLocalPhotoSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = createReportSchema.safeParse({
      destination_id: destination.id,
      zone_id: zoneId,
      place_id: placeId || null,
      title,
      description,
      category,
      lat: lat ? Number(lat) : null,
      lng: lng ? Number(lng) : null,
      photo_url: photoUrl.trim() ? photoUrl.trim() : null,
    });

    if (!parsed.success) {
      const firstError = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      setError(firstError ?? "Please check the required report fields.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = await response.json();

      if (response.ok && json.success) {
        setConfirmation({
          mode: "cloud",
          title: parsed.data.title,
          message:
            "Submitted to the shared Supabase incidents table and queued for PlacePulse Command review.",
        });
        return;
      }

      if (response.status === 401 || response.status === 503) {
        const now = new Date().toISOString();
        const localId = `demo-report-${Date.now()}`;
        addLocalDemoReport({
          incident: {
            id: localId,
            destination_id: parsed.data.destination_id,
            zone_id: parsed.data.zone_id,
            place_id: parsed.data.place_id ?? null,
            reporter_id: null,
            title: parsed.data.title,
            description: parsed.data.description,
            category: parsed.data.category,
            severity: parsed.data.category === "safety" ? "high" : "medium",
            status: "reported",
            lat: parsed.data.lat ?? null,
            lng: parsed.data.lng ?? null,
            photo_url: parsed.data.photo_url ?? null,
            ai_classification: null,
            source: "demo",
            is_demo: true,
            resolved_at: null,
            created_at: now,
            updated_at: now,
          },
          updates: [
            {
              id: `demo-update-${Date.now()}`,
              incident_id: localId,
              author_id: null,
              previous_status: null,
              new_status: "reported",
              note: `Local preview only: ${json.message}`,
              created_at: now,
            },
          ],
        });

        setConfirmation({
          mode: "local_demo",
          title: parsed.data.title,
          message: `${json.message} Saved in this browser as a clearly labeled demo preview so you can inspect the tracking view.`,
        });
        return;
      }

      setError(json.message ?? "Could not submit your report.");
    } catch {
      setError("Network error while submitting report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <Card>
        <CardContent className="space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f0fdf4] text-[#166534]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">
              {confirmation.mode === "cloud"
                ? "Report received by Command"
                : "Report saved in local demo preview"}
            </h2>
            <p className="text-sm font-medium text-[var(--foreground)]">
              “{confirmation.title}”
            </p>
            <p className="mx-auto max-w-lg text-xs leading-5 text-[var(--muted-foreground)]">
              {confirmation.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild>
              <Link href="/explore/trips">Track in My Trips</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmation(null);
                setTitle("");
                setDescription("");
                setPhotoUrl("");
                setPhotoPreview(null);
              }}
            >
              Submit another report
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <Flag className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          <span>Report a destination issue</span>
        </CardTitle>
        <CardDescription>
          Help authorities and field teams address waste, damaged facilities,
          parking issues, or safety concerns in {destination.name}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--foreground)]">
              Issue category
            </span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {INCIDENT_CATEGORY_OPTIONS.map((opt) => {
                const selected = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategory(opt.value)}
                    aria-pressed={selected}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      selected
                        ? "border-[var(--primary)] bg-[#f0fdfa]"
                        : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    <span className="block text-xs font-semibold text-[var(--foreground)]">
                      {opt.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-[var(--muted-foreground)]">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="report-zone"
                className="text-xs font-medium text-[var(--foreground)]"
              >
                Zone *
              </label>
              <select
                id="report-zone"
                value={zoneId}
                onChange={(e) => {
                  setZoneId(e.target.value);
                  setPlaceId("");
                }}
                required
                className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)]"
              >
                {zones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="report-place"
                className="text-xs font-medium text-[var(--foreground)]"
              >
                Specific place (optional)
              </label>
              <select
                id="report-place"
                value={placeId}
                onChange={(e) => handlePlaceChange(e.target.value)}
                className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)]"
              >
                <option value="">General zone area</option>
                {zonePlaces.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-title"
              className="text-xs font-medium text-[var(--foreground)]"
            >
              Short summary *
            </label>
            <input
              id="report-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Overflowing waste bins near south beach entrance"
              required
              minLength={5}
              maxLength={120}
              className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-description"
              className="text-xs font-medium text-[var(--foreground)]"
            >
              Description *
            </label>
            <textarea
              id="report-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What did you observe, and roughly where should the field team look?"
              required
              rows={4}
              minLength={12}
              maxLength={1500}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="report-lat"
                className="text-xs font-medium text-[var(--foreground)]"
              >
                Latitude (optional)
              </label>
              <input
                id="report-lat"
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="15.5553"
                className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm tabular-nums text-[var(--foreground)]"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="report-lng"
                className="text-xs font-medium text-[var(--foreground)]"
              >
                Longitude (optional)
              </label>
              <input
                id="report-lng"
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="73.7517"
                className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm tabular-nums text-[var(--foreground)]"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                onClick={handleUseLocation}
                disabled={locating}
                className="h-10 w-full"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>{locating ? "Locating…" : "Use my location"}</span>
              </Button>
            </div>
          </div>

          <div className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--background)] p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--foreground)]">
              <ImageIcon className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Photograph (optional)</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="file"
                accept="image/*"
                onChange={handleLocalPhotoSelect}
                aria-label="Preview a photo from your device"
                className="text-xs text-[var(--muted-foreground)] file:mr-3 file:rounded-md file:border file:border-[var(--border)] file:bg-[var(--surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--foreground)]"
              />
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="Or paste hosted image URL (https://…)"
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--foreground)]"
              />
            </div>
            {photoPreview ? (
              <div className="pt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Selected report preview"
                  className="h-32 w-48 rounded-md border border-[var(--border)] object-cover"
                />
                <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                  Local preview ready. Direct file upload will connect to the
                  shared <code>incident-photos</code> Supabase Storage bucket
                  once Member 4 provisions it.
                </p>
              </div>
            ) : null}
          </div>

          <div className="flex items-start gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs text-[var(--muted-foreground)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Live submissions persist via <code>POST /api/reports</code> into
              the shared <code>incidents</code> table used by PlacePulse Command
              and Field.
            </span>
          </div>

          {error ? (
            <p className="rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Submitting…
                </>
              ) : (
                "Submit report"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
