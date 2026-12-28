import { Info } from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { formatTimestamp } from "@/lib/utils/format";
import type { ExploreDataProvenance } from "./lib/explore-api";

interface FixtureBannerProps {
  provenance: ExploreDataProvenance;
}

export function FixtureBanner({ provenance }: FixtureBannerProps) {
  if (provenance.source !== "demo" && !provenance.isFixtureFallback) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-xs text-[#92400e]"
    >
      <div className="flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-5">
          <span className="font-semibold">Simulated Goa data:</span>{" "}
          {provenance.note} Updated {formatTimestamp(provenance.fetchedAt)}.
        </p>
      </div>
      <DataSourceBadge
        source={provenance.source}
        confidence={provenance.confidence}
      />
    </div>
  );
}
