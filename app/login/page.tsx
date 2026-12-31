import { TreePalm } from "lucide-react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/shared/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { LoginForm } from "@/components/shared/login-form";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { safeRedirectPath } from "@/lib/utils/validation-schemas";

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
  google_unconfigured: "Google sign-in is not configured in this environment.",
  google_auth_failed: "Unable to complete Google sign-in. Please try again.",
  google_email_unverified: "Your Google email address must be verified to sign in.",
  google_staff_blocked:
    "Google sign-in is available for tourist accounts only. Staff accounts must sign in with email and password.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseServerConfigured();
  const localDemoMode = isLocalDemoMode();
  const googleConfigured = Boolean(
    localDemoMode && process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
  const nextPath = safeRedirectPath(params.next, "/explore");
  const initialError = params.error ? (ERROR_MESSAGES[params.error] ?? null) : null;

  return (
    <div className="coastal pp-login">
      <SiteHeader activePath="/login" />
      <main className="pp-wrap pp-signin">
        <div className="pp-welcome">
          <span className="pp-loc">
            <TreePalm size={18} /> Goa, India
          </span>
          <h1>
            Welcome to <span>PlacePulse</span>
          </h1>
          <p>Experience the place. Understand the place. Improve the place.</p>
        </div>
        <Card>
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Sign in to PlacePulse
            </CardTitle>
            <p className="text-sm text-[var(--muted-foreground)]">
              Access your saved itineraries, reports and staff tools.
            </p>
          </CardHeader>
          <CardContent>
            <LoginForm
              supabaseConfigured={supabaseConfigured}
              localDemoMode={localDemoMode}
              googleConfigured={googleConfigured}
              nextPath={nextPath}
              initialError={initialError}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
