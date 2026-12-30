import { TreePalm } from "lucide-react";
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
            <LoginForm nextPath={nextPath} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
