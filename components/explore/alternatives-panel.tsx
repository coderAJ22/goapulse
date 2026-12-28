import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import type { Recommendation } from "@/types/database";
import type { EnrichedPlace } from "./lib/explore-api";

interface AlternativesPanelProps {
  recommendations: Recommendation[];
  allPlaces: EnrichedPlace[];
  title?: string;
}

export function AlternativesPanel({
  recommendations,
  allPlaces,
  title = "Calmer Alternatives Recommended",
}: AlternativesPanelProps) {
  if (recommendations.length === 0) {
    return null;
  }

  const placeById = new Map(allPlaces.map((p) => [p.id, p]));

  return (
    <Card className="border-[#bbf7d0] bg-[#f0fdf4]/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-[#166534]">
          <Leaf className="h-4 w-4" aria-hidden="true" />
          <span>{title}</span>
        </CardTitle>
        <CardDescription>
          Generated from PlacePulse Intelligence zone comparisons to help balance
          visitor flow.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((rec) => {
          const suggested = rec.suggested_place_id
            ? placeById.get(rec.suggested_place_id)
            : undefined;
          return (
            <div
              key={rec.id}
              className="rounded-md border border-[#bbf7d0] bg-[var(--surface)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="text-sm font-semibold text-[var(--foreground)]">
                  {rec.title}
                </h4>
                <DataSourceBadge source={rec.source} confidence={rec.confidence} />
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[var(--muted-foreground)]">
                {rec.rationale}
              </p>
              {suggested ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[var(--foreground)]">
                      {suggested.name}
                    </span>
                    {suggested.pressure ? (
                      <StatusBadge
                        level={suggested.pressure.pressure_level}
                        score={suggested.pressure.pressure_score}
                      />
                    ) : null}
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/explore/places/${suggested.slug}`}>
                      <span>Explore alternative</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
