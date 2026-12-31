"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { safeRedirectPath } from "@/lib/utils/validation-schemas";
import { Button } from "@/components/shared/ui/button";

interface LoginFormProps {
  supabaseConfigured: boolean;
  localDemoMode?: boolean;
  googleConfigured?: boolean;
  nextPath: string;
  initialMode?: "signin" | "signup";
  initialError?: string | null;
}

export function LoginForm({
  supabaseConfigured,
  localDemoMode = false,
  googleConfigured = false,
  nextPath,
  initialMode = "signin",
  initialError,
}: LoginFormProps) {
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
        const json = (await res.json()) as {
          success?: boolean;
          message?: string;
          data?: { role?: string };
        };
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
        const destination =
          json.data?.role === "admin" && target === "/explore" ? "/admin" : target;
        window.location.assign(destination);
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
        window.location.assign(target);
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
        window.location.assign(target);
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

      {googleConfigured && (
        <>
          <div className="relative flex items-center gap-3 py-1 text-xs text-[var(--quiet)]">
            <span className="h-px flex-1 bg-[#cfdcf1]" />
            <span>or</span>
            <span className="h-px flex-1 bg-[#cfdcf1]" />
          </div>
          <Button type="button" variant="outline" size="lg" asChild className="w-full">
            <a
              href={`/api/auth/google?next=${encodeURIComponent(safeRedirectPath(nextPath, "/explore"))}`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </a>
          </Button>
        </>
      )}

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
