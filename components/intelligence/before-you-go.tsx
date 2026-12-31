"use client";

import { useEffect, useState } from "react";
import type { Briefing, ZoneBrief } from "@/types/intelligence";

/** Visitor-facing advice for one zone, from the same briefing staff use. */
export function BeforeYouGo({ zoneId }: { zoneId: string }) {
  const [brief, setBrief] = useState<ZoneBrief>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/intelligence/briefing", { signal: controller.signal })
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: Briefing }) => {
        if (json.success) setBrief(json.data?.zones.find((z) => z.zone_id === zoneId));
      })
      // Advice is optional; the rest of the page stands without it.
      .catch(() => {});
    return () => controller.abort();
  }, [zoneId]);

  if (!brief) return null;
  return (
    <section aria-labelledby="before-you-go" className="rounded-xl border border-teal-200 bg-teal-50 p-5 text-teal-950">
      <h2 id="before-you-go" className="text-lg font-semibold">
        Before you go
      </h2>
      <p className="mt-1 text-sm font-medium">{brief.headline}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
        <li>{brief.visitor_tip}</li>
        <li>{brief.outlook}</li>
        {brief.facility_notices.map((notice) => (
          <li key={notice}>{notice}</li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-5 opacity-80">{brief.basis}</p>
    </section>
  );
}
