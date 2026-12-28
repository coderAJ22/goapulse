"use client";

import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { Button } from "@/components/shared/ui/button";

export default function ExploreError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <main className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fef2f2] text-[#991b1b]">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-[var(--foreground)]">
          Something went wrong loading Explore
        </h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          We couldn&apos;t load destination details right now. Try refreshing or
          head back to the main PlacePulse overview.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Back home</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
