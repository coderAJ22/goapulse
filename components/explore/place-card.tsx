"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Heart, Leaf, MapPin, ArrowUpRight } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/shared/ui/badge";
import { cn } from "@/lib/utils/cn";
import { PLACE_CATEGORY_LABEL } from "./lib/category-map";
import type { EnrichedPlace } from "./lib/explore-api";

interface PlaceCardProps {
  place: EnrichedPlace;
  isSaved?: boolean;
  onToggleSave?: (placeId: string) => void;
  compact?: boolean;
}

export function PlaceCard({
  place,
  isSaved = false,
  onToggleSave,
  compact = false,
}: PlaceCardProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] transition-shadow hover:shadow-md">
      <Link
        href={`/explore/places/${place.slug}`}
        className={cn(
          "relative block w-full overflow-hidden bg-[var(--surface-muted)]",
          compact ? "aspect-[16/9]" : "aspect-[16/10]"
        )}
      >
        {place.image_url && !imageError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={place.image_url}
            alt={place.name}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#f1f5f9] px-4 text-center">
            <MapPin className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
            <span className="mt-1.5 text-xs font-medium text-[var(--muted-foreground)]">
              {place.name}
            </span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <Badge className="border-white/60 bg-white/90 text-[var(--foreground)] backdrop-blur-sm">
            {PLACE_CATEGORY_LABEL[place.category]}
          </Badge>
          {place.is_alternative_candidate ? (
            <Badge className="border-[#bbf7d0] bg-[#f0fdf4]/95 text-[#166534] backdrop-blur-sm">
              <Leaf className="h-3 w-3" aria-hidden="true" />
              Calmer pick
            </Badge>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/explore/places/${place.slug}`}
            className="text-base font-semibold tracking-tight text-[var(--foreground)] hover:text-[var(--primary)]"
          >
            {place.name}
          </Link>
          {onToggleSave ? (
            <button
              type="button"
              onClick={() => onToggleSave(place.id)}
              aria-label={isSaved ? `Remove ${place.name} from saved` : `Save ${place.name}`}
              aria-pressed={isSaved}
              className={cn(
                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors",
                isSaved
                  ? "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <Heart
                className={cn("h-4 w-4", isSaved && "fill-current")}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>

        <p className="mt-1 flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{place.zone?.name ?? place.address ?? "Goa"}</span>
        </p>

        {!compact && place.description ? (
          <p className="mt-2.5 line-clamp-2 text-sm leading-5 text-[var(--muted-foreground)]">
            {place.description}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            {place.pressure ? (
              <StatusBadge
                level={place.pressure.pressure_level}
                score={place.pressure.pressure_score}
              />
            ) : (
              <Badge variant="outline">No reading</Badge>
            )}

            <Link
              href={`/explore/places/${place.slug}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
            >
              <span>Details</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {place.best_visit_window ? (
            <p className="mt-2 flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Best window: {place.best_visit_window}</span>
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
