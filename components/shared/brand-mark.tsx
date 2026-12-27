import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[var(--primary)] text-xs font-semibold tracking-tight text-white"
      >
        PP
      </span>
      <span className="text-sm font-semibold tracking-tight text-[var(--foreground)]">
        PlacePulse
      </span>
    </span>
  );
}
