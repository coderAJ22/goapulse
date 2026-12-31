import { SiteHeader } from "@/components/shared/site-header";
import { ExploreSubnav } from "@/components/explore/explore-subnav";

export default function ExploreLoading() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/explore" />
      <ExploreSubnav active="discover" />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <div className="h-7 w-48 animate-pulse rounded bg-[var(--surface-muted)]" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-[var(--surface-muted)]" />
        </div>
        <div className="h-24 w-full animate-pulse rounded-lg border border-[var(--border)] bg-[var(--surface)]" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="aspect-[16/10] w-full animate-pulse bg-[var(--surface-muted)]" />
              <div className="space-y-2.5 p-4">
                <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--surface-muted)]" />
                <div className="h-3.5 w-1/2 animate-pulse rounded bg-[var(--surface-muted)]" />
                <div className="h-4 w-full animate-pulse rounded bg-[var(--surface-muted)]" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
