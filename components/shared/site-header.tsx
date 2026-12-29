"use client";
import { usePathname } from "next/navigation";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Brain,
  ChevronDown,
  Compass,
  HardHat,
  House,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SignOut } from "@/components/command/sign-out";

const links = [
  ["/", "Home", House],
  ["/explore", "Explore", Compass],
  ["/intelligence", "Intelligence", Brain],
  ["/command", "Command", ShieldCheck],
  ["/field", "Field", HardHat],
] as const;

function DestinationMark() {
  return (
    <svg viewBox="0 0 52 66" aria-hidden="true" width="42" height="54" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M3 34a24.5 24.5 0 1 1 46-1c-7.6 9.2-16.1 5.7-24 2.4C17.2 32.1 10.8 30.3 3 34Zm23-22a11 11 0 1 0 0 22 11 11 0 1 0 0-22Z"
      />
      <path d="M4 38.5c8-4.8 15.1-1.7 22.1 1.3 9.4 4 16.2 4.6 22.4-1.2l-3 6.5c-6.9 5.4-15.6 1.6-22.3-1.3-6-2.6-11.2-4.6-16.5-.8L4 38.5Zm6 8.4c5-3.5 9.3-.8 14.9 1.6 6.2 2.6 10.6 3.6 14.7 2.5L26 65Z" />
    </svg>
  );
}

export function SiteHeader({
  name,
  localDemo = false,
  activePath,
}: {
  name?: string;
  localDemo?: boolean;
  activePath?: string;
}) {
  const path = usePathname();
  const current = activePath || (path === "/" ? "/" : "/" + path.split("/")[1]);

  const [sessionName, setSessionName] = useState<string>();
  useEffect(() => {
    if (name || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
      return;
    const { data } = createClient().auth.onAuthStateChange((_, session) => {
      const display = session?.user.user_metadata?.full_name;
      setSessionName(typeof display === "string" && display.trim() ? display : session?.user.email);
    });
    return () => data.subscription.unsubscribe();
  }, [name]);
  const displayName = name || sessionName;
  const [popup, show] = useState<"account" | "nav" | null>(null);
  const root = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const account = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!popup) return;
    if (popup === "nav")
      root.current?.querySelector<HTMLAnchorElement>("nav a")?.focus({ preventScroll: true });
    function dismiss(e: Event) {
      if (!root.current?.contains(e.target as Node)) show(null);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        (popup === "nav" ? toggle : account).current?.focus();
        show(null);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", key);
    };
  }, [popup]);
  return (
    <header className="ops-head" ref={root}>
      <div className="ops-head-row">
        <Link href="/" aria-label="PlacePulse home" className="ops-logo">
          <DestinationMark />
          <span>
            <b>
              Place<span>Pulse</span>
            </b>
            <small>
              Experience <i>•</i> Understand <i>•</i> Improve
            </small>
          </span>
        </Link>
        <nav aria-label="Primary modules" id="ops-links" data-open={popup === "nav"}>
          {links.map(([href, text, Icon]) => (
            <Link
              key={href}
              prefetch={false}
              href={href}
              onClick={() => show(null)}
              aria-current={href === current ? "page" : undefined}
            >
              <Icon size={19} strokeWidth={2.35} />
              {text}
            </Link>
          ))}
        </nav>
      </div>
      <div className="ops-user">
        {displayName ? (
          <button
            type="button"
            ref={account}
            className="ops-who"
            aria-label="Account menu"
            aria-expanded={popup === "account"}
            onClick={() => show(popup === "account" ? null : "account")}
          >
            <UserRound size={19} strokeWidth={2.25} />
            <span>{displayName}</span>
            <ChevronDown size={16} />
          </button>
        ) : (
          <Link href="/login" className="ops-who" aria-label="Sign in or sign up">
            <UserRound size={19} />
            <span>Login / Sign Up</span>
          </Link>
        )}
        {popup === "account" && (
          <div className="ops-account">
            <strong>{displayName}</strong>
            {localDemo ? (
              <>
                <p className="mt-3 text-sm">
                  Simulated records are shared across this local session.
                </p>
                <Link className="block py-3 text-primary" href="/">
                  Back to Home
                </Link>
              </>
            ) : (
              <SignOut />
            )}
          </div>
        )}
        <button
          type="button"
          ref={toggle}
          className="ops-burger"
          aria-label="Main menu"
          aria-controls="ops-links"
          aria-expanded={popup === "nav"}
          onClick={() => show(popup === "nav" ? null : "nav")}
        >
          {popup === "nav" ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
