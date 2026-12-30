import { Link, useRouterState } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFeatures } from "@/hooks/useFeatures";
import { FEATURE_ICONS } from "./Sidebar";
import type { FeatureKey } from "../../../workers/shared/features";

const SHORT_LABELS: Partial<Record<FeatureKey, string>> = {
  journey: "Journey",
  code: "Code",
  daily: "Daily",
  feeds: "Feeds",
};

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data, isAdmin } = useFeatures();

  const tabs = [...data.features]
    .sort((a, b) => a.order - b.order)
    .filter(
      (feature) =>
        feature.primary &&
        (isAdmin || (feature.member_nav && feature.access && feature.nav_visible)),
    );
  if (tabs.length === 0) return null;

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-background border-t border-divider">
      <div
        className="grid px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((feature) => {
          const active =
            pathname === feature.route || pathname.startsWith(`${feature.route}/`);
          const Icon = FEATURE_ICONS[feature.key] ?? Compass;
          const label = SHORT_LABELS[feature.key] ?? feature.name;
          return (
            <Link
              key={feature.key}
              to={feature.route}
              className="relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] min-w-0"
            >
              {active && <span className="absolute -top-px h-1 w-8 rounded-full bg-accent" />}
              <Icon
                className={cn(
                  "h-5 w-5 transition-colors",
                  active ? "text-[#1F7A4D] dark:text-accent" : "text-lock-gray",
                )}
              />
              <span
                className={cn(
                  "text-[9px] font-semibold truncate max-w-full px-1",
                  active ? "text-[#1F7A4D] dark:text-accent" : "text-lock-gray",
                )}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
