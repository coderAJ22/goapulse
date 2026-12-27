import { CheckCircle2, AlertTriangle, XCircle, HelpCircle } from "lucide-react";
import type { Facility, FacilityStatus } from "@/types/database";
import { FACILITY_TYPE_LABEL } from "./lib/category-map";

const STATUS_META: Record<
  FacilityStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  operational: {
    label: "Operational",
    className: "text-[#166534] bg-[#f0fdf4] border-[#bbf7d0]",
    icon: CheckCircle2,
  },
  degraded: {
    label: "Strained",
    className: "text-[#92400e] bg-[#fffbeb] border-[#fde68a]",
    icon: AlertTriangle,
  },
  offline: {
    label: "Offline",
    className: "text-[#991b1b] bg-[#fef2f2] border-[#fecaca]",
    icon: XCircle,
  },
  unknown: {
    label: "Unknown",
    className: "text-[var(--muted-foreground)] bg-[var(--surface-muted)] border-[var(--border)]",
    icon: HelpCircle,
  },
};

interface FacilityListProps {
  facilities: Facility[];
}

export function FacilityList({ facilities }: FacilityListProps) {
  if (facilities.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--muted-foreground)]">
        No facility status records listed for this location yet.
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {facilities.map((facility) => {
        const meta = STATUS_META[facility.status];
        const Icon = meta.icon;
        return (
          <li
            key={facility.id}
            className="flex items-start justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">
                {FACILITY_TYPE_LABEL[facility.facility_type]}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--foreground)]">
                {facility.name}
              </p>
              {facility.capacity_notes ? (
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {facility.capacity_notes}
                </p>
              ) : null}
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {meta.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
