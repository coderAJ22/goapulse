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
    <div role="status" className="pp-source">
      <Info size={15} />
      <span>Simulated Goa data · {formatTimestamp(provenance.fetchedAt)} IST</span>
      <DataSourceBadge source={provenance.source} confidence={provenance.confidence} />
    </div>
  );
}
