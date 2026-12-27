import type { ConfidenceLevel, DataSourceType } from "@/types/database";
import { cn } from "@/lib/utils/cn";

const SOURCE_LABELS: Record<DataSourceType, string> = {
  demo: "Demo data",
  manual: "Manual report",
  sensor: "Sensor feed",
  partner_api: "Partner API",
  computed: "Computed score",
};

interface DataSourceBadgeProps {
  source: DataSourceType;
  confidence?: ConfidenceLevel;
  className?: string;
}

export function DataSourceBadge({
  source,
  confidence,
  className,
}: DataSourceBadgeProps) {
  const isDemo = source === "demo";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        isDemo
          ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
          : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]",
        className
      )}
    >
      <span>{SOURCE_LABELS[source]}</span>
      {confidence ? (
        <span className="opacity-75">· {confidence} conf.</span>
      ) : null}
    </span>
  );
}
