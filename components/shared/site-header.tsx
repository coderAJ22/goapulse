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
  ShieldUser,
  UserRound,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GoaPulseLogo } from "./goa-pulse-logo";
import { SignOut } from "@/components/command/sign-out";

const links = [
  ["/", "Home", House],
  ["/explore", "Explore", Compass],
  ["/intelligence", "Intelligence", Brain],
  ["/command", "Command", ShieldCheck],
  ["/field", "Field", HardHat],
  ["/admin", "Admin", ShieldUser],
] as const;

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
        <Link href="/" aria-label="GOA Pulse home" className="ops-logo">
          <GoaPulseLogo />
          <small aria-hidden="true">
            Experience <i>•</i> Understand <i>•</i> Improve
          </small>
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
            aria-label={`Account menu · ${displayName}`}
            aria-expanded={popup === "account"}
            onClick={() => show(popup === "account" ? null : "account")}
          >
            <UserRound size={19} strokeWidth={2.25} />
            <span>{displayName}</span>
            <ChevronDown size={16} />
          </button>
        ) : (
          <Link href="/login" className="ops-who" aria-label="Login / Sign Up">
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
