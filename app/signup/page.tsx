import { TreePalm } from "lucide-react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/shared/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/ui/card";
import { LoginForm } from "@/components/shared/login-form";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { safeRedirectPath } from "@/lib/utils/validation-schemas";

export const metadata: Metadata = {
  title: "Create account",
};

interface SignupPageProps {
  searchParams: Promise<{
    next?: string;
    error?: string;
  }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseServerConfigured();
  const localDemoMode = isLocalDemoMode();
  const googleConfigured = Boolean(
    localDemoMode && process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
  const nextPath = safeRedirectPath(params.next, "/explore");

  return (
    <div className="coastal pp-login">
      <SiteHeader activePath="/login" />
      <main className="pp-wrap pp-signin">
        <div className="pp-welcome">
          <span className="pp-loc">
            <TreePalm size={18} /> Goa, India
          </span>
          <h1>
            Join <span>PlacePulse</span>
          </h1>
          <p>Save itineraries, report coastal issues, and explore calmer Goa routes.</p>
        </div>
        <Card>
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Create your account
            </CardTitle>
            <p className="text-sm text-[var(--muted-foreground)]">
              Start with a tourist account to save plans and submit reports.
            </p>
          </CardHeader>
          <CardContent>
            <LoginForm
              supabaseConfigured={supabaseConfigured}
              localDemoMode={localDemoMode}
              googleConfigured={googleConfigured}
              nextPath={nextPath}
              initialMode="signup"
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

