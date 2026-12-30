"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeRedirectPath } from "@/lib/utils/validation-schemas";
import { Button } from "@/components/shared/ui/button";

interface LoginFormProps {
  supabaseConfigured: boolean;
  localDemoMode?: boolean;
  nextPath: string;
  initialMode?: "signin" | "signup";
  initialError?: string | null;
}

export function LoginForm({
  supabaseConfigured,
  localDemoMode = false,
  nextPath,
  initialMode = "signin",
  initialError,
}: LoginFormProps) {
  const router = useRouter();
  const canAuthenticate = supabaseConfigured || localDemoMode;
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAuthenticate) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const target = safeRedirectPath(nextPath, "/explore");

      if (!supabaseConfigured && localDemoMode) {
        const res = await fetch("/api/auth/local", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            email: email.trim(),
            password,
            ...(mode === "signup" ? { full_name: fullName.trim() } : {}),
          }),
        });
        const json = (await res.json()) as { success?: boolean; message?: string };
        if (!res.ok || !json.success) {
          setError(json.message ?? "Authentication failed. Please try again.");
          return;
        }
        if (mode === "signup") {
          setMode("signin");
          setPassword("");
          setMessage(json.message ?? "Account created. Please sign in to continue.");
          return;
        }
        router.push(target);
        router.refresh();
        return;
      }

      const supabase = createClient();

      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push(target);
        router.refresh();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`,
          data: {
            full_name: fullName.trim() || undefined,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push(target);
        router.refresh();
      } else {
        setMessage("Account created. Check your email to confirm your address before signing in.");
      }
    } catch {
      setError("Authentication request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!supabaseConfigured && !localDemoMode && (
        <div
          role="status"
          className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-xs leading-5 text-[#1e40af]"
        >
          Supabase is not configured in this environment yet.
        </div>
      )}

      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 rounded-xl border border-[#cfdcf1] bg-[#eef4fd] p-1 text-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError(null);
            setMessage(null);
          }}
          className={`min-h-[38px] rounded-lg px-3 py-1.5 font-semibold transition-colors ${
            mode === "signin"
              ? "bg-white text-[var(--ink)] shadow-sm"
              : "text-[var(--quiet)] hover:text-[var(--ink)]"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setError(null);
            setMessage(null);
          }}
          className={`min-h-[38px] rounded-lg px-3 py-1.5 font-semibold transition-colors ${
            mode === "signup"
              ? "bg-white text-[var(--ink)] shadow-sm"
              : "text-[var(--quiet)] hover:text-[var(--ink)]"
          }`}
        >
          Create account
        </button>
      </div>

      {mode === "signup" && (
        <div className="space-y-1.5">
          <label htmlFor="full-name" className="block text-sm font-medium text-[var(--foreground)]">
            Full name
          </label>
          <input
            id="full-name"
            name="full_name"
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            className="w-full px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-[var(--foreground)]">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium text-[var(--foreground)]">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 6 characters"
          className="w-full px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
        />
      </div>

      {mode === "signup" && (
        <p className="text-xs leading-5 text-[var(--quiet)]">
          New accounts start with the <strong>tourist</strong> role. Authority and field-worker
          roles are assigned only by platform administrators.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
        >
          {message}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={loading || !canAuthenticate}
        className="w-full"
      >
        {!canAuthenticate
          ? mode === "signin"
            ? "Connect Supabase to sign in"
            : "Connect Supabase to create account"
          : loading
            ? mode === "signin"
              ? "Signing in..."
              : "Creating account..."
            : mode === "signin"
              ? "Sign in"
              : "Create tourist account"}
      </Button>

      <p className="pt-1 text-center text-sm text-[var(--quiet)]">
        {mode === "signin" ? (
          <>
            New to PlacePulse?{" "}
            <Link
              href={`/signup?next=${encodeURIComponent(safeRedirectPath(nextPath, "/explore"))}`}
              className="font-semibold text-[var(--primary)] hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(safeRedirectPath(nextPath, "/explore"))}`}
              className="font-semibold text-[var(--primary)] hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
