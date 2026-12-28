"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/shared/ui/button";
import { cn } from "@/lib/utils/cn";
import { getSavedPlaceIds, toggleSavedPlaceId } from "./lib/local-storage";

interface SavePlaceButtonProps {
  placeId: string;
  placeName: string;
}

export function SavePlaceButton({ placeId, placeName }: SavePlaceButtonProps) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(getSavedPlaceIds().includes(placeId));
  }, [placeId]);

  function handleClick() {
    const next = toggleSavedPlaceId(placeId);
    setSaved(next.includes(placeId));
  }

  return (
    <Button
      type="button"
      variant={saved ? "secondary" : "outline"}
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${placeName} from saved places` : `Save ${placeName}`}
    >
      <Heart
        className={cn("h-4 w-4", saved && "fill-[#dc2626] text-[#dc2626]")}
        aria-hidden="true"
      />
      <span>{saved ? "Saved" : "Save place"}</span>
    </Button>
  );
}
