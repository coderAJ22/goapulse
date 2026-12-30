import { describeOccupancy, toSeats } from "@/lib/intelligence/plain-language";
import { cn } from "@/lib/utils/cn";

const MOST_SHOWN = 20;

/** Ten seats, plus anyone left standing once the zone is over its recommended capacity. */
export function SeatRow({ ratio }: { ratio: number | null | undefined }) {
  const people = toSeats(ratio);
  if (people === null) return null;
  const standing = Math.min(people, MOST_SHOWN) - 10;
  const dot = "h-4 w-4 rounded-full";
  return (
    <div role="img" aria-label={describeOccupancy(ratio) ?? undefined} className="flex flex-wrap items-center gap-1.5">
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className={cn(
            dot,
            i < people ? "bg-[var(--primary)]" : "bg-[var(--surface)] ring-1 ring-inset ring-[var(--muted-foreground)]"
          )}
        />
      ))}
      {standing > 0 ? (
        <>
          <span className="mx-1 h-5 border-l border-[var(--border)]" />
          {Array.from({ length: standing }, (_, i) => (
            <span key={i} className={cn(dot, "bg-[#9a3412]")} />
          ))}
          <span className="text-xs text-[#9a3412]">no seat left</span>
        </>
      ) : null}
    </div>
  );
}
