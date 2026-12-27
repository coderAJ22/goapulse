import Link from "next/link";
import { SiteHeader } from "./site-header";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface ModuleShellProps {
  activePath: "/explore" | "/command" | "/field";
  title: string;
  subtitle: string;
  owner: string;
  branch: string;
  ownedPaths: string[];
  nextSteps: string[];
}

export function ModuleShell({
  activePath,
  title,
  subtitle,
  owner,
  branch,
  ownedPaths,
  nextSteps,
}: ModuleShellProps) {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath={activePath} />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">Foundation shell</Badge>
              <Badge variant="outline">{owner}</Badge>
              <Badge variant="outline">Branch: {branch}</Badge>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {title}
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-[var(--muted-foreground)]">
              {subtitle}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Owned Paths</CardTitle>
                <CardDescription>
                  Build inside these folders to avoid merge conflicts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm text-[var(--foreground)]">
                  {ownedPaths.map((path) => (
                    <li key={path}>
                      <code className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-xs">
                        {path}
                      </code>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Planned Module Scope</CardTitle>
                <CardDescription>
                  Intentionally left unbuilt during foundation setup.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-[var(--muted-foreground)]">
                  {nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted-foreground)]">
            Before coding, review <code className="text-[var(--foreground)]">AGENTS.md</code>,{" "}
            <code className="text-[var(--foreground)]">docs/API_CONTRACTS.md</code>, and{" "}
            <code className="text-[var(--foreground)]">docs/DATABASE_SCHEMA.md</code>.{" "}
            <Link href="/" className="font-medium text-[var(--primary)] hover:underline">
              Back to workspace overview
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
