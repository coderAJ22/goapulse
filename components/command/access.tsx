"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, HardHat } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SiteHeader } from "@/components/shared/site-header";
import { Button } from "@/components/shared/ui/button";
import { Card } from "@/components/shared/ui/card";
import { control, useAction } from "@/components/command/client";

import { SignOut } from "./sign-out";
export function Access({ module, status }: { module: "Command" | "Field"; status: number }) {
  const { run, busy, error } = useAction();
  const field = module === "Field";
  const Icon = field ? HardHat : ShieldCheck;
  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email"));
    const password = String(values.get("password"));
    run(async () => {
      const { error } = await createClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      window.location.reload();
    });
  }

  return (
    <div className="coastal pp-login">
      <SiteHeader />
      <main className="pp-wrap pp-signin">
        <div className="pp-welcome">
          <span className="pp-loc">
            <Icon size={18} /> Goa operations
          </span>
          <h2>{field ? "On the ground" : "Command Centre"}</h2>
          <p>
            {field
              ? "View field tasks, share progress and send evidence."
              : "Monitor zone conditions and coordinate field teams."}
          </p>
        </div>
        <Card className="space-y-5 p-6 sm:p-8">
          <Icon size={28} className="text-primary" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">PlacePulse {module}</h1>
            <p className="mt-1 text-muted-foreground">
              {field
                ? "Field assignments and completion reports"
                : "Destination monitoring and dispatch"}
            </p>
          </div>
          {status === 401 ? (
            <form method="post" onSubmit={login} className="space-y-4">
              <label className="block font-medium">
                Work email
                <input
                  className={control + " mt-1 min-h-11"}
                  autoComplete="email"
                  type="email"
                  required
                  name="email"
                />
              </label>
              <label className="block font-medium">
                Password
                <input
                  className={control + " mt-1 min-h-11"}
                  name="password"
                  autoComplete="current-password"
                  type="password"
                  required
                />
              </label>
              {error && (
                <p role="alert" className="text-red-800">
                  {error}
                </p>
              )}
              <Button className="w-full" size="lg" disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
                <ArrowRight size={16} />
              </Button>
            </form>
          ) : status === 403 ? (
            <>
              <p>
                Sign in with {field ? "a field worker" : "an authority or administrator"} account to
                open this workspace.
              </p>
              <SignOut />
            </>
          ) : (
            <div
              role="alert"
              className="rounded-md border border-amber-200 bg-amber-50 p-4 leading-6 text-amber-950"
            >
              <strong>Connection unavailable</strong>
              <p>
                Configure the shared Supabase URL and anonymous key to enable staff sign-in and load
                operational data.
              </p>
            </div>
          )}

          <Link
            href={field ? "/command" : "/field"}
            className="block py-2 font-medium text-primary"
          >
            Open PlacePulse {field ? "Command" : "Field"} →
          </Link>
        </Card>
      </main>
    </div>
  );
}
