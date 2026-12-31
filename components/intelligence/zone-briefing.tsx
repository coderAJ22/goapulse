"use client";

import { useState } from "react";
import { Check, Copy, Megaphone, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/shared/ui/button";
import { visitorMessage } from "@/lib/intelligence/briefing";
import type { ZoneBrief } from "@/types/intelligence";

const TRENDS = { rising: TrendingUp, falling: TrendingDown, steady: Minus, unknown: Minus };

/** One or two lines, for lists and cards. */
export function ZonePulse({ brief, showName = false }: { brief?: ZoneBrief; showName?: boolean }) {
  if (!brief) return null;
  const Trend = TRENDS[brief.outlook_direction];
  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <p className="flex flex-wrap items-center gap-2">
        {brief.level && brief.score !== null && <StatusBadge level={brief.level} score={brief.score} />}
        <span className="font-medium text-foreground">
          {showName ? `${brief.name}: ` : ""}
          {brief.headline}
        </span>
      </p>
      <p className="flex items-start gap-1.5">
        <Trend aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        {brief.outlook}
      </p>
    </div>
  );
}

/** A message staff can read out or paste to visitors. */
export function VisitorMessage({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="space-y-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-teal-950">
      <p className="flex items-center gap-2 text-xs font-semibold">
        <Megaphone aria-hidden size={15} />
        Tell visitors
      </p>
      <p className="leading-6">{text}</p>
      <Button type="button" variant="outline" size="sm" onClick={copy}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copied" : "Copy message"}
      </Button>
    </div>
  );
}

/** The full picture of a zone: why it is like this, what is coming, what to say. */
export function ZoneBriefing({ brief, message = true }: { brief: ZoneBrief; message?: boolean }) {
  return (
    <div className="space-y-3">
      <ZonePulse brief={brief} />
      {brief.stale && (
        <p role="status" className="rounded-md bg-amber-50 p-3 text-amber-900">
          This reading is old. Check conditions on the ground before acting on it.
        </p>
      )}
      {brief.why.length > 0 && (
        <dl className="space-y-1.5">
          {brief.why.map((item) => (
            <div key={item.label} className="grid grid-cols-[7.5rem_1fr] gap-2">
              <dt className="text-muted-foreground">{item.label}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
      )}
      {brief.comparison.length > 0 && <p className="text-muted-foreground">{brief.comparison.join(". ")}.</p>}
      {message && <VisitorMessage key={brief.zone_id} text={visitorMessage(brief)} />}
      <p className="text-xs leading-5 text-muted-foreground">{brief.basis}</p>
    </div>
  );
}
