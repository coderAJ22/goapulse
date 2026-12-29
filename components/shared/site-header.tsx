import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { href: "/explore", label: "Explore" },
  { href: "/command", label: "Command" },
  { href: "/field", label: "Field" },
] as const;

interface SiteHeaderProps {
  activePath?: "/explore" | "/command" | "/field" | "/login";
}

export function SiteHeader({ activePath }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-md">
          <BrandMark />
        </Link>
        <nav aria-label="Primary modules" className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#f0fdfa] text-[#115e59]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/login"
            className={cn(
              "ml-1 rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium transition-colors",
              activePath === "/login"
                ? "border-[var(--primary)] bg-[#f0fdfa] text-[#115e59]"
                : "text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
            )}
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
