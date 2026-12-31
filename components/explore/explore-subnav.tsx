import Link from "next/link";
import { Compass, Map as MapIcon, Route, Flag, Bookmark } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ExploreTab = "discover" | "map" | "planner" | "report" | "trips";

const TABS: Array<{
  key: ExploreTab;
  href: string;
  label: string;
  icon: typeof Compass;
}> = [
  { key: "discover", href: "/explore", label: "Discover", icon: Compass },
  { key: "map", href: "/explore/map", label: "Map", icon: MapIcon },
  { key: "planner", href: "/explore/planner", label: "Planner", icon: Route },
  { key: "report", href: "/explore/report", label: "Report", icon: Flag },
  { key: "trips", href: "/explore/trips", label: "My Trips", icon: Bookmark },
];

interface ExploreSubnavProps {
  active: ExploreTab;
}

export function ExploreSubnav({ active }: ExploreSubnavProps) {
  return (
    <div role="navigation" aria-label="Explore tools" className="pp-tabs">
      <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.key === active;
          return (
            <Link
              key={tab.key}
              href={tab.href} aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                isActive
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--muted-foreground)] hover:border-[var(--border)] hover:text-[var(--foreground)]"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
