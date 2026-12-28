import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";
import { Button } from "@/components/shared/ui/button";

export default function PlaceNotFound() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="discover" />
      <main className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--muted-foreground)]">
          <MapPinOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-[var(--foreground)]">
          Destination not found
        </h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          This Goa place may have been moved or is no longer active. Browse all
          available places in Explore.
        </p>
        <Button asChild className="mt-6">
          <Link href="/explore">Browse Explore</Link>
        </Button>
      </main>
    </div>
  );
}
