"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const REFRESH_SECONDS = 30;

/** Reloads the page's data in place, so the chosen zone and slider are kept. Pauses in hidden tabs. */
export function AutoRefresh({ loadedAt, timeZone }: { loadedAt: string; timeZone: string }) {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, REFRESH_SECONDS * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const time = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
  }).format(new Date(loadedAt));
  return (
    <p className="text-xs tabular-nums text-[var(--muted-foreground)]">
      Last checked {time}. Checks for new readings every {REFRESH_SECONDS} seconds.
    </p>
  );
}
