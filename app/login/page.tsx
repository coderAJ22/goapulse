import type { Metadata } from "next";
import { SiteHeader } from "@/components/shared/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { LoginForm } from "@/components/shared/login-form";
import { safeRedirectPath } from "@/lib/utils/validation";

export const metadata: Metadata = {
  title: "Sign in",
};

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = safeRedirectPath(params.next, "/explore");

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SiteHeader activePath="/login" />
      <main className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
        <Card>
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Sign in to PlacePulse
            </CardTitle>
            <p className="text-sm text-[var(--muted-foreground)]">
              Access saved itineraries, issue reporting, and authorized
              operations workflows.
            </p>
          </CardHeader>
          <CardContent>
            <LoginForm nextPath={nextPath} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
