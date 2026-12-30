"use client";
import { getPressureLevelLabel } from "@/lib/utils/format";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Clock, Heart, MapPin, ArrowRight, TreePalm } from "lucide-react";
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
  const [failed, fail] = useState(false);
  const level = place.pressure?.pressure_level;
  const href = "/explore/places/" + place.slug;
  return (
    <article className={"pp-place" + (compact ? " pp-wide" : "")}>
      <Link className="pp-picture" href={href}>
        {place.image_url && !failed ? (
          <Image
            fill
            sizes="(max-width: 640px) 100vw, 30vw"
            src={place.image_url}
            alt={place.name}
            unoptimized
            onError={() => fail(true)}
          />
        ) : (
          <><TreePalm /><span className="sr-only">{place.name}</span></>
        )}
        <span className="pp-level" data-pressure={level}>
          <i />
          {level ? getPressureLevelLabel(level) + " pressure" : "No reading"}
        </span>
      </Link>
      {onToggleSave && (
        <button
          className="pp-heart"
          onClick={() => onToggleSave(place.id)}
          aria-pressed={isSaved}
          aria-label={isSaved ? "Remove " + place.name + " from saved" : "Save " + place.name}
        >
          <Heart fill={isSaved ? "currentColor" : "none"} size={22} />
        </button>
      )}
      <Link href={href} className="pp-place-copy">
        <strong>{place.name}</strong>
        <span>
          <MapPin size={14} />
          {place.zone?.name.split(" (")[0] || place.address || "Goa"}
        </span>
        <span>
          <Clock size={13} />
          {place.best_visit_window || PLACE_CATEGORY_LABEL[place.category]}
        </span>
        <div>
          <small>{PLACE_CATEGORY_LABEL[place.category]}</small>
          {place.is_alternative_candidate && <small>Calmer pick</small>}
          <i className="pp-arrow">
            <ArrowRight size={17} />
          </i>
        </div>
      </Link>
    </article>
  );
}
