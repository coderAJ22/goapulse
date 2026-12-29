import type { Metadata } from "next";
import { SiteHeader } from "@/components/shared/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { LoginForm } from "@/components/shared/login-form";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/utils/validation";

export const metadata: Metadata = {
  title: "Sign in",
};

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
    error?: string;
  }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "Unable to complete sign-in from the confirmation link. Please try again.",
  supabase_unconfigured: "Supabase environment variables are not configured yet.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseServerConfigured();
  const nextPath = safeRedirectPath(params.next, "/explore");
  const initialError = params.error ? ERROR_MESSAGES[params.error] ?? null : null;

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
            <LoginForm
              supabaseConfigured={supabaseConfigured}
              nextPath={nextPath}
              initialError={initialError}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
