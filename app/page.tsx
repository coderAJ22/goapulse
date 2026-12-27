import Link from "next/link";
import { SiteHeader } from "@/components/shared/site-header";
import { Badge } from "@/components/shared/ui/badge";
import { Button } from "@/components/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shared/ui/card";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";

const MODULES = [
  {
    name: "PlacePulse Explore",
    href: "/explore",
    owner: "Member 1",
    description:
      "Tourist-facing discovery, interactive OpenStreetMap explorer, quieter alternatives, itinerary saving, and issue reporting.",
  },
  {
    name: "PlacePulse Command",
    href: "/command",
    owner: "Member 3",
    description:
      "Authority dashboard for zone pressure monitoring, incident triage, task assignment, and analytics.",
  },
  {
    name: "PlacePulse Field",
    href: "/field",
    owner: "Member 3",
    description:
      "Mobile-first interface for field workers to receive assignments, update progress, and upload completion evidence.",
  },
] as const;

export default function HomePage() {
  const supabaseReady = isSupabaseServerConfigured();

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">Foundation Ready</Badge>
            <Badge variant="outline">Pilot: Goa</Badge>
            <Badge variant={supabaseReady ? "primary" : "warning"}>
              Supabase: {supabaseReady ? "Configured" : "Pending env vars"}
            </Badge>
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
              PlacePulse
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-[var(--muted-foreground)]">
              Experience the place. Understand the place. Improve the place. Shared
              engineering foundation for tourists, destination authorities, and field
              teams connected by one explainable Destination Flow Intelligence Engine.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/explore">Open Explore Shell</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/command">Open Command Shell</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/field">Open Field Shell</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/api/health">Check /api/health</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {MODULES.map((mod) => (
            <Card key={mod.href} className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{mod.name}</CardTitle>
                  <Badge variant="outline">{mod.owner}</Badge>
                </div>
                <CardDescription>{mod.description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button asChild variant="outline" size="sm">
                  <Link href={mod.href}>View shell</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>PlacePulse Intelligence (Member 2)</CardTitle>
              <CardDescription>
                Shared scoring engine at{" "}
                <code className="text-xs text-[var(--foreground)]">
                  lib/intelligence/pressure-engine.ts
                </code>
                . Deterministic numeric scoring stays strictly separated from
                AI-generated text summaries.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <StatusBadge level="low" score={26} />
              <StatusBadge level="moderate" score={44} />
              <StatusBadge level="elevated" score={62} />
              <StatusBadge level="high" score={78} />
              <StatusBadge level="critical" score={91} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Shared Documentation & Data Honesty</CardTitle>
              <CardDescription>
                Read <code className="text-xs text-[var(--foreground)]">AGENTS.md</code>{" "}
                and <code className="text-xs text-[var(--foreground)]">docs/</code>{" "}
                before starting feature branches. Always label provenance and
                confidence.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <DataSourceBadge source="demo" confidence="low" />
              <DataSourceBadge source="computed" confidence="medium" />
              <DataSourceBadge source="sensor" confidence="high" />
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
