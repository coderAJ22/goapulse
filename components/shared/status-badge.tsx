import type { PressureLevel } from "@/types/database";
import { getPressureLevelLabel } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const PRESSURE_STYLES: Record<PressureLevel, string> = {
  low: "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]",
  moderate: "border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]",
  elevated: "border-[#fde68a] bg-[#fffbeb] text-[#92400e]",
  high: "border-[#fed7aa] bg-[#fff7ed] text-[#9a3412]",
  critical: "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]",
};

interface StatusBadgeProps {
  level: PressureLevel;
  score?: number;
  className?: string;
}

export function StatusBadge({ level, score, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums",
        PRESSURE_STYLES[level],
        className
      )}
    >
      <span>{getPressureLevelLabel(level)}</span>
      {typeof score === "number" ? <span>· {Math.round(score)}/100</span> : null}
    </span>
  );
}
