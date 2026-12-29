import { useEffect, useRef, type ReactNode } from "react";
import { X, RefreshCw, Search, Inbox } from "lucide-react";
import { Badge } from "@/components/shared/ui/badge";
import { Button } from "@/components/shared/ui/button";
import { DataSourceBadge } from "@/components/shared/data-source-badge";
import { formatTimestamp } from "@/lib/utils/format";
import { control } from "@/components/command/client";
import type { ConfidenceLevel, DataSourceType } from "@/types/database";

export function label(s: string) {
  return (s[0]?.toUpperCase() ?? "") + s.slice(1).replaceAll("_", " ");
}

const tones: Record<string, string> = {
  critical: "border-red-200 bg-red-50 text-red-800",
  urgent: "border-red-200 bg-red-50 text-red-800",
  high: "border-orange-200 bg-orange-50 text-orange-900",
  medium: "border-amber-200 bg-amber-50 text-amber-900",
  reported: "border-blue-200 bg-blue-50 text-blue-900",
  assigned: "border-indigo-200 bg-indigo-50 text-indigo-900",
  in_progress: "border-blue-200 bg-blue-50 text-blue-900",
  accepted: "border-teal-200 bg-teal-50 text-teal-900",
  submitted: "border-violet-200 bg-violet-50 text-violet-900",
  reopened: "border-red-200 bg-red-50 text-red-800",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-900",
  verified: "border-emerald-200 bg-emerald-50 text-emerald-900",
};
export function State({ value }: { value: string }) {
  return <Badge className={tones[value]}>{label(value)}</Badge>;
}
export function Source({
  item,
}: {
  item: {
    source: DataSourceType;
    is_demo: boolean;
    confidence?: ConfidenceLevel;
    recorded_at?: string;
    created_at: string;
  };
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <DataSourceBadge
        source={item.source}
        confidence={item.confidence}
        className="px-2 text-[11px]"
      />
      {item.is_demo && item.source !== "demo" && <Badge variant="warning">Demo</Badge>}
      <span>{formatTimestamp(item.recorded_at || item.created_at)}</span>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
      <Inbox size={22} />
      {children}
    </div>
  );
}
export function Notice({ error, retry }: { error?: string; retry?: () => void }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
    >
      {error}
      {retry && (
        <Button variant="outline" size="lg" onClick={retry}>
          <RefreshCw size={14} />
          Retry
        </Button>
      )}
    </div>
  );
}
export function SearchBox({
  value,
  change,
  placeholder,
}: {
  value: string;
  change: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 grow">
      <Search className="absolute left-3 top-3 text-slate-500" size={16} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
        className={control + " pl-9"}
      />
    </div>
  );
}
export function Filter({
  title,
  options,
  value,
  change,
}: {
  title: string;
  options: readonly (string | { id: string; name: string })[];
  value: string;
  change: (value: string) => void;
}) {
  return (
    <select
      aria-label={title}
      className={control + " sm:max-w-48 sm:w-auto"}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      <option value="">{title}</option>
      {options.map((o) =>
        typeof o === "string" ? (
          <option key={o} value={o}>
            {label(o)}
          </option>
        ) : (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ),
      )}
    </select>
  );
}

export function Drawer({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-lg overflow-y-auto bg-surface text-sm text-foreground shadow-xl backdrop:bg-slate-950/35"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-surface px-5 py-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <Button size="icon" className="size-11" variant="ghost" aria-label="Close" onClick={close}>
          <X size={20} />
        </Button>
      </div>
      <div className="space-y-5 p-5 [overflow-wrap:anywhere] sm:p-6">{children}</div>
    </dialog>
  );
}
export const head =
  "bg-surface-muted text-left text-xs font-medium text-muted-foreground [&_th]:whitespace-nowrap [&_th]:px-4 [&_th]:py-3 [&_th]:font-medium";
export const row = "border-t hover:bg-blue-50/40 [&_td]:px-4 [&_td]:py-3";
