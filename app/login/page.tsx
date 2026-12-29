import { TreePalm } from "lucide-react";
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
              {supabaseConfigured ? "Sign in to PlacePulse" : "Explore the demo"}
            </CardTitle>
            <p className="text-sm text-[var(--muted-foreground)]">
              {supabaseConfigured
                ? "Access your saved itineraries, reports and staff tools."
                : "You can try the Goa experience with sample data."}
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
